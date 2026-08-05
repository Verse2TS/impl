// Recursive-descent parser for Verse, with precedence climbing for
// binary operators.
//
// The parser reads the full token stream from the lexer and builds
// the AST types declared in `ast.ts`. It reports the first syntax
// error it finds by throwing a `ParseError`.

import { tokenize, type Token, type TokenKind } from "../lexer/index.ts";
import type {
  Arg,
  ArchetypeField,
  DefinitionExpr,
  Expr,
  FieldDecl,
  FunctionDef,
  FunctionType,
  MapEntry,
  Param,
  Pos,
  Program,
  TypeExpr,
} from "./ast.ts";

/** A parse error. It carries the 1-based line and column of the failing token. */
export class ParseError extends Error {
  line: number;
  column: number;

  constructor(message: string, line: number, column: number) {
    super(message);
    this.name = "ParseError";
    this.line = line;
    this.column = column;
  }
}

/** Comparison operator token kinds, precedence 7, non-chaining. */
const COMPARISON_KINDS: ReadonlySet<TokenKind> = new Set([
  "Equals",
  "NotEquals",
  "Less",
  "LessEquals",
  "Greater",
  "GreaterEquals",
]);

/**
 * Names of test-harness macros that take a trailing colon block, for
 * example `assert_valid:`. A colon block after one of these names is
 * always the macro's body, never archetype fields, even when the
 * body holds one `Name := Value` definition.
 */
const COLON_BLOCK_MACRO_NAMES: ReadonlySet<string> = new Set([
  "assert_valid",
  "assert_runtime_error",
]);

/** Token kinds that cannot start an expression. Used to detect a bare `return`. */
const EXPR_STOP_KINDS: ReadonlySet<TokenKind> = new Set([
  "Newline",
  "BlockEnd",
  "EOF",
  "RParen",
  "RBracket",
  "RBrace",
  "Semicolon",
  "Comma",
]);

const SET_OPERATOR_KINDS: ReadonlyArray<[TokenKind, "=" | "+=" | "-=" | "*=" | "/="]> = [
  ["Equals", "="],
  ["PlusEquals", "+="],
  ["MinusEquals", "-="],
  ["StarEquals", "*="],
  ["SlashEquals", "/="],
];

/** Decodes the escape sequences the lexer leaves raw in char and string text. */
function decodeEscapes(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "\\" && i + 1 < text.length) {
      i += 1;
      const next = text[i];
      switch (next) {
        case "n":
          result += "\n";
          break;
        case "t":
          result += "\t";
          break;
        case "r":
          result += "\r";
          break;
        case "\\":
          result += "\\";
          break;
        case "'":
          result += "'";
          break;
        case '"':
          result += '"';
          break;
        case "0":
          result += "\0";
          break;
        default:
          result += next;
          break;
      }
    } else {
      result += char;
    }
  }
  return result;
}

class Parser {
  private tokens: Token[];
  private pos = 0;
  private unnamedParamCounter = 0;

  constructor(source: string) {
    this.tokens = tokenize(source);
  }

  /** Gives a fresh synthetic name for an unnamed parameter. */
  private fresh(prefix: string): string {
    this.unnamedParamCounter += 1;
    return `$${prefix}${this.unnamedParamCounter}`;
  }

  // --- Token cursor helpers ---------------------------------------

  private current(): Token {
    return this.tokens[this.pos] as Token;
  }

  private peekAt(offset: number): Token {
    const index = this.pos + offset;
    const token = this.tokens[index];
    return token ?? (this.tokens[this.tokens.length - 1] as Token);
  }

  private advance(): Token {
    const token = this.current();
    if (token.kind !== "EOF") {
      this.pos += 1;
    }
    return token;
  }

  private check(kind: TokenKind): boolean {
    return this.current().kind === kind;
  }

  private checkAt(offset: number, kind: TokenKind): boolean {
    return this.peekAt(offset).kind === kind;
  }

  /**
   * Finds the token offset right after a name's attribute list, for
   * example the offset of `:=` in `a<public> := 1`. Returns 1 (the
   * token right after the name) when no attribute list is present.
   */
  private offsetAfterNameAttributes(): number {
    let offset = 1;
    while (this.peekAt(offset).kind === "Less") {
      offset += 1;
      while (this.peekAt(offset).kind !== "Greater") {
        if (this.peekAt(offset).kind === "EOF") {
          return offset;
        }
        offset += 1;
      }
      offset += 1; // Greater
    }
    return offset;
  }

  private checkKeyword(word: string): boolean {
    const token = this.current();
    return token.kind === "Keyword" && token.text === word;
  }

  /**
   * Tells whether the tokens ahead form a parametric definition, such
   * as `Pair(t:type, u:type) := class { ... }`. This shape names a
   * generic class, struct, or interface. A plain parameter list
   * followed by `:=` marks this shape; a plain call does not have a
   * parameter list at all. A name attribute, such as `<public>`, may
   * sit between the name and the parameter list.
   */
  private looksLikeParametricDef(): boolean {
    let index = this.pos + this.offsetAfterNameAttributes();
    if (this.tokens[index]?.kind !== "LParen") {
      return false;
    }
    let depth = 0;
    for (;;) {
      const token = this.tokens[index];
      if (!token || token.kind === "EOF") {
        return false;
      }
      if (token.kind === "LParen") {
        depth += 1;
      } else if (token.kind === "RParen") {
        depth -= 1;
        if (depth === 0) {
          return this.tokens[index + 1]?.kind === "ColonEquals";
        }
      }
      index += 1;
    }
  }

  private posOf(token: Token): Pos {
    return { line: token.line, column: token.column };
  }

  private fail(message: string, token: Token = this.current()): never {
    throw new ParseError(message, token.line, token.column);
  }

  private expect(kind: TokenKind, message: string): Token {
    if (!this.check(kind)) {
      this.fail(`${message}, found "${this.current().text || this.current().kind}"`);
    }
    return this.advance();
  }

  private expectIdentifierText(): string {
    if (!this.check("Identifier")) {
      this.fail(`expected an identifier, found "${this.current().text || this.current().kind}"`);
    }
    return this.advance().text;
  }

  private skipNewlines(): void {
    while (this.check("Newline")) {
      this.advance();
    }
  }

  /** Reports whether the first token after any run of `Newline` tokens has kind `kind`. */
  private nextNonNewlineIs(kind: TokenKind): boolean {
    let offset = 0;
    while (this.checkAt(offset, "Newline")) {
      offset += 1;
    }
    return this.checkAt(offset, kind);
  }

  private canStartExpr(): boolean {
    return !EXPR_STOP_KINDS.has(this.current().kind);
  }

  // --- Entry points -------------------------------------------------

  parseProgram(): Program {
    const startPos = this.posOf(this.current());
    this.skipNewlines();
    const body: Expr[] = [];
    let expectedColumn: number | null = null;
    while (!this.check("EOF")) {
      const token = this.current();
      if (expectedColumn === null) {
        expectedColumn = token.column;
      } else if (token.column !== expectedColumn) {
        this.fail("inconsistent indentation at top level", token);
      }
      body.push(this.parseTopLevelItem());
      this.skipNewlines();
    }
    return { kind: "Program", body, pos: startPos };
  }

  parseExpressionEntry(): Expr {
    if (this.check("EOF")) {
      this.fail("expected an expression, found end of input");
    }
    const expr = this.parseStatement();
    this.skipNewlines();
    if (!this.check("EOF")) {
      this.fail("unexpected input after expression");
    }
    return expr;
  }

  // --- Top-level items -----------------------------------------------

  private parseTopLevelItem(): Expr {
    if (this.check("At")) {
      return this.parseNpmAttributedFunctionDef();
    }
    if (this.check("Identifier") && this.looksLikeFunctionDef()) {
      const pos = this.posOf(this.current());
      const name = this.advance().text;
      const attributes = this.parseNameAttributes();
      return this.parseFunctionDefFrom(name, pos, attributes);
    }
    return this.parseStatement();
  }

  /**
   * Parses a top-level `@npm(...)` attribute and the function
   * definition it binds. The attribute names an npm module, and,
   * for a named export, the exported symbol. The function's body
   * must be the `external {}` marker.
   */
  private parseNpmAttributedFunctionDef(): FunctionDef {
    this.advance(); // '@'
    const attrName = this.expectIdentifierText();
    if (attrName !== "npm") {
      this.fail(`unknown top-level attribute "@${attrName}"`);
    }
    this.expect("LParen", "expected \"(\" after \"@npm\"");
    const args: string[] = [];
    if (!this.check("RParen")) {
      for (;;) {
        if (!this.check("String")) {
          this.fail("\"@npm\" arguments must be string literals");
        }
        args.push(decodeEscapes(this.advance().text));
        if (this.check("Comma")) {
          this.advance();
          continue;
        }
        break;
      }
    }
    this.expect("RParen", "expected \")\" to close \"@npm\" arguments");
    if (args.length < 1 || args.length > 2) {
      this.fail("\"@npm\" takes one or two string arguments");
    }
    this.skipNewlines();
    if (!(this.check("Identifier") && this.looksLikeFunctionDef())) {
      this.fail("\"@npm\" must be followed by a function definition");
    }
    const pos = this.posOf(this.current());
    const name = this.advance().text;
    const attributes = this.parseNameAttributes();
    const fn = this.parseFunctionDefFrom(name, pos, attributes);
    fn.npmImport = { module: args[0]!, symbol: args[1] };
    return fn;
  }

  /**
   * Consumes an attribute's optional argument list, such as
   * `(GetI)` in `<getter(GetI)>`. The transpiler does not run
   * custom accessors; it only needs to skip past the parentheses.
   */
  private skipAttributeArgs(): void {
    if (!this.check("LParen")) {
      return;
    }
    this.advance();
    let depth = 1;
    while (depth > 0) {
      if (this.check("EOF")) {
        this.fail("expected \")\" to close an attribute's argument list");
      }
      if (this.check("LParen")) {
        depth += 1;
      } else if (this.check("RParen")) {
        depth -= 1;
      }
      this.advance();
    }
  }

  /**
   * Parses zero or more `<attr>` markers that follow a function name
   * and precede its parameter list, for example `f<public>(x:int)`.
   * The parser accepts and records these attributes.
   */
  private parseNameAttributes(): string[] {
    const attributes: string[] = [];
    while (this.check("Less")) {
      this.advance();
      attributes.push(this.expectIdentifierText());
      this.skipAttributeArgs();
      this.expect("Greater", "expected \">\" to close a name attribute");
    }
    return attributes;
  }

  /** Looks ahead past a balanced `(...)` to see if a function signature follows. */
  /**
   * Looks ahead to tell a function definition from a call. Set
   * `requireTypedParam` for contexts where a bare, empty-parameter
   * definition (`f() = value`) would be ambiguous with a comparison,
   * such as inside a nested statement. Nested definitions must then
   * carry at least one typed parameter, for example `f(x:int) = x`.
   */
  private looksLikeFunctionDef(requireTypedParam = false): boolean {
    let index = this.pos + 1;
    // Skip past any `<attr>` markers between the name and the parens.
    while (this.tokens[index]?.kind === "Less") {
      index += 1;
      while (this.tokens[index] && this.tokens[index]!.kind !== "Greater") {
        if (this.tokens[index]!.kind === "EOF") {
          return false;
        }
        index += 1;
      }
      if (!this.tokens[index]) {
        return false;
      }
      index += 1; // Greater
    }
    if (this.tokens[index]?.kind !== "LParen") {
      return false;
    }
    // A real parameter list starts with a typed parameter name (plain
    // or optional with `?`) or closes right away. Anything else, such
    // as a number, a string, or a call argument like `f(x)`, marks a
    // call instead of a definition, for example
    // `assert_semantic_error(3661)` or `f2(F.a) = F.b`.
    const firstArg = this.tokens[index + 1];
    if (!firstArg) {
      return false;
    }
    let hasTypedParam = false;
    if (firstArg.kind === "RParen") {
      // empty parameter list, checked further below
    } else if (firstArg.kind === "LParen") {
      // A qualifier prefix before the parameter name, such as
      // `(local:)result:int`. The shape is `(word:)name:type`.
      const word = this.tokens[index + 2];
      const wordColon = this.tokens[index + 3];
      const closeParen = this.tokens[index + 4];
      const paramName = this.tokens[index + 5];
      const paramColon = this.tokens[index + 6];
      if (
        word?.kind === "Identifier" &&
        wordColon?.kind === "Colon" &&
        closeParen?.kind === "RParen" &&
        paramName?.kind === "Identifier" &&
        paramColon?.kind === "Colon"
      ) {
        hasTypedParam = true;
      } else {
        return false;
      }
    } else if (firstArg.kind === "Colon") {
      // An unnamed typed parameter, such as `(:float)`.
      hasTypedParam = true;
    } else if (firstArg.kind === "Identifier") {
      const next = this.tokens[index + 2];
      if (next && next.kind === "Colon") {
        hasTypedParam = true;
      } else if (next && next.kind === "LParen") {
        // A function-typed parameter, such as `F(X:t):u`. Skip the
        // nested parameter list and look for the colon that follows
        // its own return type.
        let depth = 0;
        let scan = index + 2;
        for (;;) {
          const inner = this.tokens[scan];
          if (!inner || inner.kind === "EOF") {
            return false;
          }
          if (inner.kind === "LParen") {
            depth += 1;
          } else if (inner.kind === "RParen") {
            depth -= 1;
            if (depth === 0) {
              break;
            }
          }
          scan += 1;
        }
        let afterScan = scan + 1;
        while (this.tokens[afterScan]?.kind === "Less") {
          afterScan += 1;
          while (this.tokens[afterScan] && this.tokens[afterScan]!.kind !== "Greater") {
            if (this.tokens[afterScan]!.kind === "EOF") {
              return false;
            }
            afterScan += 1;
          }
          afterScan += 1; // Greater
        }
        const afterInner = this.tokens[afterScan];
        if (!afterInner || afterInner.kind !== "Colon") {
          return false;
        }
        hasTypedParam = true;
      } else {
        return false;
      }
    } else if (firstArg.kind === "Question") {
      const name = this.tokens[index + 2];
      const colon = this.tokens[index + 3];
      if (!name || name.kind !== "Identifier" || !colon || colon.kind !== "Colon") {
        return false;
      }
      hasTypedParam = true;
    } else {
      return false;
    }
    let depth = 0;
    for (;;) {
      const token = this.tokens[index];
      if (!token || token.kind === "EOF") {
        return false;
      }
      if (token.kind === "LParen") {
        depth += 1;
      } else if (token.kind === "RParen") {
        depth -= 1;
        if (depth === 0) {
          const after = this.tokens[index + 1];
          if (!after) {
            return false;
          }
          if (!hasTypedParam) {
            // An empty, untyped parameter list, such as `Suspend()`.
            // This only reads as a nested definition when a return
            // type follows, possibly after an effect list, such as
            // `Suspend()<suspends>:false`. Otherwise it stays
            // ambiguous with a comparison and reads as a call.
            let scan = index + 1;
            while (this.tokens[scan]?.kind === "Less") {
              scan += 1;
              while (this.tokens[scan] && this.tokens[scan]!.kind !== "Greater") {
                if (this.tokens[scan]!.kind === "EOF") {
                  return false;
                }
                scan += 1;
              }
              if (!this.tokens[scan]) {
                return false;
              }
              scan += 1; // Greater
            }
            const afterEffects = this.tokens[scan];
            if (!afterEffects || afterEffects.kind !== "Colon") {
              return requireTypedParam ? false : afterEffects?.kind === "Equals";
            }
            // A real return-type colon carries a type on the same
            // line, for example `Suspend()<suspends>:false`. A
            // trailing colon block on a call, for example
            // `Foo():` followed by an indented block, has no type
            // token there; it is a call, not a definition.
            const afterColon = this.tokens[scan + 1];
            return !!afterColon && afterColon.kind !== "BlockStart" && afterColon.kind !== "Newline";
          }
          if (requireTypedParam) {
            // A nested definition must carry an explicit return type
            // or effect list; a bare `=` reads as a comparison here.
            return after.kind === "Less" || after.kind === "Colon";
          }
          return after.kind === "Less" || after.kind === "Colon" || after.kind === "Equals";
        }
      }
      index += 1;
    }
  }

  // --- Statement-level expressions (definitions, var, set) -----------

  private parseStatement(): Expr {
    if (this.checkKeyword("var")) {
      return this.parseVarDecl();
    }
    if (this.checkKeyword("set")) {
      return this.parseSet();
    }
    if (
      this.check("Identifier") &&
      (this.current().text === "prefix" || this.current().text === "operator") &&
      this.checkAt(1, "Char")
    ) {
      // A custom operator definition, for example `prefix'-'(X:char)`
      // or `operator'-'(A:char, B:char)`. The operator symbol
      // becomes part of the definition's name.
      const pos = this.posOf(this.current());
      const keyword = this.advance().text;
      const opText = this.advance().text;
      const name = `${keyword}'${opText}'`;
      const attributes = this.parseNameAttributes();
      return this.parseFunctionDefFrom(name, pos, attributes);
    }
    if (this.check("Identifier") && this.looksLikeFunctionDef(true)) {
      const pos = this.posOf(this.current());
      const name = this.advance().text;
      const attributes = this.parseNameAttributes();
      return this.parseFunctionDefFrom(name, pos, attributes);
    }
    if (this.check("Identifier") && this.looksLikeParametricDef()) {
      const pos = this.posOf(this.current());
      const name = this.advance().text;
      this.skipClassAttributes(); // discard a name attribute, for example `<public>`
      const typeParams = this.parseTypeParamNames();
      this.expect("ColonEquals", "expected \":=\" after a parametric definition's parameter list");
      const value = this.attachTrailingColonBlock(this.parseRange());
      return { kind: "DefinitionExpr", name, type: null, value, typeParams, pos };
    }
    if (this.check("Identifier") && this.checkAt(this.offsetAfterNameAttributes(), "ColonEquals")) {
      const pos = this.posOf(this.current());
      const name = this.advance().text;
      this.skipClassAttributes(); // discard a name attribute, for example `<public>`
      this.advance(); // ColonEquals
      const value = this.attachTrailingColonBlock(this.parseRange());
      return { kind: "DefinitionExpr", name, type: null, value, pos };
    }
    if (
      this.check("Identifier") &&
      this.checkAt(this.offsetAfterNameAttributes(), "Colon") &&
      !this.checkAt(this.offsetAfterNameAttributes() + 1, "BlockStart")
    ) {
      const pos = this.posOf(this.current());
      const name = this.advance().text;
      this.skipClassAttributes(); // discard a name attribute, for example `<public>`
      this.advance(); // Colon
      const type = this.parseType();
      // A typed local may use `:=` in place of `=`, for example
      // `A:[]C := value`. Both spellings give a value definition.
      if (this.check("ColonEquals")) {
        this.advance();
      } else {
        this.expect("Equals", "expected \"=\" after a typed definition's type");
      }
      const value = this.parseRange();
      return { kind: "DefinitionExpr", name, type, value, pos };
    }
    const expr = this.parseRange();
    return this.attachTrailingColonBlock(expr);
  }

  /**
   * Attaches a colon-introduced indented block to a call-like
   * expression. Some Verse macros take a block as a final argument
   * with no parentheses, for example `assert_valid:` followed by an
   * indented body. This also covers a call whose argument list is
   * followed by its own colon block, for example
   * `assert_semantic_error(3661):`.
   */
  private attachTrailingColonBlock(expr: Expr): Expr {
    if (!this.canAppendBlockArg(expr)) {
      return expr;
    }
    if (!this.check("Colon") || !this.checkAt(1, "BlockStart")) {
      return expr;
    }
    const pos = this.posOf(this.current());
    this.advance(); // Colon
    const block = this.parseBlockBody();
    if (
      expr.kind === "Identifier" &&
      !COLON_BLOCK_MACRO_NAMES.has(expr.name) &&
      this.looksLikeArchetypeFieldBlock(block)
    ) {
      // A type name followed by an indented block of `Field := Value`
      // pairs is archetype instantiation, written without braces, for
      // example `wave_data:` then an indented `StartGridCell:=...`.
      const stmts = block.kind === "Block" ? block.body : [block];
      const fields = stmts.map((stmt) => {
        const def = stmt as DefinitionExpr;
        return { name: def.name, value: def.value };
      });
      return { kind: "ArchetypeExpr", type: expr, fields, pos };
    }
    return this.appendBlockArg(expr, block, pos);
  }

  /**
   * True when every statement in a colon-indented block is a
   * `Field := Value` definition. This tells archetype instantiation
   * apart from a plain trailing block argument, such as
   * `assert_valid:`.
   */
  private looksLikeArchetypeFieldBlock(block: Expr): boolean {
    const stmts = block.kind === "Block" ? block.body : [block];
    if (stmts.length === 0) {
      return false;
    }
    return stmts.every(
      (stmt) => stmt.kind === "DefinitionExpr" && (stmt as DefinitionExpr).type === null
    );
  }

  /** True for expression shapes that a trailing block argument can attach to. */
  private canAppendBlockArg(expr: Expr): boolean {
    return (
      expr.kind === "Identifier" || expr.kind === "CallExpr" || expr.kind === "MemberExpr"
    );
  }

  /**
   * Appends a block as a final call argument. A bare identifier or
   * member access becomes a new zero-argument call; an existing call
   * gains one more argument.
   */
  private appendBlockArg(expr: Expr, block: Expr, pos: Pos): Expr {
    if (expr.kind === "CallExpr") {
      return { ...expr, args: [...expr.args, { name: null, value: block }] };
    }
    return {
      kind: "CallExpr",
      callee: expr,
      args: [{ name: null, value: block }],
      bracket: false,
      pos,
    };
  }

  private parseVarDecl(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'var'
    const name = this.expectIdentifierText();
    this.expect("Colon", "expected \":\" after a var name");
    const type = this.parseType();
    this.expect("Equals", "expected \"=\" in a var declaration");
    const value = this.parseRange();
    return { kind: "VarDeclExpr", name, type, value, pos };
  }

  private parseSet(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'set'
    const target = this.parsePostfix();
    let op: "=" | "+=" | "-=" | "*=" | "/=" | null = null;
    for (const [kind, text] of SET_OPERATOR_KINDS) {
      if (this.check(kind)) {
        op = text;
        this.advance();
        break;
      }
    }
    if (op === null) {
      this.fail("expected an assignment operator in a set expression");
    }
    const value = this.parseRange();
    return { kind: "SetExpr", op, target, value, pos };
  }

  // --- Binary operator precedence chain -------------------------------

  private parseRange(): Expr {
    const pos = this.posOf(this.current());
    const from = this.parseOr();
    if (this.check("DotDot")) {
      this.advance();
      const to = this.parseOr();
      return { kind: "RangeExpr", from, to, pos };
    }
    return from;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.checkKeyword("or")) {
      const pos = this.posOf(this.current());
      this.advance();
      const right = this.parseAnd();
      left = { kind: "BinaryExpr", op: "or", left, right, pos };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseComparison();
    while (this.checkKeyword("and")) {
      const pos = this.posOf(this.current());
      this.advance();
      const right = this.parseComparison();
      left = { kind: "BinaryExpr", op: "and", left, right, pos };
    }
    return left;
  }

  private parseComparison(): Expr {
    const left = this.parseAdditive();
    if (COMPARISON_KINDS.has(this.current().kind)) {
      const pos = this.posOf(this.current());
      const op = this.advance().text;
      const right = this.parseAdditive();
      return { kind: "BinaryExpr", op, left, right, pos };
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.check("Plus") || this.check("Minus")) {
      const pos = this.posOf(this.current());
      const op = this.advance().text;
      const right = this.parseMultiplicative();
      left = { kind: "BinaryExpr", op, left, right, pos };
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (this.check("Star") || this.check("Slash")) {
      const pos = this.posOf(this.current());
      const op = this.advance().text;
      const right = this.parseUnary();
      left = { kind: "BinaryExpr", op, left, right, pos };
    }
    return left;
  }

  private parseUnary(): Expr {
    if (this.checkKeyword("not")) {
      // `not` inverts success and failure. Its operand reaches
      // through comparisons, so `not 1 < 1` reads as `not (1 < 1)`,
      // not `(not 1) < 1`. Numeric unary `-`/`+` stay tight, one
      // level below postfix.
      const pos = this.posOf(this.current());
      this.advance();
      const operand = this.parseComparison();
      return { kind: "UnaryExpr", op: "not", operand, pos };
    }
    if (this.check("Minus") || this.check("Plus")) {
      const pos = this.posOf(this.current());
      const op = this.advance().text as "-" | "+" | "not";
      const operand = this.parseUnary();
      return { kind: "UnaryExpr", op, operand, pos };
    }
    if (this.check("Question") && !this.checkAt(1, "ColonEquals")) {
      // A prefix `?` before a type name marks an option type used as
      // a value, for example `?int` as an argument to a parametric
      // class. A named-argument shape (`?Name := value`) is parsed
      // by the argument-list parser instead, so this excludes it.
      const pos = this.posOf(this.current());
      this.advance();
      const operand = this.parseUnary();
      return { kind: "UnaryExpr", op: "?", operand, pos };
    }
    return this.parsePostfix();
  }

  // --- Postfix chain: member access, calls, indexing, archetypes ------

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    for (;;) {
      if (expr.kind === "Identifier" && this.looksLikeCallAttributes()) {
        this.skipCallAttributes();
        continue;
      }
      if (this.check("Dot")) {
        const pos = this.posOf(this.current());
        this.advance();
        const name = this.expectIdentifierText();
        expr = { kind: "MemberExpr", target: expr, name, pos };
        continue;
      }
      if (this.check("LParen")) {
        const pos = this.posOf(this.current());
        const args = this.parseArgs("RParen");
        expr = { kind: "CallExpr", callee: expr, args, bracket: false, pos };
        continue;
      }
      if (this.check("LBracket")) {
        const pos = this.posOf(this.current());
        const args = this.parseArgs("RBracket");
        expr = { kind: "CallExpr", callee: expr, args, bracket: true, pos };
        continue;
      }
      if (this.check("Question")) {
        const pos = this.posOf(this.current());
        this.advance();
        expr = { kind: "PostfixExpr", op: "?", operand: expr, pos };
        continue;
      }
      if (this.check("Caret")) {
        const pos = this.posOf(this.current());
        this.advance();
        expr = { kind: "PostfixExpr", op: "^", operand: expr, pos };
        continue;
      }
      if (this.check("LBrace")) {
        const pos = this.posOf(this.current());
        if (this.looksLikeArchetypeFields()) {
          const fields = this.parseArchetypeFields();
          expr = { kind: "ArchetypeExpr", type: expr, fields, pos };
        } else {
          const block = this.parseBraceBlockBody();
          expr = this.appendBlockArg(expr, block, pos);
        }
        continue;
      }
      break;
    }
    return expr;
  }

  /** Parses a `(...)` or `[...]` argument list, up to and including the closer. */
  private parseArgs(closer: TokenKind): Arg[] {
    this.advance(); // opener
    const args: Arg[] = [];
    if (!this.check(closer)) {
      for (;;) {
        args.push(this.parseArg());
        if (this.check("Comma")) {
          this.advance();
          continue;
        }
        break;
      }
    }
    this.expect(closer, `expected "${closer === "RParen" ? ")" : "]"}" to close the argument list`);
    return args;
  }

  /**
   * Parses one element of a parenthesized tuple, allowing a named
   * argument shape (`?Name := value`) alongside a plain expression.
   * A tuple that holds a named argument works like a call's argument
   * list at the use site, for example `Apply(G, (2, ?Y := 3))`. The
   * name has no run-time effect here, so this keeps only the value.
   */
  private parseTupleElement(): Expr {
    if (this.check("Question") && this.checkAt(1, "Identifier") && this.checkAt(2, "ColonEquals")) {
      this.advance(); // '?'
      this.expectIdentifierText();
      this.advance(); // ':='
      return this.parseRange();
    }
    return this.parseStatement();
  }

  private parseArg(): Arg {
    if (this.check("Question") && this.checkAt(1, "Identifier") && this.checkAt(2, "ColonEquals")) {
      this.advance(); // '?'
      const name = this.expectIdentifierText();
      this.advance(); // ':='
      const value = this.parseRange();
      return { name, value };
    }
    const value = this.parseRange();
    return { name: null, value };
  }

  /**
   * Looks ahead past the opening `{` to tell archetype fields from a
   * trailing block argument. Archetype fields start with
   * `identifier :=`; an empty `{}` also counts as fields. Anything
   * else, such as a nested call or a definition, is a block.
   */
  /**
   * Looks ahead for a call-site attribute list, for example
   * `<depends_on_library>` before a call's parentheses. Returns true
   * only when a matching `>` is followed by `(`, `:`, or `{`, so a
   * comparison chain like `a < b` never matches.
   */
  /**
   * Looks ahead for a fully-qualified name prefix, for example
   * `(/Verse.org/Verse:)` before `GetSecondsSinceEpoch()`, or
   * `(local:)` before a local name. The prefix disambiguates a name
   * at the definition site. It carries no run-time effect here, so
   * the parser skips it.
   */
  private looksLikeQualifierPrefix(): boolean {
    let index = this.pos + 1;
    let sawSegment = false;
    for (;;) {
      const token = this.tokens[index];
      if (!token) {
        return false;
      }
      if (token.kind === "Slash" || token.kind === "Identifier" || token.kind === "Dot") {
        sawSegment = true;
        index += 1;
        continue;
      }
      if (token.kind === "Colon") {
        const after = this.tokens[index + 1];
        return sawSegment && !!after && after.kind === "RParen";
      }
      return false;
    }
  }

  /** Consumes a qualifier prefix. Gives the qualifier's own text, such as `super` or `local`. */
  private skipQualifierPrefix(): string {
    this.advance(); // '('
    const parts: string[] = [];
    while (!this.check("Colon")) {
      parts.push(this.advance().text);
    }
    this.advance(); // ':'
    this.advance(); // ')'
    return parts.join("");
  }

  private looksLikeCallAttributes(): boolean {
    if (!this.check("Less")) {
      return false;
    }
    let index = this.pos + 1;
    for (;;) {
      const token = this.tokens[index];
      if (!token) {
        return false;
      }
      if (token.kind === "Identifier" || token.kind === "Comma") {
        index += 1;
        continue;
      }
      if (token.kind === "Greater") {
        const after = this.tokens[index + 1];
        return (
          !!after &&
          (after.kind === "LParen" || after.kind === "Colon" || after.kind === "LBrace")
        );
      }
      return false;
    }
  }

  /** Consumes a call-site attribute list. The parser accepts and discards it. */
  private skipCallAttributes(): void {
    this.advance(); // Less
    while (!this.check("Greater")) {
      this.advance();
    }
    this.advance(); // Greater
  }

  private looksLikeArchetypeFields(): boolean {
    const first = this.tokens[this.pos + 1];
    if (!first) {
      return false;
    }
    if (first.kind === "RBrace") {
      return true;
    }
    const second = this.tokens[this.pos + 2];
    return first.kind === "Identifier" && !!second && second.kind === "ColonEquals";
  }

  /** Parses a `{...}` block used as a trailing call argument. */
  private parseBraceBlockBody(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // '{'
    const body: Expr[] = [];
    this.skipNewlines();
    if (!this.check("RBrace")) {
      body.push(this.parseTopLevelItem());
      this.skipNewlines();
      while (this.check("Semicolon") || this.canStartExpr()) {
        if (this.check("Semicolon")) {
          this.advance();
          this.skipNewlines();
        }
        if (this.check("RBrace")) {
          break;
        }
        body.push(this.parseTopLevelItem());
        this.skipNewlines();
      }
    }
    this.expect("RBrace", "expected \"}\" to close a block");
    return body.length === 1 ? (body[0] as Expr) : { kind: "Block", body, pos };
  }

  private parseArchetypeFields(): ArchetypeField[] {
    this.advance(); // '{'
    const fields: ArchetypeField[] = [];
    if (!this.check("RBrace")) {
      for (;;) {
        const name = this.expectIdentifierText();
        this.expect("ColonEquals", "expected \":=\" in an archetype field");
        const value = this.parseRange();
        fields.push({ name, value });
        if (this.check("Comma")) {
          this.advance();
          continue;
        }
        break;
      }
    }
    this.expect("RBrace", "expected \"}\" to close an archetype instantiation");
    return fields;
  }

  // --- Primary expressions -------------------------------------------

  private parsePrimary(): Expr {
    const token = this.current();
    const pos = this.posOf(token);

    switch (token.kind) {
      case "Slash":
        return this.parsePathLiteral();
      case "LBracket":
        // `[]T` (array type) or `[K]V` (map type) used as a value,
        // for example a type argument to a parametric class. This
        // reuses the type-expression grammar, then wraps the result
        // so the rest of the expression grammar can carry it.
        return this.parseArrayOrMapTypeValue(pos);
      case "Int": {
        this.advance();
        const text = token.text;
        const value = text.startsWith("0x") || text.startsWith("0X") ? BigInt(text) : BigInt(text);
        return { kind: "IntLiteral", value, pos };
      }
      case "Float": {
        this.advance();
        const text = token.text.replace(/f(?:32|64)$/, "");
        return { kind: "FloatLiteral", value: Number(text), pos };
      }
      case "Char": {
        this.advance();
        return { kind: "CharLiteral", value: decodeEscapes(token.text), pos };
      }
      case "String": {
        this.advance();
        return { kind: "StringLiteral", parts: [decodeEscapes(token.text)], pos };
      }
      case "StringPart":
        return this.parseInterpolatedString();
      case "LParen":
        if (this.looksLikeQualifierPrefix()) {
          const qualifier = this.skipQualifierPrefix();
          const inner = this.parsePrimary();
          if (qualifier === "super" && inner.kind === "Identifier") {
            return { ...inner, isSuper: true };
          }
          return inner;
        }
        return this.parseParenExpr();
      case "LBrace":
        return this.parseBraceBlock();      case "Identifier": {
        this.advance();
        if (token.text === "map" && this.check("LBrace")) {
          return this.parseMapLiteral(pos);
        }
        if (token.text === "assert" && this.check("LBrace")) {
          return this.parseAssertExpr(pos);
        }
        if (token.text === "assert" && this.check("Colon")) {
          return this.parseAssertColonExpr(pos);
        }
        if (token.text === "logic" && this.check("LBrace")) {
          return this.parseLogicCoerceExpr(pos);
        }
        return { kind: "Identifier", name: token.text, pos };
      }
      case "Keyword":
        return this.parseKeywordPrimary();
      default:
        this.fail(`unexpected token "${token.text || token.kind}"`);
    }
  }

  private parseKeywordPrimary(): Expr {
    const token = this.current();
    const pos = this.posOf(token);
    switch (token.text) {
      case "true":
        this.advance();
        return { kind: "LogicLiteral", value: true, pos };
      case "false":
        this.advance();
        return { kind: "LogicLiteral", value: false, pos };
      case "array":
        return this.parseArrayLiteral();
      case "option":
        return this.parseOptionLiteral();
      case "break":
        this.advance();
        return { kind: "BreakExpr", pos };
      case "return": {
        this.advance();
        const value = this.canStartExpr() ? this.parseRange() : null;
        return { kind: "ReturnExpr", value, pos };
      }
      case "if":
        return this.parseIf();
      case "for":
        return this.parseFor();
      case "loop":
        return this.parseLoop();
      case "defer":
        return this.parseDefer();
      case "block":
        return this.parseExplicitBlock();
      case "class":
        return this.parseClassDecl();
      case "struct":
        return this.parseStructDecl();
      case "enum":
        return this.parseEnumDecl();
      case "interface":
        return this.parseInterfaceDecl();
      case "module":
        return this.parseModuleDecl();
      case "sync":
        return this.parseConcurrencyBlock("SyncExpr");
      case "race":
        return this.parseConcurrencyBlock("RaceExpr");
      case "rush":
        return this.parseConcurrencyBlock("RushExpr");
      case "branch":
        return this.parseConcurrencyBlock("BranchExpr");
      case "spawn":
        return this.parseSpawn();
      case "set":
        return this.parseSet();
      default:
        this.fail(`unexpected keyword "${token.text}"`);
    }
  }

  private parseInterpolatedString(): Expr {
    const startToken = this.current();
    const pos = this.posOf(startToken);
    const parts: (string | Expr)[] = [];
    parts.push(decodeEscapes(this.advance().text)); // first StringPart
    for (;;) {
      this.expect("InterpolationStart", "expected an interpolated expression");
      const inner = this.parseRange();
      parts.push(inner);
      this.expect("InterpolationEnd", "expected \"}\" to close an interpolated expression");
      if (this.check("StringPart")) {
        parts.push(decodeEscapes(this.advance().text));
        if (this.check("InterpolationStart")) {
          continue;
        }
      }
      break;
    }
    return { kind: "StringLiteral", parts, pos };
  }

  /**
   * Parses a bare module path literal, for example
   * `/Verse.org/Tests/VerseTestScriptCmd`. A path is one or more
   * `/segment` pieces, where a segment may itself hold dots, for
   * example `Verse.org`.
   */
  private parsePathLiteral(): Expr {
    const pos = this.posOf(this.current());
    let path = "";
    while (this.check("Slash")) {
      path += this.advance().text; // '/'
      while (this.check("Identifier") || this.check("Dot")) {
        path += this.advance().text;
      }
    }
    return { kind: "PathLiteral", path, pos };
  }

  private parseParenExpr(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // '('
    if (this.check("RParen")) {
      this.advance();
      return { kind: "TupleExpr", elements: [], pos };
    }
    const first = this.parseTupleElement();
    if (this.check("Comma")) {
      const elements = [first];
      while (this.check("Comma")) {
        this.advance();
        elements.push(this.parseTupleElement());
      }
      this.expect("RParen", "expected \")\" to close a tuple");
      return { kind: "TupleExpr", elements, pos };
    }
    if (this.check("Semicolon")) {
      const body = [first];
      while (this.check("Semicolon")) {
        this.advance();
        body.push(this.parseStatement());
      }
      this.expect("RParen", "expected \")\" to close a block");
      return { kind: "Block", body, pos };
    }
    this.expect("RParen", "expected \")\" to close a parenthesized expression");
    return first;
  }

  /**
   * Parses the `{...}` body of an `assert` check. The body is a
   * failure context: one or more semicolon-separated clauses, all of
   * which must succeed for the assertion to pass.
   */
  private parseAssertExpr(pos: Pos): Expr {
    const body = this.parseBraceBlock();
    return { kind: "AssertExpr", body, pos };
  }

  /**
   * Parses the `:` and indented body of an `assert` check. This is
   * the colon-and-indent form. It matches `assert{...}` in meaning:
   * every clause in the body must succeed for the assertion to pass.
   */
  private parseAssertColonExpr(pos: Pos): Expr {
    this.advance(); // ':'
    const body = this.parseBlockBody();
    return { kind: "AssertExpr", body, pos };
  }

  private parseBraceBlock(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // '{'
    const body: Expr[] = [];
    this.skipNewlines();
    if (!this.check("RBrace")) {
      body.push(this.parseStatement());
      this.skipNewlines();
      while (this.check("Semicolon") || this.canStartExpr()) {
        if (this.check("Semicolon")) {
          this.advance();
          this.skipNewlines();
        }
        if (this.check("RBrace")) {
          break;
        }
        body.push(this.parseStatement());
        this.skipNewlines();
      }
    }
    this.expect("RBrace", "expected \"}\" to close a block");
    return { kind: "Block", body, pos };
  }

  private parseArrayLiteral(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'array'
    if (this.check("Colon")) {
      return this.parseArrayColonBlock(pos);
    }
    this.expect("LBrace", "expected \"{\" after \"array\"");
    const elements: Expr[] = [];
    if (!this.check("RBrace")) {
      elements.push(this.parseRange());
      while (this.check("Comma")) {
        this.advance();
        elements.push(this.parseRange());
      }
    }
    this.expect("RBrace", "expected \"}\" to close an array literal");
    return { kind: "ArrayLiteral", elements, pos };
  }

  /**
   * Parses `array:` followed by an indented block. Each statement in
   * the block becomes one array element. This is an alternative to
   * `array{...}` used across several test fixtures.
   */
  private parseArrayColonBlock(pos: Pos): Expr {
    this.advance(); // Colon
    const block = this.parseBlockBody();
    const elements = block.kind === "Block" ? block.body : [block];
    return { kind: "ArrayLiteral", elements, pos };
  }

  private parseMapLiteral(pos: Pos): Expr {
    this.advance(); // '{'
    const entries: MapEntry[] = [];
    if (!this.check("RBrace")) {
      entries.push(this.parseMapEntry());
      while (this.check("Comma")) {
        this.advance();
        entries.push(this.parseMapEntry());
      }
    }
    this.expect("RBrace", "expected \"}\" to close a map literal");
    return { kind: "MapLiteral", entries, pos };
  }

  private parseMapEntry(): MapEntry {
    const key = this.parseRange();
    this.expect("FatArrow", "expected \"=>\" in a map entry");
    const value = this.parseRange();
    return { key, value };
  }

  private parseOptionLiteral(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'option'
    this.expect("LBrace", "expected \"{\" after \"option\"");
    let value: Expr | null = null;
    if (!this.check("RBrace")) {
      value = this.parseRange();
    }
    this.expect("RBrace", "expected \"}\" to close an option literal");
    return { kind: "OptionLiteral", value, pos };
  }

  /**
   * Parses `logic{ expr }`. This converts a `<decides>` expression to
   * `true` on success or `false` on failure. See 02_primitives.md.
   */
  private parseLogicCoerceExpr(pos: Pos): Expr {
    this.advance(); // '{'
    const value = this.parseRange();
    this.expect("RBrace", "expected \"}\" to close a logic coercion");
    return { kind: "LogicCoerceExpr", value, pos };
  }

  // --- Control-flow expressions ----------------------------------------

  // Parse the branch after an `else` keyword in the colon form of `if`.
  // An `else` can chain straight to another `if`, with no colon
  // between them, for example `else if(Cond):`. Otherwise, `else`
  // needs its own colon and indented block body.
  private parseElseBranch(): Expr {
    if (this.checkKeyword("if")) {
      return this.parseIf();
    }
    this.expect("Colon", "expected \":\" after \"else\"");
    return this.parseBlockBody();
  }

  private parseIf(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'if'
    let cond: Expr;
    let thenBranch: Expr;
    let elseBranch: Expr | null = null;
    if (this.check("Colon")) {
      this.advance();
      cond = this.parseBlockBody();
      if (this.checkKeyword("then")) {
        this.advance();
        this.expect("Colon", "expected \":\" after \"then\"");
        thenBranch = this.parseBlockBody();
        if (this.checkKeyword("else")) {
          this.advance();
          elseBranch = this.parseElseBranch();
        }
      } else {
        // No `then:` clause. The condition runs for its own effect;
        // on success, the `if` gives no meaningful value.
        thenBranch = { kind: "Block", body: [], pos };
        if (this.checkKeyword("else")) {
          this.advance();
          elseBranch = this.parseElseBranch();
        }
      }
    } else {
      this.expect("LParen", "expected \"(\" after \"if\"");
      cond = this.parseStatement();
      if (this.check("Comma")) {
        // Several comma-separated clauses. Every clause must succeed.
        // Wrap the clauses in a `Block` node, so the emitter can walk
        // them as a failure-context chain.
        const clauses = [cond];
        while (this.check("Comma")) {
          this.advance();
          clauses.push(this.parseStatement());
        }
        cond = { kind: "Block", body: clauses, pos: (clauses[0] as Expr).pos };
      }
      this.expect("RParen", "expected \")\" to close an if condition");
      if (this.check("Newline") && this.checkAt(1, "LBrace")) {
        // A brace body can start on the line after the condition,
        // such as `if (Cond)\n{ ... }`. Skip the newline before the
        // brace, the same way a colon-introduced block body does.
        this.advance();
      }
      if (this.check("Colon")) {
        // `if (Cond):` form. An indented body follows the colon, and
        // an optional `else:` block may follow at the same indent.
        this.advance();
        thenBranch = this.parseBlockBody();
        if (this.checkKeyword("else")) {
          this.advance();
          elseBranch = this.parseElseBranch();
        }
      } else if (this.check("LBrace")) {
        // `if (Cond) { ... }` form. A brace body follows directly,
        // with an optional `else { ... }` at the same level. A
        // newline may separate the closing brace from `else`, since
        // a brace body is not itself an indented block.
        thenBranch = this.parseBraceBlock();
        this.skipNewlines();
        if (this.checkKeyword("else")) {
          this.advance();
          if (this.check("Newline") && this.checkAt(1, "LBrace")) {
            // `else` can also start its brace on the next line.
            this.advance();
          }
          elseBranch = this.check("LBrace") ? this.parseBraceBlock() : this.parseRange();
        }
      } else {
        // `then` and a bare "." both introduce a one-line if body,
        // for example `if (Cond). Body` reads like `if (Cond) then
        // Body`.
        if (this.checkKeyword("then")) {
          this.advance();
        } else if (this.check("Dot")) {
          this.advance();
        } else {
          this.fail("expected \"then\" after an if condition");
        }
        thenBranch = this.parseRange();
        if (this.checkKeyword("else")) {
          this.advance();
          elseBranch = this.parseRange();
        }
      }
    }
    return { kind: "IfExpr", cond, then: thenBranch, else: elseBranch, pos };
  }

  private parseFor(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'for'
    this.expect("LParen", "expected \"(\" after \"for\"");
    let binder: string | null = null;
    let keyBinder: string | null = null;
    let source: Expr;
    if (this.check("Identifier") && this.checkAt(1, "Arrow")) {
      // The pair form, `Key -> Value : Source`, binds both the
      // key/index and the value.
      keyBinder = this.advance().text;
      this.advance(); // Arrow
      binder = this.expectIdentifierText();
      this.expect("Colon", "expected \":\" after a for header's value binder");
      source = this.parseRange();
    } else if (this.check("Identifier") && this.checkAt(1, "Colon")) {
      binder = this.advance().text;
      this.advance(); // Colon
      source = this.parseRange();
    } else if (this.check("Identifier") && this.checkAt(1, "ColonEquals")) {
      binder = this.advance().text;
      this.advance(); // ColonEquals
      source = this.parseRange();
    } else {
      source = this.parseRange();
    }
    const filters: Expr[] = [];
    while (this.check("Comma") || this.check("Semicolon")) {
      this.advance();
      filters.push(this.parseRange());
    }
    this.expect("RParen", "expected \")\" to close a for header");
    let body: Expr;
    if (this.check("Colon")) {
      this.advance();
      body = this.parseBlockBody();
    } else {
      if (this.check("Newline") && this.checkAt(1, "LBrace")) {
        // A brace body can start on the line after the header.
        this.advance();
      }
      if (this.check("LBrace")) {
        // A brace body ends at its closing brace. A binary operator
        // after the brace, such as `= array{...}`, belongs to the
        // whole `for` expression, not to the body.
        body = this.parseBraceBlockBody();
      } else if (this.check("Identifier") && this.current().text === "do") {
        // `for (...) do Body` introduces a one-line body, the same
        // way `then` introduces an `if` body.
        this.advance();
        body = this.parseStatement();
      } else {
        body = this.parseStatement();
      }
    }
    return { kind: "ForExpr", binder, keyBinder, source, filters, body, pos };
  }

  private parseLoop(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'loop'
    this.expect("Colon", "expected \":\" after \"loop\"");
    const body = this.parseBlockBody();
    return { kind: "LoopExpr", body, pos };
  }

  private parseDefer(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'defer'
    this.expect("Colon", "expected \":\" after \"defer\"");
    const body = this.parseBlockBody();
    return { kind: "DeferExpr", body, pos };
  }

  /**
   * Parses a `sync:`, `race:`, `rush:`, or `branch:` expression. Each
   * item at the block's indent level is one concurrent arm.
   */
  private parseConcurrencyBlock(
    kind: "SyncExpr" | "RaceExpr" | "RushExpr" | "BranchExpr"
  ): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // the keyword
    this.expect("Colon", `expected ":" after the concurrency keyword`);
    const arms = this.parseBlockItemsAlwaysWrapped();
    return { kind, arms, pos };
  }

  /** Parses a `spawn{...}` expression. Its body starts an independent task. */
  private parseSpawn(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'spawn'
    if (this.check("Colon")) {
      // `spawn:` form. An indented block follows the colon, like
      // `loop:` and `defer:`.
      this.advance();
      const body = this.parseBlockBody();
      return { kind: "SpawnExpr", body, pos };
    }
    this.expect("LBrace", "expected \"{\" or \":\" after \"spawn\"");
    const body: Expr[] = [];
    if (!this.check("RBrace")) {
      body.push(this.parseStatement());
      while (this.check("Semicolon")) {
        this.advance();
        body.push(this.parseStatement());
      }
    }
    this.expect("RBrace", "expected \"}\" to close a \"spawn\" body");
    const bodyExpr: Expr = body.length === 1 ? (body[0] as Expr) : { kind: "Block", body, pos };
    return { kind: "SpawnExpr", body: bodyExpr, pos };
  }

  private parseExplicitBlock(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'block'
    this.expect("Colon", "expected \":\" after \"block\"");
    const body = this.parseBlockItemsAlwaysWrapped();
    return { kind: "Block", body, pos };
  }

  /**
   * Parses the body of a colon-introduced block, indented or
   * one-line. A single-statement body unwraps to that statement; a
   * multi-statement body wraps in a `Block` node.
   */
  private parseBlockBody(): Expr {
    const items = this.parseBlockItemsAlwaysWrapped();
    if (items.length === 1) {
      return items[0] as Expr;
    }
    const pos = items.length > 0 ? (items[0] as Expr).pos : this.posOf(this.current());
    return { kind: "Block", body: items, pos };
  }

  /** Parses the raw item list of a colon-introduced block body. */
  private parseBlockItemsAlwaysWrapped(): Expr[] {
    if (this.check("Newline") && this.checkAt(1, "LBrace")) {
      // A brace body can start on the line after "=", such as
      // `F():void =\n{ ... }`. Skip the newline before the brace.
      this.advance();
    }
    if (this.check("BlockStart")) {
      this.advance();
      const items: Expr[] = [];
      let expectedColumn: number | null = null;
      const columnStack: number[] = [];
      this.skipNewlines();
      for (;;) {
        if (this.check("BlockStart")) {
          this.advance();
          columnStack.push(expectedColumn ?? 0);
          expectedColumn = null;
          continue;
        }
        if (this.check("BlockEnd") && columnStack.length > 0) {
          this.advance();
          expectedColumn = columnStack.pop() ?? null;
          this.skipNewlines();
          continue;
        }
        if (this.check("BlockEnd")) {
          break;
        }
        const token = this.current();
        if (expectedColumn === null) {
          expectedColumn = token.column;
        } else if (token.column !== expectedColumn) {
          this.fail("inconsistent indentation inside a block", token);
        }
        items.push(this.parseStatement());
        // A line can hold several statements, joined with ";". Consume
        // them here so the column check only applies to line starts.
        while (this.check("Semicolon")) {
          this.advance();
          this.skipNewlines();
          if (this.check("BlockEnd")) {
            break;
          }
          items.push(this.parseStatement());
        }
        this.skipNewlines();
      }
      this.expect("BlockEnd", "expected the end of an indented block");
      return items;
    }
    return [this.parseStatement()];
  }

  // --- Type expressions -------------------------------------------------

  /**
   * Parses `[]T` or `[K]V` where a value is expected, for example a
   * type argument to a parametric class. Reuses the type grammar,
   * then wraps the result in a `TypeValueExpr` for the expression
   * grammar to carry.
   */
  private parseArrayOrMapTypeValue(pos: Pos): Expr {
    const type = this.parseType();
    return { kind: "TypeValueExpr", type, pos };
  }

  private parseType(): TypeExpr {
    const token = this.current();
    const pos = this.posOf(token);
    if (this.check("Question")) {
      this.advance();
      const element = this.parseType();
      return { kind: "OptionType", element, pos };
    }
    if (this.check("LBracket")) {
      this.advance();
      if (this.check("RBracket")) {
        this.advance();
        const element = this.parseType();
        return { kind: "ArrayType", element, pos };
      }
      const key = this.parseType();
      this.expect("RBracket", "expected \"]\" to close a map key type");
      const value = this.parseType();
      return { kind: "MapType", key, value, pos };
    }
    if (this.check("Identifier") && token.text === "tuple" && this.checkAt(1, "LParen")) {
      this.advance(); // 'tuple'
      this.advance(); // '('
      const elements: TypeExpr[] = [];
      if (!this.check("RParen")) {
        elements.push(this.parseType());
        while (this.check("Comma")) {
          this.advance();
          elements.push(this.parseType());
        }
      }
      this.expect("RParen", "expected \")\" to close a tuple type");
      return { kind: "TupleType", elements, pos };
    }
    if (this.check("Identifier") && this.checkAt(1, "LParen")) {
      // A generic type application, such as `task(int)` or
      // `event(int)`. The type argument does not change emission,
      // since emitted code carries no static types, so this parses
      // the name and discards the argument list.
      this.advance(); // the type name
      this.advance(); // '('
      if (!this.check("RParen")) {
        this.parseType();
        while (this.check("Comma")) {
          this.advance();
          this.parseType();
        }
      }
      this.expect("RParen", "expected \")\" to close a generic type argument list");
      return { kind: "NamedType", name: token.text, pos };
    }
    if (this.check("Identifier")) {
      this.advance();
      // A qualified type name, such as `M.t`, joins module segments
      // with dots. The full dotted name is opaque to analysis unless
      // the module part resolves to a known symbol.
      let name = token.text;
      while (this.check("Dot") && this.checkAt(1, "Identifier")) {
        this.advance(); // '.'
        const segment = this.current();
        this.advance();
        name += "." + segment.text;
      }
      return { kind: "NamedType", name, pos };
    }
    this.fail(`expected a type, found "${token.text || token.kind}"`);
  }

  /**
   * Parses a function-typed parameter's signature, such as
   * `(X:t):u` or `()<transacts>:int`. This skips the nested
   * parameter list, effect markers, and return type. It returns an
   * opaque `FunctionType` node.
   */
  private parseFunctionTypeSignature(): FunctionType {
    const pos = this.posOf(this.current());
    this.expect("LParen", "expected \"(\" to start a function-typed parameter");
    let depth = 1;
    while (depth > 0) {
      const token = this.current();
      if (token.kind === "EOF") {
        this.fail("expected \")\" to close a function-typed parameter's signature");
      }
      if (token.kind === "LParen") {
        depth += 1;
      } else if (token.kind === "RParen") {
        depth -= 1;
      }
      this.advance();
    }
    while (this.check("Less")) {
      this.advance();
      this.expectIdentifierText();
      this.expect("Greater", "expected \">\" to close an effect attribute");
    }
    this.expect("Colon", "expected \":\" after a function-typed parameter's signature");
    this.parseType();
    return { kind: "FunctionType", pos };
  }

  // --- Function definitions ----------------------------------------------

  /**
   * Parses an optional `where` clause at the end of a parameter list,
   * such as `where t:type` or `where t1:type, t2:type`. This
   * constrains generic type parameters. The transpiler erases these
   * constraints; it parses and discards them, since it has no
   * runtime type-check for parametric code.
   */
  private parseWhereClause(): void {
    if (!(this.check("Identifier") && this.current().text === "where")) {
      return;
    }
    this.advance(); // 'where'
    for (;;) {
      this.expectIdentifierText(); // constrained type-parameter name
      this.expect("Colon", "expected \":\" in a where clause");
      this.parseType();
      if (this.check("Comma")) {
        this.advance();
        continue;
      }
      break;
    }
  }

  /**
   * Parses the parameter list of a parametric definition, such as
   * `(t:type, u:type)` in `Pair(t:type, u:type) := class { ... }`.
   * This returns only the parameter names. The transpiler erases the
   * types at emit time, since it has no runtime type-check for
   * parametric code.
   */
  private parseTypeParamNames(): string[] {
    this.expect("LParen", "expected \"(\" after a parametric definition's name");
    const names: string[] = [];
    if (!this.check("RParen")) {
      for (;;) {
        names.push(this.expectIdentifierText());
        this.expect("Colon", "expected \":\" after a type-parameter name");
        this.parseType();
        if (this.check("Comma")) {
          this.advance();
          continue;
        }
        break;
      }
    }
    this.parseWhereClause();
    this.expect("RParen", "expected \")\" to close a parametric definition's parameter list");
    return names;
  }

  private parseFunctionDefFrom(name: string, pos: Pos, attributes: string[] = []): FunctionDef {
    this.expect("LParen", "expected \"(\" after a function name");
    const params: Param[] = [];
    if (!this.check("RParen")) {
      for (;;) {
        if (this.check("Question")) {
          this.advance(); // '?' marks an optional parameter
        }
        let pname: string;
        let ptype: TypeExpr;
        if (this.check("Colon")) {
          // An unnamed parameter, such as `(:float)`. The transpiler
          // gives it a synthetic name, since the body never reads it.
          pname = this.fresh("unnamed");
          this.advance(); // Colon
          ptype = this.parseType();
        } else {
          if (this.looksLikeQualifierPrefix()) {
            // A qualifier prefix, such as `(local:)`, can disambiguate
            // a parameter name. It carries no run-time effect, so the
            // parser skips it here too.
            this.skipQualifierPrefix();
          }
          pname = this.expectIdentifierText();
          if (this.check("LParen")) {
            // A function-typed parameter, written with call syntax, such
            // as `F(X:t):u`. Skip the nested signature. The transpiler
            // treats the parameter as an opaque callable.
            ptype = this.parseFunctionTypeSignature();
          } else {
            this.expect("Colon", "expected \":\" after a parameter name");
            ptype = this.parseType();
          }
        }
        if (this.check("Equals")) {
          this.advance(); // default value has no run-time effect here
          this.parseRange();
        }
        params.push({ name: pname, type: ptype });
        if (this.check("Comma")) {
          this.advance();
          continue;
        }
        break;
      }
    }
    this.parseWhereClause();
    this.expect("RParen", "expected \")\" to close a parameter list");

    const effects: string[] = [];
    while (this.check("Less")) {
      this.advance();
      const effectName = this.expectIdentifierText();
      this.expect("Greater", "expected \">\" to close an effect attribute");
      effects.push(effectName);
    }

    let returnType: TypeExpr | null = null;
    if (this.check("Colon")) {
      this.advance();
      returnType = this.parseType();
    }

    let body: Expr | null = null;
    let isExternal = false;
    // A function body starts with "=". Verse also allows ":=" here;
    // both introduce the same kind of body. The special marker
    // `external {}` means the body has no Verse code; the emitter
    // must call an imported npm binding instead.
    if (this.check("Equals") || this.check("ColonEquals")) {
      this.advance();
      if (
        this.check("Identifier") &&
        this.current().text === "external" &&
        this.checkAt(1, "LBrace") &&
        this.checkAt(2, "RBrace")
      ) {
        this.advance(); // 'external'
        this.advance(); // '{'
        this.advance(); // '}'
        isExternal = true;
      } else {
        body = this.parseBlockBody();
      }
    }

    return {
      kind: "FunctionDef",
      name,
      params,
      returnType,
      effects,
      body,
      attributes,
      isExternal,
      pos,
    };
  }

  // --- Declaration shells: class, struct, enum, interface, module --------

  private parseClassDecl(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'class'
    // A class attribute, such as `<concrete>` or `<final>`, can sit
    // before the base-class list, for example `class<final>(Base):`.
    this.skipClassAttributes();
    let base: Expr | null = null;
    const interfaces: Expr[] = [];
    if (this.check("LParen")) {
      this.advance();
      base = this.parseStatement();
      while (this.check("Comma")) {
        this.advance();
        interfaces.push(this.parseStatement());
      }
      this.expect("RParen", "expected \")\" to close a base class list");
    }
    this.skipClassAttributes();
    const members = this.parseMemberBody();
    return { kind: "ClassDecl", base, interfaces, members, pos };
  }

  /**
   * Consumes attribute markers between a class header and its member
   * body, for example `<unique>` in `class<unique>{}`. The parser
   * accepts and discards these; they carry no run-time effect here.
   */
  private skipClassAttributes(): void {
    while (this.check("Less")) {
      this.advance();
      while (!this.check("Greater")) {
        this.advance();
      }
      this.advance();
    }
  }

  private parseStructDecl(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'struct'
    this.skipClassAttributes();
    const members = this.parseMemberBody();
    return { kind: "StructDecl", members, pos };
  }

  private parseInterfaceDecl(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'interface'
    this.skipClassAttributes();
    // An interface can list base interfaces in parens, for example
    // `interface<computes>(i1){}`. This parser does not model
    // interface inheritance yet, so it parses and discards the list;
    // `InterfaceDecl` does not carry a `base` field.
    if (this.check("LParen")) {
      this.advance();
      this.parseStatement();
      while (this.check("Comma")) {
        this.advance();
        this.parseStatement();
      }
      this.expect("RParen", "expected \")\" to close a base interface list");
    }
    const members = this.parseMemberBody();
    return { kind: "InterfaceDecl", members, pos };
  }

  /** Parses the shared class/struct/interface member body. */
  private parseMemberBody(): Expr[] {
    if (this.check("Newline") && this.nextNonNewlineIs("LBrace")) {
      // The brace form of a class/struct/interface body may place
      // the opening brace on its own line, for example:
      //   class
      //   {
      //       ...
      //   }
      // A newline before the brace is not a body on its own; skip
      // it so the brace check below finds the brace.
      this.skipNewlines();
    }
    if (this.check("Colon")) {
      this.advance();
      if (this.check("BlockStart")) {
        this.advance();
        const members: Expr[] = [];
        let expectedColumn: number | null = null;
        const columnStack: number[] = [];
        this.skipNewlines();
        for (;;) {
          if (this.check("BlockStart")) {
            this.advance();
            columnStack.push(expectedColumn ?? 0);
            expectedColumn = null;
            continue;
          }
          if (this.check("BlockEnd") && columnStack.length > 0) {
            this.advance();
            expectedColumn = columnStack.pop() ?? null;
            this.skipNewlines();
            continue;
          }
          if (this.check("BlockEnd")) {
            break;
          }
          const token = this.current();
          if (expectedColumn === null) {
            expectedColumn = token.column;
          } else if (token.column !== expectedColumn) {
            this.fail("inconsistent indentation inside a member body", token);
          }
          members.push(this.parseMember());
          // A line can hold several members, joined with ";". Consume
          // them here so the column check only applies to line starts.
          while (this.check("Semicolon")) {
            this.advance();
            this.skipNewlines();
            if (this.check("BlockEnd")) {
              break;
            }
            members.push(this.parseMember());
          }
          this.skipNewlines();
        }
        this.expect("BlockEnd", "expected the end of an indented member body");
        return members;
      }
      if (this.check("Newline")) {
        // A colon with no indented body, and no same-line member,
        // declares a class, struct, or interface with no members.
        return [];
      }
      return [this.parseMember()];
    }
    if (this.check("LBrace")) {
      this.advance();
      const members: Expr[] = [];
      if (!this.check("RBrace")) {
        members.push(this.parseMember());
        while (this.check("Comma")) {
          this.advance();
          members.push(this.parseMember());
        }
      }
      this.expect("RBrace", "expected \"}\" to close a member body");
      return members;
    }
    this.fail("expected \":\" or \"{\" to start a member body");
  }

  private parseMember(): Expr {
    const pos = this.posOf(this.current());
    if (this.checkKeyword("block")) {
      // A bare `block:` member runs its body for effect. It defines
      // no field and no method; the transpiler runs it once, at
      // class-body evaluation.
      return this.parseExplicitBlock();
    }
    let mutable = false;
    if (this.checkKeyword("var")) {
      this.advance();
      mutable = true;
    }
    const name = this.expectIdentifierText();
    const attributes: string[] = [];
    while (this.check("Less")) {
      this.advance();
      attributes.push(this.expectIdentifierText());
      this.skipAttributeArgs();
      this.expect("Greater", "expected \">\" to close a method attribute");
    }
    if (this.check("LParen")) {
      return this.parseFunctionDefFrom(name, pos, attributes);
    }
    this.expect("Colon", "expected \":\" after a field name");
    const type = this.parseType();
    let defaultValue: Expr | null = null;
    // A field's default value follows "=" or ":="; both introduce
    // the same kind of value, the same way a function body does.
    if (this.check("Equals") || this.check("ColonEquals")) {
      this.advance();
      defaultValue = this.parseRange();
    }
    const field: FieldDecl = { kind: "FieldDecl", name, type, default: defaultValue, mutable, pos };
    return field;
  }

  private parseEnumDecl(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'enum'
    const values: string[] = [];
    if (this.check("LBrace")) {
      this.advance();
      if (!this.check("RBrace")) {
        values.push(this.expectIdentifierText());
        while (this.check("Comma")) {
          this.advance();
          values.push(this.expectIdentifierText());
        }
      }
      this.expect("RBrace", "expected \"}\" to close an enum body");
    } else if (this.check("Colon")) {
      this.advance();
      if (this.check("BlockStart")) {
        this.advance();
        let expectedColumn: number | null = null;
        this.skipNewlines();
        while (!this.check("BlockEnd")) {
          const token = this.current();
          if (expectedColumn === null) {
            expectedColumn = token.column;
          } else if (token.column !== expectedColumn) {
            this.fail("inconsistent indentation inside an enum body", token);
          }
          values.push(this.expectIdentifierText());
          this.skipNewlines();
        }
        this.expect("BlockEnd", "expected the end of an indented enum body");
      } else {
        values.push(this.expectIdentifierText());
      }
    } else {
      this.fail("expected \":\" or \"{\" to start an enum body");
    }
    return { kind: "EnumDecl", values, pos };
  }

  private parseModuleDecl(): Expr {
    const pos = this.posOf(this.current());
    this.advance(); // 'module'
    this.expect("Colon", "expected \":\" after \"module\"");
    const members: Expr[] = [];
    if (this.check("BlockStart")) {
      this.advance();
      let expectedColumn: number | null = null;
      const columnStack: number[] = [];
      this.skipNewlines();
      for (;;) {
        if (this.check("BlockStart")) {
          this.advance();
          columnStack.push(expectedColumn ?? 0);
          expectedColumn = null;
          continue;
        }
        if (this.check("BlockEnd") && columnStack.length > 0) {
          this.advance();
          expectedColumn = columnStack.pop() ?? null;
          this.skipNewlines();
          continue;
        }
        if (this.check("BlockEnd")) {
          break;
        }
        const token = this.current();
        if (expectedColumn === null) {
          expectedColumn = token.column;
        } else if (token.column !== expectedColumn) {
          this.fail("inconsistent indentation inside a module body", token);
        }
        members.push(this.parseModuleMember());
        this.skipNewlines();
      }
      this.expect("BlockEnd", "expected the end of an indented module body");
    } else if (!this.check("Newline") && !this.check("EOF")) {
      // A module with no members has nothing after its colon, such as
      // `module:` at the end of a line with no indented body.
      members.push(this.parseModuleMember());
    }
    return { kind: "ModuleDecl", members, pos };
  }

  /** Parses one module member: a function definition or any statement. */
  private parseModuleMember(): Expr {
    if (this.check("Identifier") && this.looksLikeFunctionDef()) {
      const pos = this.posOf(this.current());
      const name = this.advance().text;
      const attributes = this.parseNameAttributes();
      return this.parseFunctionDefFrom(name, pos, attributes);
    }
    return this.parseStatement();
  }
}

/** Parses a full Verse program. */
export function parse(source: string): Program {
  const program = new Parser(source).parseProgram();
  stripHarnessMacros(program);
  return program;
}

/**
 * Names of test-harness macros that pick code for one VM target.
 * `bp_vm_only` and `verse_vm_todo` mark code for the blueprint VM,
 * or code known-broken here; this transpiler skips their bodies.
 * `verse_vm_only` marks code for the Verse VM; this transpiler
 * keeps it, since it targets Verse VM semantics.
 * `auto_qualify_todo` marks code that the corpus's identifier
 * qualifier tool cannot rewrite; this transpiler does not run that
 * tool, so it keeps the wrapped code as-is.
 */
const HARNESS_SKIP_NAMES = new Set(["bp_vm_only", "verse_vm_todo"]);
const HARNESS_INLINE_NAMES = new Set(["verse_vm_only", "auto_qualify_todo"]);

/**
 * Removes or inlines a test-harness macro call written as a bare
 * name followed by a brace block, for example `bp_vm_only { ... }`.
 * This shape parses as two adjacent statements: an `Identifier`,
 * then a `Block`. This rewrites each matching pair in `list`.
 */
function rewriteHarnessMacroList(list: Expr[]): Expr[] {
  const result: Expr[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i]!;
    const next = list[i + 1];
    if (
      item.kind === "Identifier" &&
      next !== undefined &&
      next.kind === "Block" &&
      (HARNESS_SKIP_NAMES.has(item.name) || HARNESS_INLINE_NAMES.has(item.name))
    ) {
      if (HARNESS_INLINE_NAMES.has(item.name)) {
        result.push(...next.body);
      }
      // `HARNESS_SKIP_NAMES`: drop both the name and its block. The
      // surrounding file stands on its remaining statements.
      i += 1; // also consume the block
      continue;
    }
    // Same-line form, `bp_vm_only { Expr }`, parses as a call with
    // one argument instead of a name followed by a block.
    if (
      item.kind === "CallExpr" &&
      item.callee.kind === "Identifier" &&
      item.args.length === 1 &&
      (HARNESS_SKIP_NAMES.has(item.callee.name) || HARNESS_INLINE_NAMES.has(item.callee.name))
    ) {
      if (HARNESS_INLINE_NAMES.has(item.callee.name)) {
        result.push((item.args[0] as Arg).value);
      }
      continue;
    }
    // Same-line brace form with no space, `name{ Field := Value }`,
    // parses as an archetype instantiation instead of a call, since
    // its body looks like `Field := Value` pairs. Rebuild each field
    // as a `DefinitionExpr`, so the wrapped statements keep their
    // meaning.
    if (
      item.kind === "ArchetypeExpr" &&
      item.type.kind === "Identifier" &&
      (HARNESS_SKIP_NAMES.has(item.type.name) || HARNESS_INLINE_NAMES.has(item.type.name))
    ) {
      if (HARNESS_INLINE_NAMES.has(item.type.name)) {
        for (const field of item.fields) {
          result.push({
            kind: "DefinitionExpr",
            name: field.name,
            type: null,
            value: field.value,
            pos: item.pos,
          });
        }
      }
      continue;
    }
    result.push(item);
  }
  return result;
}

/**
 * Walks the whole program tree and rewrites every statement list
 * (the program body, and every block body) for test-harness macros.
 * This mutates the tree in place.
 */
function stripHarnessMacros(program: Program): void {
  const seen = new Set<object>();
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== "object") return;
    if (seen.has(node as object)) return;
    seen.add(node as object);
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (key === "pos") continue;
      visit(record[key]);
    }
    if (record.kind === "Block" && Array.isArray(record.body)) {
      record.body = rewriteHarnessMacroList(record.body as Expr[]);
    }
  };
  visit(program);
  program.body = rewriteHarnessMacroList(program.body);
}

/** Parses one Verse expression. Fails if input remains after the expression. */
export function parseExpression(source: string): Expr {
  return new Parser(source).parseExpressionEntry();
}

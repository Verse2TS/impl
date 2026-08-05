// The semantic analyzer.
//
// The analyzer walks the AST once. It builds a scope chain, resolves
// identifiers, and checks the rules in `docs/PROCESS.md` milestone
// M3: scoping, effect signatures, failure contexts, and mutability.
// See the test files under `test/analysis/` for the exact rulings.

import type {
  Arg,
  Block,
  Expr,
  ForExpr,
  FunctionDef,
  IfExpr,
  MapEntry,
  Param,
  Pos,
  Program,
  TypeExpr,
} from "../parser/index.ts";
import { parse } from "../parser/index.ts";
import { Scope } from "./scope.ts";
import type { AnalysisResult, Diagnostic } from "./types.ts";

/** Comparison operators. A comparison is a fallible expression. */
const COMPARISON_OPS = new Set(["=", "<>", "<", "<=", ">", ">="]);

/** The effect names the language defines. Any other name is unknown. */
const KNOWN_EFFECTS = new Set([
  "computes",
  "reads",
  "writes",
  "allocates",
  "transacts",
  "decides",
  "suspends",
  "converges",
  "predicts",
  "no_rollback",
]);

/**
 * Named types that cross the JS boundary with no conversion. An
 * external function may use these as scalar leaves, on their own,
 * inside `?`, `[]`, or a map type.
 */
const MARSHALABLE_NAMED_TYPES = new Set(["int", "float", "logic", "string", "void", "any"]);

/**
 * True when a type can cross the external-function JS boundary.
 * Marshalable types are: `int`, `float`, `logic`, `string`, `void`,
 * `any`, `?t` where `t` is marshalable, `[]t` where `t` is
 * marshalable, and `[k]v` where both `k` and `v` are marshalable.
 * A tuple type is not supported, since the runtime has no
 * marshaling rule for it yet.
 */
function isMarshalableType(type: TypeExpr): boolean {
  switch (type.kind) {
    case "NamedType":
      return MARSHALABLE_NAMED_TYPES.has(type.name);
    case "OptionType":
      return isMarshalableType(type.element);
    case "ArrayType":
      return isMarshalableType(type.element);
    case "MapType":
      return isMarshalableType(type.key) && isMarshalableType(type.value);
    case "TupleType":
    case "FunctionType":
      return false;
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

/** Runtime builtin functions with the `<suspends>` effect. Chapter 14. */
const BUILTIN_SUSPENDS_FUNCTIONS = new Set(["Sleep", "NextTick"]);
/** Names of runtime builtins that need no user definition. */
const BUILTIN_PLAIN_FUNCTIONS = new Set(["Err"]);

/** Builds a lookup key for one source position. */
function posKey(pos: Pos): string {
  return `${pos.line}:${pos.column}`;
}

class Analyzer {
  readonly diagnostics: Diagnostic[] = [];
  /** Maps a use position key to the position of its definition. */
  private readonly resolutions = new Map<string, Pos>();

  report(code: string, message: string, pos: Pos): void {
    this.diagnostics.push({ code, message, line: pos.line, column: pos.column });
  }

  /** Declares one name in a scope. Reports a duplicate-definition diagnostic on collision. */
  declare(
    scope: Scope,
    name: string,
    pos: Pos,
    mutable: boolean,
    isFunction = false,
    decides = false,
    structFields?: { name: string; hasDefault: boolean }[],
    enumMembers?: Set<string>,
    classFields?: { name: string; hasDefault: boolean; mutable: boolean }[],
    classMethods?: Map<string, { decides: boolean }>,
    isClass = false,
    isInterface = false,
    suspends = false,
    isParametric = false
  ): void {
    if (scope.hasOwn(name)) {
      this.report("duplicate-definition", `"${name}" is already defined in this scope.`, pos);
      return;
    }
    scope.define(name, {
      pos,
      mutable,
      isFunction,
      decides,
      structFields,
      enumMembers,
      classFields,
      classMethods,
      isClass,
      isInterface,
      suspends,
      isParametric,
    });
  }

  /**
   * Counts how many enclosing suspends contexts hold the walk: a
   * `<suspends>` function body, or an arm of `sync`, `race`, `rush`,
   * `branch`, or `spawn`. A call to a `<suspends>` function is legal
   * only when this count is above zero.
   */
  private suspendsDepth = 0;

  /**
   * Counts how many enclosing loop or for bodies hold the walk.
   * `rush` and `branch` may not appear directly inside one.
   */
  private iterationDepth = 0;

  /** Analyzes a whole program. */
  analyzeProgram(program: Program): void {
    const global = new Scope(null);

    // Gather the raw shape of every class and interface first, so
    // inherited fields and methods resolve regardless of the order
    // in which classes appear in the source.
    const rawClasses = new Map<
      string,
      { isInterface: boolean; baseName: string | null; fields: Extract<Expr, { kind: "FieldDecl" }>[]; methods: FunctionDef[] }
    >();
    for (const item of program.body) {
      if (item.kind !== "DefinitionExpr") continue;
      if (item.value.kind === "ClassDecl" || item.value.kind === "InterfaceDecl") {
        const decl = item.value;
        const baseExpr = decl.kind === "ClassDecl" ? decl.base : null;
        const baseName = baseExpr !== null && baseExpr.kind === "Identifier" ? baseExpr.name : null;
        const fields = decl.members.filter(
          (m): m is Extract<Expr, { kind: "FieldDecl" }> => m.kind === "FieldDecl"
        );
        const methods = decl.members.filter((m): m is FunctionDef => m.kind === "FunctionDef");
        rawClasses.set(item.name, { isInterface: decl.kind === "InterfaceDecl", baseName, fields, methods });
      }
    }

    const mergedCache = new Map<
      string,
      { fields: { name: string; hasDefault: boolean; mutable: boolean }[]; methods: Map<string, { decides: boolean }> }
    >();
    const mergedInfo = (
      name: string
    ): { fields: { name: string; hasDefault: boolean; mutable: boolean }[]; methods: Map<string, { decides: boolean }> } => {
      const cached = mergedCache.get(name);
      if (cached !== undefined) return cached;
      const raw = rawClasses.get(name);
      if (raw === undefined) {
        const empty = { fields: [], methods: new Map<string, { decides: boolean }>() };
        return empty;
      }
      let fields: { name: string; hasDefault: boolean; mutable: boolean }[] = [];
      let methods = new Map<string, { decides: boolean }>();
      if (raw.baseName !== null) {
        const baseInfo = mergedInfo(raw.baseName);
        fields = [...baseInfo.fields];
        methods = new Map(baseInfo.methods);
      }
      for (const f of raw.fields) fields.push({ name: f.name, hasDefault: f.default !== null, mutable: f.mutable });
      for (const m of raw.methods) methods.set(m.name, { decides: m.effects.includes("decides") });
      const result = { fields, methods };
      mergedCache.set(name, result);
      return result;
    };

    // First pass: pre-declare every top-level name. Top-level
    // definitions see each other regardless of declaration order.
    for (const item of program.body) {
      if (item.kind === "FunctionDef") {
        this.declare(
          global,
          item.name,
          item.pos,
          false,
          true,
          item.effects.includes("decides"),
          undefined,
          undefined,
          undefined,
          undefined,
          false,
          false,
          item.effects.includes("suspends")
        );
        this.checkEffects(item);
        this.checkExternal(item);
      } else if (item.kind === "DefinitionExpr") {
        if (item.value.kind === "StructDecl") {
          const structFields = item.value.members
            .filter((m): m is Extract<Expr, { kind: "FieldDecl" }> => m.kind === "FieldDecl")
            .map((f) => ({ name: f.name, hasDefault: f.default !== null }));
          this.declare(
            global,
            item.name,
            item.pos,
            false,
            false,
            false,
            structFields,
            undefined,
            undefined,
            undefined,
            false,
            false,
            false,
            (item.typeParams?.length ?? 0) > 0
          );
        } else if (item.value.kind === "EnumDecl") {
          const enumMembers = new Set(item.value.values);
          this.declare(global, item.name, item.pos, false, false, false, undefined, enumMembers);
        } else if (item.value.kind === "ClassDecl" || item.value.kind === "InterfaceDecl") {
          const info = mergedInfo(item.name);
          const structFields = info.fields.map((f) => ({ name: f.name, hasDefault: f.hasDefault }));
          this.declare(
            global,
            item.name,
            item.pos,
            false,
            false,
            false,
            structFields,
            undefined,
            info.fields,
            info.methods,
            item.value.kind === "ClassDecl",
            item.value.kind === "InterfaceDecl",
            false,
            (item.typeParams?.length ?? 0) > 0
          );
        } else {
          this.declare(global, item.name, item.pos, false);
        }
      } else if (item.kind === "VarDeclExpr") {
        this.declare(global, item.name, item.pos, true);
      }
    }

    // Second pass: walk each top-level item's own content.
    for (const item of program.body) {
      if (item.kind === "FunctionDef") {
        this.analyzeFunctionDef(item, global);
      } else if (item.kind === "DefinitionExpr" && item.value.kind === "ClassDecl") {
        this.analyzeClassBody(item.name, item.value, global);
      } else if (item.kind === "DefinitionExpr" && item.value.kind === "InterfaceDecl") {
        for (const member of item.value.members) {
          if (member.kind === "FunctionDef") this.checkEffects(member);
        }
      } else if (item.kind === "DefinitionExpr" || item.kind === "VarDeclExpr") {
        this.walk(item.value, global, false);
        if (item.kind === "DefinitionExpr") {
          this.propagateInstanceType(item.name, item.value, global);
        }
      } else {
        // A bare top-level statement is not bound to a name, so its
        // failure has no consequence beyond that statement. Treat
        // top level as a failure context for these statements, to
        // match the emitted program's contract: `main` gives the
        // last statement's value, or `undefined` when it fails.
        this.walk(item, global, true);
      }
    }
  }

  /**
   * Analyzes the body of a class: its field defaults and its
   * methods. Each method sees every field, every sibling method,
   * and `Self`, all bound in one shared class scope.
   */
  analyzeClassBody(className: string, decl: Extract<Expr, { kind: "ClassDecl" }>, outer: Scope): void {
    const sym = outer.lookup(className);
    const classScope = new Scope(outer);
    this.declare(classScope, "Self", decl.pos, false);
    for (const f of sym?.classFields ?? []) {
      this.declare(classScope, f.name, decl.pos, f.mutable);
    }
    for (const [methodName, methodInfo] of sym?.classMethods ?? new Map()) {
      this.declare(classScope, methodName, decl.pos, false, true, methodInfo.decides);
    }
    if (decl.base !== null) this.walk(decl.base, outer, false);
    for (const iface of decl.interfaces) this.walk(iface, outer, false);
    for (const member of decl.members) {
      if (member.kind === "FunctionDef") {
        this.checkEffects(member);
        this.analyzeFunctionDef(member, classScope);
      } else if (member.kind === "FieldDecl") {
        if (member.default !== null) this.walk(member.default, classScope, false);
      } else if (member.kind === "Block") {
        // A bare `block:` member runs at construction time. Give it
        // its own scope so a local it defines does not leak to
        // sibling blocks or methods.
        this.walk(member, new Scope(classScope), false);
      }
    }
  }

  /**
   * Records the class type of a plain variable definition, when its
   * value is an archetype of a known class. This lets later method
   * calls on the variable resolve `<decides>` methods correctly.
   */
  propagateInstanceType(name: string, value: Expr, scope: Scope): void {
    let className: string | null = null;
    if (value.kind === "ArchetypeExpr" && value.type.kind === "Identifier") {
      const typeSymbol = scope.lookup(value.type.name);
      if (typeSymbol !== null && typeSymbol.isClass) className = value.type.name;
    } else if (value.kind === "Identifier") {
      const valueSymbol = scope.lookup(value.name);
      if (valueSymbol !== null && valueSymbol.instanceOfClass !== undefined) {
        className = valueSymbol.instanceOfClass;
      }
    }
    if (className === null) return;
    const sym = scope.lookup(name);
    if (sym !== null) sym.instanceOfClass = className;
  }

  /** Checks that every effect name on a function is a known effect. */
  checkEffects(fn: FunctionDef): void {
    for (const effect of fn.effects) {
      if (!KNOWN_EFFECTS.has(effect)) {
        this.report("unknown-effect", `"${effect}" is not a known effect.`, fn.pos);
      }
    }
  }

  /**
   * Checks the rules for an external function declaration: it must
   * carry `<decides>` and an `@npm` attribute together, and every
   * parameter and return type must be marshalable across the JS
   * boundary.
   */
  checkExternal(fn: FunctionDef): void {
    if (fn.isExternal) {
      if (!fn.effects.includes("decides")) {
        this.report(
          "external-requires-decides",
          "An external function must have the <decides> effect.",
          fn.pos
        );
      }
      if (fn.npmImport === undefined) {
        this.report(
          "external-requires-npm",
          "An external function must have an @npm attribute.",
          fn.pos
        );
      }
    } else if (fn.npmImport !== undefined) {
      this.report(
        "npm-requires-external",
        "An @npm attribute requires an \"external {}\" body.",
        fn.pos
      );
    }
    if (!fn.isExternal) return;
    for (const param of fn.params as Param[]) {
      if (!isMarshalableType(param.type)) {
        this.report(
          "external-unsupported-type",
          `The type of parameter "${param.name}" cannot cross the JS boundary.`,
          fn.pos
        );
      }
    }
    if (fn.returnType !== null && !isMarshalableType(fn.returnType)) {
      this.report(
        "external-unsupported-type",
        "The return type cannot cross the JS boundary.",
        fn.pos
      );
    }
  }

  /** Analyzes one function definition: its parameters and its body. */
  analyzeFunctionDef(fn: FunctionDef, outer: Scope): void {
    const scope = new Scope(outer);
    for (const param of fn.params as Param[]) {
      this.declare(scope, param.name, fn.pos, false);
      if (param.type.kind === "NamedType") {
        const typeSymbol = outer.lookup(param.type.name);
        if (typeSymbol !== null && typeSymbol.isClass) {
          const sym = scope.lookup(param.name);
          if (sym !== null) sym.instanceOfClass = param.type.name;
        }
      }
    }
    if (fn.body === null) return;
    const decides = fn.effects.includes("decides");
    const stmts = fn.body.kind === "Block" ? fn.body.body : [fn.body];
    if (fn.effects.includes("suspends")) {
      this.suspendsDepth += 1;
      this.walkStatements(stmts, scope, decides);
      this.suspendsDepth -= 1;
    } else {
      this.walkStatements(stmts, scope, decides);
    }
  }

  /**
   * Walks a list of statements in one block scope. Each definition
   * becomes visible to the statements that follow it, and only to
   * them: this is the block-scope, define-before-use rule.
   */
  walkStatements(stmts: Expr[], scope: Scope, failureCtx: boolean): void {
    for (const stmt of stmts) {
      this.walk(stmt, scope, failureCtx);
    }
  }

  /** Walks one branch of an `if`, a `for` body, or a loop body, in a fresh child scope. */
  walkBranch(branch: Expr, outer: Scope, failureCtx: boolean): void {
    const scope = new Scope(outer);
    const stmts = branch.kind === "Block" ? (branch as Block).body : [branch];
    this.walkStatements(stmts, scope, failureCtx);
  }

  /** Resolves an identifier reference against a scope and records the result. */
  resolveIdentifier(name: string, pos: Pos, scope: Scope): ReturnType<Scope["lookup"]> {
    const found = scope.lookup(name);
    if (found === null) {
      this.report("undefined-identifier", `"${name}" is not defined.`, pos);
      return null;
    }
    this.resolutions.set(posKey(pos), found.pos);
    return found;
  }

  /** Reports unhandled-failure when a fallible expression escapes its context. */
  requireFailureContext(failureCtx: boolean, pos: Pos): void {
    if (!failureCtx) {
      this.report("unhandled-failure", "A fallible expression must be in a failure context.", pos);
    }
  }

  /**
   * Resolves the method a member call targets, when the call
   * target's class type is known. Walks the member expression as a
   * side effect, so callers do not need to walk it separately.
   */
  methodSymbol(expr: Extract<Expr, { kind: "MemberExpr" }>, scope: Scope): ReturnType<Scope["lookup"]> {
    this.walk(expr, scope, false);
    if (expr.target.kind !== "Identifier") return null;
    const targetSymbol = scope.lookup(expr.target.name);
    if (targetSymbol === null) return null;
    const className = targetSymbol.instanceOfClass ?? (targetSymbol.isClass ? expr.target.name : undefined);
    if (className === undefined) return null;
    const classSymbol = scope.lookup(className);
    const methodInfo = classSymbol?.classMethods?.get(expr.name);
    if (methodInfo === undefined) return null;
    return { pos: expr.pos, mutable: false, isFunction: true, decides: methodInfo.decides };
  }

  /** Walks one expression. `failureCtx` is true when the expression sits in a failure context. */
  walk(expr: Expr, scope: Scope, failureCtx: boolean): void {
    switch (expr.kind) {
      case "IntLiteral":
      case "FloatLiteral":
      case "CharLiteral":
      case "LogicLiteral":
      case "PathLiteral":
      case "BreakExpr":
        return;

      case "StringLiteral":
        for (const part of expr.parts) {
          if (typeof part !== "string") this.walk(part, scope, false);
        }
        return;

      case "Identifier":
        this.resolveIdentifier(expr.name, expr.pos, scope);
        return;

      case "ArrayLiteral":
        // An array literal's elements share the literal's own
        // failure context. This lets a fallible element, such as a
        // <decides> call, sit inside an `or`-guarded array literal.
        for (const element of expr.elements) this.walk(element, scope, failureCtx);
        return;

      case "MapLiteral":
        for (const entry of expr.entries as MapEntry[]) {
          this.walk(entry.key, scope, false);
          this.walk(entry.value, scope, false);
        }
        return;

      case "OptionLiteral":
        // `option{}` is a failure context (chapter 08).
        if (expr.value !== null) this.walk(expr.value, scope, true);
        return;

      case "LogicCoerceExpr":
        // `logic{expr}` converts a <decides> expression to true or
        // false. Its body is always a failure context (chapter 02).
        this.walk(expr.value, scope, true);
        return;

      case "TupleExpr":
        for (const element of expr.elements) this.walk(element, scope, false);
        return;

      case "UnaryExpr":
        // `not`, in condition position, keeps the failure context for its operand.
        this.walk(expr.operand, scope, expr.op === "not" ? failureCtx : false);
        return;

      case "PostfixExpr":
        if (expr.op === "?") this.requireFailureContext(failureCtx, expr.pos);
        // A chained query, for example `Opt??`, needs its own operand
        // to share this postfix's failure context.
        this.walk(expr.operand, scope, failureCtx);
        return;

      case "BinaryExpr":
        if (expr.op === "and" || expr.op === "or") {
          // `and` and `or` are failure combinators: each operand
          // gets its own failure context, regardless of the ambient
          // context. This matches `if`'s condition clause.
          this.walk(expr.left, scope, true);
          this.walk(expr.right, scope, true);
        } else if (COMPARISON_OPS.has(expr.op)) {
          this.requireFailureContext(failureCtx, expr.pos);
          // A comparison's operands may themselves be fallible (for
          // example an index expression). They share the comparison's
          // own failure context.
          this.walk(expr.left, scope, failureCtx);
          this.walk(expr.right, scope, failureCtx);
        } else {
          this.walk(expr.left, scope, false);
          this.walk(expr.right, scope, false);
        }
        return;

      case "RangeExpr":
        this.walk(expr.from, scope, false);
        this.walk(expr.to, scope, false);
        return;

      case "CallExpr": {
        if (
          expr.callee.kind === "Identifier" &&
          (expr.callee.name === "assert_valid" ||
            expr.callee.name === "assert_runtime_error" ||
            expr.callee.name === "assert_roundtrip") &&
          (expr.args as Arg[]).length > 0
        ) {
          // A test-harness macro. Its last argument is the body to
          // check; earlier arguments are option flags this analyzer
          // does not evaluate. The body is always a failure context.
          const args = expr.args as Arg[];
          for (let i = 0; i < args.length - 1; i += 1) this.walk(args[i]!.value, scope, false);
          const bodyScope = new Scope(scope);
          this.walk(args[args.length - 1]!.value, bodyScope, true);
          return;
        }
        let calleeSymbol: ReturnType<Scope["lookup"]> = null;
        if (expr.callee.kind === "Identifier" && BUILTIN_SUSPENDS_FUNCTIONS.has(expr.callee.name)) {
          // `Sleep` and `NextTick` are runtime builtins, not
          // user-defined functions. Both carry the `<suspends>`
          // effect, so a call still needs a suspends context.
          if (this.suspendsDepth === 0) {
            this.report(
              "suspends-requires-context",
              "A <suspends> call requires a suspends context.",
              expr.pos
            );
          }
          for (const arg of expr.args as Arg[]) this.walk(arg.value, scope, false);
          return;
        }
        if (expr.callee.kind === "Identifier" && BUILTIN_PLAIN_FUNCTIONS.has(expr.callee.name)) {
          for (const arg of expr.args as Arg[]) this.walk(arg.value, scope, false);
          return;
        }
        if (expr.callee.kind === "Identifier") {
          calleeSymbol = this.resolveIdentifier(expr.callee.name, expr.callee.pos, scope);
        } else if (expr.callee.kind === "MemberExpr") {
          calleeSymbol = this.methodSymbol(expr.callee, scope);
        } else {
          // The callee is itself a call, for example the chained
          // index `X[i](j)`. It shares this call's own failure
          // context: both stages can fail together.
          this.walk(expr.callee, scope, failureCtx);
        }
        for (const arg of expr.args as Arg[]) {
          // A parametric definition's call arguments are types, not
          // values, for example `Pair(int, string)`. The analyzer
          // skips identifier checks on these; type names live in a
          // separate namespace it does not track.
          if (calleeSymbol !== null && calleeSymbol.isParametric) continue;
          // An argument shares the call's own failure context: a
          // fallible argument, such as an index expression, makes
          // the whole call fail when the argument fails.
          this.walk(arg.value, scope, failureCtx);
        }
        if (calleeSymbol !== null && calleeSymbol.isFunction) {
          if (expr.bracket && !calleeSymbol.decides) {
            this.report(
              "brackets-require-decides",
              "A [] call requires a <decides> function.",
              expr.pos
            );
          } else if (!expr.bracket && calleeSymbol.decides) {
            this.report(
              "decides-requires-brackets",
              "A <decides> function requires a [] call.",
              expr.pos
            );
          }
        }
        // Every bracket call is fallible: it is an index, or a
        // <decides> call, and both can fail.
        if (expr.bracket) this.requireFailureContext(failureCtx, expr.pos);
        if (calleeSymbol !== null && calleeSymbol.isFunction && calleeSymbol.suspends) {
          if (this.suspendsDepth === 0) {
            this.report(
              "suspends-requires-context",
              "A <suspends> call requires a suspends context.",
              expr.pos
            );
          }
        }
        if (
          expr.callee.kind === "MemberExpr" &&
          expr.callee.name === "Await" &&
          this.suspendsDepth === 0
        ) {
          // `task(t).Await()` suspends the caller, so it needs a
          // suspends context too.
          this.report(
            "suspends-requires-context",
            "A <suspends> call requires a suspends context.",
            expr.pos
          );
        }
        return;
      }

      case "MemberExpr":
        // The target shares this member access's own failure
        // context, so a chained fallible target, for example
        // `X[i].field`, stays covered by an outer failure context.
        this.walk(expr.target, scope, failureCtx);
        if (expr.target.kind === "Identifier") {
          const symbol = scope.lookup(expr.target.name);
          if (symbol !== null && symbol.enumMembers !== undefined && !symbol.enumMembers.has(expr.name)) {
            this.report(
              "unknown-enum-member",
              `"${expr.name}" is not a member of enum "${expr.target.name}".`,
              expr.pos
            );
          }
        }
        return;

      case "ArchetypeExpr": {
        this.walk(expr.type, scope, false);
        // A field's value shares the archetype instantiation's own
        // failure context, so a fallible value, such as a `for` body
        // that can fail per element, escapes to the caller.
        for (const field of expr.fields) this.walk(field.value, scope, failureCtx);
        if (expr.type.kind === "Identifier") {
          const symbol = scope.lookup(expr.type.name);
          if (symbol !== null && symbol.structFields !== undefined) {
            const knownNames = new Set(symbol.structFields.map((f) => f.name));
            const providedNames = new Set<string>();
            for (const field of expr.fields) {
              providedNames.add(field.name);
              if (!knownNames.has(field.name)) {
                this.report(
                  "unknown-archetype-field",
                  `"${field.name}" is not a field of "${expr.type.name}".`,
                  expr.pos
                );
              }
            }
            for (const structField of symbol.structFields) {
              if (!structField.hasDefault && !providedNames.has(structField.name)) {
                this.report(
                  "missing-required-field",
                  `"${structField.name}" has no default and must be given here.`,
                  expr.pos
                );
              }
            }
          }
        }
        return;
      }

      case "DefinitionExpr":
        this.walk(expr.value, scope, failureCtx);
        this.declare(scope, expr.name, expr.pos, false);
        return;

      case "VarDeclExpr":
        this.walk(expr.value, scope, failureCtx);
        this.declare(scope, expr.name, expr.pos, true);
        return;

      case "SetExpr": {
        if (expr.target.kind === "Identifier") {
          const symbol = this.resolveIdentifier(expr.target.name, expr.target.pos, scope);
          if (symbol !== null && !symbol.mutable) {
            this.report(
              "immutable-assignment",
              `"${expr.target.name}" is not "var" and cannot be the target of "set".`,
              expr.pos
            );
          }
        } else if (expr.target.kind === "MemberExpr" && expr.target.target.kind === "Identifier") {
          const fieldName = expr.target.name;
          const ownerSymbol = scope.lookup(expr.target.target.name);
          this.walk(expr.target.target, scope, false);
          const className = ownerSymbol?.instanceOfClass;
          if (className !== undefined) {
            const classSymbol = scope.lookup(className);
            const field = classSymbol?.classFields?.find((f) => f.name === fieldName);
            if (field !== undefined && !field.mutable) {
              this.report(
                "immutable-assignment",
                `"${fieldName}" is not "var" and cannot be the target of "set".`,
                expr.pos
              );
            }
          }
        } else {
          this.walk(expr.target, scope, failureCtx);
        }
        this.walk(expr.value, scope, false);
        return;
      }

      case "FunctionDef":
        this.declare(scope, expr.name, expr.pos, false, true, expr.effects.includes("decides"));
        this.checkEffects(expr);
        this.analyzeFunctionDef(expr, scope);
        return;

      case "Block":
        this.walkBranch(expr, scope, failureCtx);
        return;

      case "IfExpr":
        this.walkIf(expr, scope, failureCtx);
        return;

      case "ForExpr":
        this.walkFor(expr, scope, failureCtx);
        return;

      case "LoopExpr":
        this.checkNoRushOrBranchDirectly(expr.body);
        this.walkBranch(expr.body, scope, false);
        return;

      case "ReturnExpr":
        // `return`'s value shares the ambient failure context: inside
        // a `<decides>` body, a failing `return(EXPR)` fails the
        // whole function, matching every other clause in the chain.
        if (expr.value !== null) this.walk(expr.value, scope, failureCtx);
        return;

      case "DeferExpr":
        this.walk(expr.body, scope, false);
        return;

      case "ClassDecl":
        if (expr.base !== null) this.walk(expr.base, scope, false);
        for (const iface of expr.interfaces) this.walk(iface, scope, false);
        for (const member of expr.members) this.walk(member, scope, false);
        return;

      case "StructDecl":
      case "InterfaceDecl":
      case "ModuleDecl":
        for (const member of expr.members) this.walk(member, scope, false);
        return;

      case "EnumDecl":
        return;

      case "FieldDecl":
        if (expr.default !== null) this.walk(expr.default, scope, false);
        return;

      case "AssertExpr":
        this.walkAssert(expr, scope);
        return;

      case "SyncExpr":
        this.walkConcurrencyArms(expr.arms, scope);
        return;

      case "RaceExpr":
        this.walkConcurrencyArms(expr.arms, scope);
        return;

      case "RushExpr":
        this.walkConcurrencyArms(expr.arms, scope);
        return;

      case "BranchExpr":
        this.walkConcurrencyArms(expr.arms, scope);
        return;

      case "SpawnExpr":
        this.suspendsDepth += 1;
        this.walkBranch(expr.body, scope, false);
        this.suspendsDepth -= 1;
        return;

      case "TypeValueExpr":
        // A type expression used as a value, for example `[]int` as
        // a type argument. It names no identifier, so there is
        // nothing to walk.
        return;

      default: {
        // Exhaustiveness guard: every AST node kind has a case above.
        const unreachable: never = expr;
        return unreachable;
      }
    }
  }

  /** Analyzes an `if` expression. The condition is always a failure context. */
  walkIf(expr: IfExpr, scope: Scope, failureCtx: boolean): void {
    const condScope = new Scope(scope);
    if (expr.cond.kind === "Block") {
      // A multi-clause condition (`if (A, B, C)`). Walk the clauses
      // directly in `condScope`, not in a nested child scope, so a
      // name bound by an earlier clause stays visible to the `then`
      // branch, which reuses `condScope`.
      this.walkStatements(expr.cond.body, condScope, true);
    } else {
      this.walk(expr.cond, condScope, true);
    }
    // The `then` branch sees any name the condition bound (the
    // `if (V := F[])` pattern); the `else` branch does not, because
    // the condition did not succeed on that path. Both branches
    // share this `if`'s own ambient failure context: inside a
    // `<decides>` body or another failure context, a failing
    // statement in either branch still aborts the whole transaction.
    this.walkBranch(expr.then, condScope, failureCtx);
    if (expr.else !== null) this.walkBranch(expr.else, scope, failureCtx);
  }

  /** Analyzes a `for` expression. The generator and the filters are failure contexts. */
  walkFor(expr: ForExpr, scope: Scope, failureCtx: boolean): void {
    const forScope = new Scope(scope);
    this.walk(expr.source, forScope, true);
    if (expr.keyBinder !== null) {
      this.declare(forScope, expr.keyBinder, expr.pos, false);
    }
    if (expr.binder !== null) {
      this.declare(forScope, expr.binder, expr.pos, false);
    }
    for (const filter of expr.filters) this.walk(filter, forScope, true);
    this.checkNoRushOrBranchDirectly(expr.body);
    // The body is a failure context only when the `for` itself sits
    // in one, for example inside a `<decides>` function body. A
    // plain `for` used as a statement does not make its own body
    // fallible.
    this.walkBranch(expr.body, forScope, failureCtx);
  }

  /**
   * Reports a diagnostic when `rush` or `branch` sits directly in a
   * loop or for body. Chapter 14 bans this, since it could create an
   * unbounded number of tasks. Wrap the expression in a function
   * instead.
   */
  checkNoRushOrBranchDirectly(body: Expr): void {
    const stmts = body.kind === "Block" ? body.body : [body];
    for (const stmt of stmts) {
      if (stmt.kind === "RushExpr" || stmt.kind === "BranchExpr") {
        this.report(
          "concurrency-in-iteration",
          `"${stmt.kind === "RushExpr" ? "rush" : "branch"}" cannot be used directly in a loop or for body.`,
          stmt.pos
        );
      }
    }
  }

  /**
   * Walks the arms of a `sync`, `race`, `rush`, or `branch`
   * expression. Each arm runs in a fresh scope and in a suspends
   * context, since every arm suspends until it finishes.
   */
  walkConcurrencyArms(arms: Expr[], outer: Scope): void {
    this.suspendsDepth += 1;
    for (const arm of arms) {
      this.walkBranch(arm, outer, false);
    }
    this.suspendsDepth -= 1;
  }

  /** Analyzes an `assert{...}` check. Its body is always a failure context. */
  walkAssert(expr: Extract<Expr, { kind: "AssertExpr" }>, outer: Scope): void {
    const assertScope = new Scope(outer);
    this.walk(expr.body, assertScope, true);
  }

  toResult(): AnalysisResult {
    const resolutions = this.resolutions;
    return {
      diagnostics: this.diagnostics,
      resolve(line: number, column: number): Pos | null {
        const found = resolutions.get(`${line}:${column}`);
        return found ?? null;
      },
    };
  }
}

/** Parses and analyzes one Verse source file. Never throws for semantic errors. */
export function analyze(source: string): AnalysisResult {
  const program = parse(source);
  const analyzer = new Analyzer();
  analyzer.analyzeProgram(program);
  return analyzer.toResult();
}

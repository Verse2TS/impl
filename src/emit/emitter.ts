// The TypeScript code emitter.
//
// This module walks a checked Verse AST and writes a TypeScript
// module. The module imports the runtime and models Verse failure
// with `Computation` values. See `docs/ARCHITECTURE.md` for the
// overall design.
//
// Emission strategy: every Verse expression compiles to a TypeScript
// expression that gives a `Computation` (a generator). Callers that
// need a plain value take the first result with `.next().value`.
// This keeps one uniform rule for every expression kind.

import type {
  Arg,
  BinaryExpr,
  CallExpr,
  DefinitionExpr,
  Expr,
  FieldDecl,
  ForExpr,
  FunctionDef,
  Identifier,
  IfExpr,
  LoopExpr,
  MemberExpr,
  Param,
  Pos,
  Program,
  SetExpr,
  TypeExpr,
  UnaryExpr,
} from "../parser/index.ts";

/** One registered top-level function and its effect flags. */
interface FunctionInfo {
  decides: boolean;
  /** True when the function has the `<suspends>` effect. */
  suspends: boolean;
}

/** One registered struct type: its fields, in declaration order. */
interface StructInfo {
  fields: { name: string; default: Expr | null }[];
}

/** One field of a registered class type. */
interface ClassFieldInfo {
  name: string;
  default: Expr | null;
  mutable: boolean;
}

/** One registered class type: its base, its fields, and its methods. */
interface ClassInfo {
  /** The name of the base class, when the base is a real class (not an interface). */
  baseName: string | null;
  /** Fields declared directly in this class, not counting inherited fields. */
  ownFields: ClassFieldInfo[];
  /** Every field, own and inherited, in base-to-derived order. */
  mergedFields: ClassFieldInfo[];
  /** Methods declared directly in this class. */
  ownMethods: FunctionDef[];
  /** Every method name, own and inherited, mapped to its `<decides>` flag. */
  mergedMethods: Map<string, { decides: boolean }>;
  /** Bare `block:` members, declared directly in this class. Each
   * runs once, in order, when an instance is constructed. */
  ownBlocks: Array<Expr & { kind: "Block" }>;
}

/** The class context active while emitting one method body. */
interface CurrentClassContext {
  /** Every field visible inside the method, mapped to its mutability. */
  fields: Map<string, { mutable: boolean }>;
  /** Every method visible inside the method, mapped to its `<decides>` flag. */
  methods: Map<string, { decides: boolean }>;
}

/** Options that control how `emitProgram` writes a module. */
export interface EmitProgramOptions {
  /**
   * The import specifier for the runtime module. Defaults to
   * "verse2ts/runtime".
   */
  runtimeSpecifier?: string;
}

/**
 * Emits a TypeScript module for one Verse program. Tracks which
 * names are mutable (`var`) cells, and which top-level functions
 * have the `<decides>` effect.
 */
class Emitter {
  /** Names declared with `var`. These read and write through a `Cell`. */
  private readonly cellNames = new Set<string>();

  /** Top-level function definitions, keyed by name. */
  private readonly functions = new Map<string, FunctionInfo>();

  /** Top-level struct definitions, keyed by name. */
  private readonly structs = new Map<string, StructInfo>();

  /** Top-level enum definitions, keyed by name, giving their member names. */
  private readonly enums = new Map<string, string[]>();

  /** Top-level class definitions, keyed by name. */
  private readonly classes = new Map<string, ClassInfo>();

  /**
   * Names of parametric definitions, such as `Pair` in
   * `Pair(t:type) := class { ... }`. A call to one of these names
   * passes type arguments. The emitter erases the arguments; it
   * treats a bare call as the plain name.
   */
  private readonly parametricNames = new Set<string>();

  /**
   * True while emitting an arm of `sync`, `race`, `rush`, or
   * `branch`. A `return` inside an arm compiles to a thrown
   * `rt.ReturnSignal`, so it unwinds to the enclosing function
   * rather than only the arm's own closure.
   */
  private inArm = false;

  /** Interface names. Interfaces emit no runtime code. */
  private readonly interfaceNames = new Set<string>();

  /**
   * User-defined binary operator overloads, `operator'<sym>'(...)`,
   * keyed by the operator symbol. Each value holds the sanitized
   * JavaScript function names for that symbol, in source order.
   */
  private readonly binaryOperatorFns = new Map<string, string[]>();

  /**
   * User-defined unary prefix operator overloads,
   * `prefix'<sym>'(...)`, keyed by the operator symbol.
   */
  private readonly prefixOperatorFns = new Map<string, string[]>();

  /** The class context active while emitting the current method body, or `null` outside a method. */
  private currentClass: CurrentClassContext | null = null;

  /**
   * Names of the current function's parameters that carry a
   * function type, such as `F(:t):t` in a higher-order parameter
   * list. A call on one of these names invokes the received
   * function value directly, instead of indexing a container.
   */
  private readonly functionValueParamStack: Set<string>[] = [];

  /** True when `name` is a function-typed parameter in the innermost active function. */
  private isFunctionValueParam(name: string): boolean {
    const top = this.functionValueParamStack[this.functionValueParamStack.length - 1];
    return top !== undefined && top.has(name);
  }

  /** A counter for generated unique names. */
  private freshCounter = 0;

  /** Gives a unique TypeScript identifier for internal use. */
  private fresh(prefix: string): string {
    this.freshCounter += 1;
    return `__${prefix}${this.freshCounter}`;
  }

  /**
   * Gives a valid JavaScript identifier for a Verse function name. A
   * plain name passes through unchanged. A custom operator name,
   * such as `operator'+'` or `prefix'-'`, has no valid JavaScript
   * spelling, so this builds one from the operator symbol's char
   * codes, for example `$operator_43`.
   */
  private jsFunctionName(name: string): string {
    const match = /^(prefix|operator)'(.+)'$/.exec(name);
    if (!match) {
      return name;
    }
    const keyword = match[1] as string;
    const symbol = match[2] as string;
    const codes = Array.from(symbol)
      .map((ch) => ch.codePointAt(0))
      .join("_");
    return `$${keyword}_${codes}`;
  }

  /** Registers every top-level function, struct, and enum, so uses can resolve forward. */
  private registerFunctions(program: Program): void {
    for (const item of program.body) {
      if (item.kind === "VarDeclExpr") {
        // Pre-register top-level `var` cells before any function
        // body emits, so a function declared before its `var`, in
        // source order, still reads it through a `Cell`.
        this.cellNames.add(item.name);
      }
      if (item.kind === "FunctionDef") {
        this.functions.set(item.name, {
          decides: item.effects.includes("decides"),
          suspends: item.effects.includes("suspends"),
        });
        const opMatch = /^(prefix|operator)'(.+)'$/.exec(item.name);
        if (opMatch) {
          const [, keyword, symbol] = opMatch;
          const jsName = this.jsFunctionName(item.name);
          const table = keyword === "prefix" ? this.prefixOperatorFns : this.binaryOperatorFns;
          const list = table.get(symbol as string) ?? [];
          list.push(jsName);
          table.set(symbol as string, list);
        }
      } else if (item.kind === "DefinitionExpr" && item.value.kind === "StructDecl") {
        const fields = (item.value.members as Expr[])
          .filter((m): m is FieldDecl => m.kind === "FieldDecl")
          .map((f) => ({ name: f.name, default: f.default }));
        this.structs.set(item.name, { fields });
      } else if (item.kind === "DefinitionExpr" && item.value.kind === "EnumDecl") {
        this.enums.set(item.name, item.value.values);
      }
      if (
        item.kind === "DefinitionExpr" &&
        (item.value.kind === "StructDecl" ||
          item.value.kind === "ClassDecl" ||
          item.value.kind === "InterfaceDecl") &&
        (item.typeParams?.length ?? 0) > 0
      ) {
        this.parametricNames.add(item.name);
      }
    }
    this.registerClasses(program);
  }

  /** Registers every top-level class and interface, resolving inherited fields and methods. */
  private registerClasses(program: Program): void {
    interface RawClass {
      isInterface: boolean;
      baseIdent: string | null;
      fields: FieldDecl[];
      methods: FunctionDef[];
      blocks: Array<Expr & { kind: "Block" }>;
    }
    const raw = new Map<string, RawClass>();
    for (const item of program.body) {
      if (item.kind !== "DefinitionExpr") continue;
      if (item.value.kind === "ClassDecl" || item.value.kind === "InterfaceDecl") {
        const decl = item.value;
        const baseExpr = decl.kind === "ClassDecl" ? decl.base : null;
        const baseIdent = baseExpr !== null && baseExpr.kind === "Identifier" ? baseExpr.name : null;
        const fields = decl.members.filter((m): m is FieldDecl => m.kind === "FieldDecl");
        const methods = decl.members.filter((m): m is FunctionDef => m.kind === "FunctionDef");
        const blocks = decl.members.filter((m): m is Expr & { kind: "Block" } => m.kind === "Block");
        raw.set(item.name, { isInterface: decl.kind === "InterfaceDecl", baseIdent, fields, methods, blocks });
        if (decl.kind === "InterfaceDecl") this.interfaceNames.add(item.name);
      }
    }

    const fieldsCache = new Map<string, ClassFieldInfo[]>();
    const mergedFieldsOf = (name: string): ClassFieldInfo[] => {
      const cached = fieldsCache.get(name);
      if (cached !== undefined) return cached;
      const r = raw.get(name);
      if (r === undefined) return [];
      let fields: ClassFieldInfo[] = [];
      if (r.baseIdent !== null && raw.has(r.baseIdent) && !(raw.get(r.baseIdent) as RawClass).isInterface) {
        fields = [...mergedFieldsOf(r.baseIdent)];
      }
      fields = [...fields, ...r.fields.map((f) => ({ name: f.name, default: f.default, mutable: f.mutable }))];
      fieldsCache.set(name, fields);
      return fields;
    };

    const methodsCache = new Map<string, Map<string, { decides: boolean }>>();
    const mergedMethodsOf = (name: string): Map<string, { decides: boolean }> => {
      const cached = methodsCache.get(name);
      if (cached !== undefined) return cached;
      const r = raw.get(name);
      if (r === undefined) return new Map();
      let methods = new Map<string, { decides: boolean }>();
      if (r.baseIdent !== null && raw.has(r.baseIdent) && !(raw.get(r.baseIdent) as RawClass).isInterface) {
        methods = new Map(mergedMethodsOf(r.baseIdent));
      }
      for (const m of r.methods) methods.set(m.name, { decides: m.effects.includes("decides") });
      methodsCache.set(name, methods);
      return methods;
    };

    for (const [name, r] of raw) {
      if (r.isInterface) continue;
      const baseName =
        r.baseIdent !== null && raw.has(r.baseIdent) && !(raw.get(r.baseIdent) as RawClass).isInterface
          ? r.baseIdent
          : null;
      this.classes.set(name, {
        baseName,
        ownFields: r.fields.map((f) => ({ name: f.name, default: f.default, mutable: f.mutable })),
        mergedFields: mergedFieldsOf(name),
        ownMethods: r.methods,
        mergedMethods: mergedMethodsOf(name),
        ownBlocks: r.blocks,
      });
    }
  }

  /** Emits the full module for `program`. */
  emitProgram(program: Program, options?: EmitProgramOptions): string {
    const runtimeSpecifier = options?.runtimeSpecifier ?? "verse2ts/runtime";
    this.registerFunctions(program);

    const functionDecls: string[] = [];
    const suspendsNames: string[] = [];
    const otherItems: Expr[] = [];
    const parametricInterfaceDecls: string[] = [];
    const npmImportLines: string[] = [];
    const seenNpmBindings = new Set<string>();
    for (const item of program.body) {
      if (item.kind === "FunctionDef") {
        if (item.isExternal && item.npmImport) {
          const importLine = this.emitNpmImportLine(item);
          const bindingKey = `${item.npmImport.module}\u0000${item.npmImport.symbol ?? ""}`;
          if (!seenNpmBindings.has(bindingKey)) {
            seenNpmBindings.add(bindingKey);
            npmImportLines.push(importLine);
          }
          functionDecls.push(this.emitExternalWrapper(item));
          if (item.effects.includes("suspends")) suspendsNames.push(item.name);
          continue;
        }
        functionDecls.push(this.emitFunctionDef(item));
        if (item.effects.includes("suspends")) suspendsNames.push(item.name);
      } else if (
        item.kind === "DefinitionExpr" &&
        (item.value.kind === "StructDecl" ||
          item.value.kind === "EnumDecl" ||
          item.value.kind === "ClassDecl" ||
          item.value.kind === "InterfaceDecl")
      ) {
        if (item.value.kind === "InterfaceDecl" && this.parametricNames.has(item.name)) {
          // A parametric interface, such as
          // `Foo(t:type):= interface { ... }`, has no runtime
          // fields or methods. A call that instantiates it, such as
          // `Foo(int)`, still needs some value for the identifier to
          // resolve to. An empty object stands in for the erased
          // type argument.
          parametricInterfaceDecls.push(`const ${item.name} = {};`);
        }
        // A struct, enum, class, or interface definition is a
        // compile-time declaration. Its metadata is already captured
        // by `registerFunctions`. Class bodies emit separately,
        // below, in base-before-derived order.
      } else {
        otherItems.push(item);
      }
    }

    const classDecls = this.emitClassDecls();
    const topLevelCode = this.emitTopLevelSequence(otherItems);

    const lines: string[] = [];
    lines.push(`import * as rt from "${runtimeSpecifier}";`);
    for (const importLine of npmImportLines) {
      lines.push(importLine);
    }
    lines.push("");
    for (const decl of functionDecls) {
      lines.push(decl);
      lines.push("");
    }
    for (const decl of classDecls) {
      lines.push(decl);
      lines.push("");
    }
    for (const decl of parametricInterfaceDecls) {
      lines.push(decl);
      lines.push("");
    }
    lines.push("// Top-level statements run at module scope, so a function");
    lines.push("// defined anywhere in the module can see a top-level `var`");
    lines.push("// or a top-level constant.");
    lines.push("let __mainResult: unknown;");
    lines.push(topLevelCode);
    lines.push("");
    lines.push("export function main(): unknown {");
    lines.push("  return __mainResult;");
    lines.push("}");
    lines.push("");
    lines.push("// Prints the result when this module runs directly. An `import`");
    lines.push("// of this module (for example, by a test harness) does not");
    lines.push("// trigger this, since `import.meta.main` stays false.");
    lines.push("if (import.meta.main && __mainResult !== undefined) {");
    lines.push("  console.log(rt.display(__mainResult));");
    lines.push("}");
    lines.push("");
    if (suspendsNames.length > 0) {
      lines.push("// Exported so a test driver can run one <suspends> function");
      lines.push("// directly, through the scheduler, without going through main().");
      lines.push(`export { ${suspendsNames.join(", ")} };`);
      lines.push("");
    }
    return lines.join("\n");
  }

  /**
   * Emits every registered class, in base-before-derived order. A
   * derived class's `extends` clause needs its base class already
   * declared.
   */
  private emitClassDecls(): string[] {
    const order: string[] = [];
    const visited = new Set<string>();
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      visited.add(name);
      const info = this.classes.get(name);
      if (info === undefined) return;
      if (info.baseName !== null) visit(info.baseName);
      order.push(name);
    };
    for (const name of this.classes.keys()) visit(name);
    return order.map((name) => this.emitClassDecl(name, this.classes.get(name) as ClassInfo));
  }

  /** Emits one class as a real TypeScript class. Every instance carries identity, not structural, equality. */
  private emitClassDecl(name: string, info: ClassInfo): string {
    const extendsClause = info.baseName !== null ? ` extends ${info.baseName}` : "";
    const inner: string[] = [];
    for (const field of info.ownFields) {
      inner.push(`${field.name};`);
    }
    const fieldMap = new Map(info.mergedFields.map((f) => [f.name, { mutable: f.mutable }]));
    const previousClass = this.currentClass;
    this.currentClass = { fields: fieldMap, methods: info.mergedMethods };

    const ctorLines: string[] = [];
    if (info.baseName !== null) ctorLines.push("super(fields);");
    for (const field of info.ownFields) {
      ctorLines.push(`this.${field.name} = fields.${field.name};`);
    }
    if (info.ownBlocks.length > 0) {
      // A block's statements can use "Self" or "set" on a field,
      // both of which read the "$self" name that a method body uses.
      ctorLines.push("const $self = this;");
    }
    for (const block of info.ownBlocks) {
      ctorLines.push(...this.emitClassBlockStatements(block));
    }
    inner.push(`constructor(fields) {\n${indent(ctorLines.join("\n"), 1)}\n}`);

    for (const method of info.ownMethods) {
      inner.push(this.emitMethod(method));
    }
    this.currentClass = previousClass;

    return `class ${name}${extendsClause} {\n${indent(inner.join("\n\n"), 1)}\n}`;
  }

  // --- Function definitions --------------------------------------------

  /**
   * Builds the local binding name for an external function's npm
   * value, such as `$ext_Chunk`. It reuses the sanitized JS name of
   * the Verse function, so the binding is always a valid identifier.
   */
  private npmLocalName(fn: FunctionDef): string {
    return `$ext_${this.jsFunctionName(fn.name)}`;
  }

  /**
   * Emits the `import` line for one external function's npm binding.
   * A named symbol imports as `{ symbol as $ext_Name }`. A missing
   * symbol means the package's default export, so it imports as
   * `$ext_Name`.
   */
  private emitNpmImportLine(fn: FunctionDef): string {
    const npmImport = fn.npmImport as { module: string; symbol?: string };
    const localName = this.npmLocalName(fn);
    if (npmImport.symbol !== undefined) {
      return `import { ${npmImport.symbol} as ${localName} } from "${npmImport.module}";`;
    }
    return `import ${localName} from "${npmImport.module}";`;
  }

  /**
   * Converts a Verse type annotation to a runtime `MarshalType`
   * object literal, as a JSON-shaped string. Every marshalable
   * annotation kind maps directly: `int`, `float`, `logic`, `string`,
   * `void`, and `any` pass through by name; `?t` becomes `option`;
   * `[]t` becomes `array`; `[k]v` becomes `map`.
   */
  private marshalTypeLiteral(type: TypeExpr): string {
    if (type.kind === "OptionType") {
      return `{ "kind": "option", "inner": ${this.marshalTypeLiteral(type.element)} }`;
    }
    if (type.kind === "ArrayType") {
      return `{ "kind": "array", "inner": ${this.marshalTypeLiteral(type.element)} }`;
    }
    if (type.kind === "MapType") {
      return (
        `{ "kind": "map", "key": ${this.marshalTypeLiteral(type.key)}, ` +
        `"value": ${this.marshalTypeLiteral(type.value)} }`
      );
    }
    if (type.kind === "NamedType") {
      const kind = type.name.toLowerCase();
      return `{ "kind": "${kind}" }`;
    }
    // A function type or tuple type never reaches an external
    // signature; analysis rejects it before emission runs.
    return `{ "kind": "any" }`;
  }

  /** Builds the `MarshalSpec` object literal for an external function's signature. */
  private marshalSpecLiteral(fn: FunctionDef): string {
    const paramLiterals = fn.params.map((p: Param) => this.marshalTypeLiteral(p.type));
    const resultType = fn.returnType ?? { kind: "NamedType", name: "void", pos: fn.pos };
    const resultLiteral = this.marshalTypeLiteral(resultType);
    const paramsLine = `[${paramLiterals.join(", ")}]`;
    return `{ "params": ${paramsLine}, "result": ${resultLiteral} }`;
  }

  /**
   * Emits the wrapper constant for an external, npm-bound function.
   * A sync external wraps its npm value with `rt.toFailable`. A
   * `<suspends>` external wraps it with `rt.toFailableAsync`, behind
   * a small async adapter that accepts and discards the trailing
   * `$token` argument the call site appends, then unwraps the
   * resulting `Computation` to the plain value the call site expects.
   */
  private emitExternalWrapper(fn: FunctionDef): string {
    const localName = this.npmLocalName(fn);
    const spec = this.marshalSpecLiteral(fn);
    if (!fn.effects.includes("suspends")) {
      return `const ${fn.name} = rt.toFailable(${localName}, ${spec});`;
    }
    const lines: string[] = [
      `const $ext_wrapped_${fn.name} = rt.toFailableAsync(${localName}, ${spec});`,
      `async function ${fn.name}(...$args) {`,
      "  const $token = $args.pop();",
      "  void $token;",
      `  const $comp = await $ext_wrapped_${fn.name}(...$args);`,
      "  for (const $v of $comp) return $v;",
      "  return undefined;",
      "}",
    ];
    return lines.join("\n");
  }

  private emitFunctionDef(fn: FunctionDef): string {
    const jsName = this.jsFunctionName(fn.name);
    const namedFn = jsName === fn.name ? fn : { ...fn, name: jsName };
    const params = namedFn.params.map((p) => p.name).join(", ");
    const functionValueParams = new Set(
      namedFn.params.filter((p) => p.type.kind === "FunctionType").map((p) => p.name)
    );
    this.functionValueParamStack.push(functionValueParams);
    try {
      if (namedFn.effects.includes("suspends")) {
        return this.emitSuspendsFunction(namedFn, params);
      }
      if (namedFn.effects.includes("decides")) {
        return this.emitDecidesFunction(namedFn, params);
      }
      return this.emitPlainFunction(namedFn, params);
    } finally {
      this.functionValueParamStack.pop();
    }
  }

  /**
   * Emits a function definition that appears as a statement inside a
   * block, such as inside `assert_valid:` or a loop body. This binds
   * the function to a `var`, not a JavaScript function declaration,
   * so the name escapes the enclosing `{ }` block and stays visible
   * to a later statement or clause in the same body.
   */
  private emitLocalFunctionStatement(fn: FunctionDef): string {
    const jsName = this.jsFunctionName(fn.name);
    this.functions.set(fn.name, {
      decides: fn.effects.includes("decides"),
      suspends: fn.effects.includes("suspends"),
    });
    const decl = this.emitFunctionDef(fn);
    return `var ${jsName} = ${decl};`;
  }

  /** Emits one class method. Field reads and `Self` compile relative to `this`. */
  private emitMethod(fn: FunctionDef): string {
    const params = fn.params.map((p) => p.name).join(", ");
    if (fn.effects.includes("decides")) {
      return this.emitDecidesMethod(fn, params);

    }
    return this.emitPlainMethod(fn, params);
  }

  /** Emits a `<decides>` method. It returns a `Computation` directly, as a generator method. */
  private emitDecidesMethod(fn: FunctionDef, params: string): string {
    if (fn.body === null) {
      return `*${fn.name}(${params}) {}`;
    }
    const clauses = clausesOf(fn.body);
    const names = definitionNamesIn(clauses);
    const declares = names.map((n) => `let ${n};`).join("\n");
    const chain = clauses
      .map((clause, i) => this.emitClauseStatement(clause, i === clauses.length - 1))
      .join("\n");
    const lines: string[] = ["const $self = this;"];
    if (declares) {
      lines.push(declares);
    }
    lines.push("yield* rt.transact(function* () {");
    lines.push(indent(chain, 1));
    lines.push("});");
    return `*${fn.name}(${params}) {\n${indent(lines.join("\n"), 1)}\n}`;
  }

  /** Emits a plain (non-`<decides>`) method. It returns a plain value. */
  private emitPlainMethod(fn: FunctionDef, params: string): string {
    if (fn.body === null) {
      return `${fn.name}(${params}) { return undefined; }`;
    }
    const stmts = statementsOf(fn.body);
    const { body: bodyLines, defers } = this.emitFunctionBodyStatements(stmts);
    let inner = "const $self = this;\n" + bodyLines.join("\n");
    if (defers.length > 0) {
      const finallyLines = [...defers].reverse().map((d) => this.emitDiscardStatement(d));
      inner =
        "try {\n" +
        indent(inner, 1) +
        "\n} finally {\n" +
        indent(finallyLines.join("\n"), 1) +
        "\n}";
    }
    return `${fn.name}(${params}) {\n${indent(inner, 1)}\n}`;
  }

  /** Emits a `<decides>` function. It returns a `Computation` directly. */
  private emitDecidesFunction(fn: FunctionDef, params: string): string {
    if (fn.body === null) {
      return `function* ${fn.name}(${params}) {}`;
    }
    const clauses = clausesOf(fn.body);
    const names = definitionNamesIn(clauses);
    const declares = names.map((n) => `let ${n};`).join("\n");
    const chain = clauses
      .map((clause, i) => this.emitClauseStatement(clause, i === clauses.length - 1))
      .join("\n");
    const lines: string[] = [];
    if (declares) {
      lines.push(declares);
    }
    lines.push("yield* rt.transact(function* () {");
    lines.push(indent(chain, 1));
    lines.push("});");
    return `function* ${fn.name}(${params}) {\n${indent(lines.join("\n"), 1)}\n}`;
  }

  /**
   * Emits a `<suspends>` function. It compiles to an `async
   * function`. It takes one extra parameter, `$token`, its
   * cancellation token, and one local array, `$branches`, that
   * collects tokens started with `branch:`. The function cancels
   * every branch token when it exits, however it exits.
   */
  private emitSuspendsFunction(fn: FunctionDef, params: string): string {
    const allParams = params.length > 0 ? `${params}, $token` : "$token";
    if (fn.body === null) {
      return `async function ${fn.name}(${allParams}) { return undefined; }`;
    }
    const stmts = statementsOf(fn.body);
    const { body: bodyLines, defers } = this.emitFunctionBodyStatements(stmts);
    let inner = bodyLines.join("\n");
    if (defers.length > 0) {
      const finallyLines = [...defers].reverse().map((d) => this.emitDiscardStatement(d));
      inner =
        "try {\n" +
        indent(inner, 1) +
        "\n} finally {\n" +
        indent(finallyLines.join("\n"), 1) +
        "\n}";
    }
    const wrapped =
      "const $branches = [];\n" +
      "try {\n" +
      indent(inner, 1) +
      "\n} catch ($e) {\n" +
      indent('if ($e instanceof rt.ReturnSignal) return $e.value;\nthrow $e;', 1) +
      "\n} finally {\n" +
      indent("for (const $t of $branches) $t.cancel();", 1) +
      "\n}";
    return `async function ${fn.name}(${allParams}) {\n${indent(wrapped, 1)}\n}`;
  }

  /** Emits a plain (non-`<decides>`) function. It returns a plain value. */
  private emitPlainFunction(fn: FunctionDef, params: string): string {
    if (fn.body === null) {
      return `function ${fn.name}(${params}) { return undefined; }`;
    }
    const stmts = statementsOf(fn.body);
    const { body: bodyLines, defers } = this.emitFunctionBodyStatements(stmts);
    let inner = bodyLines.join("\n");
    if (defers.length > 0) {
      const finallyLines = [...defers].reverse().map((d) => this.emitDiscardStatement(d));
      inner =
        "try {\n" +
        indent(inner, 1) +
        "\n} finally {\n" +
        indent(finallyLines.join("\n"), 1) +
        "\n}";
    }
    return `function ${fn.name}(${params}) {\n${indent(inner, 1)}\n}`;
  }

  /**
   * Emits the statements of a plain function or `main`. Gives the
   * body lines and any `defer` bodies, collected for a `finally`
   * block placed by the caller.
   */
  private emitFunctionBodyStatements(stmts: Expr[]): { body: string[]; defers: Expr[] } {
    const defers: Expr[] = [];
    const lines: string[] = [];
    for (let i = 0; i < stmts.length; i += 1) {
      const stmt = stmts[i] as Expr;
      const isLast = i === stmts.length - 1;
      if (!isLast) {
        lines.push(...this.emitStatement(stmt, defers));
        continue;
      }
      lines.push(...this.emitFinalStatement(stmt, defers));
    }
    if (stmts.length === 0) {
      lines.push("return undefined;");
    }
    return { body: lines, defers };
  }

  /**
   * Emits a class's bare `block:` member as constructor statements.
   * The block runs for effect only; the transpiler discards its
   * final value, since a `block:` member declares no field.
   */
  private emitClassBlockStatements(block: Expr & { kind: "Block" }): string[] {
    const defers: Expr[] = [];
    const lines: string[] = [];
    for (const stmt of block.body) {
      lines.push(...this.emitStatement(stmt, defers));
    }
    if (defers.length > 0) {
      for (const defer of [...defers].reverse()) {
        lines.push(this.emitDiscardStatement(defer));
      }
    }
    return lines;
  }

  /**
   * Emits the top-level statements at module scope (not inside a
   * function). The last statement's value goes into `__mainResult`
   * instead of a `return`, so a top-level `var` or constant stays a
   * true module-scope binding, visible to every emitted function.
   */
  private emitTopLevelSequence(stmts: Expr[]): string {
    const defers: Expr[] = [];
    const lines: string[] = [];
    for (let i = 0; i < stmts.length; i += 1) {
      const stmt = stmts[i] as Expr;
      const isLast = i === stmts.length - 1;
      // Each top-level `assert` is its own scope. A local name in one
      // assert, such as a reused `X`, must not leak its mutability
      // into a later, unrelated assert that reuses the same name.
      const cellSnapshot = stmt.kind === "AssertExpr" ? new Set(this.cellNames) : null;
      if (!isLast) {
        lines.push(...this.emitStatement(stmt, defers));
      } else {
        lines.push(...this.emitFinalTopLevelStatement(stmt, defers));
      }
      if (cellSnapshot !== null) {
        this.cellNames.clear();
        for (const name of cellSnapshot) this.cellNames.add(name);
      }
    }
    if (defers.length === 0) {
      return lines.join("\n");
    }
    const finallyLines = [...defers].reverse().map((d) => this.emitDiscardStatement(d));
    return (
      "try {\n" +
      indent(lines.join("\n"), 1) +
      "\n} finally {\n" +
      indent(finallyLines.join("\n"), 1) +
      "\n}"
    );
  }

  /** Emits the final top-level statement. It assigns `__mainResult`. */
  private emitFinalTopLevelStatement(expr: Expr, defers: Expr[]): string[] {
    switch (expr.kind) {
      case "DefinitionExpr":
        return [`const ${expr.name} = ${this.headExpr(expr.value)};`, `__mainResult = ${expr.name};`];
      case "VarDeclExpr":
        this.cellNames.add(expr.name);
        return [
          `const ${expr.name} = new rt.Cell(${this.headExpr(expr.value)});`,
          `__mainResult = ${expr.name}.value;`,
        ];
      case "SetExpr":
        return [this.emitSetStatement(expr), "__mainResult = undefined;"];
      case "DeferExpr":
        defers.push(expr.body);
        return ["__mainResult = undefined;"];
      case "ForExpr":
        return [this.emitForStatement(expr), "__mainResult = undefined;"];
      case "LoopExpr":
        return [this.emitLoopStatement(expr), "__mainResult = undefined;"];
      case "BreakExpr":
        return ["rt.throwBreak();"];
      case "AssertExpr":
        return [this.emitAssertStatement(expr), "__mainResult = undefined;"];
      default:
        return [`__mainResult = ${this.headExpr(expr)};`];
    }
  }

  // --- Statements (executed for effect, not for their value) -----------

  /** Emits one non-final statement. Defer bodies are collected, not emitted. */
  private emitStatement(expr: Expr, defers: Expr[]): string[] {
    switch (expr.kind) {
      case "DefinitionExpr":
        return [`const ${expr.name} = ${this.headExpr(expr.value)};`];
      case "VarDeclExpr":
        this.cellNames.add(expr.name);
        return [`const ${expr.name} = new rt.Cell(${this.headExpr(expr.value)});`];
      case "SetExpr":
        return [this.emitSetStatement(expr)];
      case "DeferExpr":
        defers.push(expr.body);
        return [];
      case "ReturnExpr":
        return [
          this.inArm
            ? `throw new rt.ReturnSignal(${expr.value ? this.headExpr(expr.value) : "undefined"});`
            : `return ${expr.value ? this.headExpr(expr.value) : "undefined"};`,
        ];
      case "ForExpr":
        return [this.emitForStatement(expr)];
      case "LoopExpr":
        return [this.emitLoopStatement(expr)];
      case "BreakExpr":
        return ["rt.throwBreak();"];
      case "AssertExpr":
        return [this.emitAssertStatement(expr)];
      case "IfExpr":
        return [this.emitIfStatement(expr, false, defers)];
      case "FunctionDef":
        return [this.emitLocalFunctionStatement(expr)];
      default:
        return [`${this.headExpr(expr)};`];
    }
  }

  /** Emits an `assert{...}` check as a statement. */
  private emitAssertStatement(expr: Extract<Expr, { kind: "AssertExpr" }>): string {
    const clauses = clausesOf(expr.body);
    const names = definitionNamesIn(clauses);
    const declares = names.map((n) => `let ${n};`).join("\n");
    const chain = clauses
      .map((clause, i) => this.emitClauseStatement(clause, i === clauses.length - 1))
      .join("\n");
    const resultVar = this.fresh("a");
    const lines: string[] = [];
    if (declares) {
      lines.push(declares);
    }
    lines.push(`const ${resultVar} = (rt.transact(function* () {`);
    lines.push(indent(chain, 1));
    lines.push("})).next();");
    lines.push(`rt.verseAssert(!${resultVar}.done, ${expr.pos.line});`);
    return `{\n${indent(lines.join("\n"), 1)}\n}`;
  }

  /**
   * Emits an `assert_runtime_error{...}` check as a statement. The
   * body must compile, but it must throw or fail at run time. The
   * check passes when the body throws a JavaScript error.
   */
  private emitAssertRuntimeErrorStatement(body: Expr, pos: Pos): string {
    const clauses = clausesOf(body);
    const names = definitionNamesIn(clauses);
    const declares = names.map((n) => `let ${n};`).join("\n");
    const chain = clauses
      .map((clause, i) => this.emitClauseStatement(clause, i === clauses.length - 1))
      .join("\n");
    const threwVar = this.fresh("t");
    const lines: string[] = [];
    if (declares) {
      lines.push(declares);
    }
    lines.push(`let ${threwVar} = false;`);
    lines.push("try {");
    lines.push(indent(`(rt.transact(function* () {`, 1));
    lines.push(indent(chain, 2));
    lines.push(indent("})).next();", 1));
    lines.push(`} catch (e) { ${threwVar} = true; }`);
    lines.push(`rt.verseAssert(${threwVar}, ${pos.line});`);
    return `{\n${indent(lines.join("\n"), 1)}\n}`;
  }


  /** Emits a statement that runs only for its side effect (a `defer` body). */
  private emitDiscardStatement(expr: Expr): string {
    const throwaway: Expr[] = [];
    const lines = this.emitStatement(expr, throwaway);
    return lines.join("\n") || "// (no effect)";
  }

  /** Emits the final statement of a body. It becomes the `return` value. */
  private emitFinalStatement(expr: Expr, defers: Expr[]): string[] {
    switch (expr.kind) {
      case "DefinitionExpr": {
        const tmp = this.fresh("v");
        return [
          `const ${tmp} = ${this.headExpr(expr.value)};`,
          `const ${expr.name} = ${tmp};`,
          `return ${expr.name};`,
        ];
      }
      case "VarDeclExpr":
        this.cellNames.add(expr.name);
        return [
          `const ${expr.name} = new rt.Cell(${this.headExpr(expr.value)});`,
          `return ${expr.name}.value;`,
        ];
      case "SetExpr":
        return [this.emitSetStatement(expr), "return undefined;"];
      case "ReturnExpr":
        return [
          this.inArm
            ? `throw new rt.ReturnSignal(${expr.value ? this.headExpr(expr.value) : "undefined"});`
            : `return ${expr.value ? this.headExpr(expr.value) : "undefined"};`,
        ];
      case "DeferExpr":
        defers.push(expr.body);
        return ["return undefined;"];
      case "LoopExpr":
        return [this.emitLoopStatement(expr), "return undefined;"];
      case "BreakExpr":
        return ["rt.throwBreak();"];
      case "AssertExpr":
        return [this.emitAssertStatement(expr), "return undefined;"];
      case "IfExpr":
        return [this.emitIfStatement(expr, true, defers)];
      default:
        // A `for` in tail position is an expression. It gives the
        // array it built. Route it through `headExpr` so the caller
        // gets that array, not `undefined`.
        return [`return ${this.headExpr(expr)};`];
    }
  }

  /** Emits a `set` assignment as a statement. Discards the written value. */
  private emitSetStatement(expr: SetExpr): string {
    const { lines } = this.emitSetLines(expr);
    return `{\n${indent(lines.join("\n"), 1)}\n}`;
  }

  /**
   * Emits the lines that perform a `set`, and names the local
   * variable that holds the value written. A `set` used as an
   * expression, for example `Z := set X = 1`, reads this variable.
   */
  private emitSetLines(expr: SetExpr): { lines: string[]; valueVar: string } {
    if (this.isIndexTarget(expr.target)) {
      return this.emitIndexSetLines(expr.target as Extract<Expr, { kind: "CallExpr" }>, expr);
    }
    if (expr.target.kind === "MemberExpr" && this.isIndexTarget(expr.target.target)) {
      return this.emitIndexedFieldSetLines(expr.target, expr);
    }
    if (expr.target.kind === "MemberExpr") {
      // The owner reads first, before the value. This matters when
      // the owner expression has a side effect, such as a call that
      // the value expression also observes, for example
      // `set F(Y, X).Contents = Y.Contents`.
      const ownerTmp = this.fresh("o");
      const ownerLine = `const ${ownerTmp} = ${this.headExpr(expr.target.target)};`;
      const fieldLines = this.emitFieldSetLines(ownerTmp, expr.target.name, expr);
      return { lines: [ownerLine, ...fieldLines.lines], valueVar: fieldLines.valueVar };
    }
    if (expr.target.kind !== "Identifier") {
      throw new Error("emit: only a plain identifier or a field is supported as a set target");
    }
    const name = expr.target.name;
    if (this.currentClass?.fields.has(name)) {
      return this.emitFieldSetLines("$self", name, expr);
    }
    const rhs = this.headExpr(expr.value);
    const valueVar = this.fresh("v");
    let valueExpr: string;
    switch (expr.op) {
      case "=":
        valueExpr = rhs;
        break;
      case "+=":
        valueExpr = `rt.vadd(${name}.value, (${rhs}))`;
        break;
      case "-=":
        valueExpr = `${name}.value - (${rhs})`;
        break;
      case "*=":
        valueExpr = `${name}.value * (${rhs})`;
        break;
      case "/=":
        valueExpr = `${name}.value / (${rhs})`;
        break;
      default:
        throw new Error(`emit: unknown set operator "${expr.op}"`);
    }
    return {
      lines: [`const ${valueVar} = ${valueExpr};`, `${name}.set(${valueVar});`],
      valueVar,
    };
  }

  /** Tells whether `target` is a bracket-index call, such as `R[0]`. */
  private isIndexTarget(target: Expr): boolean {
    return target.kind === "CallExpr" && target.bracket;
  }

  /**
   * Emits a `set` on an array element or a map entry, such as
   * `set R[0] = v`. The write goes through `rt.setIndex`, which
   * fails when an array index is out of bounds, and which logs an
   * undo action for rollback.
   */
  private emitIndexSetLines(
    target: Extract<Expr, { kind: "CallExpr" }>,
    expr: SetExpr
  ): { lines: string[]; valueVar: string } {
    const firstArg = target.args[0];
    if (!firstArg) {
      throw new Error("emit: an indexed set requires exactly one index");
    }
    const containerTmp = this.fresh("cont");
    const keyTmp = this.fresh("key");
    const lines: string[] = [
      `const ${containerTmp} = ${this.headExpr(target.callee)};`,
      `const ${keyTmp} = ${this.headExpr(firstArg.value)};`,
    ];
    let valueExpr: string;
    if (expr.op === "=") {
      valueExpr = this.headExpr(expr.value);
    } else {
      const oldTmp = this.fresh("old");
      const readTmp = this.fresh("r");
      lines.push(`const ${readTmp} = (rt.vindex(${containerTmp}, ${keyTmp})).next();`);
      lines.push(`if (${readTmp}.done) { return; }`);
      lines.push(`const ${oldTmp} = ${readTmp}.value;`);
      const rhs = this.headExpr(expr.value);
      switch (expr.op) {
        case "+=":
          valueExpr = `rt.vadd(${oldTmp}, (${rhs}))`;
          break;
        case "-=":
          valueExpr = `${oldTmp} - (${rhs})`;
          break;
        case "*=":
          valueExpr = `${oldTmp} * (${rhs})`;
          break;
        case "/=":
          valueExpr = `${oldTmp} / (${rhs})`;
          break;
        default:
          throw new Error(`emit: unknown set operator "${expr.op}"`);
      }
    }
    const valueVar = this.fresh("v");
    lines.push(`const ${valueVar} = ${valueExpr};`);
    const setTmp = this.fresh("s");
    lines.push(`const ${setTmp} = (rt.setIndex(${containerTmp}, ${keyTmp}, ${valueVar})).next();`);
    lines.push(`if (${setTmp}.done) { return; }`);
    return { lines, valueVar };
  }

  /**
   * Emits a `set` on a field reached through an index, such as
   * `set Map[0].X = v`. The index read is fallible: a missing key
   * or an out-of-bounds index fails the whole `set`, so it never
   * reaches the field write.
   */
  private emitIndexedFieldSetLines(
    memberTarget: Extract<Expr, { kind: "MemberExpr" }>,
    expr: SetExpr
  ): { lines: string[]; valueVar: string } {
    const callTarget = memberTarget.target as Extract<Expr, { kind: "CallExpr" }>;
    const firstArg = callTarget.args[0];
    if (!firstArg) {
      throw new Error("emit: an indexed set requires exactly one index");
    }
    const container = this.headExpr(callTarget.callee);
    const key = this.headExpr(firstArg.value);
    const readTmp = this.fresh("r");
    const fieldLines = this.emitFieldSetLines(`${readTmp}.value`, memberTarget.name, expr);
    const lines = [
      `const ${readTmp} = (rt.vindex(${container}, ${key})).next();`,
      `if (${readTmp}.done) { return; }`,
      ...fieldLines.lines,
    ];
    return { lines, valueVar: fieldLines.valueVar };
  }

  /**
   * Emits a `set` on a class field, `owner.field`. Field writes go
   * through `rt.setField`, so a rollback inside a failed context
   * restores the field's old value.
   */
  private emitFieldSetLines(owner: string, field: string, expr: SetExpr): { lines: string[]; valueVar: string } {
    const rhs = this.headExpr(expr.value);
    const current = `(${owner}).${field}`;
    const valueVar = this.fresh("v");
    let valueExpr: string;
    switch (expr.op) {
      case "=":
        valueExpr = rhs;
        break;
      case "+=":
        valueExpr = `rt.vadd(${current}, (${rhs}))`;
        break;
      case "-=":
        valueExpr = `${current} - (${rhs})`;
        break;
      case "*=":
        valueExpr = `${current} * (${rhs})`;
        break;
      case "/=":
        valueExpr = `${current} / (${rhs})`;
        break;
      default:
        throw new Error(`emit: unknown set operator "${expr.op}"`);
    }
    return {
      lines: [`const ${valueVar} = ${valueExpr};`, `rt.setField(${owner}, "${field}", ${valueVar});`],
      valueVar,
    };
  }

  /**
   * Emits a `for` used as an expression. Verse collects each
   * iteration's last value into an array. A failing domain-clause
   * expression (a filter) only skips that iteration. A failing
   * body expression is different: it fails the whole `for`
   * expression, not just that iteration. This builds the array
   * inside a generator, so a body failure can `return` early and
   * give no value, the same way a checked call or array literal
   * reports failure.
   */
  private emitForComp(expr: ForExpr): string {
    let iterable: string;
    if (expr.source.kind === "RangeExpr") {
      iterable = `rt.range(${this.headExpr(expr.source.from)}, ${this.headExpr(expr.source.to)})`;
    } else {
      iterable = this.headExpr(expr.source);
    }
    const binder = expr.binder ?? this.fresh("item");
    const arrName = this.fresh("arr");
    const lines: string[] = [`const ${arrName} = [];`];
    if (expr.keyBinder !== null) {
      lines.push(`for (const [${expr.keyBinder}, ${binder}] of rt.pairEntries(${iterable})) {`);
    } else {
      lines.push(`for (const ${binder} of ${iterable}) {`);
    }
    const inner: string[] = [];
    for (const filter of expr.filters) {
      const tmp = this.fresh("f");
      inner.push(`const ${tmp} = (${this.emitComp(filter)}).next();`);
      inner.push(`if (${tmp}.done) { continue; }`);
    }
    const bodyStmts = statementsOf(expr.body);
    const throwaway: Expr[] = [];
    for (let i = 0; i < bodyStmts.length - 1; i += 1) {
      inner.push(...this.emitStatement(bodyStmts[i]!, throwaway));
    }
    const last = bodyStmts[bodyStmts.length - 1];
    if (last) {
      const tmp = this.fresh("b");
      inner.push(`const ${tmp} = (${this.emitComp(last)}).next();`);
      inner.push(`if (${tmp}.done) { return; }`);
      inner.push(`${arrName}.push(${tmp}.value);`);
    }
    lines.push(indent(inner.join("\n"), 1));
    lines.push("}");
    lines.push(`yield ${arrName};`);
    return `(function* () {\n${indent(lines.join("\n"), 1)}\n})()`;
  }

  /** Emits a `for` loop as an imperative TypeScript `for...of` loop. */
  private emitForStatement(expr: ForExpr): string {
    let iterable: string;
    if (expr.source.kind === "RangeExpr") {
      iterable = `rt.range(${this.headExpr(expr.source.from)}, ${this.headExpr(expr.source.to)})`;
    } else {
      iterable = this.headExpr(expr.source);
    }
    const binder = expr.binder ?? this.fresh("item");
    const lines: string[] = [];
    if (expr.keyBinder !== null) {
      lines.push(`for (const [${expr.keyBinder}, ${binder}] of rt.pairEntries(${iterable})) {`);
    } else {
      lines.push(`for (const ${binder} of ${iterable}) {`);
    }
    const inner: string[] = [];
    for (const filter of expr.filters) {
      const tmp = this.fresh("f");
      inner.push(`const ${tmp} = (${this.emitComp(filter)}).next();`);
      inner.push(`if (${tmp}.done) { continue; }`);
    }
    const bodyStmts = statementsOf(expr.body);
    const throwaway: Expr[] = [];
    for (const stmt of bodyStmts) {
      inner.push(...this.emitStatement(stmt, throwaway));
    }
    lines.push(indent(inner.join("\n"), 1));
    lines.push("}");
    return lines.join("\n");
  }

  /** Emits `loop`/`break`. `break` throws; the loop catches the signal. */
  private emitLoopStatement(expr: LoopExpr): string {
    const bodyStmts = statementsOf(expr.body);
    const throwaway: Expr[] = [];
    const inner: string[] = [];
    for (const stmt of bodyStmts) {
      inner.push(...this.emitStatement(stmt, throwaway));
    }
    const lines: string[] = [];
    lines.push("for (;;) {");
    lines.push(indent("try {", 1));
    lines.push(indent(inner.join("\n"), 2));
    lines.push(indent("} catch (e) {", 1));
    lines.push(indent("if (e instanceof rt.BreakSignal) { break; }", 2));
    lines.push(indent("throw e;", 2));
    lines.push(indent("}", 1));
    lines.push("}");
    return lines.join("\n");
  }

  /** Emits one clause of a failure-context chain (an `if` condition or a
   * `<decides>` function body). Every clause must succeed. The last
   * clause's value becomes the chain's result. */
  private emitClauseStatement(clause: Expr, isLast: boolean): string {
    if (clause.kind === "ReturnExpr") {
      // A `return` inside a failure-context chain always ends the
      // chain: it yields the returned value on success, or fails the
      // whole chain on failure. Later clauses, if any, never run.
      const tmp = this.fresh("c");
      const valueExpr = clause.value ? this.emitComp(clause.value) : "rt.one(undefined)";
      const lines = [
        `const ${tmp} = (${valueExpr}).next();`,
        `if (${tmp}.done) { return; }`,
        `yield ${tmp}.value;`,
        "return;",
      ];
      return `{\n${indent(lines.join("\n"), 1)}\n}`;
    }
    if (clause.kind === "DefinitionExpr") {
      const tmp = this.fresh("c");
      const lines = [
        `const ${tmp} = (${this.emitComp(clause.value)}).next();`,
        `if (${tmp}.done) { return; }`,
        `${clause.name} = ${tmp}.value;`,
      ];
      if (isLast) {
        lines.push(`yield ${tmp}.value;`);
      }
      return `{\n${indent(lines.join("\n"), 1)}\n}`;
    }
    if (clause.kind === "VarDeclExpr") {
      this.cellNames.add(clause.name);
      const tmp = this.fresh("c");
      const lines = [
        `const ${tmp} = (${this.emitComp(clause.value)}).next();`,
        `if (${tmp}.done) { return; }`,
        `${clause.name} = new rt.Cell(${tmp}.value);`,
      ];
      if (isLast) {
        lines.push("yield undefined;");
      }
      return `{\n${indent(lines.join("\n"), 1)}\n}`;
    }
    if (clause.kind === "SetExpr") {
      const lines = [this.emitSetStatement(clause)];
      if (isLast) {
        lines.push("yield undefined;");
      }
      return `{\n${indent(lines.join("\n"), 1)}\n}`;
    }
    if (clause.kind === "FunctionDef") {
      const lines = [this.emitLocalFunctionStatement(clause)];
      if (isLast) {
        lines.push("yield undefined;");
      }
      return `{\n${indent(lines.join("\n"), 1)}\n}`;
    }
    const tmp = this.fresh("c");
    const lines = [
      `const ${tmp} = (${this.emitComp(clause)}).next();`,
      `if (${tmp}.done) { return; }`,
    ];
    if (isLast) {
      lines.push(`yield ${tmp}.value;`);
    }
    return `{\n${indent(lines.join("\n"), 1)}\n}`;
  }

  // --- Expressions (compile to a `Computation`-giving TS expression) ---

  /** Gives a plain-value TypeScript expression: the first result of `expr`. */
  private headExpr(expr: Expr): string {
    return `(${this.emitComp(expr)}).next().value`;
  }

  /**
   * Builds a generator IIFE that checks each argument's computation
   * for failure before running the call. A fallible argument, such
   * as an out-of-range index, makes the whole call fail instead of
   * running with an undefined value.
   *
   * `buildCall(names)` receives the checked argument names and
   * returns the call expression. Set `delegate` to true when the
   * call itself gives a generator (a <decides> call), so this
   * yields its values through with `yield*` instead of `yield`.
   */
  private emitCheckedCall(args: Arg[], buildCall: (names: string[]) => string, delegate: boolean): string {
    const lines: string[] = [];
    const names: string[] = [];
    args.forEach((arg, i) => {
      const tmp = this.fresh(`ca${i}`);
      lines.push(`const ${tmp} = (${this.emitComp(arg.value)}).next();`);
      lines.push(`if (${tmp}.done) return;`);
      names.push(`${tmp}.value`);
    });
    lines.push(delegate ? `yield* ${buildCall(names)};` : `yield ${buildCall(names)};`);
    return `(function* () {\n${indent(lines.join("\n"), 1)}\n})()`;
  }

  /** Compiles `expr` to a TypeScript expression that gives a `Computation`. */
  private emitComp(expr: Expr): string {
    switch (expr.kind) {
      case "IntLiteral":
        return `rt.one(${expr.value}n)`;
      case "FloatLiteral":
        return `rt.one(${jsFloatLiteral(expr.value)})`;
      case "CharLiteral":
        return `rt.one(${JSON.stringify(expr.value)})`;
      case "LogicLiteral":
        return `rt.one(${expr.value})`;
      case "StringLiteral":
        return this.emitStringLiteral(expr.parts);
      case "PathLiteral":
        return `rt.one(${JSON.stringify(expr.path)})`;
      case "ArrayLiteral": {
        // Each element may itself be fallible (an "or"-guarded array
        // literal admits a <decides> call as an element). The array
        // as a whole fails if any element fails, so this builds the
        // array inside a generator that checks each element's result.
        if (expr.elements.length === 0) return "rt.one([])";
        const lines: string[] = [];
        const names: string[] = [];
        expr.elements.forEach((el, i) => {
          const tmp = this.fresh(`ae${i}`);
          lines.push(`const ${tmp} = (${this.emitComp(el)}).next();`);
          lines.push(`if (${tmp}.done) return;`);
          names.push(`${tmp}.value`);
        });
        lines.push(`yield [${names.join(", ")}];`);
        return `(function* () {\n${indent(lines.join("\n"), 1)}\n})()`;
      }
      case "MapLiteral":
        return `rt.one(new rt.VMap([${expr.entries
          .map((entry) => `[${this.headExpr(entry.key)}, ${this.headExpr(entry.value)}]`)
          .join(", ")}]))`;
      case "OptionLiteral":
        return expr.value === null
          ? "rt.one(rt.none())"
          : `rt.one(rt.some(${this.headExpr(expr.value)}))`;
      case "LogicCoerceExpr":
        // `logic{expr}` runs `expr` in a transaction and gives `true`
        // on success or `false` on failure, undoing any state
        // change the body made before it failed.
        return `rt.one(!((rt.transact(function* () { yield* ${this.emitComp(expr.value)}; })).next().done))`;
      case "TupleExpr":
        return `rt.one(rt.vtuple(${expr.elements.map((e) => this.headExpr(e)).join(", ")}))`;
      case "Identifier":
        return this.emitIdentifierComp(expr);
      case "UnaryExpr":
        return this.emitUnaryComp(expr);
      case "TypeValueExpr":
        // A type used as a value, for example `[]int` as a type
        // argument. The runtime has no type-value model yet, so
        // this gives a placeholder name for the type.
        return `rt.one(${JSON.stringify(expr.type.kind)})`;
      case "PostfixExpr":
        return `rt.query(${this.headExpr(expr.operand)})`;
      case "BinaryExpr":
        return this.emitBinaryComp(expr);
      case "CallExpr":
        return this.emitCallComp(expr);
      case "MemberExpr":
        return this.emitMemberComp(expr);
      case "ArchetypeExpr":
        return this.emitArchetypeComp(expr);
      case "DefinitionExpr":
        return this.emitDefinitionComp(expr);
      case "SetExpr": {
        const { lines, valueVar } = this.emitSetLines(expr);
        return `(function* () {\n${indent(lines.join("\n"), 1)}\n  yield ${valueVar};\n})()`;
      }
      case "VarDeclExpr":
        this.cellNames.add(expr.name);
        return `(function () { ${expr.name} = new rt.Cell(${this.headExpr(expr.value)}); return rt.one(undefined); })()`;
      case "IfExpr":
        return this.emitIfComp(expr);
      case "Block":
        return this.emitBlockComp(expr.body);
      case "BreakExpr":
        return "(function () { rt.throwBreak(); })()";
      case "AssertExpr":
        return `(function () { ${this.emitAssertStatement(expr)} return rt.one(undefined); })()`;
      case "ReturnExpr":
        throw new Error("emit: return is only supported directly inside a function body");
      case "SyncExpr":
        return `rt.one(await rt.sync([${expr.arms.map((a) => this.emitArm(a)).join(", ")}], $token))`;
      case "RaceExpr":
        return `rt.one(await rt.race([${expr.arms.map((a) => this.emitArm(a)).join(", ")}], $token))`;
      case "RushExpr":
        return `rt.one(await rt.rush([${expr.arms.map((a) => this.emitArm(a)).join(", ")}], $token))`;
      case "BranchExpr":
        return (
          `rt.one((function () { ` +
          expr.arms.map((a) => `rt.branch(${this.emitArm(a)}, $token, $branches);`).join(" ") +
          ` return undefined; })())`
        );
      case "SpawnExpr":
        return `rt.one(rt.spawn(${this.emitArm(expr.body)}))`;
      case "ForExpr":
        return this.emitForComp(expr);
      case "ModuleDecl":
        return `rt.one(${this.emitModuleObject(expr)})`;
      case "FunctionDef":
        // A local function definition used in expression position.
        // `var`, not a function declaration, keeps the name visible
        // outside this IIFE's own block, for a caller that reads it
        // straight from the enclosing scope (see clause handling).
        return `(function () { ${this.emitLocalFunctionStatement(expr)} return rt.one(undefined); })()`;
      default:
        throw new Error(`emit: expression kind "${expr.kind}" is not supported`);
    }
  }

  /**
   * Emits a module's members as a plain object literal wrapped in an
   * IIFE. Each member becomes a property, so a qualified access, for
   * example `M.Foo`, reads it off the object.
   */
  private emitModuleObject(expr: Extract<Expr, { kind: "ModuleDecl" }>): string {
    const memberLines: string[] = [];
    const names: string[] = [];
    for (const member of expr.members) {
      if (member.kind === "FunctionDef") {
        memberLines.push(this.emitFunctionDef(member));
        names.push(member.name);
      } else if (member.kind === "DefinitionExpr") {
        memberLines.push(`const ${member.name} = ${this.headExpr(member.value)};`);
        names.push(member.name);
      } else if (member.kind === "VarDeclExpr") {
        this.cellNames.add(member.name);
        memberLines.push(`const ${member.name} = new rt.Cell(${this.headExpr(member.value)});`);
        names.push(member.name);
      } else {
        memberLines.push(`${this.headExpr(member)};`);
      }
    }
    const body = memberLines.join("\n");
    const obj = `{ ${names.join(", ")} }`;
    return `(() => {\n${indent(body, 1)}\n  return ${obj};\n})()`;
  }


  /**
   * Emits one arm of a concurrency expression, or a `spawn` body, as
   * an async arrow function that takes its own cancellation token.
   * A `return` inside the arm throws `rt.ReturnSignal`, so it exits
   * the enclosing function, not just this arrow function.
   */
  private emitArm(body: Expr): string {
    const wasInArm = this.inArm;
    this.inArm = true;
    const stmts = statementsOf(body);
    const { body: bodyLines, defers } = this.emitFunctionBodyStatements(stmts);
    this.inArm = wasInArm;
    let inner = bodyLines.join("\n");
    if (defers.length > 0) {
      const finallyLines = [...defers].reverse().map((d) => this.emitDiscardStatement(d));
      inner =
        "try {\n" +
        indent(inner, 1) +
        "\n} finally {\n" +
        indent(finallyLines.join("\n"), 1) +
        "\n}";
    }
    return `(async ($token) => {\n${indent(inner, 1)}\n})`;
  }

  /**
   * Emits a member access. `E.A` on a known enum name gives the
   * enum member value directly; every other member access reads a
   * field off the target's runtime value.
   */
  private emitMemberComp(expr: MemberExpr): string {
    if (expr.target.kind === "Identifier" && this.enums.has(expr.target.name)) {
      return `rt.one(rt.enumValue(${JSON.stringify(expr.target.name)}, ${JSON.stringify(expr.name)}))`;
    }
    if (expr.name === "Length") {
      return `rt.one(rt.containerLength(${this.headExpr(expr.target)}))`;
    }
    // `rt.bindMethod` binds a method value to its target, so a
    // caller can pass `Obj.Method` as a plain function value with
    // `Self` still correct inside the method body.
    return `rt.one(rt.bindMethod(${this.headExpr(expr.target)}, ${JSON.stringify(expr.name)}))`;
  }

  /**
   * Emits a struct or class archetype construction. Each field takes
   * the value given in the archetype, or its declared default when
   * the archetype omits it. Analysis already checked that every
   * field without a default is given. A class instantiates as a real
   * TypeScript class instance, giving it identity equality. A struct
   * instantiates as a plain object, giving it structural equality.
   */
  private emitArchetypeComp(expr: Extract<Expr, { kind: "ArchetypeExpr" }>): string {
    // A parametric type instantiation, such as `Pair(int, string)`,
    // names its class or interface with a call. The transpiler
    // erases the type arguments; it reads the class name from the
    // call's callee.
    const typeName =
      expr.type.kind === "Identifier"
        ? expr.type.name
        : expr.type.kind === "CallExpr" && expr.type.callee.kind === "Identifier"
          ? expr.type.callee.name
          : null;
    const classInfo = typeName !== null ? this.classes.get(typeName) : undefined;
    if (classInfo !== undefined) {
      return this.emitCheckedFields(expr, classInfo.mergedFields, (assigns) => `new ${typeName}({ ${assigns} })`);
    }
    const info = typeName !== null ? this.structs.get(typeName) : undefined;
    if (info === undefined) {
      throw new Error("emit: archetype construction is supported only for known struct or class types");
    }
    return this.emitCheckedFields(expr, info.fields, (assigns) => `{ ${assigns} }`);
  }

  /**
   * Builds a generator IIFE that checks each field value's
   * computation before it constructs the archetype. A fallible
   * field value, such as a `for` body that can fail, makes the
   * whole construction fail instead of running with an undefined
   * field.
   */
  private emitCheckedFields(
    expr: Extract<Expr, { kind: "ArchetypeExpr" }>,
    fields: { name: string; default: Expr | null }[],
    buildValue: (assigns: string) => string
  ): string {
    const lines: string[] = [];
    const assigns: string[] = [];
    fields.forEach((field, i) => {
      const given = expr.fields.find((f) => f.name === field.name);
      const valueExpr = given !== undefined ? given.value : field.default;
      if (valueExpr === null) {
        throw new Error(`emit: field "${field.name}" has no value and no default`);
      }
      const tmp = this.fresh(`fv${i}`);
      lines.push(`const ${tmp} = (${this.emitComp(valueExpr)}).next();`);
      lines.push(`if (${tmp}.done) return;`);
      assigns.push(`${field.name}: ${tmp}.value`);
    });
    lines.push(`yield ${buildValue(assigns.join(", "))};`);
    return `(function* () {\n${indent(lines.join("\n"), 1)}\n})()`;
  }

  private emitStringLiteral(parts: (string | Expr)[]): string {
    if (parts.every((p) => typeof p === "string")) {
      return `rt.one(${JSON.stringify(parts.join(""))})`;
    }
    const pieces = parts.map((p) => (typeof p === "string" ? escapeTemplate(p) : `\${${this.headExpr(p)}}`));
    return `rt.one(\`${pieces.join("")}\`)`;
  }

  private emitIdentifierComp(expr: Identifier): string {
    if (expr.name === "Self" && this.currentClass !== null) {
      return "rt.one($self)";
    }
    if (this.currentClass?.fields.has(expr.name)) {
      return `rt.one($self.${expr.name})`;
    }
    if (this.cellNames.has(expr.name)) {
      return `rt.one(${expr.name}.value)`;
    }
    return `rt.one(${expr.name})`;
  }

  private emitUnaryComp(expr: UnaryExpr): string {
    if (expr.op === "not") {
      return `rt.vnot(${this.emitComp(expr.operand)})`;
    }
    if (expr.op === "-" || expr.op === "+") {
      const userFns = this.prefixOperatorFns.get(expr.op);
      if (userFns !== undefined && userFns.length > 0) {
        return `rt.one(rt.dispatchUnary(${JSON.stringify(expr.op)}, ${this.headExpr(expr.operand)}, [${userFns.join(", ")}]))`;
      }
    }
    if (expr.op === "-") {
      return `rt.one(-(${this.headExpr(expr.operand)}))`;
    }
    // Unary "+" is the identity for both int and float in Verse.
    return `rt.one(${this.headExpr(expr.operand)})`;
  }

  private emitBinaryComp(expr: BinaryExpr): string {
    const left = expr.left;
    const right = expr.right;
    if ((expr.op === "+" || expr.op === "-" || expr.op === "*" || expr.op === "/")) {
      const userFns = this.binaryOperatorFns.get(expr.op);
      if (userFns !== undefined && userFns.length > 0) {
        return `rt.one(rt.dispatchBinary(${JSON.stringify(expr.op)}, ${this.headExpr(left)}, ${this.headExpr(right)}, [${userFns.join(", ")}]))`;
      }
    }
    switch (expr.op) {
      case "+":
        return `rt.one(rt.vadd(${this.headExpr(left)}, ${this.headExpr(right)}))`;
      case "-":
      case "*":
      case "/":
        return `rt.one((${this.headExpr(left)}) ${expr.op} (${this.headExpr(right)}))`;
      case "=":
        return `rt.veq(${this.headExpr(left)}, ${this.headExpr(right)})`;
      case "<>":
        return `rt.vne(${this.headExpr(left)}, ${this.headExpr(right)})`;
      case "<":
        return `rt.vlt(${this.headExpr(left)}, ${this.headExpr(right)})`;
      case "<=":
        return `rt.vle(${this.headExpr(left)}, ${this.headExpr(right)})`;
      case ">":
        return `rt.vgt(${this.headExpr(left)}, ${this.headExpr(right)})`;
      case ">=":
        return `rt.vge(${this.headExpr(left)}, ${this.headExpr(right)})`;
      case "or":
        return `rt.or(() => (${this.emitComp(left)}), () => (${this.emitComp(right)}))`;
      case "and": {
        const tmp = this.fresh("a");
        return (
          `(function () { const ${tmp} = (${this.emitComp(left)}).next(); ` +
          `if (${tmp}.done) { return rt.fail(); } return ${this.emitComp(right)}; })()`
        );
      }
      default:
        throw new Error(`emit: binary operator "${expr.op}" is not supported`);
    }
  }

  private emitCallComp(expr: CallExpr): string {
    if (
      expr.callee.kind === "Identifier" &&
      (expr.callee.name === "assert_valid" || expr.callee.name === "assert_runtime_error") &&
      expr.args.length > 0
    ) {
      const body = expr.args[expr.args.length - 1]!.value;
      if (expr.callee.name === "assert_valid") {
        const assertNode: Extract<Expr, { kind: "AssertExpr" }> = {
          kind: "AssertExpr",
          body,
          pos: expr.pos,
        };
        return `(function () { ${this.emitAssertStatement(assertNode)} return rt.one(undefined); })()`;
      }
      return `(function () { ${this.emitAssertRuntimeErrorStatement(body, expr.pos)} return rt.one(undefined); })()`;
    }
    if (
      expr.callee.kind === "Identifier" &&
      expr.callee.name === "assert_roundtrip" &&
      expr.args.length > 0
    ) {
      // `assert_roundtrip{...}` checks the reference compiler's own
      // parser and printer round-trip a cursor position. This
      // transpiler has no printer to round-trip, so it only
      // evaluates the wrapped body for its side effects.
      const body = expr.args[expr.args.length - 1]!.value;
      return `(function () { ${this.emitComp(body)}; return rt.one(undefined); })()`;
    }
    if (expr.callee.kind === "Identifier" && expr.callee.name === "Err") {
      const message = expr.args[0] ? this.headExpr(expr.args[0].value) : `""`;
      return `rt.one(rt.verseErr(${message}))`;
    }
    if (expr.callee.kind === "Identifier" && expr.callee.name === "Sleep") {
      const firstArg = expr.args[0];
      const seconds = firstArg ? this.headExpr(firstArg.value) : "0";
      return `rt.one(await rt.sleep(${seconds}, $token))`;
    }
    if (expr.callee.kind === "Identifier" && expr.callee.name === "NextTick" && expr.args.length === 0) {
      return `rt.one(await rt.nextTick($token))`;
    }
    if (expr.callee.kind === "Identifier" && expr.callee.isSuper && this.currentClass?.methods.has(expr.callee.name)) {
      // `(super:)Method()` calls the base class's method directly,
      // bypassing this class's override.
      const methodInfo = this.currentClass.methods.get(expr.callee.name) as { decides: boolean };
      const args = expr.args.map((a) => this.headExpr(a.value)).join(", ");
      return methodInfo.decides
        ? `super.${expr.callee.name}(${args})`
        : `rt.one(super.${expr.callee.name}(${args}))`;
    }
    if (expr.callee.kind === "Identifier" && this.currentClass?.methods.has(expr.callee.name)) {
      const methodInfo = this.currentClass.methods.get(expr.callee.name) as { decides: boolean };
      const args = expr.args.map((a) => this.headExpr(a.value)).join(", ");
      return methodInfo.decides
        ? `($self).${expr.callee.name}(${args})`
        : `rt.one(($self).${expr.callee.name}(${args}))`;
    }
    if (expr.callee.kind === "Identifier" && this.functions.has(expr.callee.name)) {
      const info = this.functions.get(expr.callee.name) as FunctionInfo;
      const calleeName = expr.callee.name;
      if (info.suspends) {
        const args = expr.args.map((a) => this.headExpr(a.value)).join(", ");
        const allArgs = args.length > 0 ? `${args}, $token` : "$token";
        return `rt.one(await ${calleeName}(${allArgs}))`;
      }
      if (info.decides) {
        return this.emitCheckedCall(expr.args as Arg[], (names) => `${calleeName}(${names.join(", ")})`, true);
      }
      return this.emitCheckedCall(expr.args as Arg[], (names) => `${calleeName}(${names.join(", ")})`, false);
    }
    if (expr.callee.kind === "Identifier" && this.parametricNames.has(expr.callee.name) && !expr.bracket) {
      // A bare call on a parametric name, such as `Pair(int, string)`,
      // instantiates the generic type. The emitter erases the type
      // arguments; it treats the call as the plain, shared name.
      return `rt.one(${expr.callee.name})`;
    }
    if (expr.callee.kind === "Identifier" && this.classes.has(expr.callee.name)) {
      // A call on a class name, `C[e]`, is a dynamic cast: it gives
      // the value when it is an instance of `C`, and fails otherwise.
      const firstArg = expr.args[0];
      if (!firstArg) {
        throw new Error("emit: a class cast requires exactly one argument");
      }
      return `rt.classCast(${expr.callee.name}, ${this.headExpr(firstArg.value)})`;
    }
    if (expr.callee.kind === "MemberExpr") {
      const containerCall = this.emitContainerMethodComp(expr.callee, expr.args);
      if (containerCall !== null) {
        return containerCall;
      }
      if (expr.bracket && !this.isKnownMethodName(expr.callee.name)) {
        // A bracket call after a member access, such as `D.A[0]`, is
        // a fallible index into the field's value. It is not a
        // method call, since no registered class declares a method
        // with this name.
        const container = this.headExpr(expr.callee);
        const firstArg = expr.args[0];
        if (!firstArg) {
          throw new Error("emit: indexing requires exactly one argument");
        }
        return `rt.vindex(${container}, ${this.headExpr(firstArg.value)})`;
      }
      const methodName = expr.callee.name;
      const targetExpr = this.headExpr(expr.callee.target);
      const args = expr.args.map((a) => this.headExpr(a.value)).join(", ");
      if (methodName === "Await") {
        // `task(t).Await()` is a runtime suspension point: it
        // suspends until the spawned task settles.
        return `rt.one(await (${targetExpr}).Await())`;
      }
      const decides = this.methodDecides(methodName);
      return decides
        ? `(${targetExpr}).${methodName}(${args})`
        : `rt.one((${targetExpr}).${methodName}(${args}))`;
    }
    if (expr.callee.kind === "Identifier" && this.isFunctionValueParam(expr.callee.name)) {
      // A call on a higher-order parameter, such as `F(X)` where `F`
      // has a function type, invokes the received function value
      // directly. It is not a container index.
      const calleeName = expr.callee.name;
      return this.emitCheckedCall(
        expr.args as Arg[],
        (names) => `(${calleeName})(${names.join(", ")})`,
        false
      );
    }
    // Not a known function: treat this call as a fallible index into an
    // array, a tuple, or a map.
    const container = this.headExpr(expr.callee);
    const firstArg = expr.args[0];
    if (!firstArg) {
      throw new Error("emit: indexing requires exactly one argument");
    }
    return `rt.vindex(${container}, ${this.headExpr(firstArg.value)})`;
  }

  /**
   * Emits a call to a documented array or string container method,
   * for example `.Find[x]` or `.RemoveAllElements(x)`. Gives `null`
   * when `member.name` names no known container method, so the
   * caller can fall back to its own handling.
   */
  private emitContainerMethodComp(member: MemberExpr, callArgs: Arg[]): string | null {
    const target = this.headExpr(member.target);
    const args = callArgs.map((a) => this.headExpr(a.value));
    switch (member.name) {
      case "Find":
        return `rt.arrayFind(${target}, ${args[0]})`;
      case "Insert":
        return `rt.arrayInsert(${target}, ${args[0]}, ${args[1]})`;
      case "Remove":
        return `rt.containerRemove(${target}, ${args[0]}, ${args[1]})`;
      case "RemoveElement":
        return `rt.arrayRemoveElement(${target}, ${args[0]})`;
      case "RemoveFirstElement":
        return `rt.arrayRemoveFirstElement(${target}, ${args[0]})`;
      case "RemoveAllElements":
        return `rt.one(rt.arrayRemoveAllElements(${target}, ${args[0]}))`;
      case "ReplaceElement":
        return `rt.arrayReplaceElement(${target}, ${args[0]}, ${args[1]})`;
      case "ReplaceFirstElement":
        return `rt.arrayReplaceFirstElement(${target}, ${args[0]}, ${args[1]})`;
      case "ReplaceAllElements":
        return `rt.one(rt.arrayReplaceAllElements(${target}, ${args[0]}, ${args[1]}))`;
      case "ReplaceAll":
        return `rt.one(rt.arrayReplaceAll(${target}, ${args[0]}, ${args[1]}))`;
      default:
        return null;
    }
  }

  /**
   * Tells whether a method name has the `<decides>` effect, checked
   * across every registered class. Verse requires an override to
   * keep the exact signature of the method it overrides, so one
   * method name has one effect signature across a class hierarchy.
   */
  private methodDecides(methodName: string): boolean {
    for (const info of this.classes.values()) {
      const methodInfo = info.mergedMethods.get(methodName);
      if (methodInfo !== undefined) return methodInfo.decides;
    }
    return false;
  }

  /** Tells whether any registered class declares a method with this name. */
  private isKnownMethodName(methodName: string): boolean {
    for (const info of this.classes.values()) {
      if (info.mergedMethods.has(methodName)) return true;
    }
    return false;
  }

  private emitDefinitionComp(expr: DefinitionExpr): string {
    const tmp = this.fresh("v");
    return (
      `(function () { const ${tmp} = ${this.headExpr(expr.value)}; ` +
      `${expr.name} = ${tmp}; return rt.one(${tmp}); })()`
    );
  }

  /** Emits a multi-statement `Block` used in value position. */
  private emitBlockComp(stmts: Expr[]): string {
    if (stmts.length === 0) {
      return "rt.one(undefined)";
    }
    const throwaway: Expr[] = [];
    const lines: string[] = [];
    for (let i = 0; i < stmts.length - 1; i += 1) {
      lines.push(...this.emitStatement(stmts[i] as Expr, throwaway));
    }
    const last = stmts[stmts.length - 1] as Expr;
    const body =
      lines.length > 0
        ? `${lines.join("\n")}\nreturn ${this.emitComp(last)};`
        : `return ${this.emitComp(last)};`;
    return `(function () {\n${indent(body, 1)}\n})()`;
  }

  /**
   * Emits an `if`/`then`/`else` used as a statement, not a value. This
   * form supports `return` inside a branch, since it compiles to a
   * genuine TypeScript `if`/`else`, not a value-giving closure.
   */
  private emitIfStatement(expr: IfExpr, isFinal: boolean, defers: Expr[]): string {
    const clauses = clausesOf(expr.cond);
    const names = definitionNamesIn(clauses);
    const declares = names.map((n) => `let ${n};`).join("\n");
    const chain = clauses
      .map((clause, i) => this.emitClauseStatement(clause, i === clauses.length - 1))
      .join("\n");
    const resultVar = this.fresh("r");
    const thenLines = this.emitStatementList(statementsOf(expr.then), isFinal, defers);

    const lines: string[] = [];
    if (declares) {
      lines.push(declares);
    }
    lines.push(`const ${resultVar} = (rt.transact(function* () {`);
    lines.push(indent(chain, 1));
    lines.push("})).next();");
    lines.push(`if (!${resultVar}.done) {`);
    lines.push(indent(thenLines.join("\n"), 1));
    if (expr.else !== null) {
      const elseLines = this.emitStatementList(statementsOf(expr.else), isFinal, defers);
      lines.push("} else {");
      lines.push(indent(elseLines.join("\n"), 1));
      lines.push("}");
    } else {
      lines.push("}");
    }
    return `{\n${indent(lines.join("\n"), 1)}\n}`;
  }

  /**
   * Emits a list of statements. Every statement but the last uses
   * `emitStatement`. The last uses `emitFinalStatement` when
   * `isFinal` is true, matching the caller's own position.
   */
  private emitStatementList(stmts: Expr[], isFinal: boolean, defers: Expr[]): string[] {
    const lines: string[] = [];
    for (let i = 0; i < stmts.length; i += 1) {
      const stmt = stmts[i] as Expr;
      const isLast = i === stmts.length - 1;
      if (!isLast) {
        lines.push(...this.emitStatement(stmt, defers));
        continue;
      }
      lines.push(...(isFinal ? this.emitFinalStatement(stmt, defers) : this.emitStatement(stmt, defers)));
    }
    if (stmts.length === 0 && isFinal) {
      lines.push("return undefined;");
    }
    return lines;
  }

  /**
   * Emits an `if`/`then`/`else`. The condition runs inside a
   * transaction, so a failed condition rolls back any `set` writes
   * made while evaluating it. Names bound by `:=` clauses in the
   * condition stay visible in the `then` branch.
   */
  private emitIfComp(expr: IfExpr): string {
    const clauses = clausesOf(expr.cond);
    const names = definitionNamesIn(clauses);
    const declares = names.map((n) => `let ${n};`).join("\n");
    const chain = clauses
      .map((clause, i) => this.emitClauseStatement(clause, i === clauses.length - 1))
      .join("\n");
    const resultVar = this.fresh("r");
    const thenExpr = this.emitComp(expr.then);
    const elseExpr = expr.else ? this.emitComp(expr.else) : "rt.fail()";

    const lines: string[] = [];
    if (declares) {
      lines.push(declares);
    }
    lines.push(`const ${resultVar} = (rt.transact(function* () {`);
    lines.push(indent(chain, 1));
    lines.push("})).next();");
    lines.push(`if (!${resultVar}.done) { return ${thenExpr}; }`);
    lines.push(`return ${elseExpr};`);

    return `(function () {\n${indent(lines.join("\n"), 1)}\n})()`;
  }
}

// --- Free helper functions ------------------------------------------

/** Gives the clause list of a failure-context expression (an `if` condition
 * or a `<decides>` body): the items of a `Block`, or a single-item list. */
function clausesOf(expr: Expr): Expr[] {
  return expr.kind === "Block" ? expr.body : [expr];
}

/** Gives the statement list of a block-shaped body: a `Block`'s items,
 * or a single-item list. */
function statementsOf(expr: Expr): Expr[] {
  return expr.kind === "Block" ? expr.body : [expr];
}

/** Gives the names bound by top-level `DefinitionExpr` clauses. These
 * need a `let` declaration outside the failure-context chain. */
function definitionNamesIn(clauses: Expr[]): string[] {
  const names: string[] = [];
  for (const clause of clauses) {
    if (clause.kind === "DefinitionExpr" || clause.kind === "VarDeclExpr") {
      names.push(clause.name);
    }
  }
  return names;
}

/** Indents every line of `text` by `depth` levels of two spaces. */
function indent(text: string, depth: number): string {
  const prefix = "  ".repeat(depth);
  return text
    .split("\n")
    .map((line) => (line.length > 0 ? prefix + line : line))
    .join("\n");
}

/** Formats a float value as a TypeScript number literal. */
function jsFloatLiteral(value: number): string {
  if (Number.isInteger(value)) {
    return `${value}.0`;
  }
  return `${value}`;
}

/**
 * Escapes text for use inside a TypeScript template literal.
 * Control characters become escape sequences, so the literal stays
 * on one source line. A real newline in the literal would let the
 * `indent` helper push spaces into the runtime string value.
 */
function escapeTemplate(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
    .replace(/\0/g, "\\0");
}

/** Emits a full TypeScript module for `program`. */
export function emitProgram(program: Program, options?: EmitProgramOptions): string {
  return new Emitter().emitProgram(program, options);
}

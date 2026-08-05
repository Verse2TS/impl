// AST node types for the Verse parser.
//
// Every node has a `kind` tag and a `pos` field. `pos` gives the
// 1-based line and column of the token that starts the node.

/** A 1-based source position. */
export interface Pos {
  line: number;
  column: number;
}

/** The root of a parsed program. `body` holds top-level items. */
export interface Program {
  kind: "Program";
  body: Expr[];
  pos: Pos;
}

// --- Type expressions ---------------------------------------------

export type TypeExpr =
  | NamedType
  | OptionType
  | ArrayType
  | MapType
  | TupleType
  | FunctionType;

export interface NamedType {
  kind: "NamedType";
  name: string;
  pos: Pos;
}

/**
 * A function type, such as the signature of a higher-order function
 * parameter. The transpiler treats this as an opaque callable. It
 * does not check parameter or return types against it.
 */
export interface FunctionType {
  kind: "FunctionType";
  pos: Pos;
}

export interface OptionType {
  kind: "OptionType";
  element: TypeExpr;
  pos: Pos;
}

export interface ArrayType {
  kind: "ArrayType";
  element: TypeExpr;
  pos: Pos;
}

export interface MapType {
  kind: "MapType";
  key: TypeExpr;
  value: TypeExpr;
  pos: Pos;
}

export interface TupleType {
  kind: "TupleType";
  elements: TypeExpr[];
  pos: Pos;
}

// --- Supporting shapes ----------------------------------------------

/** One call argument. A named argument carries `?Name := value`. */
export interface Arg {
  name: string | null;
  value: Expr;
}

/** One parameter of a function definition. */
export interface Param {
  name: string;
  type: TypeExpr;
}

/** One field assignment inside an archetype instantiation. */
export interface ArchetypeField {
  name: string;
  value: Expr;
}

/** One entry of a map literal. */
export interface MapEntry {
  key: Expr;
  value: Expr;
}

/** One field declaration inside a class, struct, or interface body.
 * `default` holds the field's default value expression, or `null`
 * when the field has no default and a constructor must supply it. */
export interface FieldDecl {
  kind: "FieldDecl";
  name: string;
  type: TypeExpr;
  default: Expr | null;
  /** True when the field uses `var`. A `var` field allows `set` after construction. */
  mutable: boolean;
  pos: Pos;
}

// --- Expression nodes -------------------------------------------------

export type Expr =
  | IntLiteral
  | FloatLiteral
  | CharLiteral
  | StringLiteral
  | PathLiteral
  | LogicLiteral
  | ArrayLiteral
  | MapLiteral
  | OptionLiteral
  | LogicCoerceExpr
  | TupleExpr
  | Identifier
  | UnaryExpr
  | TypeValueExpr
  | PostfixExpr
  | BinaryExpr
  | RangeExpr
  | CallExpr
  | MemberExpr
  | ArchetypeExpr
  | DefinitionExpr
  | VarDeclExpr
  | SetExpr
  | FunctionDef
  | Block
  | IfExpr
  | ForExpr
  | LoopExpr
  | BreakExpr
  | ReturnExpr
  | DeferExpr
  | ClassDecl
  | StructDecl
  | EnumDecl
  | InterfaceDecl
  | ModuleDecl
  | FieldDecl
  | AssertExpr
  | SyncExpr
  | RaceExpr
  | RushExpr
  | BranchExpr
  | SpawnExpr;

export interface IntLiteral {
  kind: "IntLiteral";
  value: bigint;
  pos: Pos;
}

export interface FloatLiteral {
  kind: "FloatLiteral";
  value: number;
  pos: Pos;
}

export interface CharLiteral {
  kind: "CharLiteral";
  value: string;
  pos: Pos;
}

export interface StringLiteral {
  kind: "StringLiteral";
  parts: (string | Expr)[];
  pos: Pos;
}

/**
 * A module path literal, for example `/Verse.org/Verse`. Verse uses
 * these to name modules and packages. The transpiler has no module
 * graph, so this carries the path text and has no run-time effect
 * beyond that text.
 */
export interface PathLiteral {
  kind: "PathLiteral";
  path: string;
  pos: Pos;
}

export interface LogicLiteral {
  kind: "LogicLiteral";
  value: boolean;
  pos: Pos;
}

export interface ArrayLiteral {
  kind: "ArrayLiteral";
  elements: Expr[];
  pos: Pos;
}

export interface MapLiteral {
  kind: "MapLiteral";
  entries: MapEntry[];
  pos: Pos;
}

export interface OptionLiteral {
  kind: "OptionLiteral";
  value: Expr | null;
  pos: Pos;
}

export interface LogicCoerceExpr {
  kind: "LogicCoerceExpr";
  value: Expr;
  pos: Pos;
}

export interface TupleExpr {
  kind: "TupleExpr";
  elements: Expr[];
  pos: Pos;
}

export interface Identifier {
  kind: "Identifier";
  name: string;
  pos: Pos;
  /** True when a `(super:)` qualifier came before this name. */
  isSuper?: boolean;
}

export interface UnaryExpr {
  kind: "UnaryExpr";
  // "?" is a prefix operator here, not the postfix decides-query.
  // It marks an option type used as a value, for example `?int` as
  // a type argument to a parametric class.
  op: "-" | "+" | "not" | "?";
  operand: Expr;
  pos: Pos;
}

/**
 * A type expression written directly where a value is expected, for
 * example `[]int` or `[int]string` as a type argument to a
 * parametric class. Verse treats types as first-class values.
 */
export interface TypeValueExpr {
  kind: "TypeValueExpr";
  type: TypeExpr;
  pos: Pos;
}

export interface PostfixExpr {
  kind: "PostfixExpr";
  op: "?" | "^";
  operand: Expr;
  pos: Pos;
}

export interface BinaryExpr {
  kind: "BinaryExpr";
  op: string;
  left: Expr;
  right: Expr;
  pos: Pos;
}

export interface RangeExpr {
  kind: "RangeExpr";
  from: Expr;
  to: Expr;
  pos: Pos;
}

export interface CallExpr {
  kind: "CallExpr";
  callee: Expr;
  args: Arg[];
  bracket: boolean;
  pos: Pos;
}

export interface MemberExpr {
  kind: "MemberExpr";
  target: Expr;
  name: string;
  pos: Pos;
}

export interface ArchetypeExpr {
  kind: "ArchetypeExpr";
  type: Expr;
  fields: ArchetypeField[];
  pos: Pos;
}

export interface DefinitionExpr {
  kind: "DefinitionExpr";
  name: string;
  type: TypeExpr | null;
  value: Expr;
  /**
   * Names of type parameters on a parametric definition, such as `t`
   * in `Pair(t:type) := class { ... }`. The transpiler erases these
   * at emit time; it keeps the names only so analysis can treat them
   * as opaque type names in scope.
   */
  typeParams?: string[];
  pos: Pos;
}

export interface VarDeclExpr {
  kind: "VarDeclExpr";
  name: string;
  type: TypeExpr;
  value: Expr;
  pos: Pos;
}

export interface SetExpr {
  kind: "SetExpr";
  op: "=" | "+=" | "-=" | "*=" | "/=";
  target: Expr;
  value: Expr;
  pos: Pos;
}

export interface FunctionDef {
  kind: "FunctionDef";
  name: string;
  params: Param[];
  returnType: TypeExpr | null;
  effects: string[];
  body: Expr | null;
  /** Attributes written right after the name, such as `<override>`. */
  attributes: string[];
  /** True when the body is the `external {}` marker. */
  isExternal?: boolean;
  /** Set from a preceding `@npm(...)` attribute. */
  npmImport?: { module: string; symbol?: string };
  pos: Pos;
}

export interface Block {
  kind: "Block";
  body: Expr[];
  pos: Pos;
}

export interface IfExpr {
  kind: "IfExpr";
  cond: Expr;
  then: Expr;
  else: Expr | null;
  pos: Pos;
}

export interface ForExpr {
  kind: "ForExpr";
  binder: string | null;
  /** The key/index name in a `Key -> Value : Source` header. Null when
   * the header does not use the pair form. */
  keyBinder: string | null;
  source: Expr;
  filters: Expr[];
  body: Expr;
  pos: Pos;
}

export interface LoopExpr {
  kind: "LoopExpr";
  body: Expr;
  pos: Pos;
}

export interface BreakExpr {
  kind: "BreakExpr";
  pos: Pos;
}

export interface ReturnExpr {
  kind: "ReturnExpr";
  value: Expr | null;
  pos: Pos;
}

export interface DeferExpr {
  kind: "DeferExpr";
  body: Expr;
  pos: Pos;
}

export interface ClassDecl {
  kind: "ClassDecl";
  base: Expr | null;
  /** Extra base names past the first, when a class implements more than
   * one interface alongside its single base class or interface. */
  interfaces: Expr[];
  members: Expr[];
  pos: Pos;
}

export interface StructDecl {
  kind: "StructDecl";
  members: Expr[];
  pos: Pos;
}

export interface EnumDecl {
  kind: "EnumDecl";
  values: string[];
  pos: Pos;
}

export interface InterfaceDecl {
  kind: "InterfaceDecl";
  members: Expr[];
  pos: Pos;
}

export interface ModuleDecl {
  kind: "ModuleDecl";
  members: Expr[];
  pos: Pos;
}

/** An `assert{...}` check. It passes when `body` succeeds as a failure context. */
export interface AssertExpr {
  kind: "AssertExpr";
  body: Expr;
  pos: Pos;
}

// --- Concurrency expressions (chapter 14) ----------------------------

/** A `sync:` expression. It runs every arm and completes when all finish. */
export interface SyncExpr {
  kind: "SyncExpr";
  arms: Expr[];
  pos: Pos;
}

/** A `race:` expression. It completes with the first arm to finish, and cancels the rest. */
export interface RaceExpr {
  kind: "RaceExpr";
  arms: Expr[];
  pos: Pos;
}

/** A `rush:` expression. It completes with the first arm to finish, but does not cancel the rest. */
export interface RushExpr {
  kind: "RushExpr";
  arms: Expr[];
  pos: Pos;
}

/** A `branch:` expression. It starts its arms in the background and continues at once. */
export interface BranchExpr {
  kind: "BranchExpr";
  arms: Expr[];
  pos: Pos;
}

/** A `spawn{...}` expression. It starts `body` as an independent task and gives a task handle. */
export interface SpawnExpr {
  kind: "SpawnExpr";
  body: Expr;
  pos: Pos;
}

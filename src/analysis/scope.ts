// Scope chain for the semantic analyzer.
//
// A scope holds names defined at one nesting level. Lookup walks up
// the parent chain. The analyzer discards a scope after it finishes
// a block, so inner names stay invisible outside the block.

import type { Pos } from "../parser/index.ts";

/** Information the analyzer keeps about one defined name. */
export interface SymbolInfo {
  /** Position of the definition. */
  pos: Pos;
  /** True when `set` may target this name (the name is `var`). */
  mutable: boolean;
  /** True when the name is a function definition. */
  isFunction: boolean;
  /** True when the function has the `<decides>` effect. Ignored for non-functions. */
  decides: boolean;
  /** True when the function has the `<suspends>` effect. Ignored for non-functions. */
  suspends?: boolean;
  /** Set when the name is a struct type: its field list. */
  structFields?: { name: string; hasDefault: boolean }[];
  /** Set when the name is an enum type: its member names. */
  enumMembers?: Set<string>;
  /** Set when the name is a class type: its merged field list, own and inherited. */
  classFields?: { name: string; hasDefault: boolean; mutable: boolean }[];
  /** Set when the name is a class type: its merged method table, own and inherited. */
  classMethods?: Map<string, { decides: boolean }>;
  /** True when the name is a class declaration. */
  isClass?: boolean;
  /** True when the name is an interface declaration. */
  isInterface?: boolean;
  /** The name of the class this variable was constructed as, when known. */
  instanceOfClass?: string;
  /**
   * True when the name is a parametric definition, such as
   * `Pair(t:type) := class { ... }`. A call to this name passes
   * type arguments, not value arguments; the analyzer skips
   * identifier checks on those arguments.
   */
  isParametric?: boolean;
}

export class Scope {
  readonly parent: Scope | null;
  private readonly names = new Map<string, SymbolInfo>();

  constructor(parent: Scope | null) {
    this.parent = parent;
  }

  /** Looks up a name in this scope and in every enclosing scope. */
  lookup(name: string): SymbolInfo | null {
    let scope: Scope | null = this;
    while (scope !== null) {
      const found = scope.names.get(name);
      if (found !== undefined) return found;
      scope = scope.parent;
    }
    return null;
  }

  /** True when this scope, alone, already defines the name. */
  hasOwn(name: string): boolean {
    return this.names.has(name);
  }

  /** Records a definition in this scope. Call `hasOwn` first to detect duplicates. */
  define(name: string, info: SymbolInfo): void {
    this.names.set(name, info);
  }
}

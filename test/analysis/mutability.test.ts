// Tests for mutability checks (chapter 05).
//
// `:=` and `: type =` define an immutable name. `var` declares a
// mutable name. Only `var` names may appear as the target of `set`.
// A `var` write inside a failure context is allowed at analysis
// time; rollback on failure is a runtime concern, not a diagnostic.
//
// Diagnostic code used in this file:
//
//   "immutable-assignment" -- `set` targets a name that is not `var`
//
// This file is the RED step. The module `src/analysis/index.ts`
// does not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("set on an immutable name", () => {
  test("set X = 1 where X was defined with := gives a diagnostic", () => {
    const source =
      "X := 1\n" +
      "F() : void =\n" +
      "    set X = 2\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "immutable-assignment");
    expect(d).toBeDefined();
    expect(d!.line).toBe(3);
  });

  test("set X = 1 where X was defined with : type = also gives a diagnostic", () => {
    const source =
      "X : int = 1\n" +
      "F() : void =\n" +
      "    set X = 2\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "immutable-assignment");
    expect(d).toBeDefined();
  });
});

describe("set on a var", () => {
  test("set on a var is clean", () => {
    const source =
      "F() : void =\n" +
      "    var X : int = 1\n" +
      "    set X = 2\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "immutable-assignment")).toHaveLength(0);
  });

  test("a compound set on a var is clean", () => {
    const source =
      "F() : void =\n" +
      "    var X : int = 1\n" +
      "    set X += 2\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "immutable-assignment")).toHaveLength(0);
  });
});

describe("var writes inside a failure context", () => {
  test("a var write inside a <decides> function body gives no diagnostic", () => {
    const source =
      "F() <decides> : int =\n" +
      "    var X : int = 1\n" +
      "    set X = 2\n" +
      "    X\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "immutable-assignment")).toHaveLength(0);
  });

  test("a var write inside an if's then branch gives no diagnostic", () => {
    const source =
      "F() : void =\n" +
      "    var X : int = 1\n" +
      "    if:\n" +
      "        X > 0\n" +
      "    then:\n" +
      "        set X = 2\n" +
      "    else:\n" +
      "        set X = 0\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "immutable-assignment")).toHaveLength(0);
  });
});

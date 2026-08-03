// Tests for failure-context checks (chapter 08).
//
// A fallible expression may appear only where the language provides
// a failure context. This file checks the contexts named in chapter
// 08: the `if` condition, the body of a `<decides>` function, the
// operands of `not`/`and`/`or` in condition position, `for`
// generators and filters, and `option{}`. A fallible expression
// used anywhere else gives a diagnostic.
//
// Fallible expressions recognized by this milestone: array indexing
// (`X[i]`), comparisons (`=`, `<>`, `<`, `<=`, `>`, `>=`), the query
// operator (`?`), and calls to `<decides>` functions.
//
// Ruling on bare comparisons (see chapter 08, "Expressions in
// Decides"): a comparison such as `X = Y` is fallible. Chapter 08
// shows comparisons used only inside failure contexts (`if`
// conditions, `<decides>` bodies). This project rules that a bare
// comparison used as a top-level statement, outside any failure
// context, is fallible-expression misuse and gives the
// "unhandled-failure" diagnostic, the same as `X[0]` at top level.
//
// Diagnostic code used in this file:
//
//   "unhandled-failure" -- a fallible expression appears outside a failure context
//
// This file is the RED step. The module `src/analysis/index.ts`
// does not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("legal failure contexts", () => {
  test("array index in an if condition is clean", () => {
    const source =
      "Items : []int = array{1, 2, 3}\n" +
      "F() : int =\n" +
      "    if (Items[0] > 1) then 1 else 0\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });

  test("a [] call inside a <decides> function body is clean", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "G() <decides> : int =\n" +
      "    F[]\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });

  test("a fallible operand of not, inside an if condition, is clean", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "G() : int =\n" +
      "    if (not F[]) then 1 else 0\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });

  test("a fallible operand of or, inside an if condition, is clean", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "H() <decides> : int = 2\n" +
      "G() : int =\n" +
      "    if (F[] or H[]) then 1 else 0\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });

  test("a fallible for generator is clean", () => {
    const source =
      "Items : []int = array{1, 2, 3}\n" +
      "F() : int =\n" +
      "    for (Item : Items, Item > 1) { Item }\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });

  test("a fallible expression inside option{} is clean", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "G() : ?int =\n" +
      "    option{F[]}\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });
});

describe("illegal use outside a failure context", () => {
  test("X[0] at top level gives a diagnostic", () => {
    const source =
      "Items : []int = array{1, 2, 3}\n" +
      "X : int = Items[0]\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "unhandled-failure");
    expect(d).toBeDefined();
    expect(d!.line).toBe(2);
  });

  test("a bare comparison as a top-level statement gives a diagnostic", () => {
    const source =
      "X : int = 1\n" +
      "Y : int = 2\n" +
      "F() : void =\n" +
      "    X = Y\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "unhandled-failure");
    expect(d).toBeDefined();
    expect(d!.line).toBe(4);
  });

  test("a [] call outside any failure context gives a diagnostic", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "G() : int =\n" +
      "    Y := F[]\n" +
      "    Y\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "unhandled-failure");
    expect(d).toBeDefined();
    expect(d!.line).toBe(3);
  });

  test("the query operator outside a failure context gives a diagnostic", () => {
    const source =
      "B : logic = true\n" +
      "F() : logic =\n" +
      "    B?\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "unhandled-failure");
    expect(d).toBeDefined();
    expect(d!.line).toBe(3);
  });
});

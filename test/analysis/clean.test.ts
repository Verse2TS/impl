// Clean programs: well-formed Verse code that produces zero
// diagnostics. Shapes are simplified from
// `reference/verse-book/Tests/Failure.versetest` and chapter 13.
//
// This file is the RED step. The module `src/analysis/index.ts`
// does not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("well-formed programs give zero diagnostics", () => {
  test("a <transacts><decides> function with a fallible body", () => {
    const source =
      "ValidateHealth(Health : float) <transacts><decides> : void =\n" +
      "    Health > 0.0\n" +
      "    Health <= 100.0\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("an if/else with a fallible condition", () => {
    const source =
      "Score : int = 10\n" +
      "F() : int =\n" +
      "    if (Score > 5) then 1 else 0\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a for loop over a range", () => {
    const source =
      "Sum() : int =\n" +
      "    var Total : int = 0\n" +
      "    for (Item : (1..10)) { set Total += Item }\n" +
      "    Total\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a decides function calling another decides function with []", () => {
    const source =
      "ValidatePositive(X : int) <decides> : int =\n" +
      "    X > 0\n" +
      "Double(X : int) <decides> : int =\n" +
      "    Validated := ValidatePositive[X]\n" +
      "    Validated * 2\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

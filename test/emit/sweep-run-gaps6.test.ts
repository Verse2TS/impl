// Run-behavior tests for gaps found by conformance sweep loop 9.
//
// These cover fallible sub-expressions in three contexts: an array
// literal element, a function call argument, and an archetype
// field value. Each context now shares its own ambient failure
// context, so a fallible sub-expression can escape to an `or` or a
// `<decides>` caller instead of always reporting an error.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: a fallible array literal element", () => {
  test("an out-of-range index inside an array literal falls back through \"or\"", async () => {
    const source =
      "F():[]int =\n" +
      "    X := array{1, 2}\n" +
      "    array{X[5]} or array{9}\n" +
      "F()\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([9n]);
  });

  test("an in-range index inside an array literal keeps its own branch", async () => {
    const source =
      "F():[]int =\n" +
      "    X := array{1, 2}\n" +
      "    array{X[0]} or array{9}\n" +
      "F()\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n]);
  });
});

describe("sweep gap: a fallible call argument", () => {
  test("a <transacts> call with a failing index argument fails as a whole", async () => {
    const source =
      "class1 := class:\n" +
      "    Prop:int\n\n" +
      "C<constructor>(Prop:int)<transacts> := class1:\n" +
      "    Prop := Prop\n\n" +
      "assert:\n" +
      "    X := array{1, 2, 3}\n" +
      "    not C(X[9])\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(undefined);
  });

  test("a <transacts> call with a passing index argument succeeds", async () => {
    const source =
      "class1 := class:\n" +
      "    Prop:int\n\n" +
      "C<constructor>(Prop:int)<transacts> := class1:\n" +
      "    Prop := Prop\n\n" +
      "assert:\n" +
      "    X := array{1, 2, 3}\n" +
      "    (C(X[1])).Prop = 2\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(undefined);
  });
});

describe("sweep gap: a fallible archetype field value", () => {
  test("a failing field value escapes a <decides> function's construction", async () => {
    const source =
      "c := class{X:int}\n\n" +
      "F(I:int)<transacts><decides>:c = c{X := (array{1,2})[I]}\n\n" +
      "assert{not F[9]}\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(undefined);
  });

  test("a succeeding field value keeps the construction", async () => {
    const source =
      "c := class{X:[]int}\n\n" +
      "F(Z:int)<transacts><decides>:c = c{X := for(Y:=0..1, true?) {Z=1}}\n\n" +
      "assert{F[1].X = array{1,1}}\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(undefined);
  });
});

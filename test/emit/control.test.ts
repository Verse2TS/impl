// Behavior tests for control-flow emission: `for`, `loop`/`break`,
// `defer`, and `return`.
//
// See `expressions.test.ts` for the `transpile`/`transpileAndRun`
// design.
//
// This file is the RED step. `src/emit/index.ts` does not exist yet.
// Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("for loops", () => {
  test("accumulates a sum over a range into a var", async () => {
    const source =
      "var Total : int = 0\n" +
      "for (X : (0..3)) { set Total += X }\n" +
      "Total\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(6n);
  });

  test("a filter clause skips items that fail it", async () => {
    const source =
      "var Total : int = 0\n" +
      "A : []int = array{1, 2, 3, 4, 5}\n" +
      "for (X : A, X > 2) { set Total += X }\n" +
      "Total\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(12n);
  });
});

describe("loop and break", () => {
  test("a loop stops when break runs, keeping the accumulated value", async () => {
    const source =
      "var X : int = 0\n" +
      "loop:\n" +
      "    set X += 1\n" +
      "    if (X >= 3) then break\n" +
      "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(3n);
  });
});

describe("defer", () => {
  test("a defer body runs after the enclosing block", async () => {
    const source =
      "var Log : []int = array{}\n" +
      "F() : int =\n" +
      "    defer:\n" +
      "        set Log = array{1}\n" +
      "    0\n" +
      "F()\n" +
      "Log\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n]);
  });
});

describe("return", () => {
  test("return gives its value as the result of the enclosing function", async () => {
    const source = "F() : int =\n" + "    return 7\n" + "F()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(7n);
  });

  test("return exits before later statements run", async () => {
    const source =
      "var X : int = 0\n" +
      "F() : int =\n" +
      "    return 1\n" +
      "    set X = 99\n" +
      "F()\n" +
      "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

// Behavior tests for definitions: constants (`:=`), `var`, `set`,
// and transactional rollback of `set` inside a failed `if` condition.
//
// See `expressions.test.ts` for the `transpile`/`transpileAndRun`
// design.
//
// This file is the RED step. `src/emit/index.ts` does not exist yet.
// Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("constant definitions", () => {
  test("a constant holds its value for later use", async () => {
    const source = "X := 5\n" + "X + 1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(6n);
  });
});

describe("var and set", () => {
  test("a var starts at its initial value", async () => {
    const source = "var X : int = 5\n" + "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("set changes the value of a var", async () => {
    const source = "var X : int = 5\n" + "set X = 7\n" + "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(7n);
  });

  test("+= adds to the current value of a var", async () => {
    const source = "var X : int = 5\n" + "set X += 3\n" + "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(8n);
  });
});

describe("rollback of set on a failed if condition", () => {
  test("a set inside a failing condition does not keep its write", async () => {
    const source =
      "var X : int = 1\n" +
      "if (set X = 99, 1 = 2) then 0 else 0\n" +
      "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a set inside a succeeding condition keeps its write", async () => {
    const source =
      "var X : int = 1\n" +
      "if (set X = 99, 1 = 1) then 0 else 0\n" +
      "X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(99n);
  });
});

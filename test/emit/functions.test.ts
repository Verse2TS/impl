// Behavior tests for function definitions and calls: plain functions
// with `()`, `<decides>` functions with `[]`, and recursion.
//
// See `expressions.test.ts` for the `transpile`/`transpileAndRun`
// design.
//
// This file is the RED step. `src/emit/index.ts` does not exist yet.
// Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("plain functions", () => {
  test("defines and calls a function with ()", async () => {
    const source = "Double(X : int) : int = X * 2\n" + "Double(21)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(42n);
  });

  test("a function with two parameters", async () => {
    const source = "Add(A : int, B : int) : int = A + B\n" + "Add(2, 3)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });
});

describe("<decides> functions", () => {
  test("a [] call to a succeeding <decides> function gives its value", async () => {
    const source =
      "IsPositive(X : int) <decides> : int = X > 0\n" +
      "if (IsPositive[5]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a [] call to a failing <decides> function selects else", async () => {
    const source =
      "IsPositive(X : int) <decides> : int = X > 0\n" +
      "if (IsPositive[-5]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("a <decides> body with two clauses: both must succeed", async () => {
    const source =
      "InRange(X : int) <decides> : int =\n" +
      "    X >= 0\n" +
      "    X <= 10\n" +
      "    X\n" +
      "if (InRange[5]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a <decides> body with two clauses: the second clause fails", async () => {
    const source =
      "InRange(X : int) <decides> : int =\n" +
      "    X >= 0\n" +
      "    X <= 10\n" +
      "    X\n" +
      "if (InRange[50]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

describe("recursion", () => {
  test("factorial of 5", async () => {
    const source =
      "Factorial(N : int) : int =\n" +
      "    if (N = 0) then 1 else N * Factorial(N - 1)\n" +
      "Factorial(5)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(120n);
  });

  test("countdown sums 3 + 2 + 1 + 0", async () => {
    const source =
      "SumDown(N : int) : int =\n" +
      "    if (N = 0) then 0 else N + SumDown(N - 1)\n" +
      "SumDown(3)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(6n);
  });
});

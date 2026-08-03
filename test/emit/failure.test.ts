// Behavior tests for failure semantics: `if`/`then`/`else`, fallible
// indexing, `or`, `not`, and comparisons used as fallible tests.
//
// See `expressions.test.ts` for the `transpile`/`transpileAndRun`
// design and the division ruling.
//
// This file is the RED step. `src/emit/index.ts` does not exist yet.
// Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("if / then / else", () => {
  test("picks the then branch when the condition succeeds", async () => {
    const source = "if (1 = 1) then 10 else 20\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(10n);
  });

  test("picks the else branch when the condition fails", async () => {
    const source = "if (1 = 2) then 10 else 20\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(20n);
  });

  test("a failed index in the condition selects the else branch", async () => {
    const source = "A : []int = array{1, 2}\n" + "if (X := A[9]) then X else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-1n);
  });

  test("an if with no else, and a failing condition, gives undefined", async () => {
    const source = "if (1 = 2) then 10\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("a condition with several clauses: all must succeed", async () => {
    const source = "A : []int = array{5, 6}\n" + "if (X := A[0], X > 0) then X else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("a condition with several clauses: one failing clause selects else", async () => {
    const source = "A : []int = array{5, 6}\n" + "if (X := A[0], X > 100) then X else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-1n);
  });
});

describe("or fallback", () => {
  test("gives the left value when the left succeeds", async () => {
    const source = "if ((1 = 1) or (1 = 2)) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("falls back to the right value when the left fails", async () => {
    const source = "if ((1 = 2) or (2 = 2)) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("fails when both sides fail", async () => {
    const source = "if ((1 = 2) or (2 = 3)) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

describe("not", () => {
  test("inverts a succeeding fallible expression to a failure", async () => {
    const source = "if (not (1 = 1)) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("inverts a failing fallible expression to a success", async () => {
    const source = "if (not (1 = 2)) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });
});

describe("comparisons as fallible tests", () => {
  test("< succeeds and gives the left operand", async () => {
    const source = "if (3 < 5) then 3 else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(3n);
  });

  test("< fails when the comparison does not hold", async () => {
    const source = "if (5 < 3) then 3 else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-1n);
  });

  test(">= succeeds and gives the left operand", async () => {
    const source = "if (5 >= 5) then 5 else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });
});

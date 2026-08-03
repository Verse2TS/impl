// Behavior tests for the `assert:` block form.
//
// `assert:` starts an indented block. Every clause in the block must
// succeed for the assertion to pass. This form matches `assert{...}`
// but uses colon-and-indent syntax instead of braces.
//
// This is the RED step. The `assert:` form does not exist yet in the
// parser.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("assert colon block form", () => {
  test("a passing assertion block runs clean", async () => {
    const source = "assert:\n    1 = 1\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("a failing assertion block throws an error", async () => {
    const source = "assert:\n    1 = 2\n";
    await expect(transpileAndRun(source)).rejects.toThrow(/assert/i);
  });

  test("a multi-line assertion block requires every clause to succeed", async () => {
    const source =
      "assert:\n    X : int = 5\n    X = 5\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

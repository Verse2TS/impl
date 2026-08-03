// Behavior tests for a test-harness macro found in the conformance
// corpus: `assert_roundtrip{...}`.
//
// The reference compiler uses `assert_roundtrip{body}` to check that
// its own parser and printer round-trip a cursor position, marked
// by an empty comment `<##>` inside `body`. This transpiler has no
// printer to round-trip, so it only evaluates `body` for its side
// effects and always succeeds. Fixture:
// Bugs/2023-02-02-CommentBeforeInfixMultiplicationOperator.versetest.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("assert_roundtrip", () => {
  test("assert_roundtrip{expr} evaluates the body and succeeds", async () => {
    const source = "assert_roundtrip{1 * 2 * 3}\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("a cursor marker `<##>` inside the body is an empty comment", async () => {
    const source = "assert_roundtrip{<##>1 + 2 + 3}\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

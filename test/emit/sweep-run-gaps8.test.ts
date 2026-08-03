// Run-behavior tests for gaps found by conformance sweep loop 11.
//
// A `for` expression in tail position of a function body must give
// its collected array as the function's result. The emitter must
// not treat a tail `for` as a bare loop statement that returns
// `undefined`.
//
// Fixture: Intrinsics/StringLength.versetest

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: a tail-position for-expression returns its array", () => {
  test("a function body ending in a for-expression returns the built array", async () => {
    const source =
      "MakeArray(A:int, N:int):[]int=for(I:=0..N-1) do A\n" + "MakeArray(9, 2)\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([9n, 9n]);
  });

  test("a function body ending in a for-expression with N=-1 returns an empty array", async () => {
    const source =
      "MakeArray(A:int, N:int):[]int=for(I:=0..N-1) do A\n" + "MakeArray(9, -1)\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([]);
  });
});

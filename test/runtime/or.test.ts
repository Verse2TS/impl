// Tests for the `or`-style fallback combinator in the runtime kernel.
//
// The runtime API under test:
//
//   function or<T>(left: () => Computation<T>, right: () => Computation<T>): Computation<T>
//     Tries the left alternative first. If it gives at least one
//     result, `or` gives those results and never calls `right`. If
//     the left alternative fails (gives zero results), `or` gives the
//     results of `right`.
//
// This models the Verse `or` operator from chapter 08: it tries each
// side in order and stops at the first success.
//
// This file is the RED step. The module `src/runtime/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { fail, one, or } from "../../src/runtime/index.ts";

describe("or", () => {
  test("left succeeds: right is not evaluated", () => {
    let rightCalls = 0;

    const results = [
      ...or(
        () => one("primary"),
        () => {
          rightCalls += 1;
          return one("secondary");
        },
      ),
    ];

    expect(results).toEqual(["primary"]);
    expect(rightCalls).toBe(0);
  });

  test("left fails: the right value is used", () => {
    const results = [
      ...or(
        () => fail<string>(),
        () => one("fallback"),
      ),
    ];

    expect(results).toEqual(["fallback"]);
  });

  test("both sides fail: the result is empty", () => {
    const results = [
      ...or(
        () => fail<number>(),
        () => fail<number>(),
      ),
    ];

    expect(results).toEqual([]);
  });
});

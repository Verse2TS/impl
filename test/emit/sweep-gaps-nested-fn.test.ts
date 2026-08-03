// Emit test for a gap found by conformance sweep loop 15.
//
// A function definition can appear as a statement inside a block,
// such as `assert_valid:` body or a loop body, not only at module
// top level or class scope. The emitter binds it to a local const
// through a generator IIFE, the same shape used for other statement
// expressions. Fixture:
// Bugs/SOL-1758-LoopUsesResultOfLastSubexpression.versetest.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("a local function definition inside a block", () => {
  test("a nested `F():int = ...` inside a block runs and can be called", async () => {
    const source = "M():int =\n    F():int = 5\n    F()\nmain<public>():void =\n    if (M() = 5) {}\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("a nested function definition inside `assert_valid:` passes", async () => {
    const source = "assert_valid:\n    F():int = 7\n    F() = 7\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

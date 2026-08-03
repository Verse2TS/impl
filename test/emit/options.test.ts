// Behavior tests that round out Verse `option` support: `?t`
// function parameters, passing `false` for "no value" (chapter 08),
// and the `if (X := O?)` unwrap-and-bind pattern.
//
// See `expressions.test.ts` for the basic `option{}`/`?` tests this
// file extends, and `functions.test.ts` for the `transpileAndRun`
// design.
//
// This file is the RED step for milestone M5 loop A.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("?t function parameters", () => {
  test("a filled option parameter unwraps inside the function", async () => {
    const source =
      "Describe(O : ?int) <decides> : int =\n" + "    O?\n" + "Describe[option{5}]\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("passing false for a ?t parameter models 'no value'", async () => {
    const source = "Describe(O : ?int) <decides> : int =\n" + "    O?\n" + "Describe[false]\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

describe("the if (X := O?) unwrap pattern", () => {
  test("binds the unwrapped value when the option is filled", async () => {
    const source =
      "O : ?int = option{9}\n" + "if (X := O?) then X else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(9n);
  });

  test("falls through to else when the option is empty", async () => {
    const source = "O : ?int = false\n" + "if (X := O?) then X else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-1n);
  });
});

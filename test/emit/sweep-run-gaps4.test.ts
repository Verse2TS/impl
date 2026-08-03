// Run-behavior tests for gaps found by conformance sweep loop 7.
//
// These cover the pair form of a `for` header, `Key -> Value :
// Source`, which binds both the key (or index) and the value.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: the pair form of a for header over an array", () => {
  test("binds the zero-based index and the value", async () => {
    const source =
      "Items := array{10, 20, 30}\nResult := for (Index -> Value : Items):\n    Index + Value\nResult\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([10n, 21n, 32n]);
  });
});

describe("sweep gap: the pair form of a for header over a map", () => {
  test("binds the key and the value, in insertion order", async () => {
    const source =
      "M:[string]int = map{\"A\" => 1, \"B\" => 2}\nResult := for (K -> V : M):\n    V\nResult\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 2n]);
  });
});

describe("sweep gap: a bare \"block:\" member runs at construction time", () => {
  test("a block's \"set\" on a field changes the constructed instance", async () => {
    const source =
      "C := class:\n    var Test<public>:int = 0\n    block:\n        Local:int = 5\n        set Test = Local\n\nX := C{}\nX.Test\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("a block that only declares a local still runs without error", async () => {
    const source =
      "C := class:\n    IntField<public>:int = 42\n    block:\n        Unused := 1\n\nX := C{}\nX.IntField\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(42n);
  });
});

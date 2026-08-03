// Run-behavior tests for gaps found by conformance sweep loop 8.
//
// These cover module emission, computed `set` targets (an array
// index, a map key, and a field reached through an index), and a
// `set` expression's value when used on the right side of `:=`.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: a module's members emit as a plain object", () => {
  test("a qualified call reads a module function", async () => {
    const source =
      "M := module:\n    Double(X:int):int = X * 2\n\nM.Double(21)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(42n);
  });

  test("a qualified access reads a module constant", async () => {
    const source = "M := module:\n    Answer<public>:int = 42\n\nM.Answer\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(42n);
  });
});

describe("sweep gap: a computed set target, an array index", () => {
  test("\"set R[i] = v\" writes the element in place", async () => {
    const source =
      "F():[]int =\n    var R:[]int = array{1, 2, 3}\n    if:\n        set R[1] = 20\n    R\nF()\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 20n, 3n]);
  });

  test("\"set R[i] = v\" fails when the index is out of bounds", async () => {
    const source = "var R:[]int = array{1}\nif (set R[5] = 1) { true } else { false }\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(false);
  });
});

describe("sweep gap: a computed set target, a map key", () => {
  test("\"set M[k] = v\" inserts a new key", async () => {
    const source =
      "F():logic =\n    var M:[int]int = map{}\n    if:\n        set M[0] = 42\n    if (M[0] = 42) { true } else { false }\nF()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(true);
  });
});

describe("sweep gap: a computed set target, a field reached through an index", () => {
  test("\"set Map[k].Field = v\" writes the field on the indexed instance", async () => {
    const source =
      "C := class:\n    var X:int = 0\n\nF():logic =\n    var M:[int]C = map{0 => C{}}\n    if:\n        set M[0].X = 9\n    if (M[0].X = 9) { true } else { false }\nF()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(true);
  });

  test("\"set Map[k].Field = v\" fails when the key is absent", async () => {
    const source =
      "C := class:\n    var X:int = 0\n\nvar M:[int]C = map{}\nif (set M[0].X = 9) { true } else { false }\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(false);
  });
});

describe("sweep gap: a \"set\" expression's value", () => {
  test("a \"set\" expression's value is the value written", async () => {
    const source = "var X:int = 0\nZ := set X = 5\nZ\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("the owner call runs before the value reads a shared field", async () => {
    const source =
      "C := class:\n    var X:int = 0\n\nBump(O:C):C =\n    set O.X += 1\n    O\n\nY := C{}\nZ := set Bump(Y).X = Y.X\nZ\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });
});

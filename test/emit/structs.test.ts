// Behavior tests for `struct` end to end: definition with typed
// fields (with and without defaults), archetype construction,
// field access, structural equality, structs as parameters and
// return values, and nested structs.
//
// See `functions.test.ts` for the `transpileAndRun` design.
//
// This file is the RED step for milestone M5 loop A. `src/emit/`
// does not yet build or emit structs. Every test must fail because
// the emitted program throws or gives a wrong result.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("struct construction", () => {
  test("an archetype with all defaults", async () => {
    const source =
      "vector2 := struct:\n" +
      "    X : float = 0.0\n" +
      "    Y : float = 0.0\n" +
      "Origin := vector2{}\n" +
      "Origin.X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0);
  });

  test("an archetype that overrides one field, others keep their default", async () => {
    const source =
      "vector2 := struct:\n" +
      "    X : float = 0.0\n" +
      "    Y : float = 0.0\n" +
      "PlayerPos := vector2{X := 100.0}\n" +
      "PlayerPos.Y\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0);
  });

  test("field access gives the assigned value", async () => {
    const source =
      "color := struct:\n" +
      "    R : int = 0\n" +
      "    G : int = 0\n" +
      "    B : int = 0\n" +
      "RedColor := color{R := 255}\n" +
      "RedColor.R\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(255n);
  });

  test("a field with no default must be given at construction", async () => {
    const source =
      "point := struct:\n" +
      "    X : int\n" +
      "    Y : int\n" +
      "P := point{X := 1, Y := 2}\n" +
      "P.X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });
});

describe("struct equality", () => {
  test("two structs with the same fields are equal", async () => {
    const source =
      "vector3i := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "    Z : int = 0\n" +
      "if (vector3i{} = vector3i{}) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("two structs that differ in one field are not equal", async () => {
    const source =
      "vector3i := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "    Z : int = 0\n" +
      "Origin := vector3i{}\n" +
      "UnitX := vector3i{X := 1}\n" +
      "if (Origin = UnitX) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

describe("structs as parameters and return values", () => {
  test("a function takes a struct and returns a field", async () => {
    const source =
      "point := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "GetX(P : point) : int = P.X\n" +
      "GetX(point{X := 7})\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(7n);
  });

  test("a function returns a newly constructed struct", async () => {
    const source =
      "point := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "MakePoint(X : int, Y : int) : point = point{X := X, Y := Y}\n" +
      "MakePoint(3, 4).Y\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(4n);
  });
});

describe("nested structs", () => {
  test("a struct field holds another struct", async () => {
    const source =
      "point := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "line := struct:\n" +
      "    Start : point = point{}\n" +
      "    End : point = point{}\n" +
      "L := line{Start := point{X := 1, Y := 1}, End := point{X := 9, Y := 9}}\n" +
      "L.End.X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(9n);
  });

  test("nested struct defaults construct the inner struct too", async () => {
    const source =
      "point := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "line := struct:\n" +
      "    Start : point = point{}\n" +
      "    End : point = point{}\n" +
      "L := line{}\n" +
      "L.Start.X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

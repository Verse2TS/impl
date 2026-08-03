// Behavior tests for dynamic casts `C[e]` end to end: a cast that
// succeeds when the value is an instance of `C` (or a subclass), and
// fails otherwise.
//
// See `functions.test.ts` for the `transpileAndRun` design.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("dynamic class casts", () => {
  test("a cast to the value's own class succeeds", async () => {
    const source =
      "point := class:\n" +
      "    X : int\n" +
      "P := point{X := 1}\n" +
      "if (Q := point[P]) then Q.X else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a cast to an unrelated class fails", async () => {
    const source =
      "point := class:\n" +
      "    X : int\n" +
      "color := class:\n" +
      "    R : int\n" +
      "P := point{X := 1}\n" +
      "if (color[P]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("a cast to a base class succeeds for a subclass instance", async () => {
    const source =
      "entity := class:\n" +
      "    ID : int\n" +
      "character := class(entity):\n" +
      "    Name : string\n" +
      "Hero := character{ID := 1, Name := \"Aldric\"}\n" +
      "if (E := entity[Hero]) then E.ID else -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a cast to a subclass fails for a base-class instance", async () => {
    const source =
      "entity := class:\n" +
      "    ID : int\n" +
      "character := class(entity):\n" +
      "    Name : string\n" +
      "E := entity{ID := 1}\n" +
      "if (character[E]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

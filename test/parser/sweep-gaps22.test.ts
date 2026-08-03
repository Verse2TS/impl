// Parser test for a gap found by conformance sweep loop 15.
//
// An array literal can use a colon block instead of braces. Each
// line in the indented block becomes one element, for example:
//   array:
//       1
//       2
// This is equal to `array{1, 2}`. Fixture:
// AssetUsage/IncrementalAssetUsage.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("an array literal with a colon block", () => {
  test("`array:` with an indented block of elements parses", () => {
    const source = "X:[]int = array:\n    1\n    2\n    3\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ArrayLiteral");
    expect(decl.elements).toHaveLength(3);
    expect(decl.elements[0]).toMatchObject({ kind: "IntLiteral", value: 1n });
  });

  test("a single-element colon block array parses", () => {
    const source = "X := array:\n    Foo()\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ArrayLiteral");
    expect(decl.elements).toHaveLength(1);
  });
});

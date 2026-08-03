// Parser tests for gaps found by conformance sweep loop 3.
//
// Each test names the sweep error group it covers. `sweep.ts` groups
// failures by a normalized first line of the parser error message.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("sweep gap: a local function definition inside a block", () => {
  test("a function def inside an `assert_valid:` block parses", () => {
    const source =
      "assert_valid:\n    f(index:int):int =\n        return (index > 0 and index < 100) or 0\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a function def inside a `for` loop body parses", () => {
    const source = "for (i := 0..2):\n    double(x:int):int = x + x\n    double(i)\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: an optional named parameter with a default value", () => {
  test("a function with `?Name:Type = default` parses", () => {
    const source = "G(X:int, ?Y:int = 1):int = X + Y\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a named argument inside a parenthesized tuple", () => {
  test("a tuple call argument with `?Name := value` parses", () => {
    const source = "X := Apply(G, (2, ?Y := 3))\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: an attribute before a class member body", () => {
  test("a class with a `<unique>` attribute before an empty brace body parses", () => {
    const source = "super_class := class<unique>{}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a class with an attribute before a colon-indented body parses", () => {
    const source = "c := class<unique>:\n    X:int\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a name attribute before a `:=` definition", () => {
  test("a `<public>` attribute before `:=` does not break top-level indentation", () => {
    const source = "a<public> := struct:\n    X:int\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a colon-block value on the right of `:=`", () => {
  test("a nested `name := type: <indented fields>` construction parses inside a block", () => {
    const source =
      "assert:\n    wave := wave_data:\n        StartGridCell:=1\n    wave.StartGridCell = 0\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a fully-qualified name prefix in parentheses", () => {
  test("a `(/path:)` prefix before a call parses", () => {
    const source = "assert:\n    (/Verse.org/Verse:)GetSecondsSinceEpoch() > 0.0\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a `(local:)` prefix before an identifier parses", () => {
    const source = "X := (local:)Y\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a bare module path literal", () => {
  test("a path literal as a call argument parses", () => {
    const source = "vpackage(P0, /Verse.org/A, ?Scope:=InternalAPI)\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: an `if (cond) { ... }` brace body with no `then`", () => {
  test("a brace then-branch after a parenthesized condition parses", () => {
    const source = "for (i : arr):\n    if (i <> index) { set success = false }\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a brace then-branch with a brace else-branch parses", () => {
    const source = "x := if (true) { 1 } else { 2 }\n";
    expect(() => parse(source)).not.toThrow();
  });
});

// Tests for external function declarations that bind to npm packages.
//
// Milestone M9 adds a top-level attribute, `@npm(...)`, that a
// function definition can carry. The attribute names the npm module
// to import from, and, for a named export, the exported symbol.
// The function's body is then the marker `external {}`, which tells
// the emitter to skip code generation for the body and to call the
// imported binding instead.
//
// New `FunctionDef` fields tested here:
//
//   isExternal?: boolean
//     True when the body is the `external {}` marker.
//   npmImport?: { module: string; symbol?: string }
//     Set from `@npm("module")` or `@npm("module", "symbol")`.
//     `symbol` is undefined for the one-argument form, which binds
//     the package's default export.
//
// `parse(source)` returns a `Program` with a `body` array of
// top-level items. The function definition is the last item after
// any `@npm` line, since `@npm` attaches to it rather than becoming
// its own item.

import { describe, expect, test } from "bun:test";
import { parse, ParseError } from "../../src/parser/index.ts";

describe("@npm with two arguments", () => {
  test("attaches module and symbol to the following function", () => {
    const program: any = parse(
      '@npm("lodash-es", "chunk")\nChunk(Arr: []int, Size: int)<decides>: [][]int = external {}',
    );
    expect(program.body.length).toBe(1);
    const fn = program.body[0];
    expect(fn.kind).toBe("FunctionDef");
    expect(fn.name).toBe("Chunk");
    expect(fn.npmImport).toEqual({ module: "lodash-es", symbol: "chunk" });
    expect(fn.isExternal).toBe(true);
  });
});

describe("@npm with one argument", () => {
  test("binds the package default export, symbol is undefined", () => {
    const program: any = parse(
      '@npm("left-pad")\nPad(S: string, N: int): string = external {}',
    );
    const fn = program.body[0];
    expect(fn.npmImport).toEqual({ module: "left-pad", symbol: undefined });
    expect(fn.isExternal).toBe(true);
  });
});

describe("external {} body", () => {
  test("sets isExternal true with an empty body", () => {
    const program: any = parse(
      '@npm("some-pkg")\nF(X: int): int = external {}',
    );
    const fn = program.body[0];
    expect(fn.isExternal).toBe(true);
  });
});

describe("effects on an external function", () => {
  test("a single effect, <decides>, still parses", () => {
    const program: any = parse(
      '@npm("lodash-es", "chunk")\nChunk(Arr: []int, Size: int)<decides>: [][]int = external {}',
    );
    const fn = program.body[0];
    expect(fn.effects).toEqual(["decides"]);
  });

  test("two effects, <suspends><decides>, still parse in order", () => {
    const program: any = parse(
      '@npm("some-pkg", "wait")\nWait(Ms: int)<suspends><decides>: int = external {}',
    );
    const fn = program.body[0];
    expect(fn.effects).toEqual(["suspends", "decides"]);
  });
});

describe("parameters and return type on an external function", () => {
  test("parameters and return type parse as usual", () => {
    const program: any = parse(
      '@npm("lodash-es", "chunk")\nChunk(Arr: []int, Size: int)<decides>: [][]int = external {}',
    );
    const fn = program.body[0];
    expect(fn.params).toEqual([
      { name: "Arr", type: expect.anything() },
      { name: "Size", type: expect.anything() },
    ]);
    expect(fn.returnType).toMatchObject({ kind: "ArrayType" });
  });
});

describe("@npm error cases", () => {
  test("zero arguments raises a ParseError", () => {
    expect(() => parse('@npm()\nF(X: int): int = external {}')).toThrow(ParseError);
  });

  test("more than two arguments raises a ParseError", () => {
    expect(() =>
      parse('@npm("a", "b", "c")\nF(X: int): int = external {}'),
    ).toThrow(ParseError);
  });

  test("a non-string argument raises a ParseError", () => {
    expect(() => parse("@npm(42)\nF(X: int): int = external {}")).toThrow(
      ParseError,
    );
  });

  test("@npm not followed by a function definition raises a ParseError", () => {
    expect(() => parse('@npm("a")\nX := 1')).toThrow(ParseError);
  });
});

describe("external as an ordinary identifier", () => {
  test("external := 1 still parses as a plain definition", () => {
    const program: any = parse("external := 1");
    const expr = program.body[0];
    expect(expr.kind).toBe("DefinitionExpr");
    expect(expr.name).toBe("external");
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 1n });
  });
});

// Tests for literal expressions in the parser.
//
// AST design for milestone M2. Every node has a `kind` tag and a
// `pos` field with 1-based `line` and `column`. The parser module
// exports two entry points:
//
//   parse(source: string): Program
//     Parses a full program. `Program.body` is an array of
//     top-level expressions and declarations.
//
//   parseExpression(source: string): Expr
//     Parses one expression. Tests use this to check expression
//     shapes without a full program wrapper.
//
// Both functions call the lexer internally, then build the AST.
//
// Literal node kinds used in this file:
//
//   IntLiteral    { kind: "IntLiteral", value: bigint }
//   FloatLiteral  { kind: "FloatLiteral", value: number }
//   CharLiteral   { kind: "CharLiteral", value: string }
//   StringLiteral { kind: "StringLiteral", parts: (string | Expr)[] }
//     A plain string has one part: the whole text. An interpolated
//     string `"a{X}b"` has parts ["a", <Expr for X>, "b"]. Empty
//     interpolants are dropped, matching chapter 01.
//   LogicLiteral  { kind: "LogicLiteral", value: boolean }
//   ArrayLiteral  { kind: "ArrayLiteral", elements: Expr[] }
//   MapLiteral    { kind: "MapLiteral", entries: { key: Expr, value: Expr }[] }
//   OptionLiteral { kind: "OptionLiteral", value: Expr | null }
//     `option{}` (empty) gives value: null. `option{E}` gives the
//     inner expression.
//   TupleExpr     { kind: "TupleExpr", elements: Expr[] }
//     `(1, 2)` is a tuple. A single parenthesized expression with no
//     comma is NOT a tuple; it unwraps to its inner expression (see
//     operators.test.ts for grouping).
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

describe("integer literals", () => {
  test("a decimal integer literal", () => {
    const expr = parseExpression("42");
    expect(expr).toMatchObject({ kind: "IntLiteral", value: 42n });
  });

  test("a hexadecimal integer literal", () => {
    const expr = parseExpression("0xFF");
    expect(expr).toMatchObject({ kind: "IntLiteral", value: 255n });
  });

  test("a negative integer literal parses as unary minus", () => {
    const expr = parseExpression("-17");
    expect(expr).toMatchObject({
      kind: "UnaryExpr",
      op: "-",
      operand: { kind: "IntLiteral", value: 17n },
    });
  });

  test("the literal carries its position", () => {
    const expr = parseExpression("42");
    expect(expr.pos).toMatchObject({ line: 1, column: 1 });
  });
});

describe("float literals", () => {
  test("a float literal with a decimal point", () => {
    const expr = parseExpression("3.14159");
    expect(expr).toMatchObject({ kind: "FloatLiteral", value: 3.14159 });
  });

  test("a float literal in scientific notation", () => {
    const expr = parseExpression("1.0e10");
    expect(expr).toMatchObject({ kind: "FloatLiteral", value: 1.0e10 });
  });
});

describe("char literals", () => {
  test("a printable ASCII char literal", () => {
    const expr = parseExpression("'a'");
    expect(expr).toMatchObject({ kind: "CharLiteral", value: "a" });
  });

  test("a char literal with an escape sequence", () => {
    const expr = parseExpression("'\\t'");
    expect(expr).toMatchObject({ kind: "CharLiteral", value: "\t" });
  });
});

describe("string literals", () => {
  test("a plain string with no interpolation has one text part", () => {
    const expr = parseExpression('"Hello, World!"');
    expect(expr).toMatchObject({
      kind: "StringLiteral",
      parts: ["Hello, World!"],
    });
  });

  test("an empty string has one empty text part", () => {
    const expr = parseExpression('""');
    expect(expr).toMatchObject({ kind: "StringLiteral", parts: [""] });
  });

  test("a string with one interpolation splits into three parts", () => {
    const expr: any = parseExpression('"Hello, {Name}!"');
    expect(expr.kind).toBe("StringLiteral");
    expect(expr.parts.length).toBe(3);
    expect(expr.parts[0]).toBe("Hello, ");
    expect(expr.parts[1]).toMatchObject({
      kind: "Identifier",
      name: "Name",
    });
    expect(expr.parts[2]).toBe("!");
  });

  test("a string with an interpolated expression parses the expression", () => {
    const expr: any = parseExpression('"Sum: {Age + 1}"');
    expect(expr.parts[1]).toMatchObject({
      kind: "BinaryExpr",
      op: "+",
    });
  });
});

describe("logic literals", () => {
  test("true parses as a logic literal", () => {
    const expr = parseExpression("true");
    expect(expr).toMatchObject({ kind: "LogicLiteral", value: true });
  });

  test("false parses as a logic literal", () => {
    const expr = parseExpression("false");
    expect(expr).toMatchObject({ kind: "LogicLiteral", value: false });
  });
});

describe("array literals", () => {
  test("an array literal with elements", () => {
    const expr: any = parseExpression("array{1, 2}");
    expect(expr.kind).toBe("ArrayLiteral");
    expect(expr.elements).toHaveLength(2);
    expect(expr.elements[0]).toMatchObject({ kind: "IntLiteral", value: 1n });
    expect(expr.elements[1]).toMatchObject({ kind: "IntLiteral", value: 2n });
  });

  test("an empty array literal", () => {
    const expr: any = parseExpression("array{}");
    expect(expr.kind).toBe("ArrayLiteral");
    expect(expr.elements).toHaveLength(0);
  });
});

describe("map literals", () => {
  test("a map literal with one entry", () => {
    const expr: any = parseExpression("map{k => v}");
    expect(expr.kind).toBe("MapLiteral");
    expect(expr.entries).toHaveLength(1);
    expect(expr.entries[0].key).toMatchObject({
      kind: "Identifier",
      name: "k",
    });
    expect(expr.entries[0].value).toMatchObject({
      kind: "Identifier",
      name: "v",
    });
  });

  test("a map literal with several entries", () => {
    const expr: any = parseExpression('map{"a" => 1, "b" => 2}');
    expect(expr.entries).toHaveLength(2);
  });
});

describe("option literals", () => {
  test("option{} with a value", () => {
    const expr: any = parseExpression("option{42}");
    expect(expr.kind).toBe("OptionLiteral");
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 42n });
  });
});

describe("tuple expressions", () => {
  test("a two-element tuple", () => {
    const expr: any = parseExpression("(1, 2)");
    expect(expr.kind).toBe("TupleExpr");
    expect(expr.elements).toHaveLength(2);
  });

  test("a mixed-type tuple", () => {
    const expr: any = parseExpression('(1, "hello", true)');
    expect(expr.elements).toHaveLength(3);
  });
});

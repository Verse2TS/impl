// Tests for the three block forms: indented, braced, and one-line.
// Chapter 01 states that all three forms are equivalent: a block is
// a sequence of expressions, and its value is the value of the last
// expression.
//
// See `literals.test.ts` for the shared AST and API design notes.
//
// Node kind used in this file:
//
//   Block { kind: "Block", body: Expr[] }
//
// Design decision: a parenthesized or braced semicolon sequence
// (`{ A; B; C }`, `(1; 2; 3)`) and the `block:` keyword form both
// produce the same `Block` node. Commas inside `{}`/`()` build a
// tuple instead (see `literals.test.ts`); this file does not mix the
// two separators in one test.
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

describe("braced blocks", () => {
  test("semicolon-separated expressions form a block", () => {
    const expr: any = parseExpression("{ 1; 2; 3 }");
    expect(expr.kind).toBe("Block");
    expect(expr.body).toHaveLength(3);
    expect(expr.body[2]).toMatchObject({ kind: "IntLiteral", value: 3n });
  });

  test("the block value is its last expression", () => {
    const expr: any = parseExpression("{ Temp := 1; Temp + 1 }");
    const last = expr.body[expr.body.length - 1];
    expect(last).toMatchObject({ kind: "BinaryExpr", op: "+" });
  });
});

describe("indented blocks", () => {
  test("the block keyword with an indented body", () => {
    const source = "block:\n    1\n    2\n    3\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("Block");
    expect(expr.body).toHaveLength(3);
    expect(expr.body[2]).toMatchObject({ kind: "IntLiteral", value: 3n });
  });

  test("indented blocks create local definitions", () => {
    const source = "block:\n    X := 10\n    Y := 20\n    X + Y\n";
    const expr: any = parseExpression(source);
    expect(expr.body).toHaveLength(3);
    expect(expr.body[0]).toMatchObject({ kind: "DefinitionExpr", name: "X" });
  });
});

describe("one-line blocks", () => {
  test("a one-line block after a colon has one expression", () => {
    const expr: any = parseExpression("block: 1");
    expect(expr.kind).toBe("Block");
    expect(expr.body).toHaveLength(1);
    expect(expr.body[0]).toMatchObject({ kind: "IntLiteral", value: 1n });
  });
});

describe("equivalence across forms", () => {
  test("braced and indented blocks with the same content match in shape", () => {
    const braced: any = parseExpression("{ 1; 2 }");
    const indented: any = parseExpression("block:\n    1\n    2\n");
    expect(braced.kind).toBe(indented.kind);
    expect(braced.body).toHaveLength(indented.body.length);
  });
});

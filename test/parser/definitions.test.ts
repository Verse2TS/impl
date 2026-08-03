// Tests for definitions: constants, variables, assignment, and
// function definitions.
//
// See `literals.test.ts` for the shared AST and API design notes.
// These tests use `parse`, which returns a `Program` with a `body`
// array of top-level items.
//
// Node kinds used in this file:
//
//   DefinitionExpr
//     { kind: "DefinitionExpr", name: string, type: TypeExpr | null, value: Expr }
//     Covers both `X := 5` (type: null) and `X : int = 5` (type set).
//   VarDeclExpr
//     { kind: "VarDeclExpr", name: string, type: TypeExpr, value: Expr }
//     `var` always carries an explicit type, per chapter 05.
//   SetExpr
//     { kind: "SetExpr", op: "=" | "+=" | "-=" | "*=" | "/=", target: Expr, value: Expr }
//   FunctionDef
//     {
//       kind: "FunctionDef",
//       name: string,
//       params: { name: string, type: TypeExpr }[],
//       returnType: TypeExpr | null,
//       effects: string[],
//       body: Expr,
//     }
//     `effects` lists effect attribute names in source order, for
//     example `["transacts", "decides"]` for
//     `F(x:int)<transacts><decides>:int = ...`.
//
// Deferred to milestone M5: typed-only function signatures inside
// `interface` bodies (no body, just a signature). This file does not
// test that form.
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parse, parseExpression } from "../../src/parser/index.ts";

describe("constant definitions", () => {
  test("type-inferred definition with :=", () => {
    const expr = parseExpression("X := 5");
    expect(expr).toMatchObject({
      kind: "DefinitionExpr",
      name: "X",
      type: null,
      value: { kind: "IntLiteral", value: 5n },
    });
  });

  test("typed definition with : type = value", () => {
    const expr: any = parseExpression("X : int = 5");
    expect(expr.kind).toBe("DefinitionExpr");
    expect(expr.name).toBe("X");
    expect(expr.type).toMatchObject({ kind: "NamedType", name: "int" });
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 5n });
  });
});

describe("variable declarations", () => {
  test("var requires an explicit type", () => {
    const expr: any = parseExpression("var X : int = 5");
    expect(expr.kind).toBe("VarDeclExpr");
    expect(expr.name).toBe("X");
    expect(expr.type).toMatchObject({ kind: "NamedType", name: "int" });
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 5n });
  });
});

describe("set expressions", () => {
  test("a plain set assignment", () => {
    const expr: any = parseExpression("set X = 4");
    expect(expr.kind).toBe("SetExpr");
    expect(expr.op).toBe("=");
    expect(expr.target).toMatchObject({ kind: "Identifier", name: "X" });
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 4n });
  });

  test("a compound assignment", () => {
    const expr: any = parseExpression("set X += 1");
    expect(expr.kind).toBe("SetExpr");
    expect(expr.op).toBe("+=");
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 1n });
  });
});

describe("function definitions", () => {
  test("a one-line function", () => {
    const program = parse("F(x : int) : int = x + 1");
    const [def] = program.body as any[];
    expect(def.kind).toBe("FunctionDef");
    expect(def.name).toBe("F");
    expect(def.params).toEqual([{ name: "x", type: { kind: "NamedType", name: "int", pos: expect.anything() } }]);
    expect(def.returnType).toMatchObject({ kind: "NamedType", name: "int" });
    expect(def.body).toMatchObject({ kind: "BinaryExpr", op: "+" });
  });

  test("a function with no parameters", () => {
    const program = parse("F() : int = 42");
    const [def] = program.body as any[];
    expect(def.params).toHaveLength(0);
    expect(def.returnType).toMatchObject({ kind: "NamedType", name: "int" });
  });

  test("a function with an indented body", () => {
    const program = parse("F(x : int) : int =\n    y := x + 1\n    y\n");
    const [def] = program.body as any[];
    expect(def.body.kind).toBe("Block");
    expect(def.body.body).toHaveLength(2);
  });

  test("effect attributes are recorded in source order", () => {
    const program = parse(
      "F(x : int)<transacts><decides> : int = x\n",
    );
    const [def] = program.body as any[];
    expect(def.effects).toEqual(["transacts", "decides"]);
  });

  test("a function with several parameters", () => {
    const program = parse("Add(A : int, B : int) : int = A + B");
    const [def] = program.body as any[];
    expect(def.params).toHaveLength(2);
    expect(def.params[0].name).toBe("A");
    expect(def.params[1].name).toBe("B");
  });
});

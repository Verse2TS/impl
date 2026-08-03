// Tests for calls, indexing, member access, and archetype
// instantiation.
//
// See `literals.test.ts` for the shared AST and API design notes.
//
// Node kinds used in this file:
//
//   CallExpr
//     { kind: "CallExpr", callee: Expr, args: Arg[], bracket: boolean }
//     `bracket` is true for `F[...]` (fallible call or indexing) and
//     false for `F(...)` (call that always succeeds, or tuple
//     access).
//   Arg
//     { name: string | null, value: Expr }
//     A positional argument has `name: null`. A named argument
//     `?X := 1` has `name: "X"`.
//   MemberExpr
//     { kind: "MemberExpr", target: Expr, name: string }
//   ArchetypeExpr
//     { kind: "ArchetypeExpr", type: Expr, fields: { name: string, value: Expr }[] }
//
// Design decision: indexing vs. call. Chapter 04 treats `Array[Index]`
// and a fallible function call `F[X]` as the same postfix `[]`
// operator, both at precedence 11. This parser therefore unifies
// them into one `CallExpr` node with `bracket: true`. There is no
// separate `IndexExpr` node. Semantic analysis (milestone M3) decides
// whether a bracketed callee is a function (fallible call) or a
// collection (indexing) using the scope and effect table.
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

describe("function calls", () => {
  test("a call with parentheses always succeeds", () => {
    const expr: any = parseExpression("F(1, 2)");
    expect(expr.kind).toBe("CallExpr");
    expect(expr.bracket).toBe(false);
    expect(expr.callee).toMatchObject({ kind: "Identifier", name: "F" });
    expect(expr.args).toHaveLength(2);
    expect(expr.args[0]).toMatchObject({
      name: null,
      value: { kind: "IntLiteral", value: 1n },
    });
  });

  test("a call with brackets may fail", () => {
    const expr: any = parseExpression("F[1]");
    expect(expr.kind).toBe("CallExpr");
    expect(expr.bracket).toBe(true);
    expect(expr.args).toHaveLength(1);
  });

  test("a call with no arguments", () => {
    const expr: any = parseExpression("Initialize()");
    expect(expr.args).toHaveLength(0);
  });
});

describe("indexing", () => {
  test("array indexing uses the same node shape as a fallible call", () => {
    const expr: any = parseExpression("A[0]");
    expect(expr.kind).toBe("CallExpr");
    expect(expr.bracket).toBe(true);
    expect(expr.callee).toMatchObject({ kind: "Identifier", name: "A" });
    expect(expr.args[0]).toMatchObject({
      name: null,
      value: { kind: "IntLiteral", value: 0n },
    });
  });
});

describe("member access", () => {
  test("a method call", () => {
    const expr: any = parseExpression("X.F()");
    expect(expr.kind).toBe("CallExpr");
    expect(expr.callee).toMatchObject({
      kind: "MemberExpr",
      target: { kind: "Identifier", name: "X" },
      name: "F",
    });
  });

  test("a field access", () => {
    const expr = parseExpression("X.y");
    expect(expr).toMatchObject({
      kind: "MemberExpr",
      target: { kind: "Identifier", name: "X" },
      name: "y",
    });
  });
});

describe("chained postfix access", () => {
  test("indexing, member access, and calls chain left to right", () => {
    const expr: any = parseExpression("A[0].B(1)[2]");
    expect(expr.kind).toBe("CallExpr");
    expect(expr.bracket).toBe(true);
    expect(expr.args[0]).toMatchObject({ value: { kind: "IntLiteral", value: 2n } });

    const call1 = expr.callee;
    expect(call1.kind).toBe("CallExpr");
    expect(call1.bracket).toBe(false);
    expect(call1.callee).toMatchObject({ kind: "MemberExpr", name: "B" });

    const index0 = call1.callee.target;
    expect(index0.kind).toBe("CallExpr");
    expect(index0.bracket).toBe(true);
    expect(index0.callee).toMatchObject({ kind: "Identifier", name: "A" });
  });
});

describe("named arguments", () => {
  test("a named argument uses ?Name := value syntax", () => {
    const expr: any = parseExpression("F(?X := 1)");
    expect(expr.kind).toBe("CallExpr");
    expect(expr.args[0]).toMatchObject({
      name: "X",
      value: { kind: "IntLiteral", value: 1n },
    });
  });

  test("named arguments in a bracketed call", () => {
    const expr: any = parseExpression("MyFunction2[?X:=Arg1, ?Y:=Arg2]");
    expect(expr.args).toHaveLength(2);
    expect(expr.args[0]).toMatchObject({ name: "X" });
    expect(expr.args[1]).toMatchObject({ name: "Y" });
  });
});

describe("archetype instantiation", () => {
  test("a constructor call with one field", () => {
    const expr: any = parseExpression("C{Y := 1}");
    expect(expr.kind).toBe("ArchetypeExpr");
    expect(expr.type).toMatchObject({ kind: "Identifier", name: "C" });
    expect(expr.fields).toHaveLength(1);
    expect(expr.fields[0]).toMatchObject({
      name: "Y",
      value: { kind: "IntLiteral", value: 1n },
    });
  });

  test("a constructor call with no fields", () => {
    const expr: any = parseExpression("Initialize{}");
    expect(expr.fields).toHaveLength(0);
  });

  test("a constructor call with several fields", () => {
    const expr: any = parseExpression("point{X := 10, Y := 20}");
    expect(expr.fields).toHaveLength(2);
    expect(expr.fields[1]).toMatchObject({ name: "Y" });
  });
});

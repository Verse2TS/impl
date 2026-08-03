// Tests for control-flow expressions: `if`, `for`, `loop`, `break`,
// `return`, and `defer`.
//
// See `literals.test.ts` for the shared AST and API design notes.
//
// Node kinds used in this file:
//
//   IfExpr   { kind: "IfExpr", cond: Expr, then: Expr, else: Expr | null }
//   ForExpr  { kind: "ForExpr", binder: string | null, source: Expr, filters: Expr[], body: Expr }
//     `binder` is the loop variable name for `for (x : E)`. `filters`
//     holds any extra comma-separated clauses after the source.
//   LoopExpr { kind: "LoopExpr", body: Expr }
//   BreakExpr { kind: "BreakExpr" }
//   ReturnExpr { kind: "ReturnExpr", value: Expr | null }
//   DeferExpr { kind: "DeferExpr", body: Expr }
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

describe("if expressions, standard form", () => {
  test("if with then and else", () => {
    const expr: any = parseExpression('if (X > 0) then "positive" else "negative"');
    expect(expr.kind).toBe("IfExpr");
    expect(expr.cond).toMatchObject({ kind: "BinaryExpr", op: ">" });
    expect(expr.then).toMatchObject({ kind: "StringLiteral" });
    expect(expr.else).toMatchObject({ kind: "StringLiteral" });
  });

  test("if without else has a null else branch", () => {
    const expr: any = parseExpression("if (X > 0) then 1");
    expect(expr.kind).toBe("IfExpr");
    expect(expr.else).toBeNull();
  });

  test("a failure condition with a definition", () => {
    const expr: any = parseExpression("if (X := F[]) then X else 0");
    expect(expr.cond).toMatchObject({
      kind: "DefinitionExpr",
      name: "X",
    });
  });
});

describe("if expressions, indented form", () => {
  test("if:/then:/else: with indented bodies", () => {
    const source =
      "if:\n    Condition?\nthen:\n    Value1\nelse:\n    Value2\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("IfExpr");
    expect(expr.cond).toMatchObject({
      kind: "PostfixExpr",
      op: "?",
    });
    expect(expr.then).toMatchObject({ kind: "Identifier", name: "Value1" });
    expect(expr.else).toMatchObject({ kind: "Identifier", name: "Value2" });
  });
});

describe("if expressions, parenthesized condition with colon body", () => {
  // Verse test files write `if (Cond):` with an indented body, and an
  // optional `else:` block at the same indent as `if`. This form
  // reuses the same IfExpr node as the other if forms.
  test("if-colon with a body and no else", () => {
    const source = "if (Cond?):\n    Value1\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("IfExpr");
    expect(expr.cond).toMatchObject({ kind: "PostfixExpr", op: "?" });
    expect(expr.then).toMatchObject({ kind: "Identifier", name: "Value1" });
    expect(expr.else).toBeNull();
  });

  test("if-colon with an else-colon body", () => {
    const source = "if (Cond?):\n    Value1\nelse:\n    Value2\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("IfExpr");
    expect(expr.then).toMatchObject({ kind: "Identifier", name: "Value1" });
    expect(expr.else).toMatchObject({ kind: "Identifier", name: "Value2" });
  });

  test("else-colon body can hold more than one statement", () => {
    const source =
      "if (Cond?):\n    Value1\nelse:\n    Step1()\n    Step2()\n";
    const expr: any = parseExpression(source);
    expect(expr.else.kind).toBe("Block");
    expect(expr.else.body).toHaveLength(2);
  });

  test("if-colon nested inside a for-colon body", () => {
    const source =
      "for (X : Collection):\n    if (X > 0):\n        Process(X)\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("ForExpr");
    expect(expr.body.kind).toBe("IfExpr");
    expect(expr.body.cond).toMatchObject({ kind: "BinaryExpr", op: ">" });
    expect(expr.body.then).toMatchObject({ kind: "CallExpr" });
  });
});

describe("for expressions", () => {
  test("a basic for loop over a collection", () => {
    const expr: any = parseExpression("for (x : Collection) { Process(x) }");
    expect(expr.kind).toBe("ForExpr");
    expect(expr.binder).toBe("x");
    expect(expr.source).toMatchObject({ kind: "Identifier", name: "Collection" });
    expect(expr.filters).toEqual([]);
    expect(expr.body.kind).toBeDefined();
  });

  test("a for loop with a filter clause", () => {
    const expr: any = parseExpression("for (x : Collection, x > 2) { x }");
    expect(expr.filters).toHaveLength(1);
    expect(expr.filters[0]).toMatchObject({ kind: "BinaryExpr", op: ">" });
  });
});

describe("loop expressions", () => {
  test("a loop with a break", () => {
    const source = "loop:\n    Value := GetNext()\n    if (Done?) then break\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("LoopExpr");
    expect(expr.body.kind).toBe("Block");
  });

  test("break parses as its own node", () => {
    const expr = parseExpression("break");
    expect(expr).toMatchObject({ kind: "BreakExpr" });
  });
});

describe("return expressions", () => {
  test("return with a value", () => {
    const expr: any = parseExpression("return 42");
    expect(expr.kind).toBe("ReturnExpr");
    expect(expr.value).toMatchObject({ kind: "IntLiteral", value: 42n });
  });

  test("bare return has a null value", () => {
    const expr: any = parseExpression("return");
    expect(expr.kind).toBe("ReturnExpr");
    expect(expr.value).toBeNull();
  });
});

describe("defer expressions", () => {
  test("a defer block with an indented body", () => {
    const source = "defer:\n    CloseFile(File)\n";
    const expr: any = parseExpression(source);
    expect(expr.kind).toBe("DeferExpr");
    expect(expr.body).toBeDefined();
  });
});

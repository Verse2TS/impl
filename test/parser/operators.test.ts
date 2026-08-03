// Tests for unary and binary operators, following the precedence
// table in chapter 04 of the language reference.
//
// See `literals.test.ts` for the shared AST and API design notes.
//
// Operator node kinds used in this file:
//
//   UnaryExpr   { kind: "UnaryExpr", op: "-" | "+" | "not", operand: Expr }
//   PostfixExpr { kind: "PostfixExpr", op: "?" | "^", operand: Expr }
//   BinaryExpr  { kind: "BinaryExpr", op: string, left: Expr, right: Expr }
//   RangeExpr   { kind: "RangeExpr", from: Expr, to: Expr }
//
// Precedence, highest to lowest (chapter 04, table):
//   11 postfix: `.` `[]` `()` `{}` `?`
//   10 unary:   `-` `+` `not` (right-associative)
//    9 `*` `/`               (left-associative)
//    8 `+` `-`               (left-associative)
//    7 `=` `<>` `<` `<=` `>` `>=` (relational)
//    5 `and`                 (left-associative)
//    4 `or`                  (left-associative)
//    3 `..`                  (range)
//
// Design decision: this milestone treats each relational comparison
// as a single non-chaining BinaryExpr. Chapter 04 describes a special
// chained-comparison form (`0 <= X <= 100`). That form is deferred;
// parsing two comparisons in a row without `and` is out of scope
// here and is not tested.
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

describe("unary operators", () => {
  test("unary minus", () => {
    const expr = parseExpression("-Distance");
    expect(expr).toMatchObject({
      kind: "UnaryExpr",
      op: "-",
      operand: { kind: "Identifier", name: "Distance" },
    });
  });

  test("unary plus", () => {
    const expr = parseExpression("+Score");
    expect(expr).toMatchObject({ kind: "UnaryExpr", op: "+" });
  });

  test("logical not", () => {
    const expr = parseExpression("not HasCooldown?");
    expect(expr).toMatchObject({ kind: "UnaryExpr", op: "not" });
  });

  test("unary operators are right-associative", () => {
    const expr: any = parseExpression("--X");
    expect(expr.kind).toBe("UnaryExpr");
    expect(expr.operand.kind).toBe("UnaryExpr");
  });
});

describe("postfix operators", () => {
  test("the query operator", () => {
    const expr = parseExpression("BossDefeated?");
    expect(expr).toMatchObject({
      kind: "PostfixExpr",
      op: "?",
      operand: { kind: "Identifier", name: "BossDefeated" },
    });
  });

  test("the failure-suppression operator", () => {
    const expr = parseExpression("MaybeValue^");
    expect(expr).toMatchObject({ kind: "PostfixExpr", op: "^" });
  });
});

describe("arithmetic precedence", () => {
  test("multiplication binds tighter than addition", () => {
    const expr: any = parseExpression("1 + 2 * 3");
    expect(expr.kind).toBe("BinaryExpr");
    expect(expr.op).toBe("+");
    expect(expr.left).toMatchObject({ kind: "IntLiteral", value: 1n });
    expect(expr.right).toMatchObject({
      kind: "BinaryExpr",
      op: "*",
      left: { kind: "IntLiteral", value: 2n },
      right: { kind: "IntLiteral", value: 3n },
    });
  });

  test("division binds tighter than subtraction", () => {
    const expr: any = parseExpression("10 - 8 / 4");
    expect(expr.op).toBe("-");
    expect(expr.right).toMatchObject({ kind: "BinaryExpr", op: "/" });
  });

  test("addition and subtraction are left-associative", () => {
    const expr: any = parseExpression("1 - 2 - 3");
    expect(expr.op).toBe("-");
    expect(expr.left).toMatchObject({
      kind: "BinaryExpr",
      op: "-",
      left: { kind: "IntLiteral", value: 1n },
      right: { kind: "IntLiteral", value: 2n },
    });
    expect(expr.right).toMatchObject({ kind: "IntLiteral", value: 3n });
  });

  test("multiplication and division are left-associative", () => {
    const expr: any = parseExpression("8 / 4 * 2");
    expect(expr.op).toBe("*");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: "/" });
  });
});

describe("nested precedence with comparison", () => {
  test("arithmetic binds tighter than comparison", () => {
    const expr: any = parseExpression("1 + 2 * 3 = 7");
    expect(expr.kind).toBe("BinaryExpr");
    expect(expr.op).toBe("=");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: "+" });
    expect(expr.right).toMatchObject({ kind: "IntLiteral", value: 7n });
  });
});

describe("comparison operators", () => {
  test.each(["=", "<>", "<", "<=", ">", ">="])(
    "%s parses as a binary comparison",
    (op) => {
      const expr: any = parseExpression(`A ${op} B`);
      expect(expr.kind).toBe("BinaryExpr");
      expect(expr.op).toBe(op);
      expect(expr.left).toMatchObject({ kind: "Identifier", name: "A" });
      expect(expr.right).toMatchObject({ kind: "Identifier", name: "B" });
    },
  );
});

describe("logical operators", () => {
  test("and binds tighter than or", () => {
    const expr: any = parseExpression("A and B or C and D");
    expect(expr.kind).toBe("BinaryExpr");
    expect(expr.op).toBe("or");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: "and" });
    expect(expr.right).toMatchObject({ kind: "BinaryExpr", op: "and" });
  });

  test("comparison binds tighter than and", () => {
    const expr: any = parseExpression("X > 0 and Y > 0");
    expect(expr.op).toBe("and");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: ">" });
    expect(expr.right).toMatchObject({ kind: "BinaryExpr", op: ">" });
  });

  test("and is left-associative", () => {
    const expr: any = parseExpression("A and B and C");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: "and" });
  });

  test("or is left-associative", () => {
    const expr: any = parseExpression("A or B or C");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: "or" });
  });
});

describe("range operator", () => {
  test("a simple range", () => {
    const expr = parseExpression("0..100");
    expect(expr).toMatchObject({
      kind: "RangeExpr",
      from: { kind: "IntLiteral", value: 0n },
      to: { kind: "IntLiteral", value: 100n },
    });
  });

  test("range binds looser than arithmetic", () => {
    const expr: any = parseExpression("1 + 1..10 - 1");
    expect(expr.kind).toBe("RangeExpr");
    expect(expr.from).toMatchObject({ kind: "BinaryExpr", op: "+" });
    expect(expr.to).toMatchObject({ kind: "BinaryExpr", op: "-" });
  });
});

describe("grouping", () => {
  test("parentheses override precedence", () => {
    const expr: any = parseExpression("(1 + 2) * 3");
    expect(expr.kind).toBe("BinaryExpr");
    expect(expr.op).toBe("*");
    expect(expr.left).toMatchObject({ kind: "BinaryExpr", op: "+" });
  });

  test("a single parenthesized expression is not a tuple", () => {
    const expr = parseExpression("(42)");
    expect(expr).toMatchObject({ kind: "IntLiteral", value: 42n });
  });
});

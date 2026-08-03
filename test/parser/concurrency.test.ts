// Tests for the concurrency expressions of chapter 14: `sync:`,
// `race:`, `rush:`, `branch:`, and `spawn{...}`.
//
// Node kinds used in this file:
//
//   SyncExpr   { kind: "SyncExpr", arms: Expr[] }
//   RaceExpr   { kind: "RaceExpr", arms: Expr[] }
//   RushExpr   { kind: "RushExpr", arms: Expr[] }
//   BranchExpr { kind: "BranchExpr", arms: Expr[] }
//   SpawnExpr  { kind: "SpawnExpr", body: Expr }

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

describe("sync:", () => {
  test("parses two arms", () => {
    const expr: any = parseExpression("sync:\n    Op1()\n    Op2()\n");
    expect(expr.kind).toBe("SyncExpr");
    expect(expr.arms).toHaveLength(2);
    expect(expr.arms[0]).toMatchObject({ kind: "CallExpr" });
    expect(expr.arms[1]).toMatchObject({ kind: "CallExpr" });
  });

  test("an arm can be a block", () => {
    const expr: any = parseExpression("sync:\n    block:\n        Sleep(1.0)\n        42\n    Op2()\n");
    expect(expr.arms).toHaveLength(2);
    expect(expr.arms[0]).toMatchObject({ kind: "Block" });
  });
});

describe("race:", () => {
  test("parses three arms", () => {
    const expr: any = parseExpression("race:\n    Slow()\n    Fast()\n    Medium()\n");
    expect(expr.kind).toBe("RaceExpr");
    expect(expr.arms).toHaveLength(3);
  });
});

describe("rush:", () => {
  test("parses two arms", () => {
    const expr: any = parseExpression("rush:\n    Long()\n    Quick()\n");
    expect(expr.kind).toBe("RushExpr");
    expect(expr.arms).toHaveLength(2);
  });
});

describe("branch:", () => {
  test("parses arms and keeps their order", () => {
    const expr: any = parseExpression("branch:\n    A()\n    B()\n    C()\n");
    expect(expr.kind).toBe("BranchExpr");
    expect(expr.arms).toHaveLength(3);
    expect(expr.arms[2]).toMatchObject({ kind: "CallExpr" });
  });
});

describe("spawn{...}", () => {
  test("parses a single-call body", () => {
    const expr: any = parseExpression("spawn{LongRunningTask()}");
    expect(expr.kind).toBe("SpawnExpr");
    expect(expr.body).toMatchObject({ kind: "CallExpr" });
  });

  test("parses a semicolon-separated body as a Block", () => {
    const expr: any = parseExpression("spawn{Sleep(1.0); DoWork()}");
    expect(expr.kind).toBe("SpawnExpr");
    expect(expr.body).toMatchObject({ kind: "Block" });
    expect(expr.body.body).toHaveLength(2);
  });

  test("a spawn call can be assigned to a name", () => {
    const expr: any = parseExpression("Task := spawn{Work()}");
    expect(expr.kind).toBe("DefinitionExpr");
    expect(expr.value).toMatchObject({ kind: "SpawnExpr" });
  });
});

describe("nesting", () => {
  test("a race arm can itself be a sync", () => {
    const expr: any = parseExpression("race:\n    sync:\n        A()\n        B()\n    C()\n");
    expect(expr.kind).toBe("RaceExpr");
    expect(expr.arms[0]).toMatchObject({ kind: "SyncExpr" });
  });
});

// Parser tests for gaps found by conformance sweep loop 14.
//
// An `else` in the colon form of `if` can chain directly to another
// `if`, with no colon between `else` and `if`. Fixture:
// Bugs/SOL-2957-NullableObjectLocal.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("an `else if` chain in the colon form of `if`", () => {
  test("`else if(Cond):` parses as an `if` nested in the else branch", () => {
    const source =
      "for(X : Y):\n" +
      "    if(A):\n" +
      "        X := 1\n" +
      "    else if(B):\n" +
      "        Y := 2\n";
    const program = parse(source);
    const forStmt = program.body[0]!;
    expect(forStmt.kind).toBe("ForExpr");
    if (forStmt.kind !== "ForExpr") return;
    const stmt = forStmt.body;
    expect(stmt.kind).toBe("IfExpr");
    if (stmt.kind === "IfExpr") {
      expect(stmt.else).not.toBeNull();
      const elseBranch = stmt.else!;
      expect(elseBranch.kind).toBe("IfExpr");
    }
  });

  test("`else if(Cond):` inside a `for` loop body parses", () => {
    const source =
      "for(Index -> Device : Devices):\n" +
      "    if(Button := button_device[Device]):\n" +
      "        set Buttons += array{Button}\n" +
      "    else if(Trigger := trigger_device[Device]):\n" +
      "        set Triggers += array{Trigger}\n";
    const program = parse(source);
    expect(program.body[0]!.kind).toBe("ForExpr");
  });

  test("an `else if` chain of three links parses", () => {
    const source =
      "for(X : Y):\n" +
      "    if(A):\n" +
      "        X := 1\n" +
      "    else if(B):\n" +
      "        Y := 2\n" +
      "    else if(C):\n" +
      "        Z := 3\n";
    const program = parse(source);
    const forStmt = program.body[0]!;
    expect(forStmt.kind).toBe("ForExpr");
    if (forStmt.kind !== "ForExpr") return;
    const stmt = forStmt.body;
    expect(stmt.kind).toBe("IfExpr");
    if (stmt.kind === "IfExpr") {
      const first = stmt.else!;
      expect(first.kind).toBe("IfExpr");
      if (first.kind === "IfExpr") {
        expect(first.else).not.toBeNull();
        expect(first.else!.kind).toBe("IfExpr");
      }
    }
  });
});

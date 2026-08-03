// Tests for brace indentation regions, defect-fix loop 12.
//
// A `{...}` block starts a new indentation region. Statements inside
// it separated by newlines get `Newline` tokens, and colon-introduced
// sub-blocks get `BlockStart`/`BlockEnd` tokens, just like top-level
// code. A brace body that stays on one physical line still emits no
// synthetic tokens, so this preserves the existing one-line rule.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/lexer.ts";

function kinds(source: string): string[] {
  return tokenize(source).map((t) => t.kind);
}

describe("a one-line brace body", () => {
  test("emits no synthetic tokens", () => {
    const source = "X := { A; B; C }";
    expect(kinds(source)).toEqual([
      "Identifier",
      "ColonEquals",
      "LBrace",
      "Identifier",
      "Semicolon",
      "Identifier",
      "Semicolon",
      "Identifier",
      "RBrace",
      "EOF",
    ]);
  });
});

describe("a multi-line brace body", () => {
  test("newline-separated statements get a Newline token", () => {
    const source = "X := {\n    A\n    B\n}";
    expect(kinds(source)).toEqual([
      "Identifier",
      "ColonEquals",
      "LBrace",
      "Identifier",
      "Newline",
      "Identifier",
      "RBrace",
      "EOF",
    ]);
  });

  test("a colon-introduced sub-block gets BlockStart and BlockEnd", () => {
    const source = "F():void = {\n    if A:\n        B\n    C\n}";
    const tokens = tokenize(source);
    const kindList = tokens.map((t) => t.kind);
    expect(kindList).toContain("BlockStart");
    expect(kindList).toContain("BlockEnd");
    // The block closes before "C", and the frame closes cleanly at "}".
    const blockStarts = kindList.filter((k) => k === "BlockStart").length;
    const blockEnds = kindList.filter((k) => k === "BlockEnd").length;
    expect(blockStarts).toBe(1);
    expect(blockEnds).toBe(1);
  });

  test("an open synthetic block still closes at an unindented \"}\"", () => {
    const source = "F():void = {\n    if A:\n        B\n}";
    const tokens = tokenize(source);
    const kindList = tokens.map((t) => t.kind);
    // The colon-block never sees its own dedent line; "}" must close it.
    expect(kindList.filter((k) => k === "BlockStart").length).toBe(1);
    expect(kindList.filter((k) => k === "BlockEnd").length).toBe(1);
    const rBraceIndex = kindList.indexOf("RBrace");
    const blockEndIndex = kindList.indexOf("BlockEnd");
    expect(blockEndIndex).toBeLessThan(rBraceIndex);
  });
});

describe("nested braces", () => {
  test("an inner multi-line brace gets its own region", () => {
    const source = "X := {\n    Y := {\n        A\n        B\n    }\n    C\n}";
    const tokens = tokenize(source);
    const kindList = tokens.map((t) => t.kind);
    // Two Newlines: one between A/B in the inner brace, one between
    // "Y := {...}" and "C" in the outer brace.
    expect(kindList.filter((k) => k === "Newline").length).toBe(2);
    expect(kindList).not.toContain("BlockStart");
    expect(kindList).not.toContain("BlockEnd");
  });

  test("an inner one-line brace still emits no synthetic tokens", () => {
    const source = "X := {\n    Y := { A }\n    C\n}";
    const tokens = tokenize(source);
    const kindList = tokens.map((t) => t.kind);
    expect(kindList.filter((k) => k === "Newline").length).toBe(1);
  });
});

describe("parens suppress indentation, even around braces", () => {
  test("a brace inside parens produces no synthetic tokens", () => {
    const source = "X := (\n    { A\n    B }\n)";
    const tokens = tokenize(source);
    const kindList = tokens.map((t) => t.kind);
    expect(kindList).not.toContain("Newline");
    expect(kindList).not.toContain("BlockStart");
    expect(kindList).not.toContain("BlockEnd");
  });
});

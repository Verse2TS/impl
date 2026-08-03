// Tests for scope resolution.
//
// The analyzer builds a symbol table and resolves each identifier
// reference to its definition. It reports a diagnostic when it
// cannot resolve a name, and when a name is defined twice in one
// scope.
//
// API under test (designed here, implemented in GREEN step):
//
//   analyze(source: string): AnalysisResult
//
//   interface Diagnostic {
//     code: string;      // stable machine-readable code, e.g. "undefined-identifier"
//     message: string;    // human-readable text, checked by substring only
//     line: number;       // 1-based line of the diagnostic
//     column: number;     // 1-based column of the diagnostic
//   }
//
//   interface AnalysisResult {
//     diagnostics: Diagnostic[];
//     // Resolves the identifier reference that starts at (line, column)
//     // to the position of its definition. Returns null if the name
//     // is not bound at that point (undefined identifier).
//     resolve(line: number, column: number): { line: number; column: number } | null;
//   }
//
// Diagnostic codes used in this file:
//
//   "undefined-identifier"    -- a name has no visible definition
//   "duplicate-definition"    -- a name is defined twice in one scope
//
// Ruling on forward references: chapter 08 and 13 examples call
// helper functions defined later in the same file (for example
// `ValidateAge` is called before its listing ends, and top-level
// programs freely call functions defined below). This project
// rules that top-level definitions see each other regardless of
// declaration order. Block-scoped definitions (inside a function
// body, `if`, or `for`) do not get this treatment: a name must be
// defined before use within a block, and it is invisible outside
// the block.
//
// This file is the RED step. The module `src/analysis/index.ts`
// does not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

/** Finds the 1-based line and column of the nth occurrence of `needle`. */
function posOf(source: string, needle: string, occurrence: number = 1): { line: number; column: number } {
  let index = -1;
  for (let i = 0; i < occurrence; i++) {
    index = source.indexOf(needle, index + 1);
    if (index === -1) throw new Error(`needle "${needle}" not found (occurrence ${occurrence})`);
  }
  let line = 1;
  let column = 1;
  for (let i = 0; i < index; i++) {
    if (source[i] === "\n") {
      line++;
      column = 1;
    } else {
      column++;
    }
  }
  return { line, column };
}

describe("identifier binding", () => {
  test("an identifier binds to its definition", () => {
    const source = "X : int = 1\nY : int = X\n";
    const result = analyze(source);
    const defPos = posOf(source, "X");
    const usePos = posOf(source, "X", 2);
    expect(result.resolve(usePos.line, usePos.column)).toEqual(defPos);
  });

  test("use of an undefined identifier gives a diagnostic", () => {
    const source = "Y : int = Z\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "undefined-identifier");
    expect(d).toBeDefined();
    expect(d!.message).toContain("Z");
    const usePos = posOf(source, "Z");
    expect(d!.line).toBe(usePos.line);
    expect(d!.column).toBe(usePos.column);
  });

  test("resolve returns null for an undefined identifier", () => {
    const source = "Y : int = Z\n";
    const result = analyze(source);
    const usePos = posOf(source, "Z");
    expect(result.resolve(usePos.line, usePos.column)).toBeNull();
  });
});

describe("block scoping", () => {
  test("a name defined in an inner block is not visible outside", () => {
    const source =
      "F() : void =\n" +
      "    Inner : int = 1\n" +
      "    Inner\n" +
      "Outer : int = Inner\n";
    const result = analyze(source);
    const d = result.diagnostics.find(
      (d) => d.code === "undefined-identifier" && d.line === 4
    );
    expect(d).toBeDefined();
  });

  test("function parameters are visible in the body", () => {
    const source = "F(P : int) : int = P\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "undefined-identifier")).toHaveLength(0);
  });

  test("duplicate definition in the same scope gives a diagnostic", () => {
    const source = "X : int = 1\nX : int = 2\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "duplicate-definition");
    expect(d).toBeDefined();
    const secondDefPos = posOf(source, "X", 2);
    expect(d!.line).toBe(secondDefPos.line);
  });

  test("duplicate parameter names give a diagnostic", () => {
    const source = "F(P : int, P : int) : int = P\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "duplicate-definition");
    expect(d).toBeDefined();
  });
});

describe("forward references", () => {
  test("top-level definitions are visible regardless of order", () => {
    const source = "Y : int = F()\nF() : int = 1\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "undefined-identifier")).toHaveLength(0);
  });

  test("a function may call a function defined later at top level", () => {
    const source =
      "Caller() : int = Callee()\n" +
      "Callee() : int = 1\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "undefined-identifier")).toHaveLength(0);
  });
});

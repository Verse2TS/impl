// Tests for `logic{expr}`, found by conformance sweep loop 15.
//
// `logic{expr}` converts a `<decides>` expression to `true` on
// success or `false` on failure. See 02_primitives.md. Fixture:
// Bugs/SOL-2270-ExtensionalFloats.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";
import { analyze } from "../../src/analysis/index.ts";
import { transpileAndRun } from "../emit/helpers.ts";

describe("logic{expr} parses", () => {
  test("`logic{a = b}` parses as a LogicCoerceExpr", () => {
    const source = "X := logic{1 = 1}\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("LogicCoerceExpr");
    expect(decl.value.kind).toBe("BinaryExpr");
  });
});

describe("logic{expr} analyzes cleanly", () => {
  test("a comparison inside logic{} passes analysis", () => {
    const source = "X := logic{1 = 1}\n";
    const result = analyze(source);
    expect(result.diagnostics).toHaveLength(0);
  });
});

describe("logic{expr} at run time", () => {
  test("logic{1 = 1} gives true", async () => {
    const source = "X := logic{1 = 1}\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(true);
  });

  test("logic{1 = 2} gives false", async () => {
    const source = "X := logic{1 = 2}\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(false);
  });
});

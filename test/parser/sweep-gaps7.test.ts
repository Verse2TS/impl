// Parser tests for gaps found by conformance sweep loop 9.
//
// These cover qualified type names (a dotted module path in a type
// position) and test-harness macro shapes (`bp_vm_only`,
// `verse_vm_only`, `verse_vm_todo`).

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("qualified type names", () => {
  test("a typed definition accepts a dotted module type", () => {
    const source = "M := module:\n    t := class{}\n\nX:M.t = M.t{}\n";
    const program = parse(source);
    expect(program.body.length).toBe(2);
  });

  test("a function parameter accepts a dotted module type", () => {
    const source = "M := module:\n    t := class{}\n\nF(X:M.t):void = X\n";
    const program = parse(source);
    expect(program.body.length).toBe(2);
  });

  test("an array element type accepts a dotted module type", () => {
    const source = "M := module:\n    t := class{}\n\nX:[]M.t = array{}\n";
    const program = parse(source);
    expect(program.body.length).toBe(2);
  });
});

describe("test-harness macros", () => {
  test("a bare name followed by a brace block parses as two top-level items before rewriting", () => {
    const source = "bp_vm_only\n{\nassert_runtime_error{1}\n}\n";
    const program = parse(source);
    // `stripHarnessMacros` removes the skipped macro entirely, so
    // the whole program body is empty.
    expect(program.body.length).toBe(0);
  });

  test("verse_vm_only inlines its block body in place", () => {
    const source = "verse_vm_only\n{\nX := 1\n}\n";
    const program = parse(source);
    expect(program.body.length).toBe(1);
    expect(program.body[0]?.kind).toBe("DefinitionExpr");
  });

  test("verse_vm_todo drops its whole block, even with definitions inside", () => {
    const source = "verse_vm_todo\n{\nY := 2\n}\n";
    const program = parse(source);
    expect(program.body.length).toBe(0);
  });

  test("the same-line call form, name { expr }, is also rewritten", () => {
    const source =
      "F()<computes>:logic =\n    bp_vm_only    { IsDebuggerEnabled() }\n    verse_vm_only { true }\n";
    const program = parse(source);
    const fn = program.body[0];
    expect(fn?.kind).toBe("FunctionDef");
    if (fn?.kind !== "FunctionDef" || fn.body?.kind !== "Block") {
      throw new Error("expected a function with a block body");
    }
    // `bp_vm_only` drops its statement; `verse_vm_only` inlines its
    // single expression. Only the `true` literal remains.
    expect(fn.body.body.length).toBe(1);
    expect(fn.body.body[0]?.kind).toBe("LogicLiteral");
  });
});

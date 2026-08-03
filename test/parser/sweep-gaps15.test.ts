// Parser test for a gap found by conformance sweep loop 14.
//
// `auto_qualify_todo{ ... }` marks code that the corpus's identifier
// qualifier tool cannot rewrite. The transpiler does not run that
// tool, so the wrapped code runs as-is: inline the block body, the
// same way `verse_vm_only` inlines its block. Fixture:
// CanCallerAccessEpicInternal/Async.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("the auto_qualify_todo test-harness macro", () => {
  test("inlines its block body in place", () => {
    const source = "auto_qualify_todo{\nX := 1\n}\n";
    const program = parse(source);
    expect(program.body.length).toBe(1);
    expect(program.body[0]?.kind).toBe("DefinitionExpr");
  });

  test("inlines several statements from its block", () => {
    const source = "auto_qualify_todo{\nX := 1, Y := 2\n}\n";
    const program = parse(source);
    expect(program.body.length).toBe(2);
  });
});

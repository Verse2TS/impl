// Parser test for a gap found by conformance sweep loop 14.
//
// A class field's default value can follow `:=`, not only `=`. The
// two forms mean the same thing at parse level; `parseFunctionDef`
// already accepts both for method bodies. Fixture:
// Bugs/FORT-741838-SuccessFailureParametricTypes.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("a class field default value with the `:=` operator", () => {
  test("`Name:Type := Value` parses as one field, not two members", () => {
    const source = "C := class:\n    T1:int := 1\n\n    F():int= 2\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.members).toHaveLength(2);
    expect(decl.members[0].kind).toBe("FieldDecl");
    expect(decl.members[0].default).toMatchObject({ kind: "IntLiteral" });
    expect(decl.members[1].kind).toBe("FunctionDef");
  });

  test("a field with a parametric type and `:=` default parses", () => {
    const source =
      "Thing2(t:type) := class:\n" +
      "    T1:Thing1(t) := Thing1(t){}\n" +
      "\n" +
      "    Indirectly():logic= T1.CallDangerIndirectly(t)\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.members).toHaveLength(2);
  });
});

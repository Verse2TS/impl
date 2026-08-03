// Parser test for a gap found by conformance sweep loop 14.
//
// A class member body can hold several members on one line, joined
// with ";", the same way a block body already allows several
// statements per line. Fixture: LenientClassConstruction.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("semicolon-separated members in a class body", () => {
  test("two fields on one line parse as two members", () => {
    const source = "C := class:\n    var X:int = -1; var Y:int = -1\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.members).toHaveLength(2);
    expect(decl.members[0].name).toBe("X");
    expect(decl.members[1].name).toBe("Y");
  });

  test("a semicolon-joined line does not break the next line's column check", () => {
    const source = "C := class:\n    var X:int = -1; var Y:int = -1\n    Z:int\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.members).toHaveLength(3);
    expect(decl.members[2].name).toBe("Z");
  });
});

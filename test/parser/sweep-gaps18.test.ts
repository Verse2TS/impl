// Parser test for a gap found by conformance sweep loop 14.
//
// A class, struct, or interface can declare a colon body with no
// members at all: the colon is followed directly by a newline, with
// no indented block. This declares an empty member list. Fixture:
// Bugs/FORT-889314-InterfaceFieldOverriddenWithGetterSetterBroken.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("a class, struct, or interface with an empty colon body", () => {
  test("a class with no indented body parses with an empty member list", () => {
    const source = "C := class(Base):\n\nD := class:\n    X:int\n";
    const program = parse(source) as any;
    expect(program.body.length).toBe(2);
    expect(program.body[0].value.kind).toBe("ClassDecl");
    expect(program.body[0].value.members).toHaveLength(0);
    expect(program.body[1].value.members).toHaveLength(1);
  });

  test("a struct with no indented body parses with an empty member list", () => {
    const source = "S := struct:\n\nX := 1\n";
    const program = parse(source) as any;
    expect(program.body[0].value.kind).toBe("StructDecl");
    expect(program.body[0].value.members).toHaveLength(0);
  });
});

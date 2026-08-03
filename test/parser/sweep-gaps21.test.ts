// Parser test for a gap found by conformance sweep loop 14.
//
// A class attribute, such as `<final>`, can sit before the base
// class list: `class<final>(Base):`. An interface can carry a base
// interface list too, for example `interface<computes>(i1){}`; the
// parser discards it, since interface inheritance is not modeled
// yet. Fixtures: Bugs/FORT-889314-InterfaceFieldOverriddenWithGetterSetterBroken.versetest,
// Modules/ModuleScopedInstances.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("a class attribute before the base class list", () => {
  test("`class<final>(Base):` parses with the base class kept", () => {
    const source = "C := class<final>(Base):\n    X:int\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.base).toMatchObject({ kind: "Identifier", name: "Base" });
    expect(decl.members).toHaveLength(1);
  });

  test("two attributes before the base class list both parse", () => {
    const source = "C := class<concrete><final>(Base):\n    X:int\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.base).toMatchObject({ kind: "Identifier", name: "Base" });
  });

  test("a brace body still parses after the attributed base list", () => {
    const source = "C := class<unique>(Base){}\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.base).toMatchObject({ kind: "Identifier", name: "Base" });
  });
});

describe("an interface with a base interface list", () => {
  test("`interface<computes>(i1){}` parses, discarding the base list", () => {
    const source = "i3 := interface<computes>(i1){}\n";
    const program = parse(source) as any;
    const decl = program.body[0].value;
    expect(decl.kind).toBe("InterfaceDecl");
    expect(decl.members).toHaveLength(0);
  });
});

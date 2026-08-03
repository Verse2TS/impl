// Parser test for a gap found by conformance sweep loop 14.
//
// A parametric definition's name can carry a name attribute, such as
// `<public>`, between the name and its parameter list, for example
// `c1<public>(t:type) := class{}`. Fixture:
// Bugs/SOL-3732-PartialModuleParametricClassAssert.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("a parametric definition with a name attribute", () => {
  test("`Name<public>(t:type) := class{}` parses as a parametric class", () => {
    const source = "c1<public>(t:type) := class{}\n";
    const program = parse(source) as any;
    const stmt = program.body[0];
    expect(stmt.kind).toBe("DefinitionExpr");
    expect(stmt.name).toBe("c1");
    expect(stmt.typeParams).toEqual(["t"]);
    expect(stmt.value.kind).toBe("ClassDecl");
  });
});

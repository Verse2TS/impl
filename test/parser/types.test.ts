// Tests for type expressions in annotation position.
//
// See `literals.test.ts` for the shared AST and API design notes.
// Type expressions do not have a standalone entry point; tests parse
// a typed definition (`Name : type = value`) and inspect the `type`
// field, since that is where type annotations appear in source.
//
// Node kinds used in this file:
//
//   NamedType { kind: "NamedType", name: string }
//   OptionType { kind: "OptionType", element: TypeExpr }
//   ArrayType  { kind: "ArrayType", element: TypeExpr }
//   MapType    { kind: "MapType", key: TypeExpr, value: TypeExpr }
//   TupleType  { kind: "TupleType", elements: TypeExpr[] }
//
// Deferred to a later milestone: function type expressions
// (`type{_(:int):int}`). They depend on function-type parsing
// details not yet settled and are out of scope for M2.
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parseExpression } from "../../src/parser/index.ts";

function typeOf(source: string): any {
  const expr: any = parseExpression(source);
  return expr.type;
}

describe("named types", () => {
  test("a primitive named type", () => {
    expect(typeOf("X : int = 5")).toMatchObject({
      kind: "NamedType",
      name: "int",
    });
  });

  test("a user-defined named type", () => {
    expect(typeOf("P : point = 5")).toMatchObject({
      kind: "NamedType",
      name: "point",
    });
  });
});

describe("option types", () => {
  test("?int is an option type wrapping int", () => {
    expect(typeOf("X : ?int = 5")).toMatchObject({
      kind: "OptionType",
      element: { kind: "NamedType", name: "int" },
    });
  });
});

describe("array types", () => {
  test("[]int is an array type wrapping int", () => {
    expect(typeOf("X : []int = 5")).toMatchObject({
      kind: "ArrayType",
      element: { kind: "NamedType", name: "int" },
    });
  });
});

describe("map types", () => {
  test("[string]int is a map type from string to int", () => {
    expect(typeOf("X : [string]int = 5")).toMatchObject({
      kind: "MapType",
      key: { kind: "NamedType", name: "string" },
      value: { kind: "NamedType", name: "int" },
    });
  });
});

describe("tuple types", () => {
  test("tuple(int, int) is a tuple type with two elements", () => {
    const type = typeOf("X : tuple(int, int) = 5");
    expect(type.kind).toBe("TupleType");
    expect(type.elements).toHaveLength(2);
    expect(type.elements[0]).toMatchObject({ kind: "NamedType", name: "int" });
  });

  test("tuple(int, string, logic) has three elements", () => {
    const type = typeOf("X : tuple(int, string, logic) = 5");
    expect(type.elements).toHaveLength(3);
  });
});

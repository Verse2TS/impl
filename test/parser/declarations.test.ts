// Tests for declaration shells: `class`, `struct`, `enum`,
// `interface`, and `module`. This milestone parses these forms only;
// deep semantics (fields, methods, inheritance) belong to M5.
//
// See `literals.test.ts` for the shared AST and API design notes.
//
// A declaration is the value of a top-level `DefinitionExpr`, since
// Verse writes declarations as `Name := class: ...` and similar.
//
// Node kinds used in this file:
//
//   ClassDecl     { kind: "ClassDecl", base: Expr | null, members: Expr[] }
//   StructDecl    { kind: "StructDecl", members: Expr[] }
//   EnumDecl      { kind: "EnumDecl", values: string[] }
//   InterfaceDecl { kind: "InterfaceDecl", members: Expr[] }
//   ModuleDecl    { kind: "ModuleDecl", members: Expr[] }
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

function declOf(source: string): any {
  const program: any = parse(source);
  return program.body[0].value;
}

describe("class declarations", () => {
  test("a class with fields, indented form", () => {
    const decl = declOf("C := class:\n    X : int\n    Y : int\n");
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.base).toBeNull();
    expect(decl.members).toHaveLength(2);
  });

  test("a class with a base class", () => {
    const decl = declOf("D := class(Base):\n    Z : int\n");
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.base).toMatchObject({ kind: "Identifier", name: "Base" });
    expect(decl.members).toHaveLength(1);
  });

  test("a class with a method member", () => {
    const decl = declOf("C := class:\n    F() : int = 1\n");
    expect(decl.members).toHaveLength(1);
    expect(decl.members[0]).toMatchObject({ kind: "FunctionDef", name: "F" });
  });

  test("a class with a braced body", () => {
    const decl = declOf("C := class { X : int, Y : int }");
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.members).toHaveLength(2);
  });
});

describe("struct declarations", () => {
  test("a struct with fields", () => {
    const decl = declOf("point := struct:\n    X : float\n    Y : float\n");
    expect(decl.kind).toBe("StructDecl");
    expect(decl.members).toHaveLength(2);
  });
});

describe("enum declarations", () => {
  test("an enum with braced values", () => {
    const decl = declOf("Color := enum{A, B}");
    expect(decl.kind).toBe("EnumDecl");
    expect(decl.values).toEqual(["A", "B"]);
  });

  test("an enum with indented values", () => {
    const decl = declOf("Color := enum:\n    Red\n    Green\n    Blue\n");
    expect(decl.kind).toBe("EnumDecl");
    expect(decl.values).toEqual(["Red", "Green", "Blue"]);
  });
});

describe("interface declarations", () => {
  test("an interface with member functions", () => {
    const decl = declOf("I := interface:\n    F() : int\n");
    expect(decl.kind).toBe("InterfaceDecl");
    expect(decl.members).toHaveLength(1);
  });
});

describe("module declarations", () => {
  test("a module with a nested definition", () => {
    const decl = declOf("M := module:\n    X := 1\n");
    expect(decl.kind).toBe("ModuleDecl");
    expect(decl.members).toHaveLength(1);
    expect(decl.members[0]).toMatchObject({
      kind: "DefinitionExpr",
      name: "X",
    });
  });
});

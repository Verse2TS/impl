// Tests for a class/struct/interface brace body whose opening brace
// sits on its own line, for example:
//
//   C := class
//   {
//       X:int
//   }
//
// This is the same body as `class { X:int }`, just with the brace on
// the next line. See `reference/verse-book/Tests/Bugs/Braces.versetest`
// for the fixture that exercises both the indented and braced forms.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

function declOf(source: string): any {
  const program: any = parse(source);
  return program.body[0].value;
}

describe("a member body brace on its own line", () => {
  test("a class body's opening brace on the next line parses", () => {
    const decl = declOf("C := class\n{\n    X:int\n}\n");
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.members).toHaveLength(1);
  });

  test("a class method with a brace body on the next line parses", () => {
    const decl = declOf(
      "C := class\n{\n    DoubleIt(X:int):int=\n    {\n        return(X*2)\n    }\n}\n"
    );
    expect(decl.kind).toBe("ClassDecl");
    expect(decl.members).toHaveLength(1);
    expect(decl.members[0].kind).toBe("FunctionDef");
  });
});

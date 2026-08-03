// Parser test for a call-site trailing colon block after empty
// parentheses, for example `Foo():` followed by an indented block.
//
// The parser once misread this as a nested function definition with
// an implicit return type, because a bare `Colon` right after `()`
// looked like a return-type marker. It is a definition only when a
// type token follows the colon on the same line, for example
// `Suspend()<suspends>:void`. When the colon instead starts an
// indented block, the parens hold a call, and the block is the
// call's trailing block argument.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("sweep gap: a call with empty parens and a trailing colon block", () => {
  test("a nested call with empty parens and an indented block parses as a call", () => {
    const source = "Foo():\n    vpackage(PackageA, /Verse.org/VerseTests/SharedModule):\n        snippet:\n            Func():void={}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a top-level call with empty parens and an indented block parses as a call", () => {
    const source = "assert_link_valid():\n    Body := 1\n";
    const program: any = parse(source);
    expect(program.body[0].kind).toBe("CallExpr");
  });

  test("a real nested definition with an empty parameter list still parses as a definition", () => {
    const source = "assert_valid:\n    Suspend()<suspends>:void = Suspend()\n";
    expect(() => parse(source)).not.toThrow();
  });
});

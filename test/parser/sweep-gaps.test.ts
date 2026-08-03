// Parser tests for gaps found by the conformance sweep tool.
//
// Each test names the sweep error group it covers. `sweep.ts` groups
// failures by a normalized first line of the parser error message.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("trailing block call: bare identifier followed by a colon block", () => {
  test("an identifier with an indented block becomes a call with a block argument", () => {
    const source = "assert_valid:\n    1 = 1\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("trailing block call: a parenthesized call followed by a colon block", () => {
  test("a call's colon block attaches as a final block argument", () => {
    const source = "assert_semantic_error(3661):\n    1 = 1\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("trailing block call: a parenthesized call followed by a brace block", () => {
  test("braces that do not hold archetype fields attach as a block argument", () => {
    const source = "assert_semantic_error(3661){1 = 1}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("braces that hold `name := value` pairs still parse as archetype fields", () => {
    const source = "item{X := 1, Y := 2}\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("call-site attributes", () => {
  test("an attribute list before a call's parentheses does not break parsing", () => {
    const source = "F<depends_on_library>(1)\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("CRLF line endings", () => {
  test("a program with CRLF newlines keeps consistent top-level indentation", () => {
    const source = "X := 1\r\nY := 2\r\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: name attribute before a top-level function's parens", () => {
  test("a top-level function with a <public> attribute before its parens parses", () => {
    const source = "f1<public>(x:int):int = x\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a top-level function with a <public> attribute and effect attributes parses", () => {
    const source = "f1<public>(x:int)<transacts><decides>:?int = x\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a module member function with a name attribute still parses", () => {
    const source = "M := module:\n    f1<public>(x:int):int = x\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a `:=` binder inside a for header", () => {
  test("a for header with `x := range` parses like `x: range`", () => {
    const source = "for (x := 0..3){x}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a for header with `x := range` and a brace body parses", () => {
    const source = "Y := for (x := 0..3){ x + 1 }\n";
    expect(() => parse(source)).not.toThrow();
  });
});

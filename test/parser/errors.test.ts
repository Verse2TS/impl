// Tests for parse error reporting.
//
// See `literals.test.ts` for the shared AST and API design notes.
//
// Design decision: error strategy. The parser reports a syntax error
// by throwing a `ParseError`. `ParseError` extends `Error` and adds
// `line` and `column` fields (1-based), matching the token position
// where the parser could not continue. The parser does not return a
// diagnostics list; the first error stops parsing.
//
// This file is the RED step. The module `src/parser/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { parse, parseExpression, ParseError } from "../../src/parser/index.ts";

describe("ParseError shape", () => {
  test("a parse error is an Error with line and column", () => {
    try {
      parseExpression("X := ");
      throw new Error("expected parseExpression to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(ParseError);
      expect((error as ParseError).line).toBeGreaterThan(0);
      expect((error as ParseError).column).toBeGreaterThan(0);
      expect(typeof (error as ParseError).message).toBe("string");
    }
  });
});

describe("malformed input", () => {
  test("a definition with a missing value fails to parse", () => {
    expect(() => parseExpression("X := ")).toThrow(ParseError);
  });

  test("an unbalanced open parenthesis fails to parse", () => {
    expect(() => parseExpression("(1 + 2")).toThrow(ParseError);
  });

  test("an unbalanced close parenthesis fails to parse", () => {
    expect(() => parseExpression("1 + 2)")).toThrow(ParseError);
  });

  test("a bad dedent fails to parse", () => {
    const source = "F() : int =\n    X := 1\n  Y := 2\n";
    expect(() => parse(source)).toThrow(ParseError);
  });

  test("an empty source fails parseExpression", () => {
    expect(() => parseExpression("")).toThrow(ParseError);
  });
});

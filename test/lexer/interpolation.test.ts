// Tests for string interpolation lexing.
//
// Design decisions for this file:
//
// 1. An interpolated string is not one token. The lexer splits it
//    into a `StringPart` token for each literal fragment, an
//    `InterpolationStart` token (text `"{"`) before each embedded
//    expression, the ordinary tokens of that expression, and an
//    `InterpolationEnd` token (text `"}"`) after it.
// 2. Every string, interpolated or not, starts and ends with a
//    `StringPart`, even when that fragment is empty. This keeps the
//    token structure symmetric and easy for the parser to walk.
// 3. A `StringPart` token's `text` field holds the raw fragment, with
//    no surrounding quotes or braces, and no escape decoding.
// 4. A plain string with no `{` in it stays a single `String` token,
//    as tested in `literals.test.ts`. The `StringPart` /
//    `InterpolationStart` / `InterpolationEnd` split applies only
//    when the string contains at least one interpolation.
//
// This file is the RED step. The module `src/lexer/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

function kindsAndTexts(source: string): Array<[string, string]> {
  return tokenize(source).map((token) => [token.kind, token.text]);
}

describe("string interpolation", () => {
  test("a simple interpolation splits into five tokens", () => {
    expect(kindsAndTexts('"a{X}b"')).toEqual([
      ["StringPart", "a"],
      ["InterpolationStart", "{"],
      ["Identifier", "X"],
      ["InterpolationEnd", "}"],
      ["StringPart", "b"],
      ["EOF", ""],
    ]);
  });

  test("an interpolated expression with an operator", () => {
    expect(kindsAndTexts('"Age next year: {Age + 1}"')).toEqual([
      ["StringPart", "Age next year: "],
      ["InterpolationStart", "{"],
      ["Identifier", "Age"],
      ["Plus", "+"],
      ["Int", "1"],
      ["InterpolationEnd", "}"],
      ["StringPart", ""],
      ["EOF", ""],
    ]);
  });

  test("an interpolation at the very start of the string", () => {
    expect(kindsAndTexts('"{X}b"')).toEqual([
      ["StringPart", ""],
      ["InterpolationStart", "{"],
      ["Identifier", "X"],
      ["InterpolationEnd", "}"],
      ["StringPart", "b"],
      ["EOF", ""],
    ]);
  });

  test("an empty interpolation still produces start and end tokens", () => {
    expect(kindsAndTexts('"ab{}cd"')).toEqual([
      ["StringPart", "ab"],
      ["InterpolationStart", "{"],
      ["InterpolationEnd", "}"],
      ["StringPart", "cd"],
      ["EOF", ""],
    ]);
  });

  test("two interpolations in one string", () => {
    const tokens = tokenize('"{A}-{B}"').map((token) => token.kind);
    expect(tokens).toEqual([
      "StringPart",
      "InterpolationStart",
      "Identifier",
      "InterpolationEnd",
      "StringPart",
      "InterpolationStart",
      "Identifier",
      "InterpolationEnd",
      "StringPart",
      "EOF",
    ]);
  });

  test("a function call inside an interpolation", () => {
    const tokens = tokenize('"Score: {ToString(Score)}"').map(
      (token) => token.kind,
    );
    expect(tokens).toEqual([
      "StringPart",
      "InterpolationStart",
      "Identifier",
      "LParen",
      "Identifier",
      "RParen",
      "InterpolationEnd",
      "StringPart",
      "EOF",
    ]);
  });
});

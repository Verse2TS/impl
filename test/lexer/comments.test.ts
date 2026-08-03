// Tests for comment handling in the lexer.
//
// Design decisions for this file:
//
// 1. Comments are trivia. The lexer removes them. No token in the
//    output stream represents a comment.
// 2. A line comment starts with `#` and runs to the end of the
//    physical line. It does not consume the newline character.
// 3. A block comment starts with `<#` and ends with `#>`. Block
//    comments nest: a `<#` inside a block comment opens one more
//    level, and the comment ends only at the matching `#>`.
// 4. This file does not test the indented comment form (`<#>` at the
//    start of a line). That form depends on the indentation rules in
//    `indentation.test.ts` and is out of scope for this milestone.
// 5. The `EOF` token marks the end of input. Its `text` field is the
//    empty string.
//
// This file is the RED step. The module `src/lexer/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

function kinds(source: string): string[] {
  return tokenize(source).map((token) => token.kind);
}

function texts(source: string): string[] {
  return tokenize(source).map((token) => token.text);
}

describe("line comments", () => {
  test("a line comment produces no token", () => {
    expect(kinds("X # a comment")).toEqual(["Identifier", "EOF"]);
  });

  test("a line comment does not consume the following line", () => {
    expect(kinds("X # a comment\nY")).toEqual([
      "Identifier",
      "Newline",
      "Identifier",
      "EOF",
    ]);
  });

  test("a line that is only a comment produces no token", () => {
    expect(kinds("# just a comment")).toEqual(["EOF"]);
  });
});

describe("block comments", () => {
  test("an inline block comment produces no token", () => {
    expect(texts("A <# note #> B")).toEqual(["A", "B", ""]);
  });

  test("a block comment spanning two identifiers keeps them separate", () => {
    expect(kinds("A <# note #> B")).toEqual([
      "Identifier",
      "Identifier",
      "EOF",
    ]);
  });

  test("block comments in the middle of an expression", () => {
    const tokens = tokenize("BaseValue <# original amount #> * Multiplier");
    expect(tokens.map((token) => token.kind)).toEqual([
      "Identifier",
      "Star",
      "Identifier",
      "EOF",
    ]);
  });

  test("a block comment can span multiple lines", () => {
    expect(kinds("A <# line one\nline two #> B")).toEqual([
      "Identifier",
      "Identifier",
      "EOF",
    ]);
  });

  test("nested block comments end only at the matching close", () => {
    const source = "A <# outer <# inner #> still-outer #> B";
    expect(kinds(source)).toEqual(["Identifier", "Identifier", "EOF"]);
  });

  test("nested comments keep the correct identifier after the close", () => {
    const source = "<# outer <# inner #> still-outer #> AfterComment";
    expect(texts(source)).toEqual(["AfterComment", ""]);
  });
});

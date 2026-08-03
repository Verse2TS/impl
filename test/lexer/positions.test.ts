// Tests for token positions in the lexer.
//
// Every token carries a 1-based line and a 1-based column. The
// column counts characters, and a tab counts as one character, the
// same rule used for indentation width in `indentation.test.ts`.
//
// This file is the RED step. The module `src/lexer/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

function positions(
  source: string,
): Array<{ kind: string; line: number; column: number }> {
  return tokenize(source).map((token) => ({
    kind: token.kind,
    line: token.line,
    column: token.column,
  }));
}

describe("positions on one line", () => {
  test("the first token starts at line 1, column 1", () => {
    const [first] = tokenize("X := 1");
    expect(first).toMatchObject({ line: 1, column: 1 });
  });

  test("later tokens on the same line advance the column", () => {
    expect(positions("X := 1")).toEqual([
      { kind: "Identifier", line: 1, column: 1 },
      { kind: "ColonEquals", line: 1, column: 3 },
      { kind: "Int", line: 1, column: 6 },
      { kind: "EOF", line: 1, column: 7 },
    ]);
  });
});

describe("positions across newlines", () => {
  test("a token after a newline starts a new line at column 1", () => {
    expect(positions("X\nY")).toEqual([
      { kind: "Identifier", line: 1, column: 1 },
      { kind: "Newline", line: 2, column: 1 },
      { kind: "Identifier", line: 2, column: 1 },
      { kind: "EOF", line: 2, column: 2 },
    ]);
  });

  test("an indented line reports the column of its first token", () => {
    const source = "if A:\n    X";
    const tokens = tokenize(source);
    const identifierX = tokens.find(
      (token) => token.kind === "Identifier" && token.text === "X",
    );
    expect(identifierX).toMatchObject({ line: 2, column: 5 });
  });
});

describe("positions around comments", () => {
  test("a line comment does not shift the position of the next line", () => {
    expect(positions("X # a comment\nY")).toEqual([
      { kind: "Identifier", line: 1, column: 1 },
      { kind: "Newline", line: 2, column: 1 },
      { kind: "Identifier", line: 2, column: 1 },
      { kind: "EOF", line: 2, column: 2 },
    ]);
  });

  test("an inline block comment advances the column past its own text", () => {
    const tokens = tokenize("A <# note #> B");
    const identifierB = tokens.find(
      (token) => token.kind === "Identifier" && token.text === "B",
    );
    // "A <# note #> B"
    //  123456789012345
    expect(identifierB).toMatchObject({ line: 1, column: 14 });
  });

  test("a multi-line block comment resumes on the correct line", () => {
    const tokens = tokenize("A <# line one\nline two #> B");
    const identifierB = tokens.find(
      (token) => token.kind === "Identifier" && token.text === "B",
    );
    expect(identifierB).toMatchObject({ line: 2, column: 13 });
  });
});

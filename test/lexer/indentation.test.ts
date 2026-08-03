// Tests for indentation handling in the lexer.
//
// This is the core M1 feature. The lexer turns leading whitespace
// into synthetic tokens, so the parser never has to look at column
// positions to find block boundaries.
//
// Design decisions for this file:
//
// 1. The lexer tracks an indentation stack, starting at width 0.
//    Indentation tracking is active only when the bracket depth is
//    0. Bracket depth counts open `(`, `[`, and `{` characters minus
//    closed ones. Inside brackets, newlines and indentation do not
//    produce synthetic tokens, because the bracket already delimits
//    the group.
// 2. For each physical line where indentation tracking is active,
//    the lexer measures the indentation width: the count of leading
//    whitespace characters. A tab counts as one column, the same as
//    a space. The lexer does not expand tabs to a fixed width.
// 3. Blank lines and comment-only lines do not change the
//    indentation stack, and they produce no token. The lexer looks
//    only at lines that contain a real token.
// 4. Comparing a line's indentation width against the top of the
//    stack:
//    - Wider: push the new width and emit one `BlockStart` token.
//    - Equal: emit one `Newline` token. This is the first line, or a
//      sibling statement at the same level.
//    - Narrower: pop the stack until the top matches the new width,
//      emitting one `BlockEnd` token per pop. No `Newline` token
//      follows a dedent; the `BlockEnd` tokens already mark the
//      boundary.
//    The very first line with a real token never gets a `Newline`,
//    a `BlockStart`, or a `BlockEnd`: it only sets the baseline.
// 5. At end of input, the lexer pops every remaining stack level
//    above 0, emitting one `BlockEnd` per pop, then emits `EOF`.
//
// This file is the RED step. The module `src/lexer/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

function kinds(source: string): string[] {
  return tokenize(source).map((token) => token.kind);
}

describe("flat statements at the same level", () => {
  test("two statements at indentation 0 are separated by Newline", () => {
    expect(kinds("X := 1\nY := 2")).toEqual([
      "Identifier",
      "ColonEquals",
      "Int",
      "Newline",
      "Identifier",
      "ColonEquals",
      "Int",
      "EOF",
    ]);
  });
});

describe("a simple indented block", () => {
  test("an indented block after := and a newline", () => {
    const source = "F :=\n    X\n    Y";
    expect(kinds(source)).toEqual([
      "Identifier",
      "ColonEquals",
      "BlockStart",
      "Identifier",
      "Newline",
      "Identifier",
      "BlockEnd",
      "EOF",
    ]);
  });

  test("a single-statement indented block closes at EOF", () => {
    const source = "if A:\n    X";
    expect(kinds(source)).toEqual([
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Identifier",
      "BlockEnd",
      "EOF",
    ]);
  });
});

describe("nested blocks", () => {
  test("a block nested inside another block", () => {
    const source = "if X:\n    if Y:\n        Z\n    W";
    expect(kinds(source)).toEqual([
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Identifier",
      "BlockEnd",
      "Identifier",
      "BlockEnd",
      "EOF",
    ]);
  });
});

describe("dedent closing several blocks at once", () => {
  test("a dedent to the baseline closes three nested blocks in one step", () => {
    const source =
      "if A:\n    if B:\n        if C:\n            D\nE";
    expect(kinds(source)).toEqual([
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Identifier",
      "BlockEnd",
      "BlockEnd",
      "BlockEnd",
      "Identifier",
      "EOF",
    ]);
  });
});

describe("blank lines and comment-only lines", () => {
  test("a blank line between two statements does not change the block structure", () => {
    const source = "if A:\n    X\n\n    Y";
    expect(kinds(source)).toEqual([
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Identifier",
      "Newline",
      "Identifier",
      "BlockEnd",
      "EOF",
    ]);
  });

  test("a comment-only line between two statements does not change the block structure", () => {
    const source = "if A:\n    X\n    # a comment on its own line\n    Y";
    expect(kinds(source)).toEqual([
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Identifier",
      "Newline",
      "Identifier",
      "BlockEnd",
      "EOF",
    ]);
  });
});

describe("braced blocks suspend indentation tracking", () => {
  test("a one-line braced block produces no synthetic tokens", () => {
    const source = "X := { A; B; C }";
    expect(kinds(source)).toEqual([
      "Identifier",
      "ColonEquals",
      "LBrace",
      "Identifier",
      "Semicolon",
      "Identifier",
      "Semicolon",
      "Identifier",
      "RBrace",
      "EOF",
    ]);
  });

  // A brace block that spans several lines opens its own indentation
  // region. Newline-separated statements inside it get a `Newline`
  // token, matching the reference book's rule that fields inside
  // multi-line braces separate by newline. See
  // `test/lexer/brace-regions.test.ts` for the full behavior.
  test("a braced block that spans lines emits Newline between statements", () => {
    const source = "X := {\n    A\n    B\n}";
    expect(kinds(source)).toEqual([
      "Identifier",
      "ColonEquals",
      "LBrace",
      "Identifier",
      "Newline",
      "Identifier",
      "RBrace",
      "EOF",
    ]);
  });
});

describe("tabs as indentation", () => {
  test("a single tab counts as one column of indentation width", () => {
    const source = "if A:\n\tX";
    expect(kinds(source)).toEqual([
      "Keyword",
      "Identifier",
      "Colon",
      "BlockStart",
      "Identifier",
      "BlockEnd",
      "EOF",
    ]);
  });
});

// Tests for `char` and `char32` numeric-escape literals in the
// lexer.
//
// Verse writes a `char` code point as `0oXX` (two hex digits, one
// byte) and a `char32` code point as `0uXXXXXX` (up to six hex
// digits). See `reference/verse-book/docs/02_primitives.md`. Both
// forms lex to a `Char` token, matching a quoted char literal, so
// the parser's existing `CharLiteral` handling covers them with no
// change.
//
// Fixture: RollbackTortureTest.versetest uses `0u000a0` and
// `0u000b0`.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

describe("char and char32 numeric-escape literals", () => {
  test("a char literal, 0oXX, becomes a Char token holding the decoded byte", () => {
    const tokens = tokenize("0o65");
    expect(tokens[0]?.kind).toBe("Char");
    expect(tokens[0]?.text).toBe("e");
  });

  test("a char32 literal, 0uXXXXX, becomes a Char token holding the decoded code point", () => {
    const tokens = tokenize("0u00E9");
    expect(tokens[0]?.kind).toBe("Char");
    expect(tokens[0]?.text).toBe("\u00e9");
  });

  test("a char32 literal with five hex digits lexes, as in the RollbackTortureTest fixture", () => {
    const tokens = tokenize("0u000a0");
    expect(tokens[0]?.kind).toBe("Char");
    expect(tokens[0]?.text).toBe(String.fromCodePoint(0x000a0));
  });

  test("a char32 literal keeps its position", () => {
    const tokens = tokenize("X := 0u0041");
    const charToken = tokens.find((t) => t.kind === "Char");
    expect(charToken?.line).toBe(1);
    expect(charToken?.text).toBe("A");
  });

  test("a plain 0 followed by identifier chars other than o/u still lexes as a number", () => {
    const tokens = tokenize("0x1F");
    expect(tokens[0]?.kind).toBe("Int");
    expect(tokens[0]?.text).toBe("0x1F");
  });
});

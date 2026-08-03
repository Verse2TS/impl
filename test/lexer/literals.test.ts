// Tests for literal and identifier tokens in the lexer.
//
// The lexer API under test, from `src/lexer/index.ts`:
//
//   type TokenKind = "Int" | "Float" | "Char" | "String" | "StringPart"
//     | "InterpolationStart" | "InterpolationEnd" | "Identifier"
//     | "Keyword" | ... (see operators.test.ts for punctuation kinds)
//     | "Newline" | "BlockStart" | "BlockEnd" | "EOF"
//   interface Token { kind: TokenKind; text: string; line: number; column: number }
//   function tokenize(source: string): Token[]
//
// Design decisions for this file:
//
// 1. A literal token's `text` field holds the source content without
//    its enclosing delimiters. A char token drops the single quotes.
//    A plain string token drops the double quotes. A number token
//    keeps its full written form, because a number has no delimiter.
// 2. The lexer does not decode escape sequences. It copies the raw
//    source text. Escape decoding is a later stage's job.
// 3. The lexer does not fold a leading `-` into a number literal. A
//    minus sign is always its own operator token. The parser applies
//    unary minus.
// 4. The keyword list, derived from chapters 01 and 02 and from
//    `VerseSyntaxValidation.md`, is:
//    if, then, else, for, loop, break, return, defer, var, set,
//    class, struct, enum, interface, module, using, block, array,
//    not, and, or, true, false, option, case,
//    spawn, sync, race, branch, rush.
//    `spawn`, `sync`, `race`, `branch`, and `rush` are reserved now,
//    even though the runtime does not implement concurrency until
//    M6. This avoids relexing existing source later.
// 5. `self` and `Self` are ordinary identifiers, not keywords. The
//    reference programs use `Self` as a normal capitalized name.
// 6. Effect names such as `decides` and `transacts` are ordinary
//    identifiers, not keywords. See operators.test.ts for how the
//    lexer handles the surrounding `<` and `>`.
//
// This file is the RED step. The module `src/lexer/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

function kinds(source: string): string[] {
  return tokenize(source).map((token) => token.kind);
}

describe("integer literals", () => {
  test("decimal", () => {
    const tokens = tokenize("42");
    expect(tokens[0]).toMatchObject({ kind: "Int", text: "42" });
  });

  test("zero", () => {
    const tokens = tokenize("0");
    expect(tokens[0]).toMatchObject({ kind: "Int", text: "0" });
  });

  test("large decimal", () => {
    const tokens = tokenize("9223372036854775807");
    expect(tokens[0]).toMatchObject({
      kind: "Int",
      text: "9223372036854775807",
    });
  });

  test("hexadecimal with lowercase digits", () => {
    const tokens = tokenize("0xabcdef");
    expect(tokens[0]).toMatchObject({ kind: "Int", text: "0xabcdef" });
  });

  test("hexadecimal with uppercase digits", () => {
    const tokens = tokenize("0xFF");
    expect(tokens[0]).toMatchObject({ kind: "Int", text: "0xFF" });
  });

  test("a leading minus is a separate operator token", () => {
    expect(kinds("-17")).toEqual(["Minus", "Int", "EOF"]);
  });
});

describe("float literals", () => {
  test("simple decimal float", () => {
    const tokens = tokenize("3.14159");
    expect(tokens[0]).toMatchObject({ kind: "Float", text: "3.14159" });
  });

  test("float with f64 suffix", () => {
    const tokens = tokenize("12.34f64");
    expect(tokens[0]).toMatchObject({ kind: "Float", text: "12.34f64" });
  });

  test("scientific notation with no sign", () => {
    const tokens = tokenize("1.0e10");
    expect(tokens[0]).toMatchObject({ kind: "Float", text: "1.0e10" });
  });

  test("scientific notation with a negative exponent", () => {
    const tokens = tokenize("1.0e-5");
    expect(tokens[0]).toMatchObject({ kind: "Float", text: "1.0e-5" });
  });

  test("scientific notation with an explicit positive exponent", () => {
    const tokens = tokenize("2.5e+3");
    expect(tokens[0]).toMatchObject({ kind: "Float", text: "2.5e+3" });
  });
});

describe("char literals", () => {
  test("a printable ASCII character drops its quotes", () => {
    const tokens = tokenize("'a'");
    expect(tokens[0]).toMatchObject({ kind: "Char", text: "a" });
  });

  test("a space character", () => {
    const tokens = tokenize("' '");
    expect(tokens[0]).toMatchObject({ kind: "Char", text: " " });
  });

  test("an escape sequence is kept raw", () => {
    const tokens = tokenize("'\\t'");
    expect(tokens[0]).toMatchObject({ kind: "Char", text: "\\t" });
  });
});

describe("string literals", () => {
  test("a plain string drops its quotes", () => {
    const tokens = tokenize('"Hello, World!"');
    expect(tokens[0]).toMatchObject({ kind: "String", text: "Hello, World!" });
  });

  test("an empty string", () => {
    const tokens = tokenize('""');
    expect(tokens[0]).toMatchObject({ kind: "String", text: "" });
  });

  test("an escape sequence is kept raw", () => {
    const tokens = tokenize('"Line 1\\nLine 2"');
    expect(tokens[0]).toMatchObject({
      kind: "String",
      text: "Line 1\\nLine 2",
    });
  });
});

describe("identifiers and keywords", () => {
  test("a keyword lexes as Keyword", () => {
    expect(kinds("if")).toEqual(["Keyword", "EOF"]);
  });

  test("an identifier that starts with a keyword word is not a keyword", () => {
    // "Forest" is not the keyword "for" followed by "est".
    const tokens = tokenize("Forest");
    expect(tokens[0]).toMatchObject({ kind: "Identifier", text: "Forest" });
  });

  test("a mix of keywords and identifiers", () => {
    expect(kinds("if Condition then Value")).toEqual([
      "Keyword",
      "Identifier",
      "Keyword",
      "Identifier",
      "EOF",
    ]);
  });

  test("every reserved word in the keyword list lexes as Keyword", () => {
    const reservedWords = [
      "if",
      "then",
      "else",
      "for",
      "loop",
      "break",
      "return",
      "defer",
      "var",
      "set",
      "class",
      "struct",
      "enum",
      "interface",
      "module",
      "using",
      "block",
      "array",
      "not",
      "and",
      "or",
      "true",
      "false",
      "option",
      "case",
      "spawn",
      "sync",
      "race",
      "branch",
      "rush",
    ];

    for (const word of reservedWords) {
      expect(kinds(word)).toEqual(["Keyword", "EOF"]);
    }
  });

  test("self and Self are ordinary identifiers", () => {
    expect(kinds("self")).toEqual(["Identifier", "EOF"]);
    expect(kinds("Self")).toEqual(["Identifier", "EOF"]);
  });

  test("decides is an ordinary identifier", () => {
    expect(kinds("decides")).toEqual(["Identifier", "EOF"]);
  });
});

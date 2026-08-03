// Tests for operator and punctuation tokens in the lexer.
//
// Design decisions for this file:
//
// 1. Each operator and punctuation mark has its own `TokenKind`. The
//    lexer does not use one generic "Operator" kind, because a
//    distinct kind per symbol removes the need for later code to
//    re-parse `token.text`.
// 2. The lexer uses maximal munch. It always prefers the longest
//    match, so `:=` lexes as one `ColonEquals` token, not `Colon`
//    then `Equals`, and `..` lexes as one `DotDot` token, not two
//    `Dot` tokens.
// 3. An effect attribute such as `<decides>` is NOT a special token.
//    The lexer gives the plain tokens `Less`, `Identifier("decides")`,
//    `Greater`. The parser stage groups these into an attribute,
//    because the lexer has no notion of "attribute position": `<` and
//    `>` are also the comparison operators.
//
// This file is the RED step. The module `src/lexer/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/index.ts";

function kinds(source: string): string[] {
  return tokenize(source).map((token) => token.kind);
}

describe("assignment and comparison operators", () => {
  test(":= is one ColonEquals token", () => {
    expect(kinds(":=")).toEqual(["ColonEquals", "EOF"]);
  });

  test(": is one Colon token", () => {
    expect(kinds(":")).toEqual(["Colon", "EOF"]);
  });

  test("= is one Equals token", () => {
    expect(kinds("=")).toEqual(["Equals", "EOF"]);
  });

  test("<> is one NotEquals token", () => {
    expect(kinds("<>")).toEqual(["NotEquals", "EOF"]);
  });

  test("<= is one LessEquals token", () => {
    expect(kinds("<=")).toEqual(["LessEquals", "EOF"]);
  });

  test(">= is one GreaterEquals token", () => {
    expect(kinds(">=")).toEqual(["GreaterEquals", "EOF"]);
  });

  test("< is one Less token", () => {
    expect(kinds("<")).toEqual(["Less", "EOF"]);
  });

  test("> is one Greater token", () => {
    expect(kinds(">")).toEqual(["Greater", "EOF"]);
  });
});

describe("arithmetic and compound-assignment operators", () => {
  test("+ - * / are separate tokens", () => {
    expect(kinds("+ - * /")).toEqual([
      "Plus",
      "Minus",
      "Star",
      "Slash",
      "EOF",
    ]);
  });

  test("+= is one PlusEquals token, not Plus then Equals", () => {
    expect(kinds("+=")).toEqual(["PlusEquals", "EOF"]);
  });

  test("-= is one MinusEquals token", () => {
    expect(kinds("-=")).toEqual(["MinusEquals", "EOF"]);
  });

  test("*= is one StarEquals token", () => {
    expect(kinds("*=")).toEqual(["StarEquals", "EOF"]);
  });

  test("/= is one SlashEquals token", () => {
    expect(kinds("/=")).toEqual(["SlashEquals", "EOF"]);
  });
});

describe("arrows and other symbols", () => {
  test("-> is one Arrow token, not Minus then Greater", () => {
    expect(kinds("->")).toEqual(["Arrow", "EOF"]);
  });

  test("=> is one FatArrow token, not Equals then Greater", () => {
    expect(kinds("=>")).toEqual(["FatArrow", "EOF"]);
  });

  test("? is one Question token", () => {
    expect(kinds("?")).toEqual(["Question", "EOF"]);
  });

  test("^ is one Caret token", () => {
    expect(kinds("^")).toEqual(["Caret", "EOF"]);
  });
});

describe("dot, range, and separators", () => {
  test(". is one Dot token", () => {
    expect(kinds(".")).toEqual(["Dot", "EOF"]);
  });

  test(".. is one DotDot token, not two Dot tokens", () => {
    expect(kinds("..")).toEqual(["DotDot", "EOF"]);
  });

  test("a range expression lexes as Int DotDot Int", () => {
    expect(kinds("1..5")).toEqual(["Int", "DotDot", "Int", "EOF"]);
  });

  test(", is one Comma token", () => {
    expect(kinds(",")).toEqual(["Comma", "EOF"]);
  });

  test("; is one Semicolon token", () => {
    expect(kinds(";")).toEqual(["Semicolon", "EOF"]);
  });
});

describe("brackets", () => {
  test("parentheses", () => {
    expect(kinds("()")).toEqual(["LParen", "RParen", "EOF"]);
  });

  test("square brackets", () => {
    expect(kinds("[]")).toEqual(["LBracket", "RBracket", "EOF"]);
  });

  test("curly braces", () => {
    expect(kinds("{}")).toEqual(["LBrace", "RBrace", "EOF"]);
  });
});

describe("effect attributes are plain tokens", () => {
  test("<decides> lexes as Less, Identifier, Greater", () => {
    expect(kinds("<decides>")).toEqual([
      "Less",
      "Identifier",
      "Greater",
      "EOF",
    ]);
  });

  test("a decides function signature", () => {
    // f()<decides>:int
    expect(kinds("f()<decides>:int")).toEqual([
      "Identifier",
      "LParen",
      "RParen",
      "Less",
      "Identifier",
      "Greater",
      "Colon",
      "Identifier",
      "EOF",
    ]);
  });
});

// Token types for the Verse lexer.
//
// A token carries its kind, its raw source text, and its 1-based
// line and column. The column counts characters. A tab counts as
// one column, the same as a space.

/** The kind of a lexical token. */
export type TokenKind =
  | "Int"
  | "Float"
  | "Char"
  | "String"
  | "StringPart"
  | "InterpolationStart"
  | "InterpolationEnd"
  | "Identifier"
  | "Keyword"
  | "ColonEquals"
  | "Colon"
  | "Equals"
  | "NotEquals"
  | "LessEquals"
  | "GreaterEquals"
  | "Less"
  | "Greater"
  | "Plus"
  | "Minus"
  | "Star"
  | "Slash"
  | "PlusEquals"
  | "MinusEquals"
  | "StarEquals"
  | "SlashEquals"
  | "Arrow"
  | "FatArrow"
  | "Question"
  | "Caret"
  | "At"
  | "Dot"
  | "DotDot"
  | "Comma"
  | "Semicolon"
  | "LParen"
  | "RParen"
  | "LBracket"
  | "RBracket"
  | "LBrace"
  | "RBrace"
  | "Newline"
  | "BlockStart"
  | "BlockEnd"
  | "EOF";

/** One lexical token. Positions are 1-based. */
export interface Token {
  kind: TokenKind;
  text: string;
  line: number;
  column: number;
}

/**
 * The reserved words of Verse, from chapters 01 and 02 of the
 * language reference and from `VerseSyntaxValidation.md`.
 *
 * `spawn`, `sync`, `race`, `branch`, and `rush` are reserved now.
 * The runtime does not implement concurrency until milestone M6.
 * Reserving these words now avoids relexing existing source later.
 */
export const KEYWORDS: ReadonlySet<string> = new Set([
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
]);

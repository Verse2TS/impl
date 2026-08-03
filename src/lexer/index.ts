// Public entry point for the Verse lexer module.
//
// This file re-exports the token types and the `tokenize` function.
// Other modules must import the lexer only through this file.

export type { Token, TokenKind } from "./token.ts";
export { KEYWORDS } from "./token.ts";
export { tokenize } from "./lexer.ts";

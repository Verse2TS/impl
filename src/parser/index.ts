// Public entry point for the Verse parser module.
//
// This file re-exports the AST types, the parse functions, and the
// `ParseError` class. Other modules must import the parser only
// through this file.

export * from "./ast.ts";
export { parse, parseExpression, ParseError } from "./parser.ts";

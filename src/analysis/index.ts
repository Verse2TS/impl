// Public entry point for the semantic analysis module.
//
// This file re-exports the `analyze` function and the result types.
// Other modules must import the analyzer only through this file.

export { analyze } from "./analyzer.ts";
export type { AnalysisResult, Diagnostic } from "./types.ts";

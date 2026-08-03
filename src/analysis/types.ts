// Types for the semantic analyzer.
//
// The analyzer reads a parsed Verse program. It reports diagnostics
// and it maps identifier references to their definitions.

import type { Pos } from "../parser/index.ts";

/** One semantic diagnostic. */
export interface Diagnostic {
  /** Stable machine-readable code, for example "undefined-identifier". */
  code: string;
  /** Human-readable text. */
  message: string;
  /** 1-based line of the diagnostic. */
  line: number;
  /** 1-based column of the diagnostic. */
  column: number;
}

/** The result of analysis of one source file. */
export interface AnalysisResult {
  diagnostics: Diagnostic[];
  /**
   * Resolves the identifier reference that starts at (line, column) to
   * the position of its definition. Returns null when the name has no
   * visible definition at that point.
   */
  resolve(line: number, column: number): Pos | null;
}

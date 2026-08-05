// Public entry point for the code emitter.
//
// This file exports `transpile`. It runs the full pipeline: lex,
// parse, analyze, and emit. Other modules must use the emitter only
// through this file.

import { analyze } from "../analysis/index.ts";
import { parse } from "../parser/index.ts";
import { emitProgram, type EmitProgramOptions } from "./emitter.ts";

export type { EmitProgramOptions } from "./emitter.ts";

/** Options that control how `transpile` writes the output module. */
export type TranspileOptions = EmitProgramOptions;

/**
 * Transpiles Verse source text into a TypeScript module. Throws when
 * analysis reports a diagnostic.
 */
export function transpile(source: string, options?: TranspileOptions): string {
  const analysis = analyze(source);
  if (analysis.diagnostics.length > 0) {
    const first = analysis.diagnostics[0];
    throw new Error(
      `verse-typescript: ${first?.code}: ${first?.message} (line ${first?.line}, column ${first?.column})`,
    );
  }
  const program = parse(source);
  return emitProgram(program, options);
}

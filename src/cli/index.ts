#!/usr/bin/env bun
// The `verse2ts` command-line interface.
//
// Usage: `verse2ts <file.verse>`. Reads the file, transpiles it, and
// writes a `.ts` file next to it. Exits nonzero on a missing
// argument or on a diagnostic from the transpiler.
//
// Provisional: the emitted runtime import is a relative path from
// the output file to `src/runtime/index.ts` in this repository. A
// packaged CLI must rewrite this to the installed package path.

import { readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { transpile } from "../emit/index.ts";

/** The absolute path of the runtime entry point in this repository. */
const RUNTIME_PATH = resolve(import.meta.dir, "../runtime/index.ts");

/** The import specifier the emitter writes by default. */
const RUNTIME_SPECIFIER = "../runtime/index.ts";

/** Gives the output `.ts` path for a `.verse` input path. */
function outputPathFor(inputPath: string): string {
  return inputPath.replace(/\.verse$/, "") + ".ts";
}

/**
 * Rewrites the runtime import so it resolves from `outputPath` to
 * the repository's `src/runtime/index.ts`. This is a provisional
 * step until the runtime ships as an installed package.
 */
function fixRuntimeImport(code: string, outputPath: string): string {
  let specifier = relative(dirname(resolve(outputPath)), RUNTIME_PATH);
  if (!specifier.startsWith(".")) {
    specifier = `./${specifier}`;
  }
  return code.split(RUNTIME_SPECIFIER).join(specifier);
}

/** Runs the CLI. Returns the process exit code. */
export async function run(argv: string[]): Promise<number> {
  const inputPath = argv[0];
  if (!inputPath) {
    process.stderr.write("usage: verse2ts <file.verse>\n");
    return 1;
  }

  let source: string;
  try {
    source = await readFile(inputPath, "utf8");
  } catch (error) {
    process.stderr.write(`verse2ts: cannot read "${inputPath}": ${(error as Error).message}\n`);
    return 1;
  }

  let code: string;
  try {
    code = transpile(source, { runtimeSpecifier: RUNTIME_SPECIFIER });
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 1;
  }

  const outputPath = outputPathFor(inputPath);
  const fixedCode = fixRuntimeImport(code, outputPath);
  await writeFile(outputPath, fixedCode, "utf8");
  return 0;
}

if (import.meta.main) {
  const exitCode = await run(process.argv.slice(2));
  process.exit(exitCode);
}

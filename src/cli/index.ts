#!/usr/bin/env bun
// The `verse2ts` command-line interface.
//
// Usage: `verse2ts <file.verse>`. Reads the file, transpiles it, and
// writes a `.ts` file next to it. Exits nonzero on a missing
// argument, an unreadable file, an unknown flag, or a diagnostic
// from the transpiler.
//
// Flags:
//   -o, --out <path>       Write the output to this path.
//   --runtime <specifier>  Use this import specifier for the runtime.
//   -h, --help             Print usage and exit 0.
//   -v, --version          Print the package version and exit 0.

import { readFile, writeFile } from "node:fs/promises";
import { transpile } from "../emit/index.ts";
import pkg from "../../package.json";

/** The usage message shown by `--help` and on argument errors. */
const USAGE = [
  "usage: verse2ts <file.verse> [options]",
  "",
  "options:",
  "  -o, --out <path>       write the output to this path",
  "  --runtime <specifier>  set the runtime import specifier",
  "  -h, --help             print this message",
  "  -v, --version          print the version",
].join("\n");

/** Gives the output `.ts` path for a `.verse` input path. */
function outputPathFor(inputPath: string): string {
  return inputPath.replace(/\.verse$/, "") + ".ts";
}

/** The parsed command-line arguments. */
interface ParsedArgs {
  inputPath?: string;
  outPath?: string;
  runtimeSpecifier?: string;
  help?: boolean;
  version?: boolean;
}

/** A parse error with a usage message for the user. */
class ArgsError extends Error {}

/** Parses `argv` into a `ParsedArgs`. Throws `ArgsError` on an unknown flag. */
function parseArgs(argv: string[]): ParsedArgs {
  const result: ParsedArgs = {};
  let i = 0;
  while (i < argv.length) {
    const arg = argv[i] as string;
    if (arg === "-h" || arg === "--help") {
      result.help = true;
      i += 1;
    } else if (arg === "-v" || arg === "--version") {
      result.version = true;
      i += 1;
    } else if (arg === "-o" || arg === "--out") {
      result.outPath = argv[i + 1];
      i += 2;
    } else if (arg === "--runtime") {
      result.runtimeSpecifier = argv[i + 1];
      i += 2;
    } else if (arg.startsWith("-")) {
      throw new ArgsError(`verse2ts: unknown option "${arg}"\n${USAGE}\n`);
    } else if (!result.inputPath) {
      result.inputPath = arg;
      i += 1;
    } else {
      throw new ArgsError(`verse2ts: unexpected argument "${arg}"\n${USAGE}\n`);
    }
  }
  return result;
}

/** Runs the CLI. Returns the process exit code. */
export async function run(argv: string[]): Promise<number> {
  let args: ParsedArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    if (error instanceof ArgsError) {
      process.stderr.write(error.message);
      return 1;
    }
    throw error;
  }

  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  if (args.version) {
    process.stdout.write(`${pkg.version}\n`);
    return 0;
  }

  if (!args.inputPath) {
    process.stderr.write(`${USAGE}\n`);
    return 1;
  }

  let source: string;
  try {
    source = await readFile(args.inputPath, "utf8");
  } catch (error) {
    process.stderr.write(
      `verse2ts: cannot read "${args.inputPath}": ${(error as Error).message}\n`,
    );
    return 1;
  }

  let code: string;
  try {
    code = transpile(
      source,
      args.runtimeSpecifier ? { runtimeSpecifier: args.runtimeSpecifier } : undefined,
    );
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 1;
  }

  const outputPath = args.outPath ?? outputPathFor(args.inputPath);
  await writeFile(outputPath, code, "utf8");
  return 0;
}

if (import.meta.main) {
  const exitCode = await run(process.argv.slice(2));
  process.exit(exitCode);
}

#!/usr/bin/env bun
// The `xverse2ts` command-line interface.
//
// Usage: `xverse2ts <file.verse>`. Reads the file, transpiles it,
// and runs the emitted TypeScript in one step. Prints the program
// output to stdout and reports errors on stderr with a nonzero
// exit code.
//
// Flags:
//   --runtime <specifier>  Use this import specifier for the runtime.
//   --no-cleanup           Keep the temporary output directory.
//   -h, --help             Print usage and exit 0.
//   -v, --version          Print the package version and exit 0.

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { transpile } from "../emit/index.ts";
import pkg from "../../package.json";

/** The usage message shown by `--help` and on argument errors. */
const USAGE = [
  "usage: xverse2ts <file.verse> [options]",
  "",
  "options:",
  "  --runtime <specifier>  set the runtime import specifier",
  "  --no-cleanup           keep the temporary output directory",
  "  -h, --help             print this message",
  "  -v, --version          print the version",
].join("\n");

/** The import specifier for the runtime used in the emitted code. */
const RUNTIME_SPECIFIER = "../runtime/index.ts";

/** The parsed command-line arguments. */
interface ParsedArgs {
  inputPath?: string;
  runtimeSpecifier?: string;
  noCleanup?: boolean;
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
    } else if (arg === "--no-cleanup") {
      result.noCleanup = true;
      i += 1;
    } else if (arg === "--runtime") {
      result.runtimeSpecifier = argv[i + 1];
      i += 2;
    } else if (arg.startsWith("-")) {
      throw new ArgsError(`xverse2ts: unknown option "${arg}"\n${USAGE}\n`);
    } else if (!result.inputPath) {
      result.inputPath = arg;
      i += 1;
    } else {
      throw new ArgsError(`xverse2ts: unexpected argument "${arg}"\n${USAGE}\n`);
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
      `xverse2ts: cannot read "${args.inputPath}": ${(error as Error).message}\n`,
    );
    return 1;
  }

  const runtimeSpecifier = args.runtimeSpecifier ?? RUNTIME_SPECIFIER;

  let code: string;
  try {
    code = transpile(source, { runtimeSpecifier });
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 1;
  }

  if (!args.runtimeSpecifier) {
    const runtimePath = resolve(import.meta.dir, "../runtime/index.ts");
    code = code.split(RUNTIME_SPECIFIER).join(runtimePath);
  }

  const tempDir = await mkdtemp(join(tmpdir(), "xverse2ts-"));
  try {
    const programPath = join(tempDir, "program.ts");
    await writeFile(programPath, code, "utf8");

    const proc = Bun.spawn(["bun", programPath], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const stdout = await new Response(proc.stdout).text();
    const stderr = await new Response(proc.stderr).text();
    const exitCode = await proc.exited;

    if (stdout.length > 0) process.stdout.write(stdout);
    if (stderr.length > 0) process.stderr.write(stderr);

    return exitCode;
  } finally {
    if (!args.noCleanup) {
      await rm(tempDir, { recursive: true, force: true });
    }
  }
}

if (import.meta.main) {
  const exitCode = await run(process.argv.slice(2));
  process.exit(exitCode);
}

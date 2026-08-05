// Test helper: runs emitted TypeScript and returns the result.
//
// This file lives in `test/`, not `src/`. It is a test-only tool. It
// is not part of the transpiler.
//
// Emitted-module contract (pinned by these tests):
// 1. `transpile(source)` returns a TypeScript module as one string.
// 2. The module imports the runtime with the exact specifier
//    `"../runtime/index.ts"`. This path is correct when the CLI
//    writes the output next to `src/emit/`. Tests rewrite the
//    specifier to the absolute path of `src/runtime/index.ts`.
// 3. The module exports a function `main()`. `main` runs every
//    top-level expression in order and returns the value of the
//    last one. If the last expression fails, `main` returns
//    `undefined`.
//
// `transpileAndRun` writes the emitted code to a temp file, fixes
// the runtime import, imports the file, and calls `main()`.

import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { transpile } from "../../src/emit/index.ts";

/** The absolute path of the runtime entry point. */
const RUNTIME_PATH = resolve(import.meta.dir, "../../src/runtime/index.ts");

/** The import specifier that emitted code must use for the runtime. */
const RUNTIME_SPECIFIER = "../runtime/index.ts";

let counter = 0;

/**
 * Transpiles `source`, runs the result, and gives the value of
 * `main()`. Each call uses a fresh temp file, so tests do not
 * collide with each other.
 */
export async function transpileAndRun(source: string): Promise<unknown> {
  const code = transpile(source, { runtimeSpecifier: RUNTIME_SPECIFIER });
  const fixedCode = code.split(RUNTIME_SPECIFIER).join(RUNTIME_PATH);

  const dir = await mkdtemp(join(tmpdir(), "verse-emit-"));
  counter += 1;
  const filePath = join(dir, `case-${counter}.ts`);
  await writeFile(filePath, fixedCode, "utf8");

  const mod = (await import(filePath)) as { main: () => unknown };
  return mod.main();
}

/**
 * Transpiles `source`, then runs one exported `<suspends>` function
 * to completion through the deterministic scheduler. Additive
 * helper: it does not change `transpileAndRun`'s contract.
 *
 * Emitted `<suspends>` functions take one extra, hidden parameter:
 * a cancellation token. This helper supplies a fresh one and drives
 * simulated time with `Scheduler.runToCompletion`.
 */
export async function transpileAndRunSuspends(
  source: string,
  name: string,
  args: unknown[] = []
): Promise<unknown> {
  const code = transpile(source, { runtimeSpecifier: RUNTIME_SPECIFIER });
  const fixedCode = code.split(RUNTIME_SPECIFIER).join(RUNTIME_PATH);

  const dir = await mkdtemp(join(tmpdir(), "verse-emit-"));
  counter += 1;
  const filePath = join(dir, `case-${counter}.ts`);
  await writeFile(filePath, fixedCode, "utf8");

  const mod = (await import(filePath)) as Record<string, (...callArgs: unknown[]) => Promise<unknown>>;
  const runtime = (await import(RUNTIME_PATH)) as typeof import("../../src/runtime/index.ts");
  runtime.scheduler.reset();
  const token = new runtime.CancelToken();
  const entry = mod[name];
  if (entry === undefined) {
    throw new Error(`transpileAndRunSuspends: no exported function named "${name}"`);
  }
  return runtime.scheduler.runToCompletion(() => entry(...args, token));
}

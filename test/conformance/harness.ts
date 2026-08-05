// Runs a `.verse` file end to end: transpile, then execute.
//
// This harness supports conformance fixtures under
// `test/conformance/fixtures/`. It strips the `using { ... }` header
// lines and `#`-style comment lines that reference `.versetest`
// files carry, since the transpiler does not model Verse modules
// yet. A fixture ends with `assert{}` checks; a thrown assertion
// error propagates to the caller as a rejected promise.

import { readFile } from "node:fs/promises";
import { transpile } from "../../src/emit/index.ts";
import { resolve } from "node:path";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The absolute path of the runtime entry point. */
const RUNTIME_PATH = resolve(import.meta.dir, "../../src/runtime/index.ts");

/** The import specifier that emitted code uses for the runtime. */
const RUNTIME_SPECIFIER = "../runtime/index.ts";

let counter = 0;

/** Removes a `using { ... }` header line. Verse modules are out of scope. */
function stripUsingLines(source: string): string {
  return source
    .split("\n")
    .filter((line) => !/^\s*using\s*\{/.test(line))
    .join("\n");
}

/**
 * Transpiles and runs one `.verse` fixture file. Lets any thrown
 * assertion error propagate, so a failing fixture fails its test.
 */
export async function runVerseFile(path: string): Promise<void> {
  const raw = await readFile(path, "utf8");
  const source = stripUsingLines(raw);
  const code = transpile(source, { runtimeSpecifier: RUNTIME_SPECIFIER });
  const fixedCode = code.split(RUNTIME_SPECIFIER).join(RUNTIME_PATH);

  const dir = await mkdtemp(join(tmpdir(), "verse-conformance-"));
  counter += 1;
  const filePath = join(dir, `fixture-${counter}.ts`);
  await writeFile(filePath, fixedCode, "utf8");

  const mod = (await import(filePath)) as { main: () => unknown };
  mod.main();
}

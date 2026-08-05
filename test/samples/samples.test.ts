// Tests for the standalone samples under `samples/`.
//
// Each sample is a `.verse` file with a matching `.expected` file.
// A test runs the real CLI to transpile the sample, then runs the
// emitted module with `bun`. The test compares stdout to the
// `.expected` file content, byte for byte.

import { describe, expect, test } from "bun:test";
import { readdir, readFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** The repo root, two levels up from this test file. */
const REPO_ROOT = resolve(import.meta.dir, "../..");

/** The samples directory under the repo root. */
const SAMPLES_DIR = join(REPO_ROOT, "samples");

/** The CLI entry point. */
const CLI_PATH = join(REPO_ROOT, "src/cli/index.ts");

/** The absolute path of the runtime entry point. */
const RUNTIME_PATH = join(REPO_ROOT, "src/runtime/index.ts");

/**
 * Lists `.verse` sample names (without the extension) in `samples/`.
 * A name is relative to `samples/`. The scan looks in `samples/` and
 * one level down, so a sample can live in its own subdirectory, for
 * example `tic-tac-toe/tic-tac-toe`.
 */
async function listSampleNames(): Promise<string[]> {
  let entries: Awaited<ReturnType<typeof readdir>>;
  try {
    entries = await readdir(SAMPLES_DIR, { withFileTypes: true });
  } catch {
    return [];
  }
  const names: string[] = [];
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(".verse")) {
      names.push(entry.name.replace(/\.verse$/, ""));
    } else if (entry.isDirectory()) {
      const inner = await readdir(join(SAMPLES_DIR, entry.name));
      for (const name of inner) {
        if (name.endsWith(".verse")) {
          names.push(`${entry.name}/${name.replace(/\.verse$/, "")}`);
        }
      }
    }
  }
  return names.sort();
}

const sampleNames = await listSampleNames();

describe("samples/", () => {
  test("has at least 5 samples", () => {
    expect(sampleNames.length).toBeGreaterThanOrEqual(5);
  });

  for (const name of sampleNames) {
    test(`${name}: transpiles and runs to the expected output`, async () => {
      const inputPath = join(SAMPLES_DIR, `${name}.verse`);
      const expectedPath = join(SAMPLES_DIR, `${name}.expected`);

      let expected: string;
      try {
        expected = await readFile(expectedPath, "utf8");
      } catch {
        throw new Error(`samples/${name}.expected is missing`);
      }

      const dir = await mkdtemp(join(tmpdir(), "verse-samples-"));
      const outPath = join(dir, `${name.replaceAll("/", "-")}.ts`);

      const transpileProc = Bun.spawn(
        ["bun", CLI_PATH, inputPath, "-o", outPath, "--runtime", RUNTIME_PATH],
        { stdout: "pipe", stderr: "pipe" }
      );
      const transpileStderr = await new Response(transpileProc.stderr).text();
      const transpileExit = await transpileProc.exited;
      expect(transpileExit, `transpile failed for ${name}: ${transpileStderr}`).toBe(0);

      const runProc = Bun.spawn(["bun", outPath], { stdout: "pipe", stderr: "pipe" });
      const stdout = await new Response(runProc.stdout).text();
      const stderr = await new Response(runProc.stderr).text();
      const runExit = await runProc.exited;
      expect(runExit, `run failed for ${name}: ${stderr}`).toBe(0);
      expect(stdout).toBe(expected);
    }, 15000);
  }
});

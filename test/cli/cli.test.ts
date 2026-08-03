// Behavior tests for the command-line interface.
//
// The CLI reads a `.verse` file, transpiles it, and writes a `.ts`
// file next to it. It reports diagnostics and usage errors on
// stderr with a nonzero exit code.
//
// This is the RED step. `src/cli/index.ts` does not exist yet.

import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CLI_PATH = join(import.meta.dir, "../../src/cli/index.ts");

describe("verse2ts CLI", () => {
  test("writes a .ts file next to the input and exits 0", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-"));
    const inputPath = join(dir, "program.verse");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;

    expect(exitCode).toBe(0);
    const outputPath = join(dir, "program.ts");
    const content = await readFile(outputPath, "utf8");
    expect(content).toContain("runtime/index.ts");

    await rm(dir, { recursive: true, force: true });
  });

  test("exits nonzero with a usage message when the file argument is missing", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).not.toBe(0);
    expect(stderr.toLowerCase()).toContain("usage");
  });

  test("exits nonzero and prints diagnostics for an invalid program", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-"));
    const inputPath = join(dir, "bad.verse");
    await Bun.write(inputPath, "Y\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).not.toBe(0);
    expect(stderr.length).toBeGreaterThan(0);

    await rm(dir, { recursive: true, force: true });
  });
});

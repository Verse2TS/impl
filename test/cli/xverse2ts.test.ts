// Behavior tests for the `xverse2ts` command-line interface.
//
// This tool transpiles a `.verse` file and runs the result in one
// step. It prints the program output to stdout and reports errors
// on stderr with a nonzero exit code.

import { describe, expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import pkg from "../../package.json";

const CLI_PATH = join(import.meta.dir, "../../src/cli/xverse2ts.ts");

/** The repo root, two levels up from this test file. */
const REPO_ROOT = resolve(import.meta.dir, "../..");

/** The samples directory under the repo root. */
const SAMPLES_DIR = join(REPO_ROOT, "samples");

/** Lists `.verse` file names (without the extension) in `samples/`. */
async function listSampleNames(): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(SAMPLES_DIR);
  } catch {
    return [];
  }
  return entries
    .filter((name) => name.endsWith(".verse"))
    .map((name) => name.replace(/\.verse$/, ""))
    .sort();
}

const sampleNames = await listSampleNames();

describe("xverse2ts CLI", () => {
  test("transpiles and runs a Verse program, prints result to stdout", async () => {
    const dir = await mkdtemp(join(tmpdir(), "xverse2ts-"));
    const inputPath = join(dir, "program.verse");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath], { stdout: "pipe", stderr: "pipe" });
    const stdout = await new Response(proc.stdout).text();
    const exitCode = await proc.exited;

    expect(exitCode).toBe(0);
    expect(stdout).toBe("2\n");

    await rm(dir, { recursive: true, force: true });
  });

  test("exits nonzero and prints error when the file argument is missing", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).not.toBe(0);
    expect(stderr.toLowerCase()).toContain("usage");
  });

  test("exits nonzero with usage when the file does not exist", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "/nonexistent/path/program.verse"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const exitCode = await proc.exited;

    expect(exitCode).not.toBe(0);
  });

  test("exits nonzero and prints error for an invalid program", async () => {
    const dir = await mkdtemp(join(tmpdir(), "xverse2ts-"));
    const inputPath = join(dir, "bad.verse");
    await Bun.write(inputPath, "Y\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).not.toBe(0);
    expect(stderr.length).toBeGreaterThan(0);

    await rm(dir, { recursive: true, force: true });
  });

  test("--help prints usage and exits 0", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "--help"], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();

    expect(exitCode).toBe(0);
    expect(stdout.toLowerCase()).toContain("usage");
  });

  test("-h prints usage and exits 0", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "-h"], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();

    expect(exitCode).toBe(0);
    expect(stdout.toLowerCase()).toContain("usage");
  });

  test("--version prints the package version and exits 0", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "--version"], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();

    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe(pkg.version);
  });

  test("-v prints the package version and exits 0", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "-v"], { stdout: "pipe", stderr: "pipe" });
    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();

    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe(pkg.version);
  });

  test("runs all samples and produces correct output", async () => {
    expect(sampleNames.length).toBeGreaterThanOrEqual(5);

    for (const name of sampleNames) {
      const inputPath = join(SAMPLES_DIR, `${name}.verse`);
      const expectedPath = join(SAMPLES_DIR, `${name}.expected`);

      let expected: string;
      try {
        expected = await readFile(expectedPath, "utf8");
      } catch {
        throw new Error(`samples/${name}.expected is missing`);
      }

      const proc = Bun.spawn(["bun", CLI_PATH, inputPath], { stdout: "pipe", stderr: "pipe" });
      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;

      expect(exitCode, `run failed for ${name}: ${stderr}`).toBe(0);
      expect(stdout).toBe(expected);
    }
  }, 15000);

  test("--no-cleanup flag exists and does not crash", async () => {
    const dir = await mkdtemp(join(tmpdir(), "xverse2ts-"));
    const inputPath = join(dir, "program.verse");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath, "--no-cleanup"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const stdout = await new Response(proc.stdout).text();
    const exitCode = await proc.exited;

    expect(exitCode).toBe(0);
    expect(stdout.length).toBeGreaterThan(0);

    await rm(dir, { recursive: true, force: true });
  });
});

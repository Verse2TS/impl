// Behavior tests for the command-line interface.
//
// The CLI reads a `.verse` file, transpiles it, and writes a `.ts`
// file next to it. It reports diagnostics and usage errors on
// stderr with a nonzero exit code.

import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pkg from "../../package.json";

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
    expect(content).toContain("verse2ts/runtime");

    await rm(dir, { recursive: true, force: true });
  });

  test("writes output to the path given by -o", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-"));
    const inputPath = join(dir, "program.verse");
    const outputPath = join(dir, "custom.ts");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath, "-o", outputPath], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const exitCode = await proc.exited;

    expect(exitCode).toBe(0);
    const content = await readFile(outputPath, "utf8");
    expect(content).toContain("verse2ts/runtime");

    await rm(dir, { recursive: true, force: true });
  });

  test("writes output to the path given by --out", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-"));
    const inputPath = join(dir, "program.verse");
    const outputPath = join(dir, "custom2.ts");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath, "--out", outputPath], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const exitCode = await proc.exited;

    expect(exitCode).toBe(0);
    const content = await readFile(outputPath, "utf8");
    expect(content).toContain("verse2ts/runtime");

    await rm(dir, { recursive: true, force: true });
  });

  test("--runtime sets the emitted import specifier", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-"));
    const inputPath = join(dir, "program.verse");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(
      ["bun", CLI_PATH, inputPath, "--runtime", "../runtime/index.ts"],
      { stdout: "pipe", stderr: "pipe" },
    );
    const exitCode = await proc.exited;

    expect(exitCode).toBe(0);
    const outputPath = join(dir, "program.ts");
    const content = await readFile(outputPath, "utf8");
    expect(content).toContain("../runtime/index.ts");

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

  test("an unknown flag exits nonzero with a usage message", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-"));
    const inputPath = join(dir, "program.verse");
    await Bun.write(inputPath, "1 + 1\n");

    const proc = Bun.spawn(["bun", CLI_PATH, inputPath, "--bogus"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).not.toBe(0);
    expect(stderr.toLowerCase()).toContain("usage");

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

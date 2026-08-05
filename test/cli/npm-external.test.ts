// End-to-end CLI test for npm interop (M9).
//
// This test runs the full pipeline through the command-line tool:
// it writes a fixture TypeScript module, writes a `.verse` file
// that declares an `@npm(...)` external bound to that module, runs
// the CLI to emit TypeScript, then runs the emitted file with Bun
// and checks the printed result.

import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const CLI_PATH = join(import.meta.dir, "../../src/cli/index.ts");
const RUNTIME_PATH = resolve(import.meta.dir, "../../src/runtime/index.ts");

describe("verse2ts CLI: npm external interop", () => {
  test("emits and runs a program that calls a real TypeScript function", async () => {
    const dir = await mkdtemp(join(tmpdir(), "verse-cli-npm-"));

    const fixturePath = join(dir, "mathlib.ts");
    await Bun.write(
      fixturePath,
      "export function triple(n: number): number {\n  return n * 3;\n}\n"
    );

    const inputPath = join(dir, "program.verse");
    const source =
      '@npm("./mathlib.ts", "triple")\n' +
      "Triple(N: int)<decides>: int = external {}\n" +
      "if (X := Triple[14]):\n" +
      "  X\n" +
      "else:\n" +
      "  0\n";
    await Bun.write(inputPath, source);

    const runtimeSpecifier = relative(dir, RUNTIME_PATH);
    const proc = Bun.spawn(
      ["bun", CLI_PATH, inputPath, "--runtime", runtimeSpecifier],
      { stdout: "pipe", stderr: "pipe" }
    );
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();
    expect(stderr).toBe("");
    expect(exitCode).toBe(0);

    const outputPath = join(dir, "program.ts");
    const emitted = await readFile(outputPath, "utf8");
    expect(emitted).toContain('import { triple as $ext_Triple } from "./mathlib.ts"');

    const runnerPath = join(dir, "runner.ts");
    await Bun.write(
      runnerPath,
      'import { main } from "./program.ts";\nconsole.log(main());\n'
    );

    const runProc = Bun.spawn(["bun", runnerPath], { stdout: "pipe", stderr: "pipe" });
    const runExitCode = await runProc.exited;
    const runStdout = await new Response(runProc.stdout).text();
    const runStderr = await new Response(runProc.stderr).text();

    expect(runStderr).toBe("");
    expect(runExitCode).toBe(0);
    expect(runStdout.trim()).toBe("42n");

    await rm(dir, { recursive: true, force: true });
  });
});

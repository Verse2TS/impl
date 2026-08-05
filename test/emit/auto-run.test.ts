// Tests for auto-run behavior: an emitted module prints its result
// when run directly, but not when another module imports it.

import { describe, expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { transpile } from "../../src/emit/index.ts";

const RUNTIME_PATH = resolve(import.meta.dir, "../../src/runtime/index.ts");
const RUNTIME_SPECIFIER = "../runtime/index.ts";

describe("auto-run on direct execution", () => {
  test("emitted code checks import.meta.main", () => {
    const code = transpile("1 + 1\n", { runtimeSpecifier: RUNTIME_SPECIFIER });
    expect(code).toContain("import.meta.main");
  });

  test("prints the displayed result when run directly with bun", async () => {
    const code = transpile("1 + 1\n", { runtimeSpecifier: RUNTIME_SPECIFIER });
    const fixedCode = code.split(RUNTIME_SPECIFIER).join(RUNTIME_PATH);

    const dir = await mkdtemp(join(tmpdir(), "verse-emit-auto-run-"));
    const filePath = join(dir, "case.ts");
    await writeFile(filePath, fixedCode, "utf8");

    const proc = Bun.spawn(["bun", filePath], { stdout: "pipe", stderr: "pipe" });
    const stdout = await new Response(proc.stdout).text();
    const stderr = await new Response(proc.stderr).text();
    await proc.exited;

    expect(stderr).toBe("");
    expect(stdout).toBe("2\n");
  });
});

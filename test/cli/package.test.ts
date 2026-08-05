// Package smoke test.
//
// This test proves the packed tarball works end to end in a fresh
// project. It builds the tarball with `bun pm pack`, installs it
// into a throwaway project, runs the installed `verse2ts` binary on
// a small Verse program, and runs the emitted TypeScript with Bun.
// A successful run proves the emitted `verse2ts/runtime` import
// resolves through `node_modules` in a real install, not only in
// this repository.

import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO_ROOT = join(import.meta.dir, "../..");

/** A tiny Verse program that a small function computes and returns. */
const SMOKE_PROGRAM = [
  "Sum(): int =",
  "    var Total : int = 0",
  "    for (Item : array{10, 20, 30}) { set Total += Item }",
  "    return(Total)",
  "",
  "assert{Sum() = 60}",
  "Sum()",
  "",
].join("\n");

/** A driver script that calls `main` and prints its result. */
function driverScript(): string {
  return [
    'import { main } from "./smoke.ts";',
    "console.log(String(main()));",
    "",
  ].join("\n");
}

describe("verse2ts package smoke test", () => {
  test(
    "the packed tarball installs and runs a transpiled program",
    async () => {
      const packDir = await mkdtemp(join(tmpdir(), "verse2ts-pack-"));
      const projectDir = await mkdtemp(join(tmpdir(), "verse2ts-project-"));

      try {
        const pack = Bun.spawn(
          ["bun", "pm", "pack", "--destination", packDir],
          { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
        );
        const packExit = await pack.exited;
        expect(packExit).toBe(0);

        const tarballPath = join(packDir, "verse2ts-0.1.0.tgz");

        await writeFile(
          join(projectDir, "package.json"),
          JSON.stringify({ name: "smoke", private: true }),
          "utf8",
        );

        const add = Bun.spawn(["bun", "add", tarballPath], {
          cwd: projectDir,
          stdout: "pipe",
          stderr: "pipe",
        });
        const addExit = await add.exited;
        if (addExit !== 0) {
          const stderr = await new Response(add.stderr).text();
          throw new Error(`bun add failed: ${stderr}`);
        }
        expect(addExit).toBe(0);

        await writeFile(join(projectDir, "smoke.verse"), SMOKE_PROGRAM, "utf8");

        const binPath = join(projectDir, "node_modules/.bin/verse2ts");
        const transpileProc = Bun.spawn([binPath, "smoke.verse"], {
          cwd: projectDir,
          stdout: "pipe",
          stderr: "pipe",
        });
        const transpileExit = await transpileProc.exited;
        if (transpileExit !== 0) {
          const stderr = await new Response(transpileProc.stderr).text();
          throw new Error(`verse2ts failed: ${stderr}`);
        }
        expect(transpileExit).toBe(0);

        await writeFile(join(projectDir, "driver.ts"), driverScript(), "utf8");

        const runProc = Bun.spawn(["bun", "driver.ts"], {
          cwd: projectDir,
          stdout: "pipe",
          stderr: "pipe",
        });
        const runExit = await runProc.exited;
        const stdout = await new Response(runProc.stdout).text();
        const stderr = await new Response(runProc.stderr).text();
        if (runExit !== 0) {
          throw new Error(`bun driver.ts failed: ${stderr}`);
        }

        expect(stdout.trim()).toBe("60");
      } finally {
        await rm(packDir, { recursive: true, force: true });
        await rm(projectDir, { recursive: true, force: true });
      }
    },
    60000,
  );
});

// Interop tests: the emitted TypeScript imports the runtime, and
// the emitted module is valid, runnable TypeScript.
//
// Choice: this project checks validity by importing the emitted
// module with Bun and running it. A successful import and a correct
// result together show that the code type-checks well enough to
// run. This project does not also shell out to `tsc --noEmit`,
// because Bun's import already exercises the emitted code.
//
// See `expressions.test.ts` for the `transpile`/`transpileAndRun`
// design.
//
// This file is the RED step. `src/emit/index.ts` does not exist yet.
// Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { transpile } from "../../src/emit/index.ts";
import { transpileAndRun } from "./helpers.ts";

describe("the emitted module", () => {
  test("contains an import of the runtime", () => {
    const code = transpile("42\n");
    expect(code).toContain("../runtime/index.ts");
  });

  test("exports a main function", () => {
    const code = transpile("42\n");
    expect(code).toContain("main");
  });

  test("runs without error for a simple program", async () => {
    const result = await transpileAndRun("1 + 1\n");
    expect(result).toBe(2n);
  });

  test("runs a program with a function definition and a var", async () => {
    const source =
      "var Total : int = 0\n" +
      "Add(A : int, B : int) : int = A + B\n" +
      "set Total = Add(3, 4)\n" +
      "Total\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(7n);
  });
});

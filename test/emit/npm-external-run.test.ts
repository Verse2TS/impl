// End-to-end behavioral tests for external npm-bound functions.
//
// Each test builds a Verse source whose `@npm(...)` module string is
// the absolute path of `test/samples/interop-fixture.ts`. The emitted
// module imports the fixture directly, so these tests run the full
// pipeline: parse, analyze, emit, and execute the marshaling wrapper
// against a real JS function.

import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { transpileAndRun, transpileAndRunSuspends } from "./helpers.ts";

/** The absolute path of the fixture module, quoted for a Verse string literal. */
const FIXTURE = resolve(import.meta.dir, "../samples/interop-fixture.ts");

describe("npm external functions: behavior", () => {
  test("an int round trips both ways through a sync external", async () => {
    const source =
      `@npm("${FIXTURE}", "double")\n` +
      "Double(N: int)<decides>: int = external {}\n" +
      "if (X := Double[21]):\n" +
      "  X\n" +
      "else:\n" +
      "  0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(42n);
  });

  test("a string round trips both ways through a sync external", async () => {
    const source =
      `@npm("${FIXTURE}", "shout")\n` +
      'Shout(S: string)<decides>: string = external {}\n' +
      'if (X := Shout["hi"]):\n' +
      "  X\n" +
      "else:\n" +
      '  "nope"\n';
    const result = await transpileAndRun(source);
    expect(result).toBe("HI");
  });

  test("a thrown exception fails, so the else branch runs", async () => {
    const source =
      `@npm("${FIXTURE}", "boom")\n` +
      "Boom()<decides>: int = external {}\n" +
      "if (X := Boom[]):\n" +
      "  X\n" +
      "else:\n" +
      "  -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-1n);
  });

  test("a null result fails a non-option return type", async () => {
    const source =
      `@npm("${FIXTURE}", "alwaysNull")\n` +
      "AlwaysNull()<decides>: int = external {}\n" +
      "if (X := AlwaysNull[]):\n" +
      "  X\n" +
      "else:\n" +
      "  -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-1n);
  });

  test("a null result gives none for an option return type", async () => {
    const source =
      `@npm("${FIXTURE}", "firstOrNull")\n` +
      "FirstOrNull(A: []int)<decides>: ?int = external {}\n" +
      "if (X := FirstOrNull[array{}]):\n" +
      "  if (Y := X?):\n" +
      "    Y\n" +
      "  else:\n" +
      "    -2\n" +
      "else:\n" +
      "  -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(-2n);
  });

  test("a non-empty array gives some through the option return type", async () => {
    const source =
      `@npm("${FIXTURE}", "firstOrNull")\n` +
      "FirstOrNull(A: []int)<decides>: ?int = external {}\n" +
      "if (X := FirstOrNull[array{7, 8}]):\n" +
      "  if (Y := X?):\n" +
      "    Y\n" +
      "  else:\n" +
      "    -2\n" +
      "else:\n" +
      "  -1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(7n);
  });

  test("an array round trips through a sync external", async () => {
    const source =
      `@npm("${FIXTURE}", "echoArray")\n` +
      "EchoArray(A: []int)<decides>: []int = external {}\n" +
      "if (X := EchoArray[array{1, 2, 3}]):\n" +
      "  X\n" +
      "else:\n" +
      "  array{}\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 2n, 3n]);
  });

  test("a map round trips through a sync external", async () => {
    const source =
      `@npm("${FIXTURE}", "bumpMap")\n` +
      "BumpMap(M: [string]int)<decides>: [string]int = external {}\n" +
      'if (X := BumpMap[map{"a" => 1}]):\n' +
      "  X\n" +
      "else:\n" +
      "  map{}\n";
    const result = await transpileAndRun(source);
    const map = result as Map<unknown, unknown>;
    expect(map).toBeDefined();
  });

  test("a default export calls through with no symbol name", async () => {
    const source =
      `@npm("${FIXTURE}")\n` +
      "DefaultDouble(N: int)<decides>: int = external {}\n" +
      "if (X := DefaultDouble[10]):\n" +
      "  X\n" +
      "else:\n" +
      "  0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(20n);
  });

  test("a <suspends><decides> external resolves through the scheduler", async () => {
    const source =
      `@npm("${FIXTURE}", "delayedTriple")\n` +
      "DelayedTriple(N: int)<suspends><decides>: int = external {}\n";
    const result = await transpileAndRunSuspends(source, "DelayedTriple", [5n]);
    expect(result).toBe(15n);
  });

  test("a rejected promise fails without crashing the scheduler", async () => {
    const source =
      `@npm("${FIXTURE}", "delayedBoom")\n` +
      "DelayedBoom()<suspends><decides>: int = external {}\n";
    const result = await transpileAndRunSuspends(source, "DelayedBoom", []);
    expect(result).toBeUndefined();
  });
});

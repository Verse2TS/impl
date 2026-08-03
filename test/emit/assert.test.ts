// Behavior tests for the `assert{}` form used by the reference tests.
//
// `assert{e}` passes when `e` succeeds. `assert{not e}` passes when
// `e` fails. A failing assertion throws an error whose message names
// "assert" and the source line.
//
// This is the RED step. `assert` support does not exist yet in the
// parser, the analyzer, or the emitter.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("assert", () => {
  test("a passing assertion runs clean", async () => {
    const source = "assert{1 = 1}\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("a failing assertion throws an error naming assert and the line", async () => {
    const source = "assert{1 = 2}\n";
    await expect(transpileAndRun(source)).rejects.toThrow(/assert.*line 1|1.*assert/i);
  });

  test("assert{not e} passes when e fails", async () => {
    const source = "F(x:int)<transacts><decides>:int=x>10\nassert{not F[1]}\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("assert works alongside other top-level definitions", async () => {
    const source = "X : int = 5\nassert{X = 5}\nX + 1\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(6n);
  });

  test("a failing assert names its own line number, not line 1", async () => {
    const source = "X : int = 5\nassert{X = 5}\nassert{X = 6}\n";
    await expect(transpileAndRun(source)).rejects.toThrow(/line 3/);
  });
});

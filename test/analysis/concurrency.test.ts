// Tests for concurrency analysis (chapter 14): the suspends-context
// rule for `<suspends>` calls, and the iteration restriction on
// `rush` and `branch`.
//
// Diagnostic codes used in this file:
//
//   "suspends-requires-context" -- a <suspends> call sits outside a suspends context
//   "concurrency-in-iteration"  -- rush or branch sits directly in a loop or for body
//
// This file is the RED step. `src/analysis/index.ts` does not parse
// or analyze the new concurrency expressions yet.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("suspends-requires-context", () => {
  test("calling a <suspends> function at top level is an error", () => {
    const source = "Work()<suspends>:void = {}\nWork()\n";
    const result = analyze(source);
    expect(result.diagnostics.map((d) => d.code)).toContain("suspends-requires-context");
  });

  test("calling a <suspends> function inside a <suspends> function body is fine", () => {
    const source = "Work()<suspends>:void = {}\nF()<suspends>:void = Work()\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("calling a <suspends> function inside a plain function is an error", () => {
    const source = "Work()<suspends>:void = {}\nF():void = Work()\n";
    const result = analyze(source);
    expect(result.diagnostics.map((d) => d.code)).toContain("suspends-requires-context");
  });

  test("calling a non-suspends function at top level is fine", () => {
    const source = "Work():void = {}\nWork()\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("suspends context inside concurrency expressions", () => {
  test("sync arms are a suspends context", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "Op2()<suspends>:void = {}\n" +
      "F()<suspends>:void =\n" +
      "    sync:\n" +
      "        Op1()\n" +
      "        Op2()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("race arms are a suspends context", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "Op2()<suspends>:void = {}\n" +
      "F()<suspends>:void =\n" +
      "    race:\n" +
      "        Op1()\n" +
      "        Op2()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("rush arms are a suspends context", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "Op2()<suspends>:void = {}\n" +
      "F()<suspends>:void =\n" +
      "    rush:\n" +
      "        Op1()\n" +
      "        Op2()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("branch arms are a suspends context", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "F()<suspends>:void =\n" +
      "    branch:\n" +
      "        Op1()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("spawn works even outside a suspends function", () => {
    const source = "Op1()<suspends>:void = {}\nF():void = spawn{Op1()}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a non-suspends call inside a race arm needs no suspends context itself", () => {
    const source =
      "Helper():int = 1\n" +
      "F()<suspends>:void =\n" +
      "    race:\n" +
      "        Helper()\n" +
      "        Helper()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("concurrency-in-iteration", () => {
  test("rush directly in a loop body is an error", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "F()<suspends>:void =\n" +
      "    loop:\n" +
      "        rush:\n" +
      "            Op1()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics.map((d) => d.code)).toContain("concurrency-in-iteration");
  });

  test("branch directly in a for body is an error", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "Items:[]int = array{1, 2}\n" +
      "F()<suspends>:void =\n" +
      "    for (I : Items):\n" +
      "        branch:\n" +
      "            Op1()\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics.map((d) => d.code)).toContain("concurrency-in-iteration");
  });

  test("sync directly in a loop body is not restricted", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "F()<suspends>:void =\n" +
      "    loop:\n" +
      "        sync:\n" +
      "            Op1()\n" +
      "        break\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("rush wrapped in a helper function called from a loop is not restricted", () => {
    const source =
      "Op1()<suspends>:void = {}\n" +
      "Op2()<suspends>:void = {}\n" +
      "Helper()<suspends>:void =\n" +
      "    rush:\n" +
      "        Op1()\n" +
      "        Op2()\n" +
      "F()<suspends>:void =\n" +
      "    loop:\n" +
      "        Helper()\n" +
      "        break\n" +
      "";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

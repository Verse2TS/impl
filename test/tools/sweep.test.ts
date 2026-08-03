// Unit test for the sweep tool's DSL-fixture detector.
//
// `looksLikePackageDslFixture` finds fixtures that use `vpackage(...)`
// or `vmodule(...)`, Epic's internal package/module build simulation
// DSL. The sweep tool classifies these as `SKIP_DSL`, since the DSL
// is out of scope for this transpiler. See loop 15's target 4.

import { describe, expect, test } from "bun:test";
import { looksLikePackageDslFixture } from "../../tools/sweep.ts";

describe("looksLikePackageDslFixture", () => {
  test("detects a `vpackage(...)` call at the start of a line", () => {
    const source = "vpackage(Foo, /Verse.org/Foo, ?Dependencies:=()):\n    X:int = 1\n";
    expect(looksLikePackageDslFixture(source)).toBe(true);
  });

  test("detects a `vmodule(...)` call at the start of a line", () => {
    const source = "vmodule(Foo):\n    X:int = 1\n";
    expect(looksLikePackageDslFixture(source)).toBe(true);
  });

  test("returns false for a fixture with no DSL call", () => {
    const source = "X:int = 1\nY:int = 2\n";
    expect(looksLikePackageDslFixture(source)).toBe(false);
  });

  test("returns false when the words appear mid-line, not as a call", () => {
    const source = "# a comment about vpackage and vmodule\nX:int = 1\n";
    expect(looksLikePackageDslFixture(source)).toBe(false);
  });
});

// Run-behavior tests for gaps found by conformance sweep loop 11.
//
// A parametric interface, such as `Foo(t:type):= interface { ... }`,
// erases its type argument at a call site, like a parametric class.
// The emitter must still bind the interface name to some runtime
// value, so a call such as `Foo(int)` does not throw a
// `ReferenceError`.
//
// Fixture: GenerateFunctionForParametricInterface.versetest

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: a parametric interface binds a runtime value", () => {
  test("a for-loop that instantiates a parametric interface each time does not throw", async () => {
    const source =
      "MyParametricInterface(t:type):= interface {\n" +
      "    MyMethod(X:t):t\n" +
      "}\n" +
      "Types := for (I:=1..4) { MyParametricInterface(int) }\n" +
      "Types.Length\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(4n);
  });
});

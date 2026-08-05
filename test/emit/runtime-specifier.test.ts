// Tests for the configurable runtime import specifier.
//
// The emitter must default to importing the runtime from
// "verse2ts/runtime". Callers can pass a different specifier.

import { describe, expect, test } from "bun:test";
import { transpile } from "../../src/emit/index.ts";

describe("configurable runtime import specifier", () => {
  test("defaults to \"verse2ts/runtime\"", () => {
    const code = transpile("1 + 1\n");
    expect(code).toContain('from "verse2ts/runtime"');
  });

  test("honors a relative runtimeSpecifier option", () => {
    const code = transpile("1 + 1\n", { runtimeSpecifier: "../runtime/index.ts" });
    expect(code).toContain('from "../runtime/index.ts"');
  });

  test("honors an arbitrary runtimeSpecifier option", () => {
    const code = transpile("1 + 1\n", { runtimeSpecifier: "@x/rt" });
    expect(code).toContain('from "@x/rt"');
  });
});

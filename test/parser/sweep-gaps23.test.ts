// Parser test for a gap found by conformance sweep loop 15.
//
// A function parameter name can carry a qualifier prefix, such as
// `(local:)result`, to disambiguate it from an outer name with the
// same text. The parser skips the prefix; it has no run-time
// effect. Fixture:
// Bugs/2021-03-23-InterfaceDefaultCoroutineImplementation.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("a qualifier prefix on a parameter name", () => {
  test("`(local:)result:int` parses as a parameter named `result`", () => {
    const source = "SetResult((local:)result:int):void = { }\n";
    const program = parse(source) as any;
    const def = program.body[0];
    expect(def.kind).toBe("FunctionDef");
    expect(def.params).toHaveLength(1);
    expect(def.params[0].name).toBe("result");
  });

  test("a plain parameter name still parses without a qualifier", () => {
    const source = "Add(x:int):int = x\n";
    const program = parse(source) as any;
    const def = program.body[0];
    expect(def.params[0].name).toBe("x");
  });
});

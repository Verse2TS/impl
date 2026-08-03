// Behavior tests for `interface` end to end: method signatures
// without bodies, a class implementing an interface, and method
// dispatch through an interface-typed reference.
//
// See `functions.test.ts` for the `transpileAndRun` design.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";
import { analyze } from "../../src/analysis/index.ts";
import { parse } from "../../src/parser/index.ts";

describe("interface parsing", () => {
  test("a method signature without a body parses", () => {
    const source = "shape := interface:\n    Area() : float\n";
    const program = parse(source);
    const decl = (program.body[0] as { value: unknown }).value as {
      kind: string;
      members: { kind: string; body: unknown }[];
    };
    expect(decl.kind).toBe("InterfaceDecl");
    expect(decl.members[0]?.kind).toBe("FunctionDef");
    expect(decl.members[0]?.body).toBeNull();
  });

  test("an interface with a method signature analyzes cleanly", () => {
    const source = "shape := interface:\n    Area() : float\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("interface implementation", () => {
  test("a class implementing an interface provides the method body", async () => {
    const source =
      "shape := interface:\n" +
      "    Area() : float\n" +
      "square := class(shape):\n" +
      "    Side : float\n" +
      "    Area<override>() : float = Side * Side\n" +
      "Sq := square{Side := 3.0}\n" +
      "Sq.Area()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(9.0);
  });

  test("dispatch through the interface method name calls the class's implementation", async () => {
    const source =
      "shape := interface:\n" +
      "    Area() : float\n" +
      "square := class(shape):\n" +
      "    Side : float\n" +
      "    Area<override>() : float = Side * Side\n" +
      "GetArea(S : shape) : float = S.Area()\n" +
      "Sq := square{Side := 4.0}\n" +
      "GetArea(Sq)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(16.0);
  });
});

// Parser tests for gaps found by conformance sweep loop 6.
//
// Each test names the sweep error group it covers. `sweep.ts` groups
// failures by a normalized first line of the parser error message.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("sweep gap: a parametric class definition", () => {
  test("a class with one type parameter parses", () => {
    const source = "Box(t:type) := class:\n    Value:t\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a class with two type parameters, brace body, parses", () => {
    const source = "Pair(t:type, u:type) := class {\n    A:t, B:u\n}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("an interface with one type parameter parses", () => {
    const source = "Boxed(t:type) := interface {\n    Get():t\n}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a struct with one type parameter parses", () => {
    const source = "Wrap(t:type) := struct {\n    Value:t\n}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a call that instantiates a parametric class with an archetype body parses", () => {
    const source =
      "Pair(t:type, u:type) := class:\n    A:t\n    B:u\n\nMain():void =\n    P := Pair(int, string){A := 1, B := \"x\"}\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a brace-form `if`/`else if`/`else` ladder across lines", () => {
  test("a brace `if`/`else` with `else` on the next line parses", () => {
    const source = "F():int=\n    if(true?) {1}\n    else {2}\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a brace `if`/`else if`/`else` ladder with each clause on its own line parses", () => {
    const source =
      "F():void=\n    if(true?) {}\n    else if(true?) {0}\n    else {0.0}\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a bare `block:` member in a class body", () => {
  test("a `block:` member after a field parses", () => {
    const source = "C1 := class:\n    IntField<public>:int = 42\n    block:\n        RandomVariable := 42\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a `block:` member with a `set` statement parses", () => {
    const source =
      "C3 := class:\n    var Test<public>:int = 0\n    block:\n        Test2:int = 5\n        set Test = Test2\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a typed local definition written with `:=`", () => {
  test("a typed array local written with `:=` parses", () => {
    const source = "F():void=\n    A:[]int := array{1, 2}\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: `assert_valid:` with a single-definition body", () => {
  test("a colon block with one `Name := value` definition stays a call, not an archetype", () => {
    const source = "assert_valid:\n    C := class:\n        m0<internal>:int\n";
    const ast = parse(source);
    const stmt = ast.body[0] as { kind: string };
    expect(stmt.kind).toBe("CallExpr");
  });

  test("a plain type name with one `Name := value` field still reads as an archetype", () => {
    const source = "C := class:\n    m0:int\n\nX := C:\n    m0 := 1\n";
    const ast = parse(source);
    const last = ast.body[ast.body.length - 1] as { kind: string; value?: { kind: string } };
    expect(last.value?.kind).toBe("ArchetypeExpr");
  });
});

describe("sweep gap: a `where` clause on a parameter list", () => {
  test("a single-parameter `where t:type` clause parses", () => {
    const source = "Identity(X:t where t:type):t = X\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a `where` clause with two constraints parses", () => {
    const source = "Combine(A:t1, B:t2 where t1:type, t2:type):tuple(t1, t2) = (A, B)\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a `where` clause with a `subtype(...)` constraint parses", () => {
    const source = "Process(Value:t where t:subtype(comparable)):void = Value\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a `where` clause on a class member method parses", () => {
    const source =
      "C := class:\n    Method(X:t where t:type):t = X\n";
    expect(() => parse(source)).not.toThrow();
  });
});

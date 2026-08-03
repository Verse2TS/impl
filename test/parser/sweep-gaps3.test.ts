// Parser tests for gaps found by conformance sweep loop 5.
//
// Each test names the sweep error group it covers. `sweep.ts` groups
// failures by a normalized first line of the parser error message.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("sweep gap: a higher-order function parameter", () => {
  test("a parameter written with call syntax, such as `F(X:t):u`, parses", () => {
    const source = "Apply(F(X:t):u, X:t):u = F(X)\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a function-typed parameter with an effect attribute parses", () => {
    const source = "UsePure(F()<transacts>:int):int = F()\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a function-typed parameter with no parameters parses", () => {
    const source = "Run(F():void):void = F()\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a function-typed parameter mixed with a plain parameter parses", () => {
    const source = "Transform(F(X:int):int, Value:int):int = F(Value)\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: an indented `if:` condition with no `then:` clause", () => {
  test("an `if:` block with no `then:` parses; the condition runs for effect only", () => {
    const source = "F():void =\n    var R:int = 0\n    if:\n        set R = 1\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("an `if:` block with a `then:` clause still parses, as before", () => {
    const source = "F():int =\n    if:\n        true\n    then:\n        1\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: an unnamed parameter", () => {
  test("a parameter written with only a type, such as `(:float)`, parses", () => {
    const source = "f(:float):int = 42\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("an unnamed parameter mixed with a named parameter parses", () => {
    const source = "f(X:int, :float):int = X\n";
    expect(() => parse(source)).not.toThrow();
  });
});

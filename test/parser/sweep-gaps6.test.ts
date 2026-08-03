// Parser tests for gaps found by conformance sweep loop 8.
//
// Each test names the sweep error group it covers. `sweep.ts` groups
// failures by a normalized first line of the parser error message.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("unexpected keyword \"else\": an \"if:\" colon form with no \"then:\"", () => {
  test("an \"else:\" clause still parses after a bare \"if:\" condition", () => {
    const source = "F():void =\n    if:\n        A()\n    else:\n        B()\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("expected \"{\" after \"spawn\": a colon-form \"spawn:\" block", () => {
  test("an indented body follows \"spawn:\", like \"loop:\" and \"defer:\"", () => {
    const source = "F()<suspends>:void =\n    spawn:\n        G()\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("unexpected keyword \"set\": a \"set\" expression in expression position", () => {
  test("a \"set\" expression's result binds to a name with \":=\"", () => {
    const source = "F():int =\n    var X:int = 0\n    Z := set X = 1\n    Z\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a \"set\" expression on a field, used as the right side of \":=\"", () => {
    const source = "C := class:\n    var X:int = 0\n\nF(O:C):int =\n    Z := set O.X = 1\n    Z\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("expected \")\" to close a for header: a semicolon-separated filter clause", () => {
  test("a \"for\" header's filter clause after \";\" parses like one after \",\"", () => {
    const source = "F(Items:[]int):[]int =\n    for (Value : Items; Value <> 0):\n        Value\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a semicolon filter clause combines with the pair form", () => {
    const source = "F(Items:[int]int):[]int =\n    for (Key -> Value : Items; Key <> 0):\n        Value\n";
    expect(() => parse(source)).not.toThrow();
  });
});

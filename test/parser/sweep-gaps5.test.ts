// Parser tests for gaps found by conformance sweep loop 7.
//
// Each test names the sweep error group it covers. `sweep.ts` groups
// failures by a normalized first line of the parser error message.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/parser.ts";

describe("sweep gap: a sibling that indents deeper inside a class body", () => {
  test("a class body tolerates a deeper-indented sibling member", () => {
    const source = "c0 := class:\n    var i:int = 1337\n\n     f0():int={ return(1) }\n     f1():void=\n        set i = 1\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a module body tolerates a deeper-indented sibling member", () => {
    const source = "C := module:\n    appendOne(Array:[]int):[]int :=\n        newArray := Array + array{1}\n        return(newArray)\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a function body introduced with \":=\" instead of \"=\"", () => {
  test("a top-level function with a \":=\" body parses", () => {
    const source = "F(X:int):int :=\n    return(X)\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: semicolon-separated statements inside an indented block", () => {
  test("an indented block with a \";\"-joined line parses", () => {
    const source = "assert:\n    arr := array{0,1};\n    Arr := arr\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a nested definition with an empty, untyped parameter list", () => {
  test("a nested def with an effect list and a return type parses as a definition", () => {
    const source = "assert_valid:\n    Suspend()<suspends>:void = Suspend()\n    F():void=\n        Suspend()\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a brace body that starts on the line after \"=\"", () => {
  test("a method with \"=\" then a brace body on the next line parses", () => {
    const source = "c := class:\n    F()<decides>:c =\n    {\n        return (c[])\n    }\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a module with no members", () => {
  test("a \"module:\" with nothing after it parses as an empty module", () => {
    const source = "M<public> := module:\n\nN<public> := module:\n  F<public>():int = 9\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a trailing \"and\"/\"or\" line continuation", () => {
  test("an expression split across lines after a trailing \"and\" parses", () => {
    const source = "F():void=\n    A = B and\n    C = D\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("an expression split across lines after a trailing \"or\" parses", () => {
    const source = "F():void=\n    A = B or\n    C = D\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: a for header's pair form, \"Key -> Value : Source\"", () => {
  test("a for header with a key binder and an arrow parses", () => {
    const source = "F(Items:[]int):void=\n    for (Index -> Value : Items):\n        Index\n";
    expect(() => parse(source)).not.toThrow();
  });
});

describe("sweep gap: an attribute with an argument list, such as \"<getter(GetX)>\"", () => {
  test("a field attribute with an argument list parses", () => {
    const source = "c := class:\n    var I<public><getter(GetI)><setter(SetI)>:int = 0\n";
    expect(() => parse(source)).not.toThrow();
  });

  test("a name attribute with an argument list parses", () => {
    const source = "F<getter(G)>():int = 1\n";
    expect(() => parse(source)).not.toThrow();
  });
});

// Additive analyzer tests: failure-context propagation gaps found by
// the conformance sweep.
//
// Chapter 08 says a failure context covers the expression that sits
// in it, including sub-expressions chained onto a fallible result.
// Before this fix, the analyzer walked several such sub-expressions
// with a hardcoded "no failure context" flag, rejecting legal Verse
// programs. This file locks in the corrected propagation:
//
// - a chained call, `X[i](j)`, inside a failure context
// - a member access on a fallible target, `X[i].field`
// - a chained query, `Opt??`
// - `and`/`or` operands, which get their own failure context, like
//   an `if` condition, regardless of the ambient context
// - a `set` target built from a fallible expression, `set M[i].f = v`
// - a `for` loop body, when the `for` itself sits in a failure
//   context (for example inside a `<decides>` function)
// - an `if`'s `then`/`else` branches, which share the ambient
//   failure context of the `if` itself

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("sweep gap: chained calls and members in a failure context", () => {
  test("a chained call on a bracket index is clean inside assert", () => {
    const source = "F(x:int)<decides>:[]int=array{x}\nassert{F[1](0) = 1}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a member access on a bracket-indexed target is clean inside assert", () => {
    const source = "s := struct{A:int}\nF():[]s=array{s{A:=1}}\nassert{F()[0].A = 1}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a chained query, Opt??, is clean inside assert", () => {
    const source = "assert{not true??}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("sweep gap: and/or give their operands their own failure context", () => {
  test("(A and B) or C is clean as a plain function's return value", () => {
    const source = "f(index:int):int = return (index > 0 and index < 100) or 0\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("sweep gap: a fallible set target", () => {
  test("set on a bracket-indexed member is clean inside a failure context", () => {
    const source =
      "c1 := class:\n    var X:int = 0\nassert:\n    var M:[int]c1 = map{}\n    not (set M[0].X = 1)\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("sweep gap: a for loop body inside a <decides> function", () => {
  test("a bare comparison in a for body is clean when the function decides", () => {
    const source =
      "s := struct{A:int}\nF(items:[]s)<decides>:void=\n    for(i : items):\n        i.A = 1\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a bare comparison in a for body still fails outside any failure context", () => {
    const source = "s := struct{A:int}\nF(items:[]s):void=\n    for(i : items):\n        i.A = 1\n";
    const result = analyze(source);
    expect(result.diagnostics.length).toBeGreaterThan(0);
    expect(result.diagnostics[0]?.code).toBe("unhandled-failure");
  });
});

describe("sweep gap: if/else branches share the ambient failure context", () => {
  test("a bare comparison in an if's then branch is clean inside assert", () => {
    const source = "assert:\n    if:\n        true\n    then:\n        1 = 1\n    else:\n        2 = 2\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

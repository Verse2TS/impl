// Run-behavior tests for gaps found by conformance sweep loop 10.
//
// A `for` used as an expression collects each iteration's last
// value into an array. If a body expression fails (not the domain
// clause), Verse fails the whole `for` expression, not just that
// iteration. This differs from a failing domain-clause expression,
// which only skips that iteration.
//
// Fixture: Bugs/SOL-5951-AssertOnForAsArchetypeConstructionSubexpression.versetest

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: a for-expression body failure escapes the for", () => {
  test("a for body that never fails collects every value", async () => {
    const source =
      "c := class{X:[]int}\n" +
      "F(Z:int)<decides>:c = c{X := for(Y:=0..1, true?) {Z=1}}\n" +
      "if (F[1]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a for body that fails on one iteration fails the whole for", async () => {
    const source =
      "c := class{X:[]int}\n" +
      "F(Z:int)<decides>:c = c{X := for(Y:=0..1, true?) {Z=1}}\n" +
      "if (F[0]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("a domain-clause failure only skips that iteration, not the whole for", async () => {
    const source = "R := for(Y:=0..3, Y<>2) {Y}\nR\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([0n, 1n, 3n]);
  });
});

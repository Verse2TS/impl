// Tests for user-defined operator overloads.
//
// Verse lets a program extend an operator with a definition such as
// `operator'+'(...)` or `prefix'-'(...)` (chapter 04). These tests
// check that the emitter dispatches to the user's function when the
// built-in numeric or array form does not apply.

import { expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

test("a custom prefix operator on a non-numeric type runs without error", async () => {
  const source = `
prefix'-'(Operand:char):char=Operand

assert{-'a'}
`;
  const result = await transpileAndRun(source);
  expect(result).toBeUndefined();
});

test("a custom binary operator on a non-numeric type runs without error", async () => {
  const source = `
operator'-'(Lhs:char, Rhs:char):char=Lhs

assert{'a'-'b'}
`;
  const result = await transpileAndRun(source);
  expect(result).toBeUndefined();
});

test("a custom binary operator does not change built-in integer subtraction", async () => {
  const source = `
operator'-'(Lhs:char, Rhs:char):char=Lhs

X:int = 5 - 2
assert{X = 3}
`;
  const result = await transpileAndRun(source);
  expect(result).toBeUndefined();
});

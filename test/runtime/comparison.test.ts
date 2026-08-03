// Tests for fallible comparisons in the runtime kernel.
//
// In a Verse failure context, a comparison such as `X > 0` does not
// give a boolean. It gives `X` when the comparison holds, and it
// fails when the comparison does not hold (see chapter 08,
// "Expressions in Decides"). The runtime API under test:
//
//   function vlt<T>(left: T, right: T): Computation<T>
//     Gives `left` when `left < right`. Gives nothing otherwise.
//   function vle<T>(left: T, right: T): Computation<T>
//     Gives `left` when `left <= right`. Gives nothing otherwise.
//   function vgt<T>(left: T, right: T): Computation<T>
//     Gives `left` when `left > right`. Gives nothing otherwise.
//   function vge<T>(left: T, right: T): Computation<T>
//     Gives `left` when `left >= right`. Gives nothing otherwise.
//
// This file is the RED step. The module `src/runtime/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { vge, vgt, vle, vlt } from "../../src/runtime/index.ts";

describe("fallible comparisons on int", () => {
  test("vlt gives the left value when it holds", () => {
    expect([...vlt(1n, 2n)]).toEqual([1n]);
  });

  test("vlt gives nothing when the comparison fails", () => {
    expect([...vlt(2n, 1n)]).toEqual([]);
    expect([...vlt(1n, 1n)]).toEqual([]);
  });

  test("vle gives the left value when it holds", () => {
    expect([...vle(1n, 1n)]).toEqual([1n]);
    expect([...vle(1n, 2n)]).toEqual([1n]);
  });

  test("vle gives nothing when the comparison fails", () => {
    expect([...vle(2n, 1n)]).toEqual([]);
  });

  test("vgt gives the left value when it holds", () => {
    expect([...vgt(2n, 1n)]).toEqual([2n]);
  });

  test("vgt gives nothing when the comparison fails", () => {
    expect([...vgt(1n, 2n)]).toEqual([]);
    expect([...vgt(1n, 1n)]).toEqual([]);
  });

  test("vge gives the left value when it holds", () => {
    expect([...vge(2n, 2n)]).toEqual([2n]);
    expect([...vge(2n, 1n)]).toEqual([2n]);
  });

  test("vge gives nothing when the comparison fails", () => {
    expect([...vge(1n, 2n)]).toEqual([]);
  });
});

describe("fallible comparisons on float", () => {
  test("vlt gives the left value when it holds", () => {
    expect([...vlt(1.5, 2.5)]).toEqual([1.5]);
  });

  test("vlt gives nothing when the comparison fails", () => {
    expect([...vlt(2.5, 1.5)]).toEqual([]);
  });

  test("vge gives the left value when it holds", () => {
    expect([...vge(2.5, 2.5)]).toEqual([2.5]);
  });

  test("vge gives nothing when the comparison fails", () => {
    expect([...vge(1.5, 2.5)]).toEqual([]);
  });
});

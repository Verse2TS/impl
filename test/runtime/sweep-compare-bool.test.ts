// Tests for comparing `logic(false)` to other "empty" Verse shapes.
//
// Verse's `logic` type overlaps with `void`, an empty `tuple`, an
// empty array, an empty `map`, and an empty string. The `=`
// operator holds between `false` and any of these forms. See
// `Operators/CompareBool.versetest` for the conformance fixture.

import { describe, expect, test } from "bun:test";
import { veq, VMap, vtuple } from "../../src/runtime/index.ts";

describe("logic(false) compares equal to other empty forms", () => {
  test("false equals void, given as undefined", () => {
    expect([...veq<unknown>(false, undefined)]).toEqual([false]);
    expect([...veq<unknown>(undefined, false)]).toEqual([undefined]);
  });

  test("false equals an empty tuple", () => {
    expect([...veq<unknown>(false, vtuple())]).toEqual([false]);
  });

  test("false equals an empty array", () => {
    expect([...veq<unknown>(false, [])]).toEqual([false]);
  });

  test("false equals an empty map", () => {
    expect([...veq<unknown>(false, new VMap([]))]).toEqual([false]);
  });

  test("false equals an empty string", () => {
    expect([...veq<unknown>(false, "")]).toEqual([false]);
  });

  test("false does not equal a non-empty form", () => {
    expect([...veq<unknown>(false, [1n])]).toEqual([]);
    expect([...veq<unknown>(false, "a")]).toEqual([]);
    expect([...veq<unknown>(false, new VMap([[1n, 2n]]))]).toEqual([]);
  });

  test("true does not equal any empty form", () => {
    expect([...veq<unknown>(true, undefined)]).toEqual([]);
    expect([...veq<unknown>(true, [])]).toEqual([]);
    expect([...veq<unknown>(true, "")]).toEqual([]);
  });
});

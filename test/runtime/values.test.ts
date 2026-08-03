// Tests for Verse value types and equality in the runtime kernel.
//
// Verse `=` is a fallible comparison, not a boolean test. The runtime
// models it as a function that gives a Computation: one result (the
// left operand) when the values are equal, and no result otherwise.
//
// The runtime API under test:
//
//   function veq<T>(left: T, right: T): Computation<T>
//     Compares two values structurally. Gives `left` when they are
//     equal. Gives nothing when they are not equal. A float NaN never
//     equals anything, not even another NaN.
//   type VInt = bigint
//     A Verse `int`. It has arbitrary precision, so the runtime uses
//     `bigint`.
//   type VFloat = number
//     A Verse `float`.
//   type VLogic = boolean
//     A Verse `logic`.
//   type VChar = string
//     A Verse `char`. The runtime uses a one-character string.
//   function stringToChars(s: string): VChar[]
//     Converts a string into a Verse string: an array of `char`.
//   function charsToString(chars: VChar[]): string
//     Converts a Verse string back into a plain string.
//   class VMap<K, V>
//     A Verse `map`. `new VMap(entries)` builds a map from an array
//     of `[key, value]` pairs, in insertion order.
//     `.entries()` gives the `[key, value]` pairs in insertion order.
//     `.get(key)` gives a Computation: one result (the value) when a
//     structurally equal key exists, and no result otherwise.
//   function vtuple(...items: unknown[]): VTuple
//     Builds a Verse `tuple` from its elements.
//   function some<T>(value: T): VOption<T>
//     Wraps a value in a non-empty Verse `option`.
//   function none<T>(): VOption<T>
//     Gives an empty Verse `option`.
//   function unwrapOption<T>(option: VOption<T>): Computation<T>
//     Gives one result (the value) for a non-empty option, and no
//     result for an empty option. This models the `?` query operator.
//
// This file is the RED step. The module `src/runtime/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import {
  charsToString,
  none,
  some,
  stringToChars,
  unwrapOption,
  veq,
  VMap,
  vtuple,
} from "../../src/runtime/index.ts";

describe("Verse values and equality", () => {
  test("int equality", () => {
    expect([...veq(3n, 3n)]).toEqual([3n]);
    expect([...veq(3n, 4n)]).toEqual([]);
  });

  test("float equality", () => {
    expect([...veq(1.5, 1.5)]).toEqual([1.5]);
    expect([...veq(1.5, 2.5)]).toEqual([]);
  });

  test("float equality is fallible and NaN never equals, even itself", () => {
    expect([...veq(Number.NaN, Number.NaN)]).toEqual([]);
    expect([...veq(Number.NaN, 1.0)]).toEqual([]);
  });

  test("logic equality", () => {
    expect([...veq(true, true)]).toEqual([true]);
    expect([...veq(true, false)]).toEqual([]);
  });

  test("char equality", () => {
    expect([...veq("a" as const, "a" as const)]).toEqual(["a"]);
    expect([...veq("a" as const, "b" as const)]).toEqual([]);
  });

  test("string as array of char", () => {
    const chars = stringToChars("ab");
    expect(chars).toEqual(["a", "b"]);
    expect(charsToString(chars)).toBe("ab");
  });

  test("array equality is structural and order sensitive", () => {
    expect([...veq([1n, 2n], [1n, 2n])]).toEqual([[1n, 2n]]);
    expect([...veq([1n, 2n], [2n, 1n])]).toEqual([]);
    expect([...veq([1n, 2n], [1n])]).toEqual([]);
  });

  test("map preserves insertion order", () => {
    const map = new VMap<string, number>([
      ["b", 2],
      ["a", 1],
    ]);
    expect(map.entries()).toEqual([
      ["b", 2],
      ["a", 1],
    ]);
  });

  test("map lookup uses structural key equality", () => {
    const map = new VMap<number[], string>([[[1, 2], "found"]]);
    expect([...map.get([1, 2])]).toEqual(["found"]);
    expect([...map.get([1, 3])]).toEqual([]);
  });

  test("tuple equality", () => {
    expect([...veq(vtuple(1n, "x"), vtuple(1n, "x"))]).toEqual([
      vtuple(1n, "x"),
    ]);
    expect([...veq(vtuple(1n, "x"), vtuple(1n, "y"))]).toEqual([]);
  });

  test("option: empty option unwraps to nothing", () => {
    expect([...unwrapOption(none<number>())]).toEqual([]);
  });

  test("option: filled option unwraps to its value", () => {
    expect([...unwrapOption(some(42))]).toEqual([42]);
  });
});

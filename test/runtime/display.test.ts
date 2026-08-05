// Tests for `display`: converts a Verse runtime value to its text
// form, the way the Verse book shows values printed.

import { describe, expect, test } from "bun:test";
import {
  display,
  enumValue,
  none,
  some,
  stringToChars,
  VMap,
  vtuple,
} from "../../src/runtime/index.ts";

describe("display", () => {
  test("shows an int with no suffix", () => {
    expect(display(42n)).toBe("42");
  });

  test("shows a float", () => {
    expect(display(3.5)).toBe("3.5");
  });

  test("shows logic true and false", () => {
    expect(display(true)).toBe("true");
    expect(display(false)).toBe("false");
  });

  test("shows a single char", () => {
    expect(display("a")).toBe("a");
  });

  test("shows a Verse string as its text", () => {
    expect(display(stringToChars("hello"))).toBe("hello");
  });

  test("shows a non-string array with array{} notation", () => {
    expect(display([1n, 2n, 3n])).toBe("array{1, 2, 3}");
  });

  test("shows a tuple with parentheses", () => {
    expect(display(vtuple(1n, true))).toBe("(1, true)");
  });

  test("shows an empty option as false", () => {
    expect(display(none())).toBe("false");
  });

  test("shows a non-empty option with option{} notation", () => {
    expect(display(some(5n))).toBe("option{5}");
  });

  test("shows a map with map{} notation", () => {
    const map = new VMap<bigint, bigint>([
      [1n, 10n],
      [2n, 20n],
    ]);
    expect(display(map)).toBe("map{1 => 10, 2 => 20}");
  });

  test("shows an enum value as its member name", () => {
    expect(display(enumValue("color", "red"))).toBe("red");
  });

  test("shows a class instance by its constructor name", () => {
    class Point {
      x = 1n;
      y = 2n;
    }
    expect(display(new Point())).toBe("Point");
  });

  test("falls back to String() for anything else", () => {
    expect(display(undefined)).toBe(String(undefined));
  });
});

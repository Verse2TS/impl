// Tests for the data-type checks that milestone M5 loop A adds:
// struct archetype construction and enum member reference.
//
// Rules under test (chapter 09):
//
//   1. Constructing a struct without a value for a field that has no
//      default gives a diagnostic.
//   2. Constructing a struct with an unknown field name gives a
//      diagnostic.
//   3. Referencing an unknown member of a known enum type gives a
//      diagnostic.
//   4. Well-formed struct and enum use gives zero diagnostics.
//
// Diagnostic codes used in this file:
//
//   "missing-required-field"  -- a required struct field is absent
//   "unknown-archetype-field" -- an archetype names a field the struct lacks
//   "unknown-enum-member"     -- a member name is not part of the enum
//
// This file is the RED step. The analyzer does not check structs or
// enums yet, so every failing-case test here finds zero diagnostics
// instead of one, and every clean-case test may already pass.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("struct archetype checks", () => {
  test("a missing required field gives a diagnostic", () => {
    const source =
      "point := struct:\n" +
      "    X : int\n" +
      "    Y : int\n" +
      "P := point{X := 1}\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "missing-required-field")).toBe(true);
  });

  test("an unknown field name gives a diagnostic", () => {
    const source =
      "point := struct:\n" +
      "    X : int = 0\n" +
      "    Y : int = 0\n" +
      "P := point{Z := 1}\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "unknown-archetype-field")).toBe(true);
  });

  test("a construction with all fields given, no defaults, is clean", () => {
    const source =
      "point := struct:\n" +
      "    X : int\n" +
      "    Y : int\n" +
      "P := point{X := 1, Y := 2}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a construction that relies on defaults is clean", () => {
    const source =
      "vector2 := struct:\n" +
      "    X : float = 0.0\n" +
      "    Y : float = 0.0\n" +
      "Origin := vector2{}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("enum member checks", () => {
  test("an unknown enum member gives a diagnostic", () => {
    const source = "status := enum{Active, Inactive}\n" + "status.Missing\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "unknown-enum-member")).toBe(true);
  });

  test("a known enum member is clean", () => {
    const source = "status := enum{Active, Inactive}\n" + "status.Active\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

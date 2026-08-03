// Tests for the analysis checks that milestone M5 loop B adds:
// class archetype construction, field mutability, method effects,
// and `Self` resolution inside methods.
//
// Diagnostic codes used in this file:
//
//   "missing-required-field"   -- a required class field is absent
//   "unknown-archetype-field"  -- an archetype names a field the class lacks
//   "immutable-assignment"     -- "set" targets a field without "var"
//   "undefined-identifier"     -- a name has no definition in scope

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("class archetype checks", () => {
  test("a missing required field gives a diagnostic", () => {
    const source = "point := class:\n    X : int\n    Y : int\nP := point{X := 1}\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "missing-required-field")).toBe(true);
  });

  test("an unknown field name gives a diagnostic", () => {
    const source = "point := class:\n    X : int = 0\n    Y : int = 0\nP := point{Z := 1}\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "unknown-archetype-field")).toBe(true);
  });

  test("a construction with every required field given is clean", () => {
    const source = "point := class:\n    X : int\n    Y : int\nP := point{X := 1, Y := 2}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a subclass archetype accepts an inherited field", () => {
    const source =
      "entity := class:\n" +
      "    ID : int\n" +
      "character := class(entity):\n" +
      "    Name : string\n" +
      "Hero := character{ID := 1, Name := \"Aldric\"}\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });
});

describe("class field mutability", () => {
  test("a `set` on a `var` field inside a method is clean", () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "    TakeDamage(Amount : int) : void = set Health = Health - Amount\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a `set` on a field without `var` gives a diagnostic", () => {
    const source =
      "character := class:\n" +
      "    Health : int = 100\n" +
      "    TakeDamage(Amount : int) : void = set Health = Health - Amount\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "immutable-assignment")).toBe(true);
  });
});

describe("Self and method resolution inside classes", () => {
  test("`Self` resolves inside a method body", () => {
    const source = "character := class:\n    Name : string\n    GetSelf() : character = Self\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a method can call a sibling method by bare name", () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "    Heal(Amount : int) : void = set Health = Health + Amount\n" +
      "    FullHeal() : void = Heal(100)\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("a field name inside a method resolves without qualification", () => {
    const source = "character := class:\n    var Health : int = 100\n    GetHealth() : int = Health\n";
    const result = analyze(source);
    expect(result.diagnostics).toEqual([]);
  });

  test("an undefined name inside a method still gives a diagnostic", () => {
    const source = "character := class:\n    GetMissing() : int = MissingField\n";
    const result = analyze(source);
    expect(result.diagnostics.some((d) => d.code === "undefined-identifier")).toBe(true);
  });
});

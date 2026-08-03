// Behavior tests for `class` end to end: fields with and without
// defaults, archetype instantiation, field access, methods, `Self`,
// inheritance, method override with dynamic dispatch, mutable
// fields, and identity equality.
//
// See `functions.test.ts` for the `transpileAndRun` design.
//
// This file is the RED step for milestone M5 loop B. `src/emit/`
// does not yet build or emit classes. Every test must fail because
// the emitted program throws or gives a wrong result.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("class construction", () => {
  test("a field with a default needs no value at construction", async () => {
    const source =
      "character := class:\n" +
      "    Name : string\n" +
      "    var Health : int = 100\n" +
      "Hero := character{Name := \"Aldric\"}\n" +
      "Hero.Health\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(100n);
  });

  test("an archetype can override a default", async () => {
    const source =
      "character := class:\n" +
      "    Name : string\n" +
      "    var Health : int = 100\n" +
      "Hero := character{Name := \"Aldric\", Health := 50}\n" +
      "Hero.Health\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(50n);
  });

  test("field access reads a field without a default", async () => {
    const source =
      "point := class:\n" +
      "    X : int\n" +
      "    Y : int\n" +
      "P := point{X := 3, Y := 4}\n" +
      "P.X\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(3n);
  });
});

describe("class methods", () => {
  test("a method reads a field", async () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "    GetHealth() : int = Health\n" +
      "Hero := character{}\n" +
      "Hero.GetHealth()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(100n);
  });

  test("a method modifies a mutable field with `set`", async () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "    TakeDamage(Amount : int) : void =\n" +
      "        set Health = Health - Amount\n" +
      "Hero := character{}\n" +
      "Hero.TakeDamage(30)\n" +
      "Hero.Health\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(70n);
  });

  test("a `<decides>` method uses a [] call", async () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "    IsAlive()<decides>:int = Health\n" +
      "Hero := character{}\n" +
      "if (Hero.IsAlive[]) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("`Self` inside a method refers to the current instance", async () => {
    const source =
      "character := class:\n" +
      "    Name : string\n" +
      "    GetSelf() : character = Self\n" +
      "Hero := character{Name := \"Aldric\"}\n" +
      "Hero.GetSelf().Name\n";
    const result = await transpileAndRun(source);
    expect(result).toBe("Aldric");
  });

  test("a method calls a sibling method by bare name", async () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "    Heal(Amount : int) : void = set Health = Health + Amount\n" +
      "    FullHeal() : void = Heal(100)\n" +
      "Hero := character{Health := 10}\n" +
      "Hero.FullHeal()\n" +
      "Hero.Health\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(110n);
  });
});

describe("class inheritance", () => {
  test("a subclass inherits a field from its base", async () => {
    const source =
      "entity := class:\n" +
      "    var IsActive : logic = true\n" +
      "character := class(entity):\n" +
      "    var Health : int = 100\n" +
      "Hero := character{}\n" +
      "Hero.IsActive\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(true);
  });

  test("a subclass inherits a method from its base", async () => {
    const source =
      "entity := class:\n" +
      "    var IsActive : logic = true\n" +
      "    Deactivate() : void = set IsActive = false\n" +
      "character := class(entity):\n" +
      "    var Health : int = 100\n" +
      "Hero := character{}\n" +
      "Hero.Deactivate()\n" +
      "Hero.IsActive\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(false);
  });

  test("an override method replaces the base implementation", async () => {
    const source =
      "entity := class:\n" +
      "    Describe() : string = \"entity\"\n" +
      "character := class(entity):\n" +
      "    Describe<override>() : string = \"character\"\n" +
      "Hero := character{}\n" +
      "Hero.Describe()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe("character");
  });

  test("dynamic dispatch calls the override through a base-typed reference", async () => {
    const source =
      "entity := class:\n" +
      "    Describe() : string = \"entity\"\n" +
      "character := class(entity):\n" +
      "    Describe<override>() : string = \"character\"\n" +
      "Speak(E : entity) : string = E.Describe()\n" +
      "Hero := character{}\n" +
      "Speak(Hero)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe("character");
  });

  test("an overriding method can call a base method with the same name", async () => {
    const source =
      "entity := class:\n" +
      "    var IsActive : logic = true\n" +
      "    Deactivate() : void = set IsActive = false\n" +
      "character := class(entity):\n" +
      "    var Score : int = 0\n" +
      "Hero := character{}\n" +
      "Hero.Deactivate()\n" +
      "if (Hero.IsActive?) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

describe("class identity equality", () => {
  test("two instances with the same field values are not equal", async () => {
    const source =
      "point := class:\n" +
      "    X : int\n" +
      "    Y : int\n" +
      "if (point{X := 1, Y := 2} = point{X := 1, Y := 2}) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("the same instance equals itself", async () => {
    const source =
      "point := class:\n" +
      "    X : int\n" +
      "    Y : int\n" +
      "P := point{X := 1, Y := 2}\n" +
      "if (P = P) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });
});

describe("mutable fields and rollback", () => {
  test("a `set` inside a failed `if` condition rolls back", async () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "Hero := character{}\n" +
      "if (set Hero.Health = 5, 1 = 2) then 1 else 0\n" +
      "Hero.Health\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(100n);
  });

  test("`set Obj.Field` writes when the context succeeds", async () => {
    const source =
      "character := class:\n" +
      "    var Health : int = 100\n" +
      "Hero := character{}\n" +
      "set Hero.Health = 5\n" +
      "Hero.Health\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });
});

// Behavior tests for `for` used as an expression (a comprehension).
// `for` collects each iteration's last value into an array.
// See sweep gap: FAIL_ANALYZE: emit: expression kind "ForExpr" is not
// supported.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("`for` as an expression", () => {
  test("a range-based `for` collects doubled values into an array", async () => {
    const source = "X := for (I := 0..3):\n    I * 2\nX\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([0n, 2n, 4n, 6n]);
  });

  test("a `for` over an array collects a transformed array", async () => {
    const source =
      "Items := array{1, 2, 3}\nX := for (I : Items):\n    I + 1\nX\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([2n, 3n, 4n]);
  });

  test("a `for` with a filter only collects values that pass the filter", async () => {
    const source =
      "X := for (I := 0..5, I > 2):\n    I\nX\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([3n, 4n, 5n]);
  });
});

describe("sweep gap: `not` before a comparison", () => {
  test("`not` reaches through a comparison, so `not 1 < 1` reads as `not (1 < 1)`", async () => {
    const source = "assert{not 1 < 1}\n";
    await expect(transpileAndRun(source)).resolves.toBeUndefined();
  });

  test("`not` still fails when the comparison holds", async () => {
    const source = "assert{not 1 < 2}\n";
    await expect(transpileAndRun(source)).rejects.toThrow();
  });
});

describe("sweep gap: map structural equality", () => {
  test("two maps with the same entries compare equal", async () => {
    const source = 'assert{map{1=>"1"}=map{1=>"1"}}\n';
    await expect(transpileAndRun(source)).resolves.toBeUndefined();
  });

  test("two maps with different entries do not compare equal", async () => {
    const source = 'assert{map{1=>"1"}=map{2=>"2"}}\n';
    await expect(transpileAndRun(source)).rejects.toThrow();
  });
});

describe("sweep gap: a colon-block archetype instantiation", () => {
  test("a type name followed by an indented `Field := Value` block builds an instance", async () => {
    const source =
      "point := struct:\n    X : int = 0\n    Y : int = 0\nP := point:\n    X:=5\n    Y:=7\nassert{P.X = 5}\nassert{P.Y = 7}\n";
    await expect(transpileAndRun(source)).resolves.toBeUndefined();
  });
});

describe("sweep gap: `(super:)Method()` calls the base class's method", () => {
  test("a super call runs the base class's method, not the override", async () => {
    const source =
      "base := class:\n" +
      "    var Result : int = 0\n" +
      "    Method() : void = set Result = 1\n" +
      "derived := class(base):\n" +
      "    Method<override>() : void =\n" +
      "        (super:)Method()\n" +
      "        set Result += 2\n" +
      "Instance := derived{}\n" +
      "Instance.Method()\n" +
      "Instance.Result\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(3n);
  });
});

describe("sweep gap: a bracket call after a member access on a non-method field", () => {
  test("`Owner.Field[0]` indexes the field's array value, not a method call", async () => {
    const source =
      "holder := class:\n" +
      "    var Values : []int = array{}\n" +
      "H := holder{}\n" +
      "set H.Values = array{10, 20}\n" +
      "H.Values[0]\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(10n);
  });
});

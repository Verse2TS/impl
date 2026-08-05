// Behavior tests for literal and expression emission.
//
// Design: `transpile(source)` lexes, parses, and analyzes `source`,
// then emits a TypeScript module. `transpileAndRun` (see
// `helpers.ts`) runs that module and gives the value of `main()`.
//
// Division ruling: Verse `/` on two `int` values gives a `rational`.
// The runtime (`src/runtime/`) has no rational value type yet.
// Rational support is deferred to milestone M5. Arithmetic tests in
// this file use `+`, `-`, and `*` on `int`. One division test checks
// only the case where the division is exact; the emitted code may
// give a plain number for this case.
//
// This file is the RED step. `src/emit/index.ts` does not exist yet.
// Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("literals", () => {
  test("an int literal", async () => {
    const result = await transpileAndRun("42\n");
    expect(result).toBe(42n);
  });

  test("a float literal", async () => {
    const result = await transpileAndRun("3.5\n");
    expect(result).toBe(3.5);
  });

  test("a string literal", async () => {
    const result = await transpileAndRun('"hello"\n');
    expect(result).toBe("hello");
  });

  test("a logic literal true", async () => {
    const result = await transpileAndRun("true\n");
    expect(result).toBe(true);
  });

  test("a logic literal false", async () => {
    const result = await transpileAndRun("false\n");
    expect(result).toBe(false);
  });
});

describe("arithmetic on int", () => {
  test("addition", async () => {
    const result = await transpileAndRun("2 + 3\n");
    expect(result).toBe(5n);
  });

  test("subtraction", async () => {
    const result = await transpileAndRun("10 - 4\n");
    expect(result).toBe(6n);
  });

  test("multiplication", async () => {
    const result = await transpileAndRun("6 * 7\n");
    expect(result).toBe(42n);
  });

  test("an exact division of int values", async () => {
    // Ruling: the emitted result for an exact division is the
    // integer quotient. Full rational support is out of scope here.
    const result = await transpileAndRun("6 / 3\n");
    expect(result).toBe(2n);
  });

  test("operator precedence: multiplication before addition", async () => {
    const result = await transpileAndRun("2 + 3 * 4\n");
    expect(result).toBe(14n);
  });
});

describe("string concatenation", () => {
  test("joins two strings with +", async () => {
    const result = await transpileAndRun('"foo" + "bar"\n');
    expect(result).toBe("foobar");
  });
});

describe("string interpolation", () => {
  test("a newline escape in an indented interpolated string stays a bare newline", async () => {
    // Regression: `escapeTemplate` left a real newline in the emitted
    // template literal. The emitter's `indent` helper then indented
    // the literal's second line, so the runtime string gained spaces.
    const source =
      "F():string =\n" +
      '    var S : string = "a"\n' +
      '    set S = "{S}\\nb"\n' +
      "    return(S)\n" +
      "F()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe("a\nb");
  });

  test("tab and carriage-return escapes in an interpolated string", async () => {
    const source =
      'X : string = "v"\n' + 'Y : string = "{X}\\t{X}\\r"\n' + "Y\n";
    const result = await transpileAndRun(source);
    expect(result).toBe("v\tv\r");
  });
});

describe("arrays", () => {
  test("an array literal round-trips its elements", async () => {
    const result = await transpileAndRun("array{1, 2, 3}\n");
    expect(result).toEqual([1n, 2n, 3n]);
  });

  test("indexing an array in range succeeds", async () => {
    const source = "A : []int = array{10, 20, 30}\n" + "A[1]\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(20n);
  });

  test("indexing an array out of range fails and gives undefined", async () => {
    const source = "A : []int = array{10, 20, 30}\n" + "A[9]\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

describe("tuples", () => {
  test("a tuple literal holds its items in order", async () => {
    const source = "(1, 2, 3)\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual({ items: [1n, 2n, 3n] });
  });
});

describe("options", () => {
  test("a non-empty option unwraps with ? to its value", async () => {
    const source = "O : ?int = option{5}\n" + "O?\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("an empty option fails to unwrap with ?", async () => {
    const source = "O : ?int = false\n" + "O?\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

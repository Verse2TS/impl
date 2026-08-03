// Tests for effect checks: the `<decides>` specifier, bracket-call
// rules, and validation of effect names.
//
// Rules under test (chapter 13):
//
//   1. A `[]` call is bracket-call syntax. It is required for calls
//      to `<decides>` functions, and rejected for calls to functions
//      that lack `<decides>`.
//   2. A `()` call is round-call syntax. It is required for calls to
//      functions without `<decides>`, and rejected for calls to
//      `<decides>` functions (bracket-call carries the failure
//      handling; round-call would leave the failure unhandled).
//   3. Effect names must come from the known set: `computes`,
//      `reads`, `writes`, `allocates`, `transacts`, `decides`,
//      `suspends`, `converges`, `predicts`, `no_rollback`. Any other
//      name gives a diagnostic.
//   4. A function whose body contains a fallible expression, used
//      outside a failure context, and whose own signature lacks
//      `<decides>`, gives a diagnostic (see failure-contexts.test.ts
//      for the general failure-context rules; this file checks only
//      the case tied to the function's own effect signature).
//
// Diagnostic codes used in this file:
//
//   "brackets-require-decides"  -- a `[]` call targets a function without <decides>
//   "decides-requires-brackets" -- a `()` call targets a function with <decides>
//   "unknown-effect"            -- an effect name is not in the known set
//   "unhandled-failure"         -- a fallible expression escapes its context
//
// This file is the RED step. The module `src/analysis/index.ts`
// does not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { analyze } from "../../src/analysis/index.ts";

describe("bracket-call effect checks", () => {
  test("a [] call to a function without <decides> gives a diagnostic", () => {
    const source =
      "F() : int = 1\n" +
      "Y : int = F[]\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "brackets-require-decides");
    expect(d).toBeDefined();
    expect(d!.line).toBe(2);
  });

  test("a () call to a function WITH <decides> gives a diagnostic", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "G() : int =\n" +
      "    if (V := F[]) then V else 0\n" +
      "H() : int =\n" +
      "    F()\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "decides-requires-brackets");
    expect(d).toBeDefined();
    expect(d!.line).toBe(5);
  });

  test("a [] call to a <decides> function used in a failure context is clean", () => {
    const source =
      "F() <decides> : int = 1\n" +
      "G() : int =\n" +
      "    if (V := F[]) then V else 0\n";
    const result = analyze(source);
    expect(
      result.diagnostics.filter(
        (d) => d.code === "brackets-require-decides" || d.code === "decides-requires-brackets"
      )
    ).toHaveLength(0);
  });
});

describe("effect name validation", () => {
  test("a known effect name gives no diagnostic", () => {
    const source = "F() <decides> : int = 1\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unknown-effect")).toHaveLength(0);
  });

  test("an unknown effect name gives a diagnostic", () => {
    const source = "F() <bogus> : int = 1\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "unknown-effect");
    expect(d).toBeDefined();
    expect(d!.message).toContain("bogus");
  });

  test("multiple known effects give no diagnostic", () => {
    const source = "F() <transacts><decides> : int = 1\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unknown-effect")).toHaveLength(0);
  });
});

describe("fallible bodies without <decides>", () => {
  test("a fallible expression outside a failure context, in a function without <decides>, gives a diagnostic", () => {
    const source =
      "Items : []int = array{1, 2, 3}\n" +
      "F() : int =\n" +
      "    Items[0]\n";
    const result = analyze(source);
    const d = result.diagnostics.find((d) => d.code === "unhandled-failure");
    expect(d).toBeDefined();
    expect(d!.line).toBe(3);
  });

  test("the same fallible expression in a <decides> function body is clean", () => {
    const source =
      "Items : []int = array{1, 2, 3}\n" +
      "F() <decides> : int =\n" +
      "    Items[0]\n";
    const result = analyze(source);
    expect(result.diagnostics.filter((d) => d.code === "unhandled-failure")).toHaveLength(0);
  });
});

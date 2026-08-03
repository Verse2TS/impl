// Run-behavior tests for gaps found by conformance sweep loop 6.
//
// These cover parametric (generic) definitions. The transpiler
// erases type parameters: it emits a parametric class as a plain
// class, and drops type-only arguments from a call to its name.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("sweep gap: a parametric class definition erases its type parameters", () => {
  test("a class with one type parameter emits and runs like a plain class", async () => {
    const source =
      "Box(t:type) := class:\n    Value:t\n\nB := Box(int){Value := 5}\nB.Value\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(5n);
  });

  test("a class with two type parameters emits and runs like a plain class", async () => {
    const source =
      "Pair(t:type, u:type) := class:\n    A:t\n    B:u\n\nP := Pair(int, string){A := 1, B := \"x\"}\n(P.A, P.B)\n";
    const result = await transpileAndRun(source);
    expect((result as { items: unknown[] }).items).toEqual([1n, "x"]);
  });

  test("a parametric class's method still runs on an instance", async () => {
    const source =
      "Box(t:type) := class:\n    Value:t\n    Get():t = Value\n\nB := Box(int){Value := 9}\nB.Get()\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(9n);
  });
});

describe("sweep gap: a `where` clause erases at emit time", () => {
  test("a function with `where t:type` runs and gives its argument back", async () => {
    const source = "Identity(X:t where t:type):t = X\nIdentity(7)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(7n);
  });

  test("a function with a `subtype` constraint still runs", async () => {
    const source =
      "Process(Value:t where t:subtype(comparable)):t = Value\nProcess(3)\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(3n);
  });
});

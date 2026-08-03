// Behavior tests for test-harness macros found in the conformance
// corpus: `assert_valid{...}` and `assert_runtime_error{...}`.
//
// `assert_valid{body}` compiles `body` and, at run time, requires it
// to succeed, exactly like `assert{body}`.
//
// `assert_runtime_error{body}` compiles `body` and, at run time,
// requires it to throw. It passes when the body raises a JavaScript
// error and fails when the body completes normally.
//
// This file also covers the array `+` and `+=` fix (concatenation,
// not string coercion) and the `Err()` runtime-error intrinsic.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("assert_valid", () => {
  test("assert_valid{e} passes when e succeeds, like assert{e}", async () => {
    const source = "assert_valid{1 = 1}\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("assert_valid: with an indented body passes when the body succeeds", async () => {
    const source = "assert_valid:\n    X : int = 5\n    X = 5\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("assert_valid{e} throws when e fails", async () => {
    const source = "assert_valid{1 = 2}\n";
    await expect(transpileAndRun(source)).rejects.toThrow();
  });
});

describe("assert_runtime_error", () => {
  test("assert_runtime_error{Err(...)} passes because Err always throws", async () => {
    const source = 'assert_runtime_error{Err("boom")}\n';
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test("assert_runtime_error{e} throws when e does not raise an error", async () => {
    const source = "assert_runtime_error{1 = 1}\n";
    await expect(transpileAndRun(source)).rejects.toThrow();
  });

  test("assert_runtime_error(...) with option args before the body still checks the body", async () => {
    const source = 'assert_runtime_error("SomeErrorCode"){Err("boom")}\n';
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });
});

describe("Err intrinsic", () => {
  test("Err(message) raises a runtime error", async () => {
    const source = 'Err("stop")\n';
    await expect(transpileAndRun(source)).rejects.toThrow(/stop/);
  });
});

describe("array concatenation with +", () => {
  test("+ concatenates two arrays instead of coercing to strings", async () => {
    const source = 'A : []string = array{"a"}\nA + array{"b"}\n';
    const result = await transpileAndRun(source);
    expect(result).toEqual(["a", "b"]);
  });

  test("+= concatenates onto a var array", async () => {
    const source =
      'var A:[]string=array{}\nset A += array{"a"}\nset A += array{"b"}\nA\n';
    const result = await transpileAndRun(source);
    expect(result).toEqual(["a", "b"]);
  });
});

describe("map .Length", () => {
  test("counts unique keys, ignoring duplicates", async () => {
    const source = "M:[int]int=map{0=>0, 0=>1, 1=>1}\nM.Length\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(2n);
  });
});

describe("array .Length", () => {
  test("gives the element count as an int", async () => {
    const source = "array{1,2,3}.Length\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(3n);
  });
});

describe("array container methods", () => {
  test(".Find[x] gives the first matching index", async () => {
    const source = "array{1,2,3,1}.Find[1]\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test(".Find[x] fails when x is absent", async () => {
    const source = "array{1,2,3}.Find[9]\n";
    const result = await transpileAndRun(source);
    expect(result).toBeUndefined();
  });

  test(".Insert[i, items] inserts at a valid index", async () => {
    const source = "array{1,2,3}.Insert[1, array{9}]\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 9n, 2n, 3n]);
  });

  test(".Remove[start, end] removes a range from an array", async () => {
    const source = "array{1,2,3,4,5}.Remove[1, 3]\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 4n, 5n]);
  });

  test(".Remove[start, end] removes a range from a string", async () => {
    const source = '"12345".Remove[2, 3]\n';
    const result = await transpileAndRun(source);
    expect(result).toBe("1245");
  });

  test(".RemoveElement[i] removes the element at that index", async () => {
    const source = "array{1,2,3}.RemoveElement[1]\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 3n]);
  });

  test(".RemoveFirstElement[x] removes the first matching value", async () => {
    const source = "array{1,2,3,1}.RemoveFirstElement[1]\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([2n, 3n, 1n]);
  });

  test(".RemoveAllElements(x) removes every matching value and always succeeds", async () => {
    const source = "array{1,2,3,1}.RemoveAllElements(1)\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([2n, 3n]);
  });

  test(".ReplaceElement[i, v] replaces the element at that index", async () => {
    const source = "array{1,2,3}.ReplaceElement[1, 9]\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([1n, 9n, 3n]);
  });

  test(".ReplaceFirstElement[old, new] replaces the first matching value", async () => {
    const source = "array{1,2,3,1}.ReplaceFirstElement[1, 9]\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([9n, 2n, 3n, 1n]);
  });

  test(".ReplaceAllElements(old, new) replaces every matching value", async () => {
    const source = "array{1,2,3,1}.ReplaceAllElements(1, 9)\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([9n, 2n, 3n, 9n]);
  });

  test(".ReplaceAll(oldSub, newSub) replaces a subsequence pattern", async () => {
    const source = "array{1,2,1,2,1}.ReplaceAll(array{1,2,1}, array{50})\n";
    const result = await transpileAndRun(source);
    expect(result).toEqual([50n, 2n, 1n]);
  });
});


// Tests for the npm interop wrapper in the runtime kernel.
//
// The wrapper turns a plain JS function into a Verse-style failable
// function. It marshals arguments and results between JS values and
// Verse runtime values, per a `MarshalSpec`.
//
// Void convention: a JS function with `spec.result = { kind: "void" }`
// gives one result, the JS value `undefined`. This matches the
// emitter, which represents Verse `void` as `undefined` (see
// src/emit/emitter.ts, "return undefined;").
//
// This file is the RED step. The module `src/runtime/interop.ts`
// does not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import type { MarshalSpec } from "../../src/runtime/index.ts";
import { toFailable, toFailableAsync } from "../../src/runtime/index.ts";
import { none, some, VMap } from "../../src/runtime/index.ts";

describe("toFailable", () => {
  test("int passthrough: JS number in and out, as bigint at the Verse boundary", () => {
    const spec: MarshalSpec = { params: [{ kind: "int" }], result: { kind: "int" } };
    const double = toFailable((n: unknown) => (n as number) * 2, spec);
    const results = [...double(21n)];
    expect(results).toEqual([42n]);
  });

  test("float passthrough", () => {
    const spec: MarshalSpec = { params: [{ kind: "float" }], result: { kind: "float" } };
    const half = toFailable((n: unknown) => (n as number) / 2, spec);
    const results = [...half(3)];
    expect(results).toEqual([1.5]);
  });

  test("logic passthrough", () => {
    const spec: MarshalSpec = { params: [{ kind: "logic" }], result: { kind: "logic" } };
    const notFn = toFailable((b: unknown) => !(b as boolean), spec);
    expect([...notFn(true)]).toEqual([false]);
    expect([...notFn(false)]).toEqual([true]);
  });

  test("string round trip: plain JS string in and out", () => {
    const spec: MarshalSpec = { params: [{ kind: "string" }], result: { kind: "string" } };
    const upper = toFailable((s: unknown) => (s as string).toUpperCase(), spec);
    const results = [...upper("hi")];
    expect(results).toEqual(["HI"]);
  });

  test("option some passthrough", () => {
    const spec: MarshalSpec = {
      params: [{ kind: "option", inner: { kind: "int" } }],
      result: { kind: "option", inner: { kind: "int" } },
    };
    const addOne = toFailable((n: unknown) => (n === null ? null : (n as number) + 1), spec);
    const results = [...addOne(some(5n))];
    expect(results).toEqual([some(6n)]);
  });

  test("option none passthrough", () => {
    const spec: MarshalSpec = {
      params: [{ kind: "option", inner: { kind: "int" } }],
      result: { kind: "option", inner: { kind: "int" } },
    };
    const addOne = toFailable((n: unknown) => (n === null ? null : (n as number) + 1), spec);
    const results = [...addOne(none())];
    expect(results).toEqual([none()]);
  });

  test("array passthrough", () => {
    const spec: MarshalSpec = {
      params: [{ kind: "array", inner: { kind: "int" } }],
      result: { kind: "array", inner: { kind: "int" } },
    };
    const reverse = toFailable((arr: unknown) => (arr as number[]).slice().reverse(), spec);
    const results = [...reverse([1n, 2n, 3n])];
    expect(results).toEqual([[3n, 2n, 1n]]);
  });

  test("nested array passthrough", () => {
    const spec: MarshalSpec = {
      params: [{ kind: "array", inner: { kind: "array", inner: { kind: "int" } } }],
      result: { kind: "array", inner: { kind: "array", inner: { kind: "int" } } },
    };
    const flattenPairs = toFailable(
      (arr: unknown) => (arr as number[][]).map((pair) => pair.slice().reverse()),
      spec,
    );
    const results = [...flattenPairs([[1n, 2n], [3n, 4n]])];
    expect(results).toEqual([[[2n, 1n], [4n, 3n]]]);
  });

  test("map passthrough", () => {
    const spec: MarshalSpec = {
      params: [{ kind: "map", key: { kind: "string" }, value: { kind: "int" } }],
      result: { kind: "map", key: { kind: "string" }, value: { kind: "int" } },
    };
    const bumpAll = toFailable((m: unknown) => {
      const jsMap = m as Map<string, number>;
      const out = new Map<string, number>();
      for (const [k, v] of jsMap) out.set(k, v + 1);
      return out;
    }, spec);
    const input = new VMap<string, bigint>([["a", 1n]]);
    const results = [...bumpAll(input)];
    expect(results).toHaveLength(1);
    const outMap = results[0] as VMap<string, bigint>;
    const outEntries = outMap.entries();
    expect(outEntries).toHaveLength(1);
    const firstEntry = outEntries[0];
    expect(firstEntry).toBeDefined();
    const [key, value] = firstEntry!;
    expect(key).toBe("a");
    expect(value).toBe(2n);
  });

  test("any passthrough", () => {
    const spec: MarshalSpec = { params: [{ kind: "any" }], result: { kind: "any" } };
    const identity = toFailable((v: unknown) => v, spec);
    const marker = { arbitrary: true };
    expect([...identity(marker)]).toEqual([marker]);
  });

  test("void result: fn returning nothing gives one result, undefined", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "void" } };
    let called = false;
    const doIt = toFailable(() => {
      called = true;
    }, spec);
    const results = [...doIt()];
    expect(called).toBe(true);
    expect(results).toEqual([undefined]);
  });

  test("thrown exception gives zero results", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "any" } };
    const boom = toFailable(() => {
      throw new Error("boom");
    }, spec);
    expect([...boom()]).toEqual([]);
  });

  test("null result gives zero results for a non-option result type", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "int" } };
    const giveNull = toFailable(() => null, spec);
    expect([...giveNull()]).toEqual([]);
  });

  test("undefined result gives zero results for a non-option result type", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "string" } };
    const giveUndefined = toFailable(() => undefined, spec);
    expect([...giveUndefined()]).toEqual([]);
  });

  test("null result maps to none for an option result type", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "option", inner: { kind: "int" } } };
    const giveNull = toFailable(() => null, spec);
    expect([...giveNull()]).toEqual([none()]);
  });

  test("unsafe integer argument or result gives failure", () => {
    const spec: MarshalSpec = { params: [{ kind: "int" }], result: { kind: "int" } };
    const identity = toFailable((n: unknown) => n, spec);
    const tooBig = BigInt(Number.MAX_SAFE_INTEGER) + 10n;
    expect([...identity(tooBig)]).toEqual([]);
  });

  test("non-integer number as int result gives failure", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "int" } };
    const giveFraction = toFailable(() => 1.5, spec);
    expect([...giveFraction()]).toEqual([]);
  });

  test("the computation is lazy and yields at most one value", () => {
    const spec: MarshalSpec = { params: [], result: { kind: "int" } };
    let calls = 0;
    const countCalls = toFailable(() => {
      calls += 1;
      return calls;
    }, spec);
    const computation = countCalls();
    expect(calls).toBe(0);
    const first = computation.next();
    expect(calls).toBe(1);
    expect(first.done).toBe(false);
    expect(first.value).toBe(1n);
    const second = computation.next();
    expect(second.done).toBe(true);
    expect(calls).toBe(1);
  });
});

describe("toFailableAsync", () => {
  test("resolves to a one-result computation on success", async () => {
    const spec: MarshalSpec = { params: [{ kind: "int" }], result: { kind: "int" } };
    const asyncDouble = toFailableAsync(async (n: unknown) => (n as number) * 2, spec);
    const computation = await asyncDouble(21n);
    expect([...computation]).toEqual([42n]);
  });

  test("rejected promise resolves to a zero-result computation", async () => {
    const spec: MarshalSpec = { params: [], result: { kind: "any" } };
    const asyncBoom = toFailableAsync(async () => {
      throw new Error("boom");
    }, spec);
    const computation = await asyncBoom();
    expect([...computation]).toEqual([]);
  });

  test("plain, non-Promise return value also resolves correctly", async () => {
    const spec: MarshalSpec = { params: [{ kind: "int" }], result: { kind: "int" } };
    const plainDouble = toFailableAsync((n: unknown) => (n as number) * 2, spec);
    const computation = await plainDouble(21n);
    expect([...computation]).toEqual([42n]);
  });

  test("argument-marshal failure gives a zero-result computation without calling fn", async () => {
    const spec: MarshalSpec = { params: [{ kind: "int" }], result: { kind: "int" } };
    let called = false;
    const fn = toFailableAsync((n: unknown) => {
      called = true;
      return n;
    }, spec);
    const tooBig = BigInt(Number.MAX_SAFE_INTEGER) + 10n;
    const computation = await fn(tooBig);
    expect([...computation]).toEqual([]);
    expect(called).toBe(false);
  });
});

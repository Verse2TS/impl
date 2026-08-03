// Tests for the Computation type in the runtime kernel.
//
// A Computation is a lazy sequence of results. The TypeScript type is
// a generator. The runtime API under test:
//
//   type Computation<T> = Generator<T, void, void>
//   function fail<T>(): Computation<T>
//     Gives an empty sequence. It models a failed Verse expression.
//   function one<T>(value: T): Computation<T>
//     Gives a sequence with exactly one result.
//   function choice<T>(...alternatives: Array<() => Computation<T>>): Computation<T>
//     Gives a sequence that yields all results of each alternative, in
//     order. Each alternative is a thunk. The runtime calls a thunk
//     only when it needs the results of that alternative. This keeps
//     the sequence lazy.
//   function first<T>(computation: Computation<T>): Computation<T>
//     Gives a sequence with at most one result: the first result of
//     the input computation, if any.
//
// This file is the RED step. The module `src/runtime/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { choice, fail, first, one } from "../../src/runtime/index.ts";

describe("Computation", () => {
  test("fail() yields zero results", () => {
    const results = [...fail<number>()];
    expect(results).toEqual([]);
  });

  test("one(v) yields exactly one result", () => {
    const results = [...one(42)];
    expect(results).toEqual([42]);
  });

  test("choice of several values yields all in order", () => {
    const results = [
      ...choice(
        () => one(1),
        () => one(2),
        () => one(3),
      ),
    ];
    expect(results).toEqual([1, 2, 3]);
  });

  test("first() takes the first result", () => {
    const results = [
      ...first(
        choice(
          () => one("a"),
          () => one("b"),
        ),
      ),
    ];
    expect(results).toEqual(["a"]);
  });

  test("first() gives an empty sequence when the input fails", () => {
    const results = [...first(fail<number>())];
    expect(results).toEqual([]);
  });

  test("choice() is lazy: a later alternative runs only when needed", () => {
    let secondAlternativeCalls = 0;

    const computation = choice(
      () => one(1),
      () => {
        secondAlternativeCalls += 1;
        return one(2);
      },
    );

    const firstResult = [...first(computation)];

    expect(firstResult).toEqual([1]);
    expect(secondAlternativeCalls).toBe(0);
  });

  test("choice() runs a later alternative when the caller asks for more results", () => {
    let secondAlternativeCalls = 0;

    const results = [
      ...choice(
        () => one(1),
        () => {
          secondAlternativeCalls += 1;
          return one(2);
        },
      ),
    ];

    expect(results).toEqual([1, 2]);
    expect(secondAlternativeCalls).toBe(1);
  });
});

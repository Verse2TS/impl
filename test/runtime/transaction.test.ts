// Tests for transactional cells in the runtime kernel.
//
// The runtime API under test:
//
//   class Cell<T>
//     A mutable storage location. `new Cell(initial)` sets the start
//     value. `cell.value` reads the current value. `cell.set(v)`
//     writes a new value and logs the write in the current
//     transaction frame, if one is open.
//   function transact<T>(body: () => Computation<T>): Computation<T>
//     Opens a transaction frame, then runs `body`. If the returned
//     computation gives at least one result, `transact` commits the
//     frame and gives that result. If the computation gives zero
//     results, `transact` rolls back every write logged in the frame,
//     restoring each cell to its value from before the frame opened,
//     and gives zero results.
//
// This models the speculative execution rule from chapter 08: writes
// inside a failure context are provisional until the context
// succeeds.
//
// This file is the RED step. The module `src/runtime/index.ts` does
// not exist yet. Every test must fail because the import fails.

import { describe, expect, test } from "bun:test";
import { Cell, fail, one, transact } from "../../src/runtime/index.ts";

describe("transactional cells", () => {
  test("writes roll back when the context fails", () => {
    const cell = new Cell(10);

    const results = [
      ...transact(function* () {
        cell.set(20);
        yield* fail<number>();
      }),
    ];

    expect(results).toEqual([]);
    expect(cell.value).toBe(10);
  });

  test("writes commit when the context succeeds", () => {
    const cell = new Cell(10);

    const results = [
      ...transact(function* () {
        cell.set(20);
        yield* one(1);
      }),
    ];

    expect(results).toEqual([1]);
    expect(cell.value).toBe(20);
  });

  test("a nested failure rolls back only the inner writes", () => {
    const cell = new Cell(10);

    const outerResults = [
      ...transact(function* () {
        cell.set(15);

        const innerResults = [
          ...transact(function* () {
            cell.set(99);
            yield* fail<number>();
          }),
        ];

        expect(innerResults).toEqual([]);
        // The inner rollback must restore the value from before the
        // inner frame opened, not the value from before the outer
        // frame opened.
        expect(cell.value).toBe(15);

        yield* one(1);
      }),
    ];

    expect(outerResults).toEqual([1]);
    expect(cell.value).toBe(15);
  });
});

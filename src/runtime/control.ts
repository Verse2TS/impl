// Control-flow helpers for emitted code.
//
// These helpers support `for` ranges, fallible indexing, and
// `loop`/`break`. The emitter calls them; Verse source code does not
// call them directly.

import type { Computation } from "./computation.ts";
import { VMap, VTuple } from "./values.ts";
import { logUndo } from "./transaction.ts";

/** Gives the integers from `from` to `to`, inclusive, as an array. */
export function range(from: bigint, to: bigint): bigint[] {
  const result: bigint[] = [];
  for (let i = from; i <= to; i += 1n) {
    result.push(i);
  }
  return result;
}

/**
 * Indexes into an array, a tuple, or a map. Gives one result, the
 * element at `index`, when the index is in bounds. Gives no result
 * when the index is out of bounds. For a `VMap`, `index` is a key.
 */
export function* vindex(container: unknown, index: unknown): Computation<unknown> {
  if (container instanceof VMap) {
    yield* container.get(index);
    return;
  }
  const items = container instanceof VTuple ? container.items : (container as unknown[]);
  const position = Number(index as bigint | number);
  if (position >= 0 && position < items.length) {
    yield items[position];
  }
}

/**
 * Writes `value` at `index` in an array or a map. Gives one result
 * on success. For an array, the index must already be in bounds; an
 * out-of-bounds write gives no result. For a `VMap`, this inserts a
 * new entry when the key is absent. A rollback in the open
 * transaction frame, if any, restores the old element.
 */
export function* setIndex(container: unknown, index: unknown, value: unknown): Computation<undefined> {
  if (container instanceof VMap) {
    const undo = container.setEntry(index, value);
    logUndo(undo);
    yield undefined;
    return;
  }
  const items = container as unknown[];
  const position = Number(index as bigint | number);
  if (position >= 0 && position < items.length) {
    const oldValue = items[position];
    logUndo(() => {
      items[position] = oldValue;
    });
    items[position] = value;
    yield undefined;
  }
}

/** The signal thrown by an emitted `break` statement. A `loop` catches it. */
export class BreakSignal {}

/** Throws a `BreakSignal`. The emitter uses this for the `break` expression. */
export function throwBreak(): never {
  throw new BreakSignal();
}

/**
 * Checks one `assert{}` result. `ok` is true when the asserted body
 * succeeded. Throws an error naming "assert" and `line` when `ok` is
 * false. The emitter calls this for every `assert{...}` check.
 */
export function verseAssert(ok: boolean, line: number): void {
  if (!ok) {
    throw new Error(`assert failed at line ${line}`);
  }
}

/**
 * Raises a runtime error, as the Verse `Err()` intrinsic does.
 * Throws a JavaScript error carrying `message`.
 */
export function verseErr(message: string): never {
  throw new Error(message === "" ? "runtime error" : message);
}

// Fallible comparisons for the runtime kernel.
//
// In a Verse failure context, a comparison such as `X > 0` does not
// give a boolean. It gives `X` when the comparison holds, and it
// fails when the comparison does not hold.

import type { Computation } from "./computation.ts";
import { structuralEquals } from "./values.ts";

/** Gives `left` when `left < right`. Gives nothing otherwise. */
export function* vlt<T extends bigint | number>(
  left: T,
  right: T,
): Computation<T> {
  if ((left as number) < (right as number)) {
    yield left;
  }
}

/** Gives `left` when `left <= right`. Gives nothing otherwise. */
export function* vle<T extends bigint | number>(
  left: T,
  right: T,
): Computation<T> {
  if ((left as number) <= (right as number)) {
    yield left;
  }
}

/** Gives `left` when `left > right`. Gives nothing otherwise. */
export function* vgt<T extends bigint | number>(
  left: T,
  right: T,
): Computation<T> {
  if ((left as number) > (right as number)) {
    yield left;
  }
}

/** Gives `left` when `left >= right`. Gives nothing otherwise. */
export function* vge<T extends bigint | number>(
  left: T,
  right: T,
): Computation<T> {
  if ((left as number) >= (right as number)) {
    yield left;
  }
}

/** Gives `left` when `left` and `right` are not structurally equal. */
export function* vne<T>(left: T, right: T): Computation<T> {
  if (!structuralEquals(left, right)) {
    yield left;
  }
}

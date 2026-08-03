// Computation: the core runtime type for Verse semantics.
//
// A Verse expression gives zero, one, or many results. The runtime
// models this as a lazy sequence, using a TypeScript generator. An
// empty sequence models a failed expression. A sequence with many
// items models a choice.

/** A lazy sequence of results. Zero results means the expression failed. */
export type Computation<T> = Generator<T, void, void>;

/** Gives an empty sequence. It models a failed Verse expression. */
export function* fail<T>(): Computation<T> {
  // No yield. The sequence is empty.
}

/** Gives a sequence with exactly one result. */
export function* one<T>(value: T): Computation<T> {
  yield value;
}

/**
 * Gives a sequence that yields the results of each alternative, in order.
 * Each alternative is a thunk. The runtime calls a thunk only when it
 * needs the results of that alternative. This keeps the sequence lazy.
 */
export function* choice<T>(
  ...alternatives: Array<() => Computation<T>>
): Computation<T> {
  for (const alternative of alternatives) {
    yield* alternative();
  }
}

/**
 * Gives a sequence with at most one result: the first result of the
 * input computation, if any.
 */
export function* first<T>(computation: Computation<T>): Computation<T> {
  const step = computation.next();
  if (!step.done) {
    yield step.value;
  }
}

/**
 * Inverts success and failure. Gives one result, `undefined`, when
 * `computation` fails. Gives no result when `computation` succeeds.
 * This models the Verse `not` operator.
 */
export function* vnot<T>(computation: Computation<T>): Computation<undefined> {
  const step = computation.next();
  if (step.done) {
    yield undefined;
  }
}

/**
 * Tries the left alternative first. If it gives at least one result,
 * this gives those results and does not call the right alternative.
 * If the left alternative fails, this gives the results of the right
 * alternative. This models the Verse `or` operator.
 */
export function* or<T>(
  left: () => Computation<T>,
  right: () => Computation<T>,
): Computation<T> {
  const leftComputation = left();
  const leftStep = leftComputation.next();
  if (!leftStep.done) {
    yield leftStep.value;
    yield* leftComputation;
    return;
  }
  yield* right();
}

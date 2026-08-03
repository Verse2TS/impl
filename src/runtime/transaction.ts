// Transactional cells for the runtime kernel.
//
// A failure context in Verse makes writes provisional. If the context
// fails, the runtime undoes the writes. This file implements that
// rollback with a stack of write-log frames.

import type { Computation } from "./computation.ts";

/** An undo action. It restores one cell to its value before a write. */
type UndoWrite = () => void;

/** The stack of open transaction frames. The top frame is the active one. */
const frameStack: UndoWrite[][] = [];

/** Gives the active write-log frame, if a transaction is open. */
function currentFrame(): UndoWrite[] | undefined {
  return frameStack[frameStack.length - 1];
}

/**
 * A mutable storage location. A write inside an open transaction is
 * provisional. The transaction commits the write on success, and
 * undoes it on rollback.
 */
export class Cell<T> {
  #value: T;

  constructor(initial: T) {
    this.#value = initial;
  }

  /** Gives the current value. */
  get value(): T {
    return this.#value;
  }

  /** Writes a new value. It logs the old value in the open frame, if any. */
  set(newValue: T): void {
    const frame = currentFrame();
    if (frame) {
      const oldValue = this.#value;
      frame.push(() => {
        this.#value = oldValue;
      });
    }
    this.#value = newValue;
  }
}

/**
 * Writes one property of an object. Inside an open transaction, this
 * logs the old value so a rollback restores it. This gives class
 * fields the same rollback behavior as a `Cell`, without wrapping
 * every field in its own `Cell`.
 */
export function setField<T extends object, K extends keyof T>(obj: T, key: K, value: T[K]): void {
  const frame = currentFrame();
  if (frame) {
    const oldValue = obj[key];
    frame.push(() => {
      obj[key] = oldValue;
    });
  }
  obj[key] = value;
}

/**
 * Logs an undo action in the open transaction frame, if any. A
 * rollback runs `undo` to restore state from before a write. Callers
 * use this for writes that `setField` does not cover directly, such
 * as an array element or a map entry.
 */
export function logUndo(undo: UndoWrite): void {
  const frame = currentFrame();
  if (frame) {
    frame.push(undo);
  }
}

/**
 * Opens a transaction frame, then runs `body`. If the body gives at
 * least one result, this commits the frame and gives that result. If
 * the body gives zero results, this undoes every write in the frame,
 * in reverse order, and gives zero results.
 *
 * A nested `transact` call opens its own frame. A rollback in the
 * nested frame undoes only the writes logged in that frame.
 */
export function* transact<T>(body: () => Computation<T>): Computation<T> {
  const frame: UndoWrite[] = [];
  frameStack.push(frame);

  const bodyComputation = body();
  const step = bodyComputation.next();

  frameStack.pop();

  if (!step.done) {
    const parentFrame = currentFrame();
    if (parentFrame) {
      parentFrame.push(...frame);
    }
    yield step.value;
    return;
  }

  for (let i = frame.length - 1; i >= 0; i -= 1) {
    const undo = frame[i];
    if (undo) {
      undo();
    }
  }
}

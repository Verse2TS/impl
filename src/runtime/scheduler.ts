// Runtime scheduler.
//
// This module models the Verse "update/tick" abstraction for tests.
// Simulated time advances only when a caller advances it. No real
// timer runs here. A task suspends by awaiting a promise from
// `wait`. `runToCompletion` drives a task to its end by advancing
// ticks until the task settles.

/** Signals that a task stopped because its token was cancelled. */
export class CancelledError extends Error {
  constructor() {
    super("task cancelled");
    this.name = "CancelledError";
  }
}

/**
 * A cancellation token. A task checks `cancelled` at each suspension
 * point. Cancelling a parent token cancels every child token too.
 */
export class CancelToken {
  cancelled = false;
  private readonly children: CancelToken[] = [];

  /** Makes a child token linked to this one. */
  child(): CancelToken {
    const token = new CancelToken();
    this.children.push(token);
    return token;
  }

  /** Marks this token, and every child token, as cancelled. Safe to call more than once. */
  cancel(): void {
    if (this.cancelled) return;
    this.cancelled = true;
    for (const kid of this.children) kid.cancel();
  }

  /** Throws `CancelledError` when this token is already cancelled. */
  check(): void {
    if (this.cancelled) throw new CancelledError();
  }
}

interface Waiter {
  resolve: () => void;
  dueTick: number;
}

/**
 * A deterministic cooperative scheduler. It tracks one tick counter
 * and a list of tasks waiting for a future tick. Every wait resolves
 * only when a caller advances the tick counter.
 */
export class Scheduler {
  private tickCount = 0;
  private waiters: Waiter[] = [];

  /** Gives the current simulated tick. */
  now(): number {
    return this.tickCount;
  }

  /** True when at least one task waits for a future tick. */
  hasPending(): boolean {
    return this.waiters.length > 0;
  }

  /**
   * Suspends the caller until the scheduler advances `ticks` times.
   * A `token`, when given, makes the wait reject with
   * `CancelledError` if cancellation lands before the wait resolves.
   */
  wait(ticks: number, token?: CancelToken): Promise<void> {
    token?.check();
    const dueTick = this.tickCount + Math.max(ticks, 1);
    return new Promise((resolve, reject) => {
      this.waiters.push({
        dueTick,
        resolve: () => {
          if (token?.cancelled) {
            reject(new CancelledError());
          } else {
            resolve();
          }
        },
      });
    });
  }

  /** Advances simulated time by one tick. Wakes every waiter now due. */
  tick(): void {
    this.tickCount += 1;
    const due: Waiter[] = [];
    const rest: Waiter[] = [];
    for (const w of this.waiters) {
      if (w.dueTick <= this.tickCount) due.push(w);
      else rest.push(w);
    }
    this.waiters = rest;
    for (const w of due) w.resolve();
  }

  /**
   * Resets the scheduler to tick zero and drops every pending
   * waiter. Test-only: real programs never rewind simulated time.
   */
  reset(): void {
    this.tickCount = 0;
    this.waiters = [];
  }

  /**
   * Runs `body`, then advances ticks, one at a time, until `body`'s
   * promise settles. Fails with an error after `maxTicks` advances,
   * to guard against a program that never settles.
   */
  async runToCompletion<T>(body: () => Promise<T>, maxTicks = 10000): Promise<T> {
    let settled = false;
    let value: T | undefined;
    let failure: unknown;
    body().then(
      (v) => {
        value = v;
        settled = true;
      },
      (e) => {
        failure = e;
        settled = true;
      }
    );
    for (let advances = 0; !settled; advances += 1) {
      // Let already-scheduled microtasks settle. Async orchestration
      // (`Promise.all`, `Promise.race`, chained `await`) can take
      // several microtask turns, so flush a generous, bounded number.
      for (let flush = 0; flush < 64 && !settled; flush += 1) {
        await Promise.resolve();
      }
      if (settled) break;
      if (!this.hasPending()) {
        throw new Error("scheduler: deadlock, no pending waiters and the task has not settled");
      }
      if (advances >= maxTicks) {
        throw new Error("scheduler: exceeded maxTicks without settling");
      }
      this.tick();
    }
    if (failure !== undefined) throw failure;
    return value as T;
  }
}

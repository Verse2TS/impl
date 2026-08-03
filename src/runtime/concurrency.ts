// Runtime support for structured and unstructured concurrency
// (chapter 14). This module builds on the deterministic scheduler
// in `scheduler.ts`. Every helper here works with plain promises, so
// emitted `<suspends>` functions compile to `async function`.

import { CancelledError, CancelToken, Scheduler } from "./scheduler.ts";

/** The scheduler every emitted program shares. Tests may swap it with `setScheduler`. */
export let scheduler = new Scheduler();

/** Replaces the shared scheduler. Test-only: lets each test start from tick zero. */
export function setScheduler(next: Scheduler): void {
  scheduler = next;
}

/** The `Sleep(Seconds)` builtin. It suspends for at least one tick, even when `Seconds` is 0.0. */
export function sleep(seconds: number, token?: CancelToken): Promise<void> {
  const ticks = seconds > 0 ? Math.ceil(seconds) : 1;
  return scheduler.wait(ticks, token);
}

/** The `NextTick()` builtin. It suspends until the next simulation tick. */
export function nextTick(token?: CancelToken): Promise<void> {
  return scheduler.wait(1, token);
}

/**
 * The signal a `return` inside a `sync`, `race`, or `rush` arm
 * raises. The enclosing function catches it and returns `value`,
 * so the concurrency expression itself is abandoned.
 */
export class ReturnSignal {
  constructor(readonly value: unknown) {}
}

type Arm<T> = (token: CancelToken) => Promise<T>;

/** Runs every arm concurrently. Resolves when every arm finishes, with a tuple of results. */
export async function sync(arms: Arm<unknown>[], parent: CancelToken): Promise<unknown[]> {
  return Promise.all(arms.map((arm) => arm(parent.child())));
}

interface Settled<T> {
  index: number;
  ok: boolean;
  value?: T;
  error?: unknown;
}

function settle<T>(arm: Arm<T>, index: number, token: CancelToken): Promise<Settled<T>> {
  return arm(token).then(
    (value) => ({ index, ok: true, value }),
    (error) => ({ index, ok: false, error })
  );
}

/** Runs every arm concurrently. Resolves with the first arm to finish, and cancels the rest. */
export async function race(arms: Arm<unknown>[], parent: CancelToken): Promise<unknown> {
  const tokens = arms.map(() => parent.child());
  const settled = arms.map((arm, i) => settle(arm, i, tokens[i] as CancelToken));
  const first = await Promise.race(settled);
  for (let i = 0; i < tokens.length; i += 1) {
    if (i !== first.index) (tokens[i] as CancelToken).cancel();
  }
  for (const p of settled) void p.catch(() => {});
  if (!first.ok) throw first.error;
  return first.value;
}

/** Runs every arm concurrently. Resolves with the first arm to finish, but never cancels the rest. */
export async function rush(arms: Arm<unknown>[], parent: CancelToken): Promise<unknown> {
  const tokens = arms.map(() => parent.child());
  const settled = arms.map((arm, i) => settle(arm, i, tokens[i] as CancelToken));
  const first = await Promise.race(settled);
  for (const p of settled) void p.catch(() => {});
  if (!first.ok) throw first.error;
  return first.value;
}

/**
 * Starts `arm` as a background task, scoped to `registry`. It runs
 * without blocking the caller. The enclosing function cancels every
 * registered token when it exits, whether by return, failure, or
 * cancellation.
 */
export function branch(arm: Arm<unknown>, parent: CancelToken, registry: CancelToken[]): void {
  const token = parent.child();
  registry.push(token);
  void arm(token).catch(() => {
    // A branch task is fire-and-forget: a rejection or a
    // cancellation does not propagate to the caller.
  });
}

/** The state of a `spawn`ed task, per chapter 14. */
export type TaskState = "active" | "completed" | "canceled";

/** A handle to an independent, spawned task. */
export class Task<T> {
  private state: TaskState = "active";
  private result: T | undefined;
  private failure: unknown;
  private hasFailure = false;
  private readonly token = new CancelToken();
  private readonly done: Promise<void>;

  constructor(arm: Arm<T>) {
    let markDone: () => void;
    this.done = new Promise((resolve) => {
      markDone = resolve;
    });
    arm(this.token).then(
      (value) => {
        this.result = value;
        this.state = "completed";
        markDone();
      },
      (error) => {
        if (error instanceof CancelledError) {
          this.state = "canceled";
        } else {
          this.state = "completed";
          this.hasFailure = true;
          this.failure = error;
        }
        markDone();
      }
    );
  }

  /** Requests cancellation. Safe to call in any state, any number of times. */
  Cancel(): void {
    this.token.cancel();
  }

  /** Suspends until the task settles, then gives its result. Repeat calls give the same result. */
  async Await(): Promise<T> {
    await this.done;
    if (this.hasFailure) throw this.failure;
    return this.result as T;
  }

  /** Gives the task's current state. */
  getState(): TaskState {
    return this.state;
  }
}

/** The `spawn{...}` builtin. It starts `arm` as an independent task and gives a handle to it. */
export function spawn<T>(arm: Arm<T>): Task<T> {
  return new Task(arm);
}

// Tests for the deterministic scheduler in `src/runtime/scheduler.ts`.
//
// The scheduler models simulated time. `tick()` is the only way
// time advances; no test here uses a real timer.

import { describe, expect, test } from "bun:test";
import { CancelledError, CancelToken, Scheduler } from "../../src/runtime/scheduler.ts";

describe("Scheduler.now and tick", () => {
  test("starts at tick zero", () => {
    const s = new Scheduler();
    expect(s.now()).toBe(0);
  });

  test("tick advances the counter by one", () => {
    const s = new Scheduler();
    s.tick();
    s.tick();
    expect(s.now()).toBe(2);
  });
});

describe("Scheduler.wait", () => {
  test("resolves after the requested number of ticks", async () => {
    const s = new Scheduler();
    const events: string[] = [];
    s.wait(2).then(() => events.push("done"));
    await Promise.resolve();
    s.tick();
    await Promise.resolve();
    expect(events).toEqual([]);
    s.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual(["done"]);
  });

  test("a wait of zero ticks still needs at least one tick", async () => {
    const s = new Scheduler();
    let resolved = false;
    s.wait(0).then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(resolved).toBe(false);
    s.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(resolved).toBe(true);
  });

  test("hasPending reports outstanding waiters", async () => {
    const s = new Scheduler();
    expect(s.hasPending()).toBe(false);
    const p = s.wait(1);
    expect(s.hasPending()).toBe(true);
    s.tick();
    await p;
    expect(s.hasPending()).toBe(false);
  });

  test("two waiters due on the same tick both wake", async () => {
    const s = new Scheduler();
    const events: string[] = [];
    s.wait(1).then(() => events.push("a"));
    s.wait(1).then(() => events.push("b"));
    s.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(events.sort()).toEqual(["a", "b"]);
  });
});

describe("CancelToken", () => {
  test("starts uncancelled", () => {
    const token = new CancelToken();
    expect(token.cancelled).toBe(false);
  });

  test("cancel marks the token", () => {
    const token = new CancelToken();
    token.cancel();
    expect(token.cancelled).toBe(true);
  });

  test("cancel is safe to call more than once", () => {
    const token = new CancelToken();
    token.cancel();
    token.cancel();
    expect(token.cancelled).toBe(true);
  });

  test("check throws CancelledError once cancelled", () => {
    const token = new CancelToken();
    token.cancel();
    expect(() => token.check()).toThrow(CancelledError);
  });

  test("cancelling a parent cancels its child", () => {
    const parent = new CancelToken();
    const child = parent.child();
    parent.cancel();
    expect(child.cancelled).toBe(true);
  });

  test("a wait rejects with CancelledError when its token is cancelled before it resolves", async () => {
    const s = new Scheduler();
    const token = new CancelToken();
    const p = s.wait(1, token);
    token.cancel();
    s.tick();
    await expect(p).rejects.toBeInstanceOf(CancelledError);
  });
});

describe("Scheduler.runToCompletion", () => {
  test("gives the resolved value of an already-settled task", async () => {
    const s = new Scheduler();
    const result = await s.runToCompletion(async () => 42);
    expect(result).toBe(42);
  });

  test("drives ticks until a waiting task settles", async () => {
    const s = new Scheduler();
    const result = await s.runToCompletion(async () => {
      await s.wait(3);
      return "done";
    });
    expect(result).toBe("done");
    expect(s.now()).toBe(3);
  });

  test("propagates a rejection from the task", async () => {
    const s = new Scheduler();
    await expect(
      s.runToCompletion(async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
  });

  test("throws when the task never settles and nothing is pending", async () => {
    const s = new Scheduler();
    await expect(s.runToCompletion(() => new Promise(() => {}), 5)).rejects.toThrow(/deadlock/);
  });
});

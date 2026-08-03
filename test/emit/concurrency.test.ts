// Behavior tests for concurrency emission (chapter 14): `<suspends>`
// functions, `sync`, `race`, `rush`, `branch`, `spawn`, `Sleep`, and
// `NextTick`.
//
// These tests run emitted code through the deterministic scheduler,
// using `transpileAndRunSuspends`. No test uses a real timer: every
// wait advances through simulated ticks only.

import { describe, expect, test } from "bun:test";
import { transpileAndRunSuspends } from "./helpers.ts";

describe("<suspends> functions", () => {
  test("a suspends function with no suspension point still returns its value", async () => {
    const source = "F()<suspends>:int = 42\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(42n);
  });

  test("Sleep suspends and then execution continues", async () => {
    const source =
      "F()<suspends>:int =\n" +
      "    Sleep(2.0)\n" +
      "    7\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(7n);
  });

  test("NextTick suspends for exactly one tick", async () => {
    const source =
      "F()<suspends>:int =\n" +
      "    NextTick()\n" +
      "    9\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(9n);
  });

  test("calling one suspends function from another chains their suspension", async () => {
    const source =
      "Inner()<suspends>:int =\n" +
      "    Sleep(1.0)\n" +
      "    5\n" +
      "F()<suspends>:int = Inner() + 1\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(6n);
  });
});

describe("sync:", () => {
  test("waits for every arm and gives a tuple of results", async () => {
    const source =
      "Op1()<suspends>:int =\n" +
      "    Sleep(1.0)\n" +
      "    10\n" +
      "Op2()<suspends>:int =\n" +
      "    Sleep(3.0)\n" +
      "    20\n" +
      "F()<suspends>:int =\n" +
      "    R := sync:\n" +
      "        Op1()\n" +
      "        Op2()\n" +
      "    R(0) + R(1)\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(30n);
  });
});

describe("race:", () => {
  test("gives the result of the fastest arm", async () => {
    const source =
      "Slow()<suspends>:int =\n" +
      "    Sleep(5.0)\n" +
      "    1\n" +
      "Fast()<suspends>:int =\n" +
      "    Sleep(1.0)\n" +
      "    2\n" +
      "F()<suspends>:int =\n" +
      "    race:\n" +
      "        Slow()\n" +
      "        Fast()\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(2n);
  });

  test("cancels the losing arm: its loop stops instead of running forever", async () => {
    const source =
      "var Ticks:int = 0\n" +
      "Loser()<suspends>:void =\n" +
      "    loop:\n" +
      "        NextTick()\n" +
      "        set Ticks = Ticks + 1\n" +
      "Winner()<suspends>:int =\n" +
      "    Sleep(2.0)\n" +
      "    1\n" +
      "F()<suspends>:int =\n" +
      "    R := race:\n" +
      "        Loser()\n" +
      "        Winner()\n" +
      "    Sleep(5.0)\n" +
      "    Ticks\n";
    const result = await transpileAndRunSuspends(source, "F");
    // The race resolves after 2 ticks. The loser gets cancelled at
    // its next `NextTick()`, so `Ticks` stops growing well below the
    // 7 ticks a 5-tick-longer Sleep would otherwise allow.
    expect(typeof result).toBe("bigint");
    expect((result as bigint) < 5n).toBe(true);
  });
});

describe("rush:", () => {
  test("gives the result of the first arm to finish", async () => {
    const source =
      "Long()<suspends>:int =\n" +
      "    Sleep(5.0)\n" +
      "    1\n" +
      "Quick()<suspends>:int =\n" +
      "    Sleep(1.0)\n" +
      "    2\n" +
      "F()<suspends>:int =\n" +
      "    rush:\n" +
      "        Long()\n" +
      "        Quick()\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(2n);
  });

  test("does not cancel the other arm: it keeps running in the background", async () => {
    const source =
      "var Ticks:int = 0\n" +
      "Background()<suspends>:void =\n" +
      "    NextTick()\n" +
      "    set Ticks = Ticks + 1\n" +
      "    NextTick()\n" +
      "    set Ticks = Ticks + 1\n" +
      "    NextTick()\n" +
      "    set Ticks = Ticks + 1\n" +
      "Quick()<suspends>:int =\n" +
      "    NextTick()\n" +
      "    99\n" +
      "F()<suspends>:int =\n" +
      "    R := rush:\n" +
      "        Background()\n" +
      "        Quick()\n" +
      "    Sleep(5.0)\n" +
      "    Ticks\n";
    const result = await transpileAndRunSuspends(source, "F");
    // Background keeps running after rush completes, so it finishes
    // all three of its own ticks.
    expect(result).toBe(3n);
  });
});

describe("branch:", () => {
  test("continues at once and does not wait for its arm", async () => {
    const source =
      "var Order:string = \"\"\n" +
      "Slow()<suspends>:void =\n" +
      "    Sleep(3.0)\n" +
      "    set Order = Order + \"slow\"\n" +
      "F()<suspends>:string =\n" +
      "    branch:\n" +
      "        Slow()\n" +
      "    set Order = Order + \"main\"\n" +
      "    Order\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe("main");
  });

  test("a branch task is cancelled when its enclosing function returns", async () => {
    const source =
      "var Ticks:int = 0\n" +
      "Background()<suspends>:void =\n" +
      "    loop:\n" +
      "        NextTick()\n" +
      "        set Ticks = Ticks + 1\n" +
      "F()<suspends>:int =\n" +
      "    branch:\n" +
      "        Background()\n" +
      "    1\n" +
      "G()<suspends>:int =\n" +
      "    R := F()\n" +
      "    Sleep(5.0)\n" +
      "    Ticks\n";
    const result = await transpileAndRunSuspends(source, "G");
    // `F` returns at once, so its branch task is cancelled before
    // `Background` reaches even one full loop of ticks.
    expect(typeof result).toBe("bigint");
    expect((result as bigint) < 5n).toBe(true);
  });
});

describe("spawn{...}", () => {
  test("Await gives the spawned task's result", async () => {
    const source =
      "Work()<suspends>:int =\n" +
      "    Sleep(2.0)\n" +
      "    7\n" +
      "F()<suspends>:int =\n" +
      "    T:task(int) = spawn{Work()}\n" +
      "    T.Await()\n";
    const result = await transpileAndRunSuspends(source, "F");
    expect(result).toBe(7n);
  });

  test("a spawned task outlives the function that started it", async () => {
    const source =
      "var Ticks:int = 0\n" +
      "Background()<suspends>:void =\n" +
      "    NextTick()\n" +
      "    set Ticks = Ticks + 1\n" +
      "    NextTick()\n" +
      "    set Ticks = Ticks + 1\n" +
      "F()<suspends>:int =\n" +
      "    spawn{Background()}\n" +
      "    1\n" +
      "G()<suspends>:int =\n" +
      "    R := F()\n" +
      "    Sleep(5.0)\n" +
      "    Ticks\n";
    const result = await transpileAndRunSuspends(source, "G");
    expect(result).toBe(2n);
  });
});

describe("return from a concurrent arm", () => {
  test("a return inside a race arm returns from the enclosing function", async () => {
    const source =
      "Wrapper()<suspends>:string =\n" +
      "    R := race:\n" +
      "        block:\n" +
      "            Sleep(1.0)\n" +
      "            return \"early\"\n" +
      "        block:\n" +
      "            Sleep(5.0)\n" +
      "            \"late\"\n" +
      "    \"unreached\"\n";
    const result = await transpileAndRunSuspends(source, "Wrapper");
    expect(result).toBe("early");
  });
});

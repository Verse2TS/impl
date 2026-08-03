// Behavior tests for `enum` end to end: member reference, equality
// and inequality, enums as function parameters and return values.
//
// Reference: chapter 09. This project implements closed enums (the
// default) end to end. Open enums (`enum<open>`) parse but this
// milestone defers their exhaustiveness rules; see the roadmap.
//
// See `functions.test.ts` for the `transpileAndRun` design.
//
// This file is the RED step for milestone M5 loop A. Every test must
// fail because the emitter does not support `EnumDecl` yet.

import { describe, expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

describe("enum member reference", () => {
  test("a member reference gives a value", async () => {
    const source = "status := enum{Active, Inactive}\nstatus.Active\nstatus.Active <> false\n";
    const result = await transpileAndRun(source);
    expect(result).toBeTruthy();
  });

  test("an indented enum body", async () => {
    const source =
      "game_state := enum:\n" +
      "    MainMenu\n" +
      "    Playing\n" +
      "if (game_state.MainMenu = game_state.MainMenu) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });
});

describe("enum equality", () => {
  test("the same member equals itself", async () => {
    const source =
      "letters := enum{A, B, C}\n" + "if (letters.A = letters.A) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("two different members are not equal", async () => {
    const source =
      "letters := enum{A, B, C}\n" + "if (letters.A = letters.B) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("<> gives true for different members", async () => {
    const source =
      "letters := enum{A, B, C}\n" + "if (letters.A <> letters.B) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("<> gives false for the same member", async () => {
    const source =
      "letters := enum{A, B, C}\n" + "if (letters.A <> letters.A) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });

  test("members of different enum types are never equal", async () => {
    const source =
      "letters := enum{A, B, C}\n" +
      "numbers := enum{One, Two, Three}\n" +
      "if (letters.A = numbers.One) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(0n);
  });
});

describe("enums as parameters and return values", () => {
  test("a function takes an enum and switches on it with if/else", async () => {
    const source =
      "F := enum{a, b, c}\n" +
      "f2(f : F) : F =\n" +
      "    if (f = F.a) then F.b else F.a\n" +
      "if (f2(F.a) = F.b) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });

  test("a function returns an enum value", async () => {
    const source = "F := enum{a, b, c}\n" + "f0() : F = F.a\n" + "if (f0() = F.a) then 1 else 0\n";
    const result = await transpileAndRun(source);
    expect(result).toBe(1n);
  });
});

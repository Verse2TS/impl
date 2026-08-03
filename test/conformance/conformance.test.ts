// Conformance tests: each fixture is a reduced Verse program, ending
// in `assert{}` checks. A fixture passes when it runs with no thrown
// error.

import { describe, test } from "bun:test";
import { join } from "node:path";
import { runVerseFile } from "./harness.ts";

const FIXTURES_DIR = join(import.meta.dir, "fixtures");

describe("conformance fixtures", () => {
  test("failure-basics.verse", async () => {
    await runVerseFile(join(FIXTURES_DIR, "failure-basics.verse"));
  });

  test("array-basics.verse", async () => {
    await runVerseFile(join(FIXTURES_DIR, "array-basics.verse"));
  });

  test("evaluation-order.verse", async () => {
    await runVerseFile(join(FIXTURES_DIR, "evaluation-order.verse"));
  });

  test("enum-basics.verse", async () => {
    await runVerseFile(join(FIXTURES_DIR, "enum-basics.verse"));
  });

  // Additive block for milestone M5 loop B: classes, interfaces,
  // and dynamic casts.
  test("cast-basics.verse", async () => {
    await runVerseFile(join(FIXTURES_DIR, "cast-basics.verse"));
  });
});

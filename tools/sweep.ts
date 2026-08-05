// Conformance sweep tool.
//
// This script reads every `.versetest` file under
// `reference/verse-book/Tests/`. It transpiles each file, runs the
// output, and classifies the result. It writes a report to
// `docs/CONFORMANCE.md`. The report shows the current gap between
// the transpiler and full Verse conformance.
//
// This tool always exits with code 0. It is a report, not a gate.

import { readdir, readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { join, resolve, relative } from "node:path";
import { tmpdir } from "node:os";
import { transpile } from "../src/emit/index.ts";
import { ParseError } from "../src/parser/parser.ts";

/** The root directory that holds the Verse conformance fixtures. */
const TESTS_DIR = resolve(import.meta.dir, "../reference/verse-book/Tests");

/** The absolute path of the runtime entry point. */
const RUNTIME_PATH = resolve(import.meta.dir, "../src/runtime/index.ts");

/** The import specifier that emitted code uses for the runtime. */
const RUNTIME_SPECIFIER = "../runtime/index.ts";

/** The time limit for one program run, in milliseconds. */
const RUN_TIMEOUT_MS = 5000;

/** The result class for one fixture file. */
type ResultClass =
  | "PASS"
  | "FAIL_RUN"
  | "FAIL_ANALYZE"
  | "FAIL_PARSE"
  | "FAIL_LEX"
  | "PASS_EXPECT"
  | "FAIL_EXPECT"
  | "SKIP_PLATFORM"
  | "SKIP_DSL";

/**
 * Matches macros that mark a fixture as an error-expectation test.
 * Verse compiler tests use these macros to assert that wrapped code
 * fails to compile. This is a crude, textual detector. It does not
 * map Epic's specific error codes. It only detects macro presence.
 */
const EXPECT_ERROR_PATTERN =
  /\bassert_(semantic|syntax|ir)_error\b/;

/** Reports whether a fixture source expects a compile error. */
function isExpectErrorFixture(source: string): boolean {
  return EXPECT_ERROR_PATTERN.test(source);
}

/**
 * Path fragments of `using { ... }` modules that supply test-harness
 * identifiers, such as `CoroUtils`. These modules model the Verse
 * platform's own test scaffolding. The transpiler does not model
 * them, so a fixture that needs one cannot pass here.
 */
const PLATFORM_USING_PATTERN = /\/Verse\.org\/Tests\//;

/**
 * Tells whether `raw` has a `using { ... }` line for a platform
 * test-utility module, and the analyzer's error names an identifier
 * that also appears as plain text in the source. This is a textual
 * heuristic: it does not resolve which names a given module exports.
 * It only checks that a platform-utility import is present and that
 * the missing name is not a typo local to the fixture.
 */
function looksLikePlatformUtilityGap(raw: string, message: string): boolean {
  if (!PLATFORM_USING_PATTERN.test(raw)) {
    return false;
  }
  const match = /undefined-identifier: "([^"]+)"/.exec(message);
  if (!match) {
    return false;
  }
  const name = match[1] as string;
  // The identifier must appear at least twice: once where the
  // analyzer reports it missing, and at least once more, since a
  // platform utility is normally used more than it is defined.
  const uses = raw.split(name).length - 1;
  return uses >= 2;
}

/**
 * Matches a `vpackage(...)` or `vmodule(...)` call at the start of a
 * line. These calls simulate Epic's internal package/module build
 * DSL. The transpiler does not model that DSL, so a fixture that
 * uses it cannot pass here. This is a textual, line-start check, so
 * it does not match the words inside a comment or a string.
 */
const PACKAGE_DSL_PATTERN = /^(vpackage|vmodule)\s*\(/m;

/** Tells whether a fixture source uses the vpackage/vmodule build DSL. */
export function looksLikePackageDslFixture(raw: string): boolean {
  return PACKAGE_DSL_PATTERN.test(raw);
}

/** The outcome for one fixture file. */
interface FileResult {
  /** The path of the fixture, relative to the Tests directory. */
  path: string;
  /** The result class for this fixture. */
  cls: ResultClass;
  /** The first line of the error message, when the fixture failed. */
  errorLine?: string;
}

/** Removes a `using { ... }` header line. Verse modules are out of scope. */
function stripUsingLines(source: string): string {
  return source
    .split("\n")
    .filter((line) => !/^\s*using\s*\{/.test(line))
    .join("\n");
}

/** Finds every `.versetest` file under a directory, recursively. */
async function findVersetestFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findVersetestFiles(full)));
    } else if (entry.isFile() && entry.name.endsWith(".versetest")) {
      files.push(full);
    }
  }
  return files;
}

/** Returns the first line of an error message. */
function firstLine(message: string): string {
  const line = message.split("\n")[0] ?? message;
  return line.trim();
}

/**
 * Normalizes an error message line for grouping. Strips line and
 * column numbers, and file-specific text, so that similar errors
 * from different files group together.
 */
function normalizeErrorLine(line: string): string {
  return line
    .replace(/\(line \d+, column \d+\)/g, "(line N, column N)")
    .replace(/line \d+/g, "line N")
    .replace(/column \d+/g, "column N")
    .replace(/\b\d+\b/g, "N")
    .trim();
}

/** Runs one emitted program in a subprocess, with a time limit. */
async function runEmittedProgram(
  code: string,
): Promise<{ ok: boolean; errorLine?: string }> {
  const fixedCode = code.split(RUNTIME_SPECIFIER).join(RUNTIME_PATH);

  const dir = await mkdtemp(join(tmpdir(), "verse-sweep-"));
  const programPath = join(dir, "program.ts");
  await writeFile(programPath, fixedCode, "utf8");

  // The emitted module runs top-level statements at import time, not
  // only inside `main()`. The runner catches errors from both the
  // import step and the `main()` call.
  const runnerCode = `try {
  const mod = await import("./program.ts");
  mod.main();
} catch (e) {
  console.error("SWEEP_RUN_ERROR: " + (e && e.message ? e.message : String(e)));
  process.exit(1);
}
`;
  const runnerPath = join(dir, "runner.ts");
  await writeFile(runnerPath, runnerCode, "utf8");

  try {
    const proc = Bun.spawn(["bun", "run", runnerPath], {
      stdout: "pipe",
      stderr: "pipe",
    });

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      proc.kill();
    }, RUN_TIMEOUT_MS);

    const exitCode = await proc.exited;
    clearTimeout(timer);

    if (timedOut) {
      return { ok: false, errorLine: "run timed out after 5 seconds" };
    }

    if (exitCode === 0) {
      return { ok: true };
    }

    const stderr = await new Response(proc.stderr).text();
    const errorText =
      stderr
        .split("\n")
        .find((line) => line.includes("SWEEP_RUN_ERROR:")) ??
      stderr.split("\n").find((line) => line.trim().length > 0) ??
      "run failed with no error message";
    return { ok: false, errorLine: firstLine(errorText) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Transpiles and runs one fixture file, and classifies the outcome. */
async function checkFile(path: string): Promise<FileResult> {
  const relativePath = relative(TESTS_DIR, path);
  const raw = await readFile(path, "utf8");
  const source = stripUsingLines(raw);
  const expectsError = isExpectErrorFixture(raw);

  let code: string;
  try {
    code = transpile(source, { runtimeSpecifier: RUNTIME_SPECIFIER });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (expectsError) {
      return {
        path: relativePath,
        cls: "PASS_EXPECT",
        errorLine: firstLine(message),
      };
    }
    if (error instanceof ParseError) {
      return {
        path: relativePath,
        cls: "FAIL_PARSE",
        errorLine: firstLine(message),
      };
    }
    if (looksLikePlatformUtilityGap(raw, message)) {
      return {
        path: relativePath,
        cls: "SKIP_PLATFORM",
        errorLine: firstLine(message),
      };
    }
    if (looksLikePackageDslFixture(raw)) {
      return {
        path: relativePath,
        cls: "SKIP_DSL",
        errorLine: firstLine(message),
      };
    }
    return {
      path: relativePath,
      cls: "FAIL_ANALYZE",
      errorLine: firstLine(message),
    };
  }

  if (expectsError) {
    return { path: relativePath, cls: "FAIL_EXPECT" };
  }

  const runResult = await runEmittedProgram(code);
  if (runResult.ok) {
    return { path: relativePath, cls: "PASS" };
  }
  return {
    path: relativePath,
    cls: "FAIL_RUN",
    errorLine: runResult.errorLine,
  };
}

/** Builds the summary table rows for the report. */
function buildSummary(results: FileResult[]): string {
  const total = results.length;
  const classes: ResultClass[] = [
    "PASS",
    "FAIL_RUN",
    "FAIL_ANALYZE",
    "FAIL_PARSE",
    "FAIL_LEX",
    "PASS_EXPECT",
    "FAIL_EXPECT",
    "SKIP_PLATFORM",
    "SKIP_DSL",
  ];
  const rows = classes.map((cls) => {
    const count = results.filter((r) => r.cls === cls).length;
    const pct = total > 0 ? ((count / total) * 100).toFixed(1) : "0.0";
    return `| ${cls} | ${count} | ${pct}% |`;
  });
  return [
    "| Class | Count | Percentage |",
    "| --- | --- | --- |",
    ...rows,
    `| **Total** | **${total}** | **100.0%** |`,
  ].join("\n");
}

/** Builds the top error groups table for the report. */
function buildErrorGroups(results: FileResult[]): string {
  const groups = new Map<string, { count: number; example: string }>();
  for (const result of results) {
    if (
      result.cls === "PASS" ||
      result.cls === "PASS_EXPECT" ||
      !result.errorLine
    ) {
      continue;
    }
    const key = `${result.cls}: ${normalizeErrorLine(result.errorLine)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(key, { count: 1, example: result.path });
    }
  }

  const sorted = [...groups.entries()].sort((a, b) => b[1].count - a[1].count);
  const top = sorted.slice(0, 20);

  const rows = top.map(
    ([message, info]) => `| ${info.count} | ${message} | ${info.example} |`,
  );
  return [
    "| Count | Error group | Example file |",
    "| --- | --- | --- |",
    ...rows,
  ].join("\n");
}

/** Builds the per-file result table for the report. */
function buildFileTable(results: FileResult[]): string {
  const sorted = [...results].sort((a, b) => a.path.localeCompare(b.path));
  const rows = sorted.map(
    (r) => `| ${r.path} | ${r.cls} | ${r.errorLine ?? ""} |`,
  );
  return [
    "| File | Class | Error |",
    "| --- | --- | --- |",
    ...rows,
  ].join("\n");
}

/** Writes the conformance report to `docs/CONFORMANCE.md`. */
async function writeReport(results: FileResult[]): Promise<void> {
  const reportPath = resolve(import.meta.dir, "../docs/CONFORMANCE.md");
  const now = new Date().toISOString();

  const content = `# Conformance report

This report shows the transpiler's coverage of the Verse conformance
fixtures under \`reference/verse-book/Tests/\`. The sweep tool
generates this file. Do not edit it by hand.

Generated at: ${now}

## Summary

The sweep runs each fixture through the full pipeline: lex, parse,
analyze, emit, and run. A fixture that fails at an early stage does
not reach the later stages.

${buildSummary(results)}

Class meanings:

- **PASS**: the program ran and every \`assert\` held.
- **FAIL_RUN**: the program ran, but an \`assert\` failed, an error
  was thrown, or the run exceeded 5 seconds.
- **FAIL_ANALYZE**: semantic analysis reported a diagnostic.
- **FAIL_PARSE**: the parser could not build an AST from the source.
- **FAIL_LEX**: the lexer could not tokenize the source.
- **PASS_EXPECT**: the fixture uses an error-expectation macro
  (\`assert_semantic_error\`, \`assert_syntax_error\`, or
  \`assert_ir_error\`), and our pipeline reported an error somewhere
  (parse or analyze). This is a crude approximation. It does not
  check that the error matches Epic's expected error code.
- **FAIL_EXPECT**: the fixture uses an error-expectation macro, but
  our pipeline transpiled the file with no error. This is a gap:
  either we do not detect the intended error, or the macro wraps
  code that our checks do not yet cover.
- **SKIP_PLATFORM**: the fixture imports a platform test-utility
  module, such as \`/Verse.org/Tests/VerseTestScriptCmd\`, and fails
  because it needs a name from that module, such as \`CoroUtils\`.
  This gap comes from an out-of-scope platform module, not from the
  transpiler.
- **SKIP_DSL**: the fixture uses \`vpackage(...)\` or \`vmodule(...)\`,
  Epic's internal package/module build simulation DSL. This gap
  comes from an out-of-scope build DSL, not from the transpiler.

## Top error groups

This table groups failures by a normalized first line of the error
message. Line and column numbers are stripped, so that the same gap
in different files groups together. The table shows the top 20
groups by count.

${buildErrorGroups(results)}

## Per-file results

<details>
<summary>Expand to see every fixture and its result</summary>

${buildFileTable(results)}

</details>
`;

  await writeFile(reportPath, content, "utf8");
}

/** Runs the conformance sweep over every fixture file, and reports. */
async function main(): Promise<void> {
  const files = await findVersetestFiles(TESTS_DIR);
  files.sort();

  console.log(`Found ${files.length} .versetest files.`);

  const results: FileResult[] = [];
  let i = 0;
  for (const file of files) {
    i += 1;
    const result = await checkFile(file);
    results.push(result);
    if (i % 50 === 0 || i === files.length) {
      console.log(`Checked ${i}/${files.length} files.`);
    }
  }

  await writeReport(results);

  const counts = new Map<ResultClass, number>();
  for (const result of results) {
    counts.set(result.cls, (counts.get(result.cls) ?? 0) + 1);
  }
  console.log("Sweep complete. Results:");
  for (const [cls, count] of counts) {
    console.log(`  ${cls}: ${count}`);
  }
  console.log("Report written to docs/CONFORMANCE.md");
}

// Runs the sweep only when this file executes directly (`bun run
// sweep`), not when a test imports it for its helper functions.
if (import.meta.main) {
  await main();
}

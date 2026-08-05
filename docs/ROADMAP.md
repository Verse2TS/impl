# Roadmap

This document lists the milestones. Do the milestones in order. Each milestone closes only when all tests pass and one or more conformance fixtures pass.

Reference chapters are in `reference/verse-book/docs/`.

## M0 — Runtime kernel

Status: done.

Build the runtime that models the Verse semantics. No Verse syntax is involved yet.

Deliverables:

1. A `Computation` type: a lazy sequence of results (generator based).
2. Failure: the empty sequence. Helpers: `fail`, `succeed`, `one`.
3. Choice: sequences with many items. Helpers for `or`-style fallback and for iteration over all results.
4. Transactional variables: a cell type with a write log, and rollback on failure.
5. Verse values: `int`, `float`, `rational`, `logic`, `char`, `string` (array of char), `array`, `map`, `tuple`, `option`.
6. Verse equality and comparison for these values.

Reference: chapters 01, 02, 03, 08.

## M1 — Lexer

Status: done.

Deliverables:

1. Tokens for identifiers, keywords, integer and float literals, char and string literals, and operators.
2. Line comments (`#`), block comments (`<# #>`), and indented comments.
3. Indentation handling: emit block-open, block-close, and newline tokens from indentation.
4. String interpolation lexing (`{expr}` inside strings).
5. Positions on every token (line, column) for error reports.

Reference: chapters 01, 02; `docs/VerseSyntaxValidation.md` in the reference.

## M2 — Parser

Status: done.

Deliverables:

1. AST node types with positions.
2. Expressions: literals, identifiers, unary and binary operators with Verse precedence, calls with `()` and `[]`, field access, indexing.
3. Definitions: constants (`X := e`), variables (`var X : t = e`), functions with parameters, return types, and effect attributes.
4. Blocks in all three forms: indented, `{}` with `;`, and one-line.
5. Control expressions: `if`, `then`, `else`, `for`, `loop`, `break`, `return`, `defer`.
6. Types in annotation position, `?t` option types, tuple types.
7. `class`, `struct`, `enum`, `interface`, `module` declarations (parse only).

Reference: chapters 01, 04, 05, 06, 07.

## M3 — Analysis

Status: done.

Deliverables:

1. Scope resolution: each identifier binds to its definition.
2. Effect checks: `<decides>` marks fallible functions. A `[]` call requires `<decides>`. A `()` call rejects `<decides>`.
3. Failure context checks: fallible expressions are legal only in failure contexts (`if` condition, `[]` call body, `not`, `or`, and the other contexts of chapter 08).
4. A basic type table for primitives, containers, and functions. Full type inference is out of scope for this milestone.

Reference: chapters 08, 11, 13.

## M4 — Emitter and harness

Status: done.

Deliverables:

1. Emit TypeScript for everything that M2 parses and M3 accepts, except classes and concurrency.
2. The emitted code imports `src/runtime/`.
3. A test harness: transpile a Verse program, run the output with Bun, check the result.
4. Support for the `assert{}` form that the reference tests use, so reference programs can run.
5. A CLI: `verse2ts <file.verse>` writes a `.ts` file.

Reference: chapters 01–08.

Conformance targets: `Failure.versetest`, `Array.versetest`, `EvaluationOrder.versetest` (or reduced copies of them).

## M5 — Data types

Status: done.

Deliverables:

1. `struct`, `enum`, and `option` end to end.
2. `class` and `interface`: fields, methods, defaults, inheritance, `Self`, constructors, archetype instantiation (`C{X := 1}`).
3. Dynamic casts (`t[e]`) as fallible calls.

Reference: chapters 09, 10, 12.

Conformance targets: `Enum.versetest`, `Cast.versetest`, tests under `Tests/Classes/`.

## M6 — Concurrency

Status: done.

Deliverables:

1. `<suspends>` functions emit async TypeScript.
2. Structured concurrency: `sync`, `race`, `rush`, `branch`, `spawn`.
3. A deterministic scheduler in the runtime for tests.

Reference: chapter 14.

Conformance targets: tests under `Tests/Coroutines/`.

## M7 — Conformance sweep

Status: in progress. The sweep tool is done. Fifteen defect-fix loops are complete. Of 594 corpus files, 389 are green (PASS or PASS_EXPECT) and 56 are platform or DSL skips. The report in `docs/CONFORMANCE.md` lists the open groups.

Deliverables:

1. Run the full `reference/verse-book/Tests/` corpus through the transpiler.
2. Record pass, fail, and skip for each file in a report.
3. Fix defects found by the sweep, one TDD loop per defect.

## M8 — CLI packaging and samples

Status: done.

Deliverables:

1. A bun package manifest for `verse2ts`, with a `bin`, two `exports` entries (emitter and runtime), and a `files` list.
2. CLI flags: `-o`/`--out`, `--runtime`, `-h`/`--help`, `-v`/`--version`.
3. A default emitted runtime import of `verse2ts/runtime`, with a `--runtime` override for in-repo use.
4. Result printing: a direct run of an emitted module prints the displayed value of its final top-level expression.
5. A `samples/` directory with six standalone Verse programs, expected outputs, and a runner test.
6. A package smoke test that packs the tarball, installs it, and runs the bin.

Reference: `package.json`, `src/cli/`, `src/runtime/`, `samples/`.

Out of scope for all milestones: `Verse.org` platform modules, persistence (chapter 17), evolution rules (chapter 18), live variables (chapter 15).

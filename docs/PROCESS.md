# Process

This document tells you how to do work in this project.

## Roles

The orchestrator plans the work. The orchestrator does not write implementation code. The `sonnet-impl` subagent writes all tests and all implementation code.

## The TDD loop

Each unit of work has two steps.

### RED step

1. Read the target behavior in `docs/ROADMAP.md` and in the language reference.
2. Write tests that describe the behavior.
3. Run `bun test`.
4. Make sure that the new tests fail, and that they fail for the correct reason. A missing module is a correct reason. A wrong assertion in the test is not.

### GREEN step

1. Write the minimum code that makes the failing tests pass.
2. Run `bun test`.
3. Make sure that all tests pass.
4. Do not change a test in this step. If a test is wrong, stop and report it.

## Test rules

1. Run tests with `bun test` only.
2. Put unit tests in `test/`, in a path that mirrors `src/`.
3. Put end-to-end fixtures in `test/conformance/`. A fixture is a Verse program and its expected result.
4. When a milestone closes, add at least one conformance fixture from `reference/verse-book/Tests/`.

## Style rules

1. Write documentation and comments in ASD-STE100 Simplified Technical English.
2. In procedures, use 20 words or fewer per sentence. In descriptions, use 25 or fewer.
3. Use one name for one thing in all files.

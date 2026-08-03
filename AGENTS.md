# verse-typescript

This project is a transpiler. It reads Verse source code and writes TypeScript code.

Verse is a functional logic language from Epic Games. In Verse, an expression can fail, or it can give many values. A plain syntax mapping cannot keep this behavior. The transpiler therefore targets a small TypeScript runtime that keeps the Verse semantics.

## Layout

| Path | Content |
|---|---|
| `src/runtime/` | The TypeScript runtime. It models failure, choice, and transactional state. |
| `src/lexer/` | The tokenizer. It handles indentation blocks. |
| `src/parser/` | The parser. It builds the AST. |
| `src/analysis/` | The semantic checks. Scopes and effects live here. |
| `src/emit/` | The TypeScript code emitter. |
| `src/cli/` | The command-line interface. |
| `test/` | Tests. The layout mirrors `src/`. |
| `docs/` | Project documentation. |
| `reference/verse-book/` | The Verse language book (read-only clone). Do not edit it. |

## Rules for agents

1. Run tests with `bun test`. Do not use another test runner.
2. Follow red/green TDD. Write a failing test before you write the code that makes it pass.
3. Read `docs/PROCESS.md` before you start a task.
4. Read `docs/ROADMAP.md` to find the current milestone.
5. Use the language reference in `reference/verse-book/docs/`. Use the programs in `reference/verse-book/Tests/` as conformance fixtures.
6. Do not edit files in `reference/`.
7. Write all documentation and comments in ASD-STE100 Simplified Technical English.

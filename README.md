# verse-typescript

A transpiler that reads Verse source code and writes TypeScript code.

Verse is a functional logic language from Epic Games. A Verse expression can give zero, one, or many values. Zero values is a failure. Many values is a choice. This transpiler keeps that behavior. The emitted TypeScript calls a small runtime. The runtime models failure, choice, transactional rollback, and structured concurrency.

## Requirements

- [Bun](https://bun.sh) 1.3 or later.

## Use

Install the package, then transpile and run a file with the packaged CLI:

```
bun add verse2ts
bunx verse2ts program.verse
bun program.ts
```

The command writes `program.ts` next to the input file. The emitted file
imports the runtime from `verse2ts/runtime` by default.

If you work inside this repo, point `--runtime` at the local runtime file:

```
bun src/cli/index.ts program.verse --runtime "$(pwd)/src/runtime/index.ts"
bun program.ts
```

The `samples/` directory has small, standalone Verse programs that show
one language feature each. See `samples/README.md` for the sample list.

## Develop

1. Install the dependencies: `bun install`.
2. Run the tests: `bun test`.
3. Run the conformance sweep: `bun run sweep`. The sweep writes `docs/CONFORMANCE.md`.

## Project state

The pipeline has five stages: lexer, parser, analysis, emitter, and runtime. All stages are complete for the core language. See `docs/ROADMAP.md` for milestone status. See `docs/CONFORMANCE.md` for the conformance numbers against the reference test corpus.

Supported now: failure contexts, `<decides>`/`<transacts>` effects, transactional rollback, arrays, maps, options, structs, enums, classes, interfaces, dynamic casts, `for`/`loop`/`defer`, comprehensions, string interpolation, `assert`, container intrinsics (`Length`, `Find`, `Insert`, `Remove`, and more), structured concurrency (`sync`, `race`, `rush`, `branch`, `spawn`) on a deterministic scheduler, and parametric definitions with `where` clauses (parsed, then erased).

Not supported yet: runtime checks for parametric types, custom operator definitions, brace-form concurrency blocks, nested class declarations inside macro bodies, platform modules (`Verse.org`), persistence, and live variables.

## Documentation

| File | Content |
|---|---|
| `docs/ARCHITECTURE.md` | The design of the runtime and the pipeline. |
| `docs/ROADMAP.md` | The milestones and their status. |
| `docs/PROCESS.md` | The TDD process rules. |
| `docs/CONFORMANCE.md` | Generated sweep report against `reference/verse-book/Tests/`. |

## License

The reference corpus in `reference/verse-book/` is a clone of [verselang/book](https://github.com/verselang/book) (CC0-1.0). Do not edit it.

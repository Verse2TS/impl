# Samples

This directory has small, standalone Verse programs. Each program shows
one part of the language subset that this transpiler supports.

## Run a sample

If you use the packaged `verse2ts` CLI:

```sh
bunx verse2ts samples/expressions.verse && bun samples/expressions.ts
```

If you work inside this repo, set the runtime import path by hand:

```sh
bun src/cli/index.ts samples/expressions.verse -o /tmp/expressions.ts \
  --runtime "$(pwd)/src/runtime/index.ts"
bun /tmp/expressions.ts
```

Each sample prints the displayed value of its final top-level expression.

## Sample list

| Sample | What it shows | Expected output |
|---|---|---|
| `expressions.verse` | Constants, arithmetic, and an if/else chain. | `13` |
| `failure.verse` | A `<decides>` function, `or` fallback, and option unwrap. | `4` |
| `containers.verse` | An array literal, a `for` loop, and a tuple result. | `(60, array{10, 20, 30})` |
| `functions.verse` | A recursive function: factorial. | `720` |
| `classes.verse` | A class with fields and a method, built from an archetype. | `150` |
| `data-modeling.verse` | A struct, an enum, and a function that combines both. | `(1, 1)` |
| `tic-tac-toe/tic-tac-toe.verse` | A full game: all rules in a Verse class, with a browser page. | A board transcript, move by move, then `game`. |

## The tic-tac-toe browser showcase

The `tic-tac-toe/` sample also runs in a browser. All game rules live
in `tic-tac-toe.verse`. The page template
(`tic-tac-toe.template.html`) and the glue script (`glue.ts`) hold no
game logic. The glue imports the transpiled module, gets the `game`
instance from `main()`, and calls the class methods for each click.

Build the page:

```sh
samples/tic-tac-toe/showcase.sh
```

The script transpiles the Verse code, bundles it with the glue and
the runtime, and puts the result inline into the template. It writes
one self-contained file: `samples/tic-tac-toe/tic-tac-toe.html`.
Open that file in a browser. Git ignores the two generated files
(`tic-tac-toe.ts` and `tic-tac-toe.html`).

## A note on concurrency

This set has no concurrency sample. A `<suspends>` function, `sync`, and
`race` all need a suspends context and a cancel token. Top-level module
code has neither. A direct `bun <file>.ts` run cannot drive these
constructs to a printed result. The conformance suite and the emit test
suite cover concurrency instead. They use a scheduler-aware test harness.

# Architecture

This document describes the design of the transpiler.

## The problem

Verse is a functional logic language. A Verse expression does not give exactly one value. It gives zero, one, or many values. Zero values is a failure. Many values is a choice. TypeScript expressions give exactly one value. A direct syntax mapping therefore loses the meaning of the program.

## The solution

The transpiler emits TypeScript that calls a small runtime. The runtime models the Verse semantics.

### Runtime model

The runtime represents a Verse computation as a lazy sequence of results. The TypeScript type is a generator. A failed computation is an empty sequence. A choice is a sequence with many items.

Verse limits most expressions to one result. The runtime therefore takes the first result in these positions. The full sequence is used only where Verse allows it, for example in `for` and in choice iteration.

Failure contexts in Verse roll back writes to variables. The runtime keeps a transaction log for this. When a failure context fails, the runtime undoes the logged writes.

### Pipeline

The transpiler is a pipeline with four stages.

1. The lexer reads source text and gives tokens. It converts indentation into block tokens.
2. The parser reads tokens and gives an AST.
3. The analysis stage checks the AST. It resolves names and checks effects such as `<decides>` and `<transacts>`.
4. The emitter reads the checked AST and writes TypeScript code. The code imports the runtime from `verse2ts/runtime` by default, or from a `--runtime` override. When run directly, the emitted module prints the displayed value of its final top-level expression.

### Why analysis comes before emit

The emitter must know which expressions can fail. A call with `[]` brackets is fallible. A call with `()` parentheses is not. The `<decides>` effect marks fallible functions. The emitter uses this data to select between direct code and runtime calls.

## Source layout

| Path | Stage |
|---|---|
| `src/runtime/` | Runtime |
| `src/lexer/` | Stage 1 |
| `src/parser/` | Stage 2 |
| `src/analysis/` | Stage 3 |
| `src/emit/` | Stage 4 |
| `src/cli/` | The `verse2ts` bin: flags `-o`/`--out`, `--runtime`, `-h`/`--help`, `-v`/`--version` |

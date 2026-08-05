# Interop with npm (Verse calls TypeScript)

This guide explains how Verse code calls a function from a
TypeScript module or an npm package. The interop is one way: Verse
consumes TypeScript. TypeScript cannot call Verse.

## Overview

An external function is a Verse function whose body is a call into
a real JavaScript or TypeScript function, instead of Verse code. You
declare the function's shape in Verse, and bind it to a JS export
with an `@npm(...)` attribute. The transpiler emits an `import` line
and a marshaling wrapper around the JS function.

The boundary is explicit and failable. Every external function must
carry `<decides>`. A failed call at the boundary looks the same as
any other Verse failure: the caller's `else` branch runs.

## Declaration syntax

Write `@npm("module", "symbol")` on the line before the function
signature. The body is `external {}`.

```verse
@npm("./mathlib.ts", "triple")
Triple(N: int)<decides>: int = external {}

if (X := Triple[14]):
  X
else:
  0
```

- The first argument is the module specifier. It can be a relative
  path, an absolute path, or an npm package name. The transpiler
  copies this string into the emitted `import` line.
- The second argument is the exported symbol name to bind. Give one
  argument, `@npm("module")`, to bind the module's default export
  instead of a named export.
- The function signature declares parameter and return types in
  Verse. These types must be marshalable (see the table below).

The transpiler emits one `import` line per distinct `(module,
symbol)` pair, plus a wrapper constant:

```typescript
import { triple as $ext_Triple } from "./mathlib.ts";
const Triple = rt.toFailable($ext_Triple, spec);
```

## The failure contract

An external function call can fail for three reasons:

1. **A thrown exception.** If the JS function throws, the call
   fails. The exception does not propagate as a TypeScript error.
2. **A `null` or `undefined` result**, for a non-option return type.
   A JS function that gives `null` or `undefined` back fails the
   Verse call, unless the return type is `?t`.
3. **A value that does not fit the declared type.** For example, an
   `int` argument outside the safe integer range fails the call
   before the JS function runs.

For a `?t` return type, `null` and `undefined` do not fail the call.
They give `false` (none), and any other value gives `true` (some)
wrapping the marshaled value.

## Marshaling table

| Verse type | TypeScript type | Notes |
|---|---|---|
| `int` | `number` | Verse `int` is a `bigint` at runtime. It converts to and from a JS `number`. The magnitude must fit `Number.MAX_SAFE_INTEGER`. |
| `float` | `number` | Direct passthrough. |
| `logic` | `boolean` | Direct passthrough. |
| `string` | `string` | Plain string passthrough. Verse strings are not converted to or from a char array at this boundary. |
| `void` | `undefined` | Direct passthrough. |
| `?t` | `T \| null \| undefined` | `null`/`undefined` maps to none. Any other value maps to some, marshaled as `t`. |
| `[]t` | `T[]` | Deep marshaling of every element, per `t`. |
| `[k]v` (map) | `Map<K, V>` | Deep marshaling of every key and value, per `k` and `v`. A plain JS object also marshals into a map, on the JS-to-Verse direction only. |

Tuples, classes, and interfaces cannot cross the boundary. See
"Unsupported types" below.

## Async externals

Mark an external function `<suspends><decides>` when the JS function
returns a `Promise`. The transpiler emits an async wrapper over
`rt.toFailableAsync`, which awaits the promise.

```verse
@npm("./mathlib.ts", "delayedTriple")
DelayedTriple(N: int)<suspends><decides>: int = external {}
```

A rejected promise fails the call, the same as a thrown exception in
the sync case.

**Current limitation:** at a `<suspends><decides>` call site, a
failure currently resolves to `undefined`, instead of running the
caller's `else` branch. This matches the existing call convention
for `<suspends><decides>` functions in general. It is not specific
to npm interop.

## No rollback for external side effects

Verse transactions can roll back state changes when a later step
fails. External function calls do not take part in this rollback.
If an external function writes a file, sends a request, or has any
other side effect, that side effect stays in place even if a later
step in the same transaction fails.

## Analyzer diagnostics

| Code | Meaning |
|---|---|
| `external-requires-decides` | An external function must have the `<decides>` effect. |
| `external-requires-npm` | An `external {}` body needs an `@npm` attribute. |
| `npm-requires-external` | An `@npm` attribute needs an `external {}` body. |
| `external-unsupported-type` | A parameter or return type cannot cross the JS boundary. |

## Unsupported types

These types cannot appear in an external function's signature:

- Tuples.
- Class types.
- Interface types.

A function with an unsupported type in its signature reports
`external-unsupported-type` and does not emit.

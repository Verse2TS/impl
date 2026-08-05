// npm interop wrapper.
//
// This module turns a plain JS function into a Verse-style failable
// function. It marshals arguments and results between JS values and
// Verse runtime values, per a `MarshalSpec`. A failable function
// gives a `Computation`: zero results on failure, one result on
// success.
//
// Void convention: the marshaler represents Verse `void` as the JS
// value `undefined`. This matches the emitter, which emits
// `return undefined;` for a Verse function that returns `void` (see
// src/emit/emitter.ts).

import type { Computation } from "./computation.ts";
import { fail, one } from "./computation.ts";
import { none, some, VMap, type VOption } from "./values.ts";

/** Describes how to marshal one value between JS and Verse. */
export type MarshalType =
  | { kind: "int" }
  | { kind: "float" }
  | { kind: "logic" }
  | { kind: "string" }
  | { kind: "void" }
  | { kind: "any" }
  | { kind: "option"; inner: MarshalType }
  | { kind: "array"; inner: MarshalType }
  | { kind: "map"; key: MarshalType; value: MarshalType };

/** Describes the parameter types and result type of a wrapped function. */
export interface MarshalSpec {
  params: MarshalType[];
  result: MarshalType;
}

/** A sentinel that signals a marshal step failed. Never escapes this module. */
class MarshalFailure extends Error {}

/**
 * Converts one Verse argument value to its plain JS form, per
 * `type`. Throws `MarshalFailure` when the value does not fit the
 * declared type, such as an out-of-range `int`.
 */
function verseToJs(value: unknown, type: MarshalType): unknown {
  switch (type.kind) {
    case "int": {
      if (typeof value !== "bigint") throw new MarshalFailure("expected a bigint for int");
      if (
        value > BigInt(Number.MAX_SAFE_INTEGER) ||
        value < BigInt(Number.MIN_SAFE_INTEGER)
      ) {
        throw new MarshalFailure("int magnitude exceeds Number.MAX_SAFE_INTEGER");
      }
      return Number(value);
    }
    case "float":
      if (typeof value !== "number") throw new MarshalFailure("expected a number for float");
      return value;
    case "logic":
      if (typeof value !== "boolean") throw new MarshalFailure("expected a boolean for logic");
      return value;
    case "string":
      if (typeof value !== "string") throw new MarshalFailure("expected a string");
      return value;
    case "void":
      return undefined;
    case "any":
      return value;
    case "option": {
      const option = value as VOption<unknown>;
      if (option.tag === "none") return null;
      return verseToJs(option.value, type.inner);
    }
    case "array": {
      if (!Array.isArray(value)) throw new MarshalFailure("expected an array");
      return value.map((item) => verseToJs(item, type.inner));
    }
    case "map": {
      if (!(value instanceof VMap)) throw new MarshalFailure("expected a VMap");
      const out = new Map<unknown, unknown>();
      for (const [key, val] of value.entries()) {
        out.set(verseToJs(key, type.key), verseToJs(val, type.value));
      }
      return out;
    }
    default:
      throw new MarshalFailure("unknown marshal type");
  }
}

/**
 * Converts one plain JS value to its Verse runtime form, per `type`.
 * Throws `MarshalFailure` when the value does not fit the declared
 * type, such as a non-integer number for `int`.
 */
function jsToVerse(value: unknown, type: MarshalType): unknown {
  switch (type.kind) {
    case "int": {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new MarshalFailure("expected an integer number for int");
      }
      return BigInt(value);
    }
    case "float":
      if (typeof value !== "number") throw new MarshalFailure("expected a number for float");
      return value;
    case "logic":
      if (typeof value !== "boolean") throw new MarshalFailure("expected a boolean for logic");
      return value;
    case "string":
      if (typeof value !== "string") throw new MarshalFailure("expected a string");
      return value;
    case "void":
      return undefined;
    case "any":
      return value;
    case "option":
      if (value === null || value === undefined) return none();
      return some(jsToVerse(value, type.inner));
    case "array":
      if (!Array.isArray(value)) throw new MarshalFailure("expected an array");
      return value.map((item) => jsToVerse(item, type.inner));
    case "map": {
      let entries: Array<[unknown, unknown]>;
      if (value instanceof Map) {
        entries = [...value.entries()];
      } else if (value !== null && typeof value === "object") {
        entries = Object.entries(value as Record<string, unknown>);
      } else {
        throw new MarshalFailure("expected a Map or a plain object");
      }
      return new VMap(
        entries.map(([key, val]) => [jsToVerse(key, type.key), jsToVerse(val, type.value)] as const),
      );
    }
    default:
      throw new MarshalFailure("unknown marshal type");
  }
}

/**
 * Marshals a full argument list from Verse values to JS values, per
 * `spec.params`. Throws `MarshalFailure` when any argument fails.
 */
function marshalArgs(verseArgs: unknown[], spec: MarshalSpec): unknown[] {
  return verseArgs.map((arg, index) => verseToJs(arg, spec.params[index] as MarshalType));
}

/**
 * Marshals a JS result to a Verse value, per `spec.result`. Returns
 * `{ ok: false }` when the result should fail: a thrown-away `null`
 * or `undefined` for a non-option, non-void result type. Returns
 * `{ ok: true, value }` otherwise, including a `none()` value for a
 * `null`/`undefined` option result.
 */
function marshalResult(
  jsResult: unknown,
  type: MarshalType,
): { ok: true; value: unknown } | { ok: false } {
  if ((jsResult === null || jsResult === undefined) && type.kind !== "option" && type.kind !== "void") {
    return { ok: false };
  }
  try {
    return { ok: true, value: jsToVerse(jsResult, type) };
  } catch (error) {
    if (error instanceof MarshalFailure) {
      return { ok: false };
    }
    throw error;
  }
}

/**
 * Wraps `fn` as a Verse failable function. The wrapper marshals
 * Verse arguments to JS, calls `fn`, and marshals the JS result back
 * to Verse, per `spec`. A thrown exception, a marshal failure, or an
 * unexpected `null`/`undefined` result all give zero results. The
 * returned generator is lazy: it calls `fn` only when the caller
 * asks for the first result, and it gives at most one result.
 */
export function toFailable(
  fn: (...args: unknown[]) => unknown,
  spec: MarshalSpec,
): (...verseArgs: unknown[]) => Computation<unknown> {
  return function* (...verseArgs: unknown[]): Computation<unknown> {
    let jsArgs: unknown[];
    try {
      jsArgs = marshalArgs(verseArgs, spec);
    } catch (error) {
      if (error instanceof MarshalFailure) {
        yield* fail<unknown>();
        return;
      }
      throw error;
    }

    let jsResult: unknown;
    try {
      jsResult = fn(...jsArgs);
    } catch {
      yield* fail<unknown>();
      return;
    }

    const marshaled = marshalResult(jsResult, spec.result);
    if (!marshaled.ok) {
      yield* fail<unknown>();
      return;
    }
    yield* one(marshaled.value);
  };
}

/**
 * Wraps `fn` as an async Verse failable function. Works whether `fn`
 * returns a plain value or a `Promise`. The returned `Promise`
 * always resolves, never rejects: a rejected `fn` promise, a thrown
 * exception, or a marshal failure all resolve to a zero-result
 * `Computation`.
 */
export function toFailableAsync(
  fn: (...args: unknown[]) => unknown,
  spec: MarshalSpec,
): (...verseArgs: unknown[]) => Promise<Computation<unknown>> {
  return async function (...verseArgs: unknown[]): Promise<Computation<unknown>> {
    let jsArgs: unknown[];
    try {
      jsArgs = marshalArgs(verseArgs, spec);
    } catch (error) {
      if (error instanceof MarshalFailure) {
        return fail<unknown>();
      }
      throw error;
    }

    let jsResult: unknown;
    try {
      jsResult = await fn(...jsArgs);
    } catch {
      return fail<unknown>();
    }

    const marshaled = marshalResult(jsResult, spec.result);
    if (!marshaled.ok) {
      return fail<unknown>();
    }
    return one(marshaled.value);
  };
}

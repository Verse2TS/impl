// Verse value types and structural equality.
//
// Verse `=` is a fallible comparison. The runtime models it as a
// function that gives a Computation: one result (the left operand)
// when the values are equal, and no result otherwise.

import type { Computation } from "./computation.ts";

/** A Verse `int`. It has arbitrary precision, so the runtime uses `bigint`. */
export type VInt = bigint;

/** A Verse `float`. */
export type VFloat = number;

/** A Verse `logic`. */
export type VLogic = boolean;

/** A Verse `char`. The runtime uses a one-character string. */
export type VChar = string;

/** Converts a string into a Verse string: an array of `char`. */
export function stringToChars(text: string): VChar[] {
  return Array.from(text);
}

/** Converts a Verse string back into a plain string. */
export function charsToString(chars: VChar[]): string {
  return chars.join("");
}

/** A Verse `tuple`: an ordered, fixed-size group of values. */
export class VTuple {
  readonly items: readonly unknown[];

  constructor(items: readonly unknown[]) {
    this.items = items;
  }
}

/** Builds a Verse `tuple` from its elements. */
export function vtuple(...items: unknown[]): VTuple {
  return new VTuple(items);
}

/**
 * Builds one enum member value. `enumName` and `memberName` together
 * identify the value, so two calls with the same names give
 * structurally equal values, and calls for different enums or
 * different members never compare equal (chapter 09).
 */
export function enumValue(enumName: string, memberName: string): unknown {
  return { __verseEnum: enumName, __verseMember: memberName };
}

/** A Verse `option`: either a value, or empty. */
export type VOption<T> = { readonly tag: "some"; readonly value: T } | { readonly tag: "none" };

/** Wraps a value in a non-empty Verse `option`. */
export function some<T>(value: T): VOption<T> {
  return { tag: "some", value };
}

/** Gives an empty Verse `option`. */
export function none<T>(): VOption<T> {
  return { tag: "none" };
}

/**
 * Gives one result (the value) for a non-empty option, and no result
 * for an empty option. This models the `?` query operator.
 */
export function* unwrapOption<T>(option: VOption<T>): Computation<T> {
  if (option.tag === "some") {
    yield option.value;
  }
}

/**
 * Tells whether `value` is a plain data object: a struct instance, an
 * enum value, or a `VOption`. These are all emitted as object
 * literals, so they share the same prototype as `{}`.
 */
function isPlainDataObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  if (Array.isArray(value) || value instanceof VTuple || value instanceof VMap) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Compares two values structurally. A float `NaN` never equals
 * anything, not even another `NaN`. Arrays compare element by
 * element, in order. Tuples compare the same way. A struct or an
 * enum value compares field by field: this gives Verse's
 * value-type equality (chapter 09). Maps are not compared here; use
 * `VMap.get` for structural key lookup.
 */
/**
 * Tells whether `value` is one of the "empty" forms that Verse
 * treats as equal to `logic(false)`: `void` (`{}`, which the
 * emitter gives as `undefined`), an empty tuple, an empty array, an
 * empty `VMap`, or an empty string. Verse's `logic` type overlaps
 * with these shapes, so `X = Y` can hold across them.
 */
function isEmptyFalseLike(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value === "string") return value.length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (value instanceof VTuple) return value.items.length === 0;
  if (value instanceof VMap) return value.Length === 0;
  return false;
}

export function structuralEquals(left: unknown, right: unknown): boolean {
  if (left === false && isEmptyFalseLike(right)) return true;
  if (right === false && isEmptyFalseLike(left)) return true;

  if (typeof left === "number" || typeof right === "number") {
    if (typeof left !== "number" || typeof right !== "number") {
      return false;
    }
    if (Number.isNaN(left) || Number.isNaN(right)) {
      return false;
    }
    return left === right;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) {
      return false;
    }
    return left.every((item, index) => structuralEquals(item, right[index]));
  }

  if (left instanceof VTuple && right instanceof VTuple) {
    return structuralEquals(left.items, right.items);
  }

  if (left instanceof VMap && right instanceof VMap) {
    const leftEntries = left.entries();
    const rightEntries = right.entries();
    if (leftEntries.length !== rightEntries.length) {
      return false;
    }
    // Map equality checks insertion order too: two maps with the
    // same entries in a different order are not equal.
    return leftEntries.every(([key, value], index) => {
      const rightEntry = rightEntries[index];
      return (
        rightEntry !== undefined &&
        structuralEquals(key, rightEntry[0]) &&
        structuralEquals(value, rightEntry[1])
      );
    });
  }

  if (isPlainDataObject(left) && isPlainDataObject(right)) {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    if (leftKeys.length !== rightKeys.length) return false;
    for (let i = 0; i < leftKeys.length; i += 1) {
      if (leftKeys[i] !== rightKeys[i]) return false;
    }
    return leftKeys.every((key) => structuralEquals(left[key], right[key]));
  }

  return left === right;
}

/**
 * Applies a dynamic class cast, `C[e]`. Gives one result (the value)
 * when the value is an instance of `ctor` or one of its subclasses.
 * Gives no result otherwise.
 */
export function* classCast<T>(ctor: new (...args: never[]) => T, value: unknown): Computation<T> {
  if (value instanceof ctor) {
    yield value;
  }
}

/**
 * Adds two Verse values. Concatenates two arrays. Otherwise uses the
 * plain arithmetic `+` operator, for numbers and strings.
 */
export function vadd<T>(left: T, right: T): T {
  if (Array.isArray(left) && Array.isArray(right)) {
    return [...left, ...right] as T;
  }
  return ((left as unknown as number) + (right as unknown as number)) as unknown as T;
}

/**
 * Applies a built-in arithmetic operator to a numeric pair. This is
 * the fast path used when both operands are `int` or `float`.
 */
function applyBuiltinArith(op: string, left: number | bigint, right: number | bigint): unknown {
  switch (op) {
    case "+":
      return (left as bigint) + (right as bigint);
    case "-":
      return (left as bigint) - (right as bigint);
    case "*":
      return (left as bigint) * (right as bigint);
    case "/":
      return (left as bigint) / (right as bigint);
    default:
      throw new Error(`runtime: operator "${op}" has no built-in arithmetic form`);
  }
}

/**
 * Dispatches a binary operator that a user program can extend with
 * `operator'<sym>'(...)`. The runtime tries the built-in numeric or
 * array form first, when both operands are a built-in `int`,
 * `float`, or `array`. Otherwise it calls the first user-defined
 * overload given in `userFns`.
 *
 * This is a dynamic approximation. Real Verse resolves an operator
 * overload statically, by declared parameter types. This runtime
 * has no static type information at this point, so it picks the
 * first user overload it finds instead of matching parameter types.
 */
export function dispatchBinary(
  op: string,
  left: unknown,
  right: unknown,
  userFns: readonly ((l: unknown, r: unknown) => unknown)[]
): unknown {
  const bothNumbers =
    (typeof left === "bigint" && typeof right === "bigint") ||
    (typeof left === "number" && typeof right === "number");
  if (bothNumbers) {
    return applyBuiltinArith(op, left as number | bigint, right as number | bigint);
  }
  if (Array.isArray(left) && Array.isArray(right) && op === "+") {
    return [...left, ...right];
  }
  if (userFns.length > 0) {
    return (userFns[0] as (l: unknown, r: unknown) => unknown)(left, right);
  }
  return applyBuiltinArith(op, left as number | bigint, right as number | bigint);
}

/**
 * Dispatches a unary prefix operator that a user program can extend
 * with `prefix'<sym>'(...)`. The runtime negates directly when the
 * operand is a built-in `int` or `float`. Otherwise it calls the
 * first user-defined overload given in `userFns`.
 */
export function dispatchUnary(
  op: string,
  operand: unknown,
  userFns: readonly ((v: unknown) => unknown)[]
): unknown {
  if (typeof operand === "bigint" || typeof operand === "number") {
    return op === "-" ? -(operand as number | bigint) : operand;
  }
  if (userFns.length > 0) {
    return (userFns[0] as (v: unknown) => unknown)(operand);
  }
  return op === "-" ? -(operand as number) : operand;
}

/**
 * Reads a member off a value, for `Target.Name`. When the member is
 * a function, such as a class method, this binds it to `target`
 * first. That keeps `Self` correct when a caller later invokes the
 * member as a plain function value, for example `Apply(X.F, Y)`.
 */
export function bindMethod(target: unknown, name: string): unknown {
  const value = (target as Record<string, unknown>)[name];
  if (typeof value === "function") {
    return value.bind(target);
  }
  return value;
}

/**
 * Gives the length of a container's `.Length` member, as a Verse
 * `int`. Works for an array, a string, and a `VMap`.
 */
export function containerLength(value: unknown): bigint {
  if (Array.isArray(value)) {
    return BigInt(value.length);
  }
  if (typeof value === "string") {
    return BigInt(value.length);
  }
  if (value instanceof VMap) {
    return BigInt(value.Length);
  }
  throw new Error("runtime: .Length is not supported for this value");
}

/**
 * Finds the index of the first array element structurally equal to
 * `target`. Gives no result when no element matches.
 */
export function* arrayFind<T>(arr: T[], target: T): Computation<bigint> {
  for (let i = 0; i < arr.length; i += 1) {
    if (structuralEquals(arr[i], target)) {
      yield BigInt(i);
      return;
    }
  }
}

/**
 * Inserts `items` into `arr` at `index`. Gives no result when
 * `index` falls outside `0..arr.Length`.
 */
export function* arrayInsert<T>(arr: T[], index: bigint, items: T[]): Computation<T[]> {
  const i = Number(index);
  if (i < 0 || i > arr.length) {
    return;
  }
  yield [...arr.slice(0, i), ...items, ...arr.slice(i)];
}

/**
 * Removes the elements of `container` between `start` and `end`
 * (`end` excluded). Gives no result when the range is invalid. Works
 * for an array or a string.
 */
export function* containerRemove<T>(
  container: T[] | string,
  start: bigint,
  end: bigint
): Computation<T[] | string> {
  const s = Number(start);
  const e = Number(end);
  if (s < 0 || e < s || e > container.length) {
    return;
  }
  if (typeof container === "string") {
    yield (container.slice(0, s) + container.slice(e)) as T[] | string;
    return;
  }
  yield [...container.slice(0, s), ...container.slice(e)];
}

/**
 * Removes the array element at `index`. Gives no result when
 * `index` falls outside `0..arr.Length-1`.
 */
export function* arrayRemoveElement<T>(arr: T[], index: bigint): Computation<T[]> {
  const i = Number(index);
  if (i < 0 || i >= arr.length) {
    return;
  }
  yield [...arr.slice(0, i), ...arr.slice(i + 1)];
}

/**
 * Removes the first array element structurally equal to `target`.
 * Gives no result when no element matches.
 */
export function* arrayRemoveFirstElement<T>(arr: T[], target: T): Computation<T[]> {
  const i = arr.findIndex((item) => structuralEquals(item, target));
  if (i === -1) {
    return;
  }
  yield [...arr.slice(0, i), ...arr.slice(i + 1)];
}

/** Removes every array element structurally equal to `target`. Always succeeds. */
export function arrayRemoveAllElements<T>(arr: T[], target: T): T[] {
  return arr.filter((item) => !structuralEquals(item, target));
}

/**
 * Replaces the array element at `index` with `value`. Gives no
 * result when `index` falls outside `0..arr.Length-1`.
 */
export function* arrayReplaceElement<T>(arr: T[], index: bigint, value: T): Computation<T[]> {
  const i = Number(index);
  if (i < 0 || i >= arr.length) {
    return;
  }
  const result = [...arr];
  result[i] = value;
  yield result;
}

/**
 * Replaces the first array element structurally equal to `target`
 * with `value`. Gives no result when no element matches.
 */
export function* arrayReplaceFirstElement<T>(arr: T[], target: T, value: T): Computation<T[]> {
  const i = arr.findIndex((item) => structuralEquals(item, target));
  if (i === -1) {
    return;
  }
  const result = [...arr];
  result[i] = value;
  yield result;
}

/** Replaces every array element structurally equal to `target` with `value`. Always succeeds. */
export function arrayReplaceAllElements<T>(arr: T[], target: T, value: T): T[] {
  return arr.map((item) => (structuralEquals(item, target) ? value : item));
}

/**
 * Replaces every occurrence of the subsequence `pattern` in `arr`
 * with `replacement`. Always succeeds. Scans left to right, and does
 * not rescan a just-inserted replacement.
 */
export function arrayReplaceAll<T>(arr: T[], pattern: T[], replacement: T[]): T[] {
  if (pattern.length === 0) {
    return [...arr];
  }
  const result: T[] = [];
  let i = 0;
  while (i < arr.length) {
    const window = arr.slice(i, i + pattern.length);
    if (window.length === pattern.length && window.every((item, j) => structuralEquals(item, pattern[j]))) {
      result.push(...replacement);
      i += pattern.length;
    } else {
      result.push(arr[i] as T);
      i += 1;
    }
  }
  return result;
}

/**
 * Compares two values structurally. Gives `left` when they are equal.
 * Gives nothing when they are not equal.
 */
export function* veq<T>(left: T, right: T): Computation<T> {
  if (structuralEquals(left, right)) {
    yield left;
  }
}

/** Tells whether `value` looks like a `VOption` object. */
function isOptionLike(value: unknown): value is VOption<unknown> {
  return typeof value === "object" && value !== null && "tag" in value;
}

/**
 * Applies the Verse `?` query operator to `value`. Gives no result for
 * `false`. Gives no result for an empty `VOption`. Gives the wrapped
 * value for a non-empty `VOption`. Gives `value` itself otherwise.
 */
export function* query<T>(value: T | false | VOption<T>): Computation<T> {
  if (value === false) {
    return;
  }
  if (isOptionLike(value)) {
    if (value.tag === "some") {
      yield value.value as T;
    }
    return;
  }
  yield value as T;
}

/**
 * A Verse `map`. It keeps entries in insertion order, and it looks up
 * keys by structural equality, not by reference.
 */
/**
 * Gives `[key, value]` pairs for the `Key -> Value : Source` for
 * header. An array's key is its index, given as a `bigint` so it
 * matches Verse's `int` type. A `VMap`'s `entries()` already gives
 * the right key type, so it passes through unchanged.
 */
export function pairEntries<K, V>(source: V[] | VMap<K, V>): Array<[K | bigint, V]> {
  if (source instanceof VMap) {
    return source.entries();
  }
  return source.map((value, index) => [BigInt(index), value]);
}

export class VMap<K, V> {  #entries: Array<[K, V]>;

  constructor(entries: ReadonlyArray<readonly [K, V]>) {
    // A map keeps unique keys. A later entry overwrites an earlier
    // one with the same key, and takes the later entry's position.
    const deduped: Array<[K, V]> = [];
    for (const [key, value] of entries) {
      const existingIndex = deduped.findIndex(([k]) => structuralEquals(k, key));
      if (existingIndex === -1) {
        deduped.push([key, value]);
      } else {
        deduped.splice(existingIndex, 1);
        deduped.push([key, value]);
      }
    }
    this.#entries = deduped;
  }

  /** Gives the number of unique keys in the map. */
  get Length(): number {
    return this.#entries.length;
  }

  /** Gives the `[key, value]` pairs, in insertion order. */
  entries(): Array<[K, V]> {
    return this.#entries.map(([key, value]) => [key, value]);
  }

  /**
   * Gives one result (the value) when a structurally equal key
   * exists, and no result otherwise.
   */
  *get(key: K): Computation<V> {
    for (const [entryKey, entryValue] of this.#entries) {
      if (structuralEquals(entryKey, key)) {
        yield entryValue;
        return;
      }
    }
  }

  /**
   * Writes `value` for `key`. Overwrites an existing entry in place,
   * or inserts a new entry at the end. Gives an undo action that
   * restores the map to its state before this write.
   */
  setEntry(key: K, value: V): () => void {
    for (let i = 0; i < this.#entries.length; i += 1) {
      const entry = this.#entries[i] as [K, V];
      if (structuralEquals(entry[0], key)) {
        const oldEntry = entry;
        this.#entries[i] = [key, value];
        return () => {
          this.#entries[i] = oldEntry;
        };
      }
    }
    this.#entries.push([key, value]);
    const index = this.#entries.length - 1;
    return () => {
      this.#entries.splice(index, 1);
    };
  }
}

/**
 * Tells whether `value` is a Verse string: an array of `char`. The
 * runtime represents a `char` as a one-character string, so this
 * checks that every element is a string of length one.
 */
function isVerseString(value: unknown[]): value is VChar[] {
  return value.length > 0 && value.every((item) => typeof item === "string" && item.length === 1);
}

/**
 * Converts a Verse runtime value to its display text, the way the
 * Verse book shows a printed value. Use this to build `Print` and
 * similar output.
 */
export function display(value: unknown): string {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    if (isVerseString(value)) {
      return charsToString(value);
    }
    return `array{${value.map(display).join(", ")}}`;
  }
  if (value instanceof VTuple) {
    return `(${value.items.map(display).join(", ")})`;
  }
  if (value instanceof VMap) {
    const pairs = value.entries().map(([key, item]) => `${display(key)} => ${display(item)}`);
    return `map{${pairs.join(", ")}}`;
  }
  if (isPlainDataObject(value)) {
    if ("tag" in value) {
      const option = value as unknown as VOption<unknown>;
      return option.tag === "some" ? `option{${display(option.value)}}` : "false";
    }
    if ("__verseMember" in value) {
      return String(value.__verseMember);
    }
  }
  if (typeof value === "object" && value !== null) {
    return value.constructor.name;
  }
  return String(value);
}

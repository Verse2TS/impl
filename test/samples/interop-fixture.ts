// A fixture module for behavioral tests of npm-bound external
// functions. This file is not part of the transpiler. Tests import
// it by absolute path, so an emitted `@npm(...)` import resolves
// from any temp directory.

/** Doubles a number. Used to check int marshaling both ways. */
export function double(n: number): number {
  return n * 2;
}

/** Upper-cases a string. Used to check string marshaling both ways. */
export function shout(s: string): string {
  return s.toUpperCase();
}

/** Gives the first element of an array, or `null` when it is empty. */
export function firstOrNull(a: number[]): number | null {
  return a.length > 0 ? (a[0] as number) : null;
}

/** Always gives `null`. Used to check a null result fails a non-option return. */
export function alwaysNull(): number | null {
  return null;
}

/** Always throws. Used to check that a thrown exception fails. */
export function boom(): number {
  throw new Error("boom");
}

/** Resolves to `n * 3` after one tick. Used to check async marshaling. */
export function delayedTriple(n: number): Promise<number> {
  return Promise.resolve(n * 3);
}

/** Rejects. Used to check that a rejected promise fails, not crashes. */
export function delayedBoom(): Promise<number> {
  return Promise.reject(new Error("delayed boom"));
}

/** Gives back the same array. Used to check array marshaling. */
export function echoArray(a: number[]): number[] {
  return a;
}

/** Adds one to every value in a map. Used to check map marshaling. */
export function bumpMap(m: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [k, v] of m) out.set(k, v + 1);
  return out;
}

/** The default export. Used to check default-import wrapping. */
export default function defaultDouble(n: number): number {
  return n * 2;
}

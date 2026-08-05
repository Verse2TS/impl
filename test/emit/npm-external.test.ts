// Tests for emitting TypeScript for external npm-bound functions.
//
// An external function has no Verse body. It binds to a JavaScript
// value from an npm package, through an `@npm(...)` attribute. The
// emitter must import that value and wrap it with the runtime's
// marshaling helper, so a call site sees an ordinary `<decides>` (or
// `<suspends><decides>`) function.

import { describe, expect, test } from "bun:test";
import { transpile } from "../../src/emit/index.ts";

describe("npm external functions: imports", () => {
  test("a named import follows the runtime import", () => {
    const code = transpile(
      '@npm("lodash-es", "chunk")\nChunk(Arr: []int, Size: int)<decides>: [][]int = external {}\n',
    );
    expect(code).toContain('import { chunk as $ext_Chunk } from "lodash-es";');
    const rtIdx = code.indexOf('import * as rt from "verse2ts/runtime";');
    const extIdx = code.indexOf('import { chunk as $ext_Chunk } from "lodash-es";');
    expect(rtIdx).toBeGreaterThanOrEqual(0);
    expect(extIdx).toBeGreaterThan(rtIdx);
  });

  test("a default import has no symbol name", () => {
    const code = transpile(
      '@npm("left-pad")\nPad(S: string, N: int)<decides>: string = external {}\n',
    );
    expect(code).toContain('import $ext_Pad from "left-pad";');
  });

  test("two externals from the same module dedupe the import", () => {
    const code = transpile(
      '@npm("lodash-es", "chunk")\n' +
        "Chunk(Arr: []int, Size: int)<decides>: [][]int = external {}\n" +
        '@npm("lodash-es", "flatten")\n' +
        "Flatten(Arr: [][]int)<decides>: []int = external {}\n",
    );
    const chunkMatches = code.match(/import \{ chunk as \$ext_Chunk \} from "lodash-es";/g);
    const flattenMatches = code.match(/import \{ flatten as \$ext_Flatten \} from "lodash-es";/g);
    expect(chunkMatches?.length).toBe(1);
    expect(flattenMatches?.length).toBe(1);
  });
});

describe("npm external functions: sync wrapper", () => {
  test("emits a rt.toFailable wrapper with the derived MarshalSpec", () => {
    const code = transpile(
      '@npm("some-pkg", "mix")\n' +
        "Mix(A: int, B: string, C: []int, D: ?float, E: [string]int, F: logic)<decides>: void = external {}\n",
    );
    expect(code).toContain("const Mix = rt.toFailable($ext_Mix, {");
    expect(code).toContain('{ "kind": "int" }');
    expect(code).toContain('{ "kind": "string" }');
    expect(code).toContain('{ "kind": "array", "inner": { "kind": "int" } }');
    expect(code).toContain('{ "kind": "option", "inner": { "kind": "float" } }');
    expect(code).toContain(
      '{ "kind": "map", "key": { "kind": "string" }, "value": { "kind": "int" } }',
    );
    expect(code).toContain('{ "kind": "logic" }');
    expect(code).toContain('"result": { "kind": "void" }');
  });

  test("an int result gives an int MarshalType", () => {
    const code = transpile(
      '@npm("some-pkg", "add")\nAdd(A: int, B: int)<decides>: int = external {}\n',
    );
    expect(code).toContain('"result": { "kind": "int" }');
  });

  test("no duplicate plain function declaration appears for an external", () => {
    const code = transpile(
      '@npm("some-pkg", "add")\nAdd(A: int, B: int)<decides>: int = external {}\n',
    );
    expect(code).not.toContain("function Add(");
    expect(code).not.toContain("function* Add(");
  });
});

describe("npm external functions: suspends wrapper", () => {
  test("a <suspends><decides> external uses rt.toFailableAsync", () => {
    const code = transpile(
      '@npm("some-pkg", "wait")\nWait(Ms: int)<suspends><decides>: int = external {}\n',
    );
    expect(code).toContain("rt.toFailableAsync($ext_Wait, {");
  });
});

describe("npm external functions: full program", () => {
  test("a program that calls the external transpiles and includes the wrapper", () => {
    const source =
      '@npm("lodash-es", "chunk")\n' +
      "Chunk(Arr: []int, Size: int)<decides>: [][]int = external {}\n" +
      "if (X := Chunk[array{1, 2}, 1]):\n" +
      "  X\n" +
      "else:\n" +
      "  array{}\n";
    let code = "";
    expect(() => {
      code = transpile(source);
    }).not.toThrow();
    expect(code).toContain("const Chunk = rt.toFailable($ext_Chunk, {");
  });
});

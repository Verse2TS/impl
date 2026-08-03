// Tests for indentation edge cases found by the conformance sweep,
// loop 7. These cover a trailing "and"/"or" line continuation and the
// synthetic tokens the lexer emits when a later sibling in a list
// sits at a deeper column than the first sibling.

import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/lexer/lexer.ts";

describe("a trailing \"and\" or \"or\" continues the expression", () => {
  test("a line ending with \"and\" does not emit a Newline before the next line", () => {
    const source = "F():void=\n    A = B and\n    C = D\n";
    const tokens = tokenize(source);
    const kinds = tokens.map((t) => t.kind);
    // No Newline appears between "and" and the next line's tokens.
    const andIndex = tokens.findIndex((t) => t.kind === "Keyword" && t.text === "and");
    expect(andIndex).toBeGreaterThan(-1);
    expect(kinds[andIndex + 1]).not.toBe("Newline");
  });

  test("a line ending with \"or\" does not emit a Newline before the next line", () => {
    const source = "F():void=\n    A = B or\n    C = D\n";
    const tokens = tokenize(source);
    const orIndex = tokens.findIndex((t) => t.kind === "Keyword" && t.text === "or");
    expect(orIndex).toBeGreaterThan(-1);
    expect(tokens[orIndex + 1]?.kind).not.toBe("Newline");
  });

  test("a line that does not end with \"and\" or \"or\" still emits a Newline", () => {
    const source = "F():void=\n    A = B\n    C = D\n";
    const tokens = tokenize(source);
    const kinds = tokens.map((t) => t.kind);
    expect(kinds).toContain("Newline");
  });
});

describe("a sibling that indents deeper than the first sibling", () => {
  test("the deeper sibling still emits a BlockStart, matched by an extra BlockEnd", () => {
    // The first member sits at column 5, the second at column 6. The
    // lexer only tracks column width; it does not know that both
    // belong to the same list. It reports the widening as a nested
    // block, which the parser now tolerates.
    const source = "c0 := class:\n    var i:int = 1\n     f():void = {}\n";
    const tokens = tokenize(source);
    const blockStarts = tokens.filter((t) => t.kind === "BlockStart").length;
    const blockEnds = tokens.filter((t) => t.kind === "BlockEnd").length;
    // One BlockStart opens the class body, one more opens the deeper
    // sibling. Both close at the end of the file.
    expect(blockStarts).toBe(2);
    expect(blockEnds).toBe(2);
  });
});

// Parser tests for gaps found by conformance sweep loop 10.
//
// A trailing binary operator after a `for` loop's brace body must
// attach to the whole `for` expression, not fold into the body's
// last statement. Fixture: MapOrder.versetest.

import { describe, expect, test } from "bun:test";
import { parse } from "../../src/parser/index.ts";

describe("a for loop's brace body followed by a binary operator", () => {
  test("`=` after a for brace body attaches outside the for", () => {
    const source = "for (A->B : X) { (A, B) } = array{(0, 42)}\n";
    const program = parse(source);
    const stmt = program.body[0]!;
    expect(stmt.kind).toBe("BinaryExpr");
    if (stmt.kind === "BinaryExpr") {
      expect(stmt.op).toBe("=");
      expect(stmt.left.kind).toBe("ForExpr");
    }
  });

  test("the for's body still holds only its own brace content", () => {
    const source = "for (A->B : X) { (A, B) } = array{(0, 42)}\n";
    const program = parse(source);
    const stmt = program.body[0]!;
    if (stmt.kind === "BinaryExpr" && stmt.left.kind === "ForExpr") {
      expect(stmt.left.body.kind).toBe("TupleExpr");
    } else {
      throw new Error("expected a BinaryExpr wrapping a ForExpr");
    }
  });

    test("`<>` after a for brace body still attaches outside the for", () => {
    const source = "for (Key->Value:X) { Key } <> array{0, 1}\n";
    const program = parse(source);
    const stmt = program.body[0]!;
    expect(stmt.kind).toBe("BinaryExpr");
    if (stmt.kind === "BinaryExpr") {
      expect(stmt.left.kind).toBe("ForExpr");
    }
  });
});

// A parametric class takes a type as a call argument, for example
// `parametric_class(?int)`. A named-argument shape starts the same
// way (`?Name := value`), so the parser must tell them apart by
// lookahead. Fixture: Bugs/FORT-1088027, DynamicallyTypedSubobjectInstantiation.

describe("a type expression used as a call argument", () => {
  test("a bare option type argument parses, not a named argument", () => {
    const source = "parametric_class(?unique_class)\n";
    const program = parse(source);
    const call = program.body[0]!;
    expect(call.kind).toBe("CallExpr");
    if (call.kind === "CallExpr") {
      expect(call.args.length).toBe(1);
      expect(call.args[0]!.name).toBeNull();
      expect(call.args[0]!.value.kind).toBe("UnaryExpr");
    }
  });

  test("a named argument still parses as a named argument", () => {
    const source = "F(?X := 3)\n";
    const program = parse(source);
    const call = program.body[0]!;
    expect(call.kind).toBe("CallExpr");
    if (call.kind === "CallExpr") {
      expect(call.args[0]!.name).toBe("X");
    }
  });

  test("an array-type argument parses as a call argument", () => {
    const source = "parametric_class([]unique_class)\n";
    const program = parse(source);
    const call = program.body[0]!;
    expect(call.kind).toBe("CallExpr");
    if (call.kind === "CallExpr") {
      expect(call.args[0]!.value.kind).toBe("TypeValueExpr");
    }
  });

  test("a map-type bracket-call argument parses", () => {
    const source = "F[[]int, array{}]\n";
    const program = parse(source);
    const call = program.body[0]!;
    expect(call.kind).toBe("CallExpr");
    if (call.kind === "CallExpr") {
      expect(call.args[0]!.value.kind).toBe("TypeValueExpr");
    }
  });
});

// An `if` condition's brace body, and an `else`'s brace body, may
// start on the line after the keyword. A one-line `if` body may
// also use a bare "." instead of "then". Fixture: DebugStackTrace.versetest.

describe("an if condition's brace body on the next line", () => {
  test("a then-brace body may start on the line after the condition", () => {
    const source = "F():void =\n    if (a > 0)\n    {\n        b\n    }\n";
    const program = parse(source);
    expect(program.body.length).toBe(1);
  });

  test("an else-brace body may start on the line after \"else\"", () => {
    const source = "F():void =\n    if (a > 0)\n    {\n        b\n    }\n    else\n    {\n        c\n    }\n";
    const program = parse(source);
    expect(program.body.length).toBe(1);
  });

  test("a multi-statement for-loop brace body separated by newlines parses", () => {
    const source = "F():void =\n    for (I := 1..10)\n    {\n        A := 1\n        B := 2\n    }\n";
    const program = parse(source);
    expect(program.body.length).toBe(1);
  });
});

describe("a one-line if body introduced by a bare \".\"", () => {
  test("\".\" after an if condition works like \"then\"", () => {
    const source = "if (a < b). c\n";
    const program = parse(source);
    const stmt = program.body[0]!;
    expect(stmt.kind).toBe("IfExpr");
    if (stmt.kind === "IfExpr") {
      expect(stmt.then.kind).toBe("Identifier");
    }
  });

  test("an else branch after a \".\"-bodied if still parses", () => {
    const source = "if (a < b). c else d\n";
    const program = parse(source);
    const stmt = program.body[0]!;
    expect(stmt.kind).toBe("IfExpr");
    if (stmt.kind === "IfExpr") {
      expect(stmt.else).not.toBeNull();
    }
  });
});

// A custom operator definition names itself with a quoted operator
// symbol, for example `prefix'-'(X:char)` or `operator'-'(A:char,
// B:char)`. Fixture: Bugs/2023-01-17-CharLiteralAsOperand.versetest.

describe("a custom operator definition", () => {
  test("a `prefix'op'(...)` definition parses as a named function", () => {
    const source = "prefix'-'(Operand:char):char=Operand\n";
    const program = parse(source);
    const def = program.body[0]!;
    expect(def.kind).toBe("FunctionDef");
    if (def.kind === "FunctionDef") {
      expect(def.name).toBe("prefix'-'");
    }
  });

  test("an `operator'op'(...)` definition parses as a named function", () => {
    const source = "operator'-'(Lhs:char, Rhs:char):char=Lhs\n";
    const program = parse(source);
    const def = program.body[0]!;
    expect(def.kind).toBe("FunctionDef");
    if (def.kind === "FunctionDef") {
      expect(def.name).toBe("operator'-'");
      expect(def.params.length).toBe(2);
    }
  });
});

// `for (...) do Body` introduces a one-line body, the way `then`
// introduces an `if` body. Fixture: Intrinsics/StringLength.versetest.

describe("a for loop's one-line body introduced by \"do\"", () => {
  test("`do` after a for header introduces the body", () => {
    const source = "F(N:int):[]int=for(I:=0..N-1) do I\n";
    const program = parse(source);
    const def = program.body[0]!;
    expect(def.kind).toBe("FunctionDef");
    if (def.kind === "FunctionDef" && def.body !== null) {
      expect(def.body.kind).toBe("ForExpr");
      if (def.body.kind === "ForExpr") {
        expect(def.body.body.kind).toBe("Identifier");
      }
    }
  });
});

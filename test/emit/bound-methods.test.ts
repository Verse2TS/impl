// Tests for bound method values.
//
// Verse treats a method access, such as `Obj.Method`, as a
// first-class function value when it appears where a value is
// expected. The runtime binds `Self` to the accessed object, so a
// caller can pass the method value along and invoke it later. See
// chapter 06 (functions) for first-class function semantics.

import { expect, test } from "bun:test";
import { transpileAndRun } from "./helpers.ts";

test("a class method value passed to a higher-order function keeps its Self binding", async () => {
  const source = `
class1 := class:
    Property1:int

interface1 := interface:
    F<public>(:class1):class1

Apply(F(:t):t, X:t where t:type):t = F(X)

class2 := class(interface1):
    F<override>(X:class1):class1 = X

assert:
    X := class2{}
    Apply(X.F, class1{Property1 := 19}).Property1 = 19
`;
  const result = await transpileAndRun(source);
  expect(result).toBeUndefined();
});

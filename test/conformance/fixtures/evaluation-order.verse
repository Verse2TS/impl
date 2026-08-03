# Reduced conformance fixture for evaluation order.
# Modeled on the intent of EvaluationOrder.versetest, without
# `CoroUtils` logging, which the transpiler does not model.
#
# Covers: definition-before-use, arithmetic, and if/else chains.

# TODO(M5): the original test logs call order through `CoroUtils`.
# That module is out of scope, so this fixture checks arithmetic
# results instead of a logged event order.

A : int = 2
B : int = A + 3
C : int = A * B

assert{A = 2}
assert{B = 5}
assert{C = 10}

Grade(Score:int):int =
    if (Score >= 90) then 4 else if (Score >= 80) then 3 else if (Score >= 70) then 2 else 1

assert{Grade(95) = 4}
assert{Grade(85) = 3}
assert{Grade(75) = 2}
assert{Grade(50) = 1}

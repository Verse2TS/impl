# Reduced conformance fixture, modeled on Cast.versetest.
# Copyright Epic Games, Inc. All Rights Reserved.
#
# Covers: dynamic casts between a base class and its subclasses,
# a cast to an unrelated class, and identity equality for a cast
# that succeeds.

c0 := class:
    ID : int = 0

c1 := class(c0):
    Level : int = 0

c2 := class(c1):
    Name : string = "x"

s := class:
    Tag : int = 0

assert{c0[c2{}]}
assert{c1[c2{}]}
assert{c0[c1{}]}
assert{c1[c1{}]}
assert{c0[c0{}]}
assert{not c1[c0{}]}
assert{not s[c0{}]}

assert{X := c2{}; c0[X] = X}
assert{X := c1{}; c0[X] = X}

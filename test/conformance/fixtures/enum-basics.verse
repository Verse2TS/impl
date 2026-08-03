# Reduced conformance fixture, modeled on Enum.versetest.
# Copyright Epic Games, Inc. All Rights Reserved.
#
# Covers: an enum definition, member reference, member equality
# used inside a function, and a function that takes and returns an
# enum value.

F := enum {a, b, c}

f0():F = { return(F.a) }

f1():F = { return(F.b) }

f2(f:F):F =
    if(f = F.a):
        return(F.b)
    else:
        if(f = F.b):
            return(F.c)
        else:
            return(F.a)

assert{f0() = F.a}
assert{f1() = F.b}
assert{f2(F.a) = F.b}
assert{f2(F.b) = F.c}
assert{f2(F.c) = F.a}

# Reduced conformance fixture, modeled on Array.versetest.
# Copyright Epic Games, Inc. All Rights Reserved.
#
# Covers: an array literal, indexing that succeeds, indexing that
# fails, and a `for` loop over an array.

# TODO(M5): Array.versetest builds arrays of class instances. Classes
# are out of scope until M5, so this fixture uses int arrays only.

IntArr : []int = array{10, 20, 30}

assert{IntArr[0] = 10}
assert{IntArr[2] = 30}
assert{not IntArr[9]}

Sum():int =
    var Total : int = 0
    for (Item : IntArr) { set Total += Item }
    return(Total)

assert{Sum() = 60}

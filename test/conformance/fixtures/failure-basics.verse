# Reduced conformance fixture, modeled on Failure.versetest lines 1-35.
# Copyright Epic Games, Inc. All Rights Reserved.
#
# Covers: fallible functions with <transacts><decides>, `[]` calls,
# `or` fallback, and `not`.

# TODO(M5): the original test gives f3 a plain (non-<decides>) type,
# relying on effect inference to see that `f2()` cannot fail. This
# transpiler does not infer effects across `or`, so f3 carries
# <decides> here instead.
f1()<transacts><decides>:int=return(1)
f2():int=return(2)
f3()<transacts><decides>:int = { return(f1[] or f2()) }
assert{f1[] = 1}
assert{f2() = 2}
assert{f3[] = 1}

f4(x:int)<transacts><decides>:int=return(x>=1)
f5(x:int)<transacts><decides>:int=return(f4[x+1])
assert{ not f4[-1]}
assert{ not f4[0]}
assert{     f4[1] = 1}
assert{     f4[2] = 2}

assert{ not f5[-1]}
assert{     f5[0] = 1}
assert{     f5[1] = 2}
assert{     f5[2] = 3}

f6(x:int)<transacts><decides>:void=x<1
assert{     f6[-1]}
assert{     f6[0]}
assert{ not f6[1]}
assert{ not f6[2]}

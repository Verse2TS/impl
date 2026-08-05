# Shows a <decides> function, `or` fallback, and option unwrap.

Half(X:int)<decides>:int = X / 2

TryHalf(X:int)<decides>:int = Half[X] or 0

O : ?int = option{TryHalf[9]}
if (Y := O?) then Y else -1

# Shows a recursive function: factorial of a small number.

Factorial(N:int):int =
    if (N <= 1) then 1 else N * Factorial(N - 1)

Factorial(6)

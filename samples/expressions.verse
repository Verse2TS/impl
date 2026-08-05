# Shows arithmetic, constants, and an if/else expression.

A : int = 2
B : int = A + 3
C : int = A * B

Grade(Score:int):int =
    if (Score >= 90) then 4 else if (Score >= 80) then 3 else 2

C + Grade(85)

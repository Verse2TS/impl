# Shows a struct, an enum, and a function that combines both.

point := struct:
    X : int = 0
    Y : int = 0

direction := enum { north, south, east, west }

Move(P:point, D:direction):point =
    if (D = direction.north) then point{X := P.X, Y := P.Y + 1} else if (D = direction.south) then point{X := P.X, Y := P.Y - 1} else if (D = direction.east) then point{X := P.X + 1, Y := P.Y} else point{X := P.X - 1, Y := P.Y}

Start := point{X := 0, Y := 0}
Moved := Move(Move(Start, direction.north), direction.east)
(Moved.X, Moved.Y)

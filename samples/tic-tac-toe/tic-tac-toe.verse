# A tic-tac-toe game. The `game` class holds all of the game rules.
# A browser page imports the transpiled TypeScript module, gets the
# `game` instance from `main()`, and calls the class methods. See
# `samples/README.md` for the browser build steps.

game := class:
    # The board cells, row by row. 0 = empty, 1 = X, 2 = O.
    var Board : []int = array{0, 0, 0, 0, 0, 0, 0, 0, 0}
    # The player who moves next. 1 = X, 2 = O.
    var Turn : int = 1
    # The game status. 0 = play continues, 1 = X wins, 2 = O wins, 3 = draw.
    var Status : int = 0
    # The eight lines that win the game: rows, columns, diagonals.
    Lines : [][]int = array{array{0, 1, 2}, array{3, 4, 5}, array{6, 7, 8}, array{0, 3, 6},
        array{1, 4, 7}, array{2, 5, 8}, array{0, 4, 8}, array{2, 4, 6}}

    # Gives the mark in cell `I`, or -1 for an index off the board.
    CellAt(I:int):int =
        if (V := Board[I]) { return(V) }
        return(-1)

    # Gives the mark that fills the line (A, B, C), or fails.
    LineWinner(A:int, B:int, C:int)<decides>:int =
        VA := Board[A]
        VA > 0
        VA = Board[B]
        VA = Board[C]
        VA

    # Computes the status from the board: a winner, a draw, or play.
    Evaluate():int =
        for (L : Lines):
            if (W := LineWinner[L[0], L[1], L[2]]):
                return(W)
        for (V : Board, V = 0):
            return(0)
        return(3)

    # Plays the mark of the player in turn into cell `I`. Gives the
    # new status, or -1 when the move is not legal.
    Move(I:int):int =
        if (Status <> 0) { return(-1) }
        if (V := Board[I], V = 0):
            if (set Board[I] = Turn) {}
            set Status = Evaluate()
            if (Status = 0) { set Turn = 3 - Turn }
            return(Status)
        return(-1)

    # Clears the board for a new game. Gives the new status.
    Reset():int =
        set Board = array{0, 0, 0, 0, 0, 0, 0, 0, 0}
        set Turn = 1
        set Status = 0
        return(Status)

    # Gives the text mark for a cell value.
    MarkOf(V:int):string =
        if (V = 1) { return("X") }
        if (V = 2) { return("O") }
        return(".")

    # Gives the board as three text lines.
    Render():string =
        var S : string = ""
        for (R := 0..2):
            for (C := 0..2):
                set S = "{S}{MarkOf(CellAt(3*R + C))} "
            set S = "{S}\n"
        return(S)

    # Gives one line of text that tells the state of the game.
    Describe():string =
        if (Status = 1) { return("X wins") }
        if (Status = 2) { return("O wins") }
        if (Status = 3) { return("draw") }
        return("{MarkOf(Turn)} to move")

# A self-test. Plays a short game where X wins the top row, and
# records the board after each move.
Demo():string =
    G := game{}
    var Log : string = "{G.Describe()}\n{G.Render()}"
    for (M : array{0, 3, 1, 4, 2}):
        G.Move(M)
        set Log = "{Log}\n{G.Describe()}\n{G.Render()}"
    return(Log)

# The first element shows the demo game, state by state. The second
# element is a fresh game for the browser page: `main()` returns
# this tuple.
(Demo(), game{})

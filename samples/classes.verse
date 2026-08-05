# Shows a class with fields, a method, and archetype instantiation.

account := class:
    Name : string
    var Balance : int = 0

    Deposit(Amount:int):int =
        set Balance += Amount
        return(Balance)

A := account{Name := "Alice", Balance := 100}
A.Deposit(50)

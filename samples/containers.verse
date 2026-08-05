# Shows an array, a `for` loop, and a tuple result.

IntArr : []int = array{10, 20, 30}

Sum():int =
    var Total : int = 0
    for (Item : IntArr) { set Total += Item }
    return(Total)

(Sum(), IntArr)

// The browser glue for the tic-tac-toe sample. This file holds no
// game rules. It imports the transpiled Verse module, gets the
// `game` instance from `main()`, and connects the DOM to the class
// methods. The transpiler writes `./tic-tac-toe.ts` from
// `tic-tac-toe.verse`; run `./showcase.sh` to build the page.

import { main } from "./tic-tac-toe.ts";

/** The shape of the Verse `game` class, as the emitter presents it. */
interface VerseGame {
  Board: bigint[];
  Turn: bigint;
  Status: bigint;
  Move(cell: bigint): bigint;
  Reset(): bigint;
}

/** The marks for the cell values 0, 1, and 2. */
const MARKS = ["", "X", "O"] as const;

/** The status messages for the `Status` values 0 through 3. */
const STATUS_TEXT = ["", "X wins!", "O wins!", "Draw."] as const;

// `main()` gives the tuple `(Demo(), game{})` as a runtime `VTuple`
// with an `items` array. Item 0 is the demo transcript. Item 1 is a
// fresh game instance for this page.
const game = (main() as { items: [string, VerseGame] }).items[1];

const boardEl = document.getElementById("board") as HTMLElement;
const statusEl = document.getElementById("status") as HTMLElement;
const resetEl = document.getElementById("reset") as HTMLButtonElement;

/** The nine cell buttons, in board order. */
const cells: HTMLButtonElement[] = [];
for (let i = 0; i < 9; i += 1) {
  const cell = document.createElement("button");
  cell.className = "cell";
  cell.type = "button";
  cell.addEventListener("click", () => {
    game.Move(BigInt(i));
    render();
  });
  boardEl.appendChild(cell);
  cells.push(cell);
}

resetEl.addEventListener("click", () => {
  game.Reset();
  render();
});

/** Draws the board, the turn, and the game status from the instance. */
function render(): void {
  const status = Number(game.Status);
  for (let i = 0; i < 9; i += 1) {
    const mark = MARKS[Number(game.Board[i])] ?? "";
    const cell = cells[i] as HTMLButtonElement;
    cell.textContent = mark;
    cell.disabled = status !== 0 || mark !== "";
  }
  statusEl.textContent =
    status === 0
      ? `${MARKS[Number(game.Turn)]} to move`
      : (STATUS_TEXT[status] ?? "");
}

render();

// Every game and tool, in menu order. Nothing here touches the DOM, so tests can load all of it.
import snake from "./games/snake.js";
import tetris from "./games/tetris.js";
import sudoku from "./games/sudoku.js";
import hanoi from "./games/hanoi.js";
import minesweeper from "./games/minesweeper.js";
import g2048 from "./games/2048.js";
import hangman from "./games/hangman.js";
import tictactoe from "./games/tictactoe.js";
import cmatrix from "./tools/cmatrix.js";
import cowsay from "./tools/cowsay.js";
import pipes from "./tools/pipes.js";
import lolcat from "./tools/lolcat.js";
import sl from "./tools/sl.js";
import bench from "./tools/bench.js";

// Adding a game is one import plus one entry here; menu numbers and counts follow.
// A Map, because a plain object would list the key "2048" first.
export const PROGRAMS = new Map([
  ["snake", snake],
  ["tetris", tetris],
  ["sudoku", sudoku],
  ["hanoi", hanoi],
  ["minesweeper", minesweeper],
  ["2048", g2048],
  ["hangman", hangman],
  ["tictactoe", tictactoe],
  ["cmatrix", cmatrix],
  ["cowsay", cowsay],
  ["pipes", pipes],
  ["lolcat", lolcat],
  ["sl", sl],
  ["bench", bench], // hidden: launches by name but is not listed
]);

const ofKind = (kind) => [...PROGRAMS.keys()].filter((id) => PROGRAMS.get(id).kind === kind);
export const GAME_IDS = ofKind(undefined);
export const TOOL_IDS = ofKind("tool");
export const NAMES = [...GAME_IDS, ...TOOL_IDS]; // menu number n is NAMES[n - 1]

const ALIASES = {
  "tower of hanoi": "hanoi", mines: "minesweeper",
  "tic-tac-toe": "tictactoe", "tic tac toe": "tictactoe", ttt: "tictactoe", xo: "tictactoe", noughts: "tictactoe",
  matrix: "cmatrix", cow: "cowsay", rainbow: "lolcat", train: "sl", steam: "sl", locomotive: "sl",
};

/** What you can type to launch a program: its id, its menu number or an alias. */
export const NAME_TO_ID = Object.assign(Object.create(null), ALIASES); // no prototype, so "constructor" is not a name
for (const id of PROGRAMS.keys()) NAME_TO_ID[id] = id;
NAMES.forEach((id, i) => { NAME_TO_ID[String(i + 1)] = id; });

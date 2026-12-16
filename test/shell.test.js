// Drives the real shell (main.js) in Node through a small stand-in for the DOM.
// shortcut: no layout, focus or event bubbling here; use a browser test when those matter.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { PROGRAMS, NAMES, GAME_IDS } from "../public/src/registry.js";

class El {
  constructor() {
    this.on = {};
    this.style = {};
    this.dataset = {};
    this.kids = [];
    this.text = this.value = "";
    const set = new Set();
    this.classList = {
      add: (c) => set.add(c),
      remove: (c) => set.delete(c),
      contains: (c) => set.has(c),
      toggle: (c, on = !set.has(c)) => (on ? set.add(c) : set.delete(c), on),
    };
  }
  get textContent() { return this.text + this.kids.map((k) => k.textContent).join("\n"); }
  set textContent(v) { this.kids = []; this.text = String(v); }
  set innerHTML(v) { this.textContent = v.replace(/<[^>]*>/g, ""); }
  append(...els) { this.kids.push(...els); }
  replaceChildren(...els) { this.text = ""; this.kids = els; }
  addEventListener(type, fn) { (this.on[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.on[type] = (this.on[type] || []).filter((f) => f !== fn); }
  fire(type, init = {}) {
    let stopped = false;
    const e = {
      type, target: this, preventDefault() {}, stopPropagation() {},
      stopImmediatePropagation() { stopped = true; }, ...init,
    };
    for (const fn of [...(this.on[type] || [])]) if (!stopped) fn(e);
  }
  setAttribute() {}
  focus() {}
  remove() {}
  closest() { return null; }
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 600, height: 400 }; }
}

let els = {};
const $ = (id) => (els[id] ||= new El());
const store = new Map();
const document = Object.assign(new El(), {
  getElementById: $,
  querySelector: () => $("main"),
  querySelectorAll: () => [],
  createElement: () => new El(),
  documentElement: Object.assign(new El(), { clientHeight: 800 }),
  hidden: false,
});
const location = { hash: "", hostname: "localhost", pathname: "/" };
Object.assign(globalThis, {
  document, location,
  window: new El(),
  visualViewport: Object.assign(new El(), { scale: 1, height: 800, offsetTop: 0 }),
  innerWidth: 600,
  innerHeight: 800,
  devicePixelRatio: 1,
  requestAnimationFrame: (fn) => setTimeout(() => fn(performance.now()), 0),
  matchMedia: () => ({ matches: false }),
  getSelection: () => ({ isCollapsed: true }),
  getComputedStyle: () => ({ fontSize: "10px", paddingLeft: "0", paddingRight: "0", paddingTop: "0", paddingBottom: "0" }),
  history: { replaceState: (_s, _t, url) => { location.hash = url.startsWith("#") ? url : ""; } },
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
});

// Each test gets a fresh page and shell; the query string makes Node load main.js again.
let page = 0;
async function boot(hash = "") {
  els = {};
  document.on = {};
  window.on = {};
  document.hidden = false;
  location.hash = hash;
  await import(`../public/src/main.js?page=${page++}`);
  document.fire("pointerdown"); // skips the boot lines
}

const key = (k, init = {}) => document.fire("keydown", { key: k, target: $("cmd"), ...init });
const log = () => $("terminal").textContent;
const status = () => $("status").textContent;
const screen = () => $("screen").textContent;
function run(cmd) {
  if (!/MENU|COMMANDS/.test(status()) && !/PAUSED/.test(status())) key("/"); // key games need the prompt opened first
  $("cmd").value = cmd;
  key("Enter");
}

beforeEach(() => boot());
afterEach(() => { if (!/MENU/.test(status())) run("quit"); }); // stops timers, so node can exit

test("boot survives a malformed link and reaches the menu", async () => {
  await boot("#%");
  assert.match(log(), /Choose a game/);
  location.hash = "#tetris";
  window.fire("hashchange");
  assert.match(status(), /ACTIVE: Tetris/);
});

test("every game and tool launches from the menu", () => {
  for (const [i, id] of NAMES.entries()) {
    run(String(i + 1));
    assert.ok(status().includes(`ACTIVE: ${PROGRAMS.get(id).name}`), id);
    assert.doesNotMatch(status(), /undefined|NaN/, id);
    if (GAME_IDS.includes(id)) assert.ok(screen().trim(), `${id} draws a board`); // cmatrix starts with an empty frame
    run("quit");
  }
});

test("names inherited from Object are not programs", () => {
  for (const name of ["constructor", "__proto__", "play constructor"]) {
    run(name);
    assert.match(status(), /MENU/);
  }
});

test("a command with trailing words is text for the program", () => {
  run("cowsay");
  run("quit your job");
  assert.match(status(), /ACTIVE: cowsay/);
  assert.match(screen(), /quit your job/);
});

test("numbers belong to programs that read typed text, names still launch", () => {
  run("hanoi");
  run("13");
  assert.match(status(), /ACTIVE: Tower of Hanoi/);
  run("2048");
  assert.match(status(), /ACTIVE: 2048/);
  run("3"); // a key game: the number still switches
  assert.match(status(), /ACTIVE: Sudoku/);
});

test("the click or tap that resumes a game does not play a move", () => {
  run("tictactoe");
  key("/");
  assert.match(status(), /PAUSED/);
  const at = { clientX: 5, clientY: 5, button: 0, isPrimary: true, pointerId: 1 };
  $("viewport").fire("pointerdown", at);
  $("viewport").fire("pointerup", at);
  assert.match(status(), /GAME .*TURN: X/);
  $("viewport").fire("pointerdown", at);
  $("viewport").fire("pointerup", at);
  assert.match(status(), /TURN: O/); // the next one does
});

test("a second finger does not disturb the first", () => {
  run("tictactoe");
  const one = { clientX: 5, clientY: 5, button: 0, isPrimary: true, pointerId: 1 };
  const two = { clientX: 90, clientY: 50, button: 0, isPrimary: false, pointerId: 2 };
  $("viewport").fire("pointerdown", one);
  $("viewport").fire("pointerdown", two);
  $("viewport").fire("pointerup", two);
  assert.match(status(), /TURN: X/);
  $("viewport").fire("pointerup", one);
  assert.match(status(), /TURN: O/);
});

test("a held Enter does not repeat", () => {
  run("tictactoe");
  key("Enter", { repeat: true });
  assert.match(status(), /TURN: X/);
  key("Enter");
  assert.match(status(), /TURN: O/);
});

test("hiding the tab pauses real-time games only", () => {
  document.hidden = true;
  run("sudoku");
  document.fire("visibilitychange");
  assert.doesNotMatch(status(), /PAUSED/);
  run("snake");
  document.fire("visibilitychange");
  assert.match(status(), /PAUSED/);
});

test("snake saves a new best as soon as it is scored", (t) => {
  t.mock.method(Math, "random", () => 0.4889); // first food lands straight ahead of the snake
  t.mock.timers.enable({ apis: ["setInterval"] });
  run("snake");
  t.mock.timers.tick(130 * 12);
  const score = Number(status().match(/SCORE: (\d+)/)[1]);
  assert.ok(score > 0, status());
  assert.equal(store.get("neonarc.snake.best"), String(score));
  run("quit");
});

test("tetris saves a new best as soon as a row clears", (t) => {
  t.mock.method(Math, "random", () => 0.999); // unshuffled bag: I, O, T, S
  run("tetris");
  const L = "ArrowLeft", R = "ArrowRight", U = "ArrowUp";
  const placements = [[L, L, L], [], [U, U, R, R, R], [U, R, R, R, R, R]]; // together they fill the bottom row
  for (const keys of placements) for (const k of [...keys, "Enter"]) key(k);
  assert.match(status(), /SCORE: 100 /);
  assert.equal(store.get("neonarc.tetris.best"), "100");
});

for (const [id, size] of [["sudoku", 9], ["minesweeper", 8], ["tictactoe", 3]]) {
  test(`${id}: a tap lands on the cell drawn under it`, () => {
    run(id);
    const game = PROGRAMS.get(id), seen = new Set();
    for (let r = 0; r < size; r++, key("ArrowDown"))
      for (let c = 0; c < size; c++, key("ArrowRight")) {
        const lines = screen().split("\n"), line = lines.findIndex((l) => l.includes("[")); // the cursor: [x]
        const col = lines[line].indexOf("["), cell = { ...game.cursorAt() };
        for (const d of [0, 1, 2]) assert.deepEqual(game.cellAt(line, col + d), cell);
        seen.add(`${cell.r},${cell.c}`);
      }
    assert.equal(seen.size, size * size);
  });
}

test("snake grows when it eats and dies at the wall", (t) => {
  t.mock.method(Math, "random", () => 0.4889); // first food lands straight ahead of the snake
  t.mock.timers.enable({ apis: ["setInterval"] });
  const length = () => screen().split("\n").filter((l) => l.startsWith("|")).join("").match(/[@o]/g).length;
  run("snake");
  assert.equal(length(), 3);
  while (/SCORE: 0 /.test(status()) && !/GAME OVER/.test(screen())) t.mock.timers.tick(130);
  assert.match(status(), /SCORE: 10 /);
  assert.equal(length(), 4);
  t.mock.timers.tick(130 * 30); // further than the board is wide
  assert.match(screen(), /GAME OVER/);
});

test("tic-tac-toe: turns alternate, a full board is a draw and the starter swaps", () => {
  run("tictactoe");
  for (const k of "15928736") key(k);
  key("5"); // taken: still X's turn
  assert.match(status(), /TURN: X/);
  key("4");
  assert.match(status(), /DRAW \| X 0 O 0/);
  run("restart");
  assert.match(status(), /TURN: O/);
});

const tapButton = (label) => $("touch").kids.find((b) => b.textContent === label).fire("click");

test("hanoi can be won with its on-screen buttons", () => {
  run("hanoi");
  for (const m of ["1→3", "1→2", "3→2", "1→3", "2→1", "2→3", "1→3"]) tapButton(m);
  assert.match(screen(), /SOLVED in 7 moves/);
});

test("minesweeper: flag mode turns taps into flags until switched off", () => {
  run("minesweeper");
  tapButton("flag mode");
  key("Enter");
  assert.match(status(), /FLAGS: 1\/10 \| TAP = FLAG/);
  key("Enter");
  assert.match(status(), /FLAGS: 0\/10/);
  tapButton("flag mode");
  key("Enter");
  assert.doesNotMatch(status(), /TAP = FLAG/);
  assert.notEqual(screen().match(/\[(.)\]/)[1], "."); // the cell is open now
});

test("tic-tac-toe brackets the winning line", () => {
  run("tictactoe");
  for (const k of "14253") key(k);
  assert.match(screen(), /^\[X\]\|\[X\]\|\[X\]\n/);
});

test("the app shrinks to the visible area while the on-screen keyboard is open", () => {
  visualViewport.height = globalThis.innerHeight = 400; // as iOS reports it
  visualViewport.fire("resize");
  assert.equal($("app").style.height, "400px");
  visualViewport.scale = 2; // pinch zoom is not a keyboard
  visualViewport.height = 300;
  visualViewport.fire("resize");
  assert.equal($("app").style.height, "400px");
  Object.assign(visualViewport, { scale: 1, height: 800 });
  globalThis.innerHeight = 800;
  visualViewport.fire("resize");
  assert.equal($("app").style.height, "");
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("bench is not listed, runs to a full table and stops when left", async () => {
  assert.doesNotMatch(log(), /bench/);
  run("bench");
  for (let i = 0; i < 200 && !/160x60/.test(screen()); i++) await sleep(50);
  for (const grid of ["idle", "34x20", "80x40", "160x60"]) assert.match(screen(), new RegExp(`^${grid} .*\\d$`, "m"));
  run("restart");
  await sleep(20);
  run("sudoku");
  const board = screen();
  await sleep(50);
  assert.equal(screen(), board); // the abandoned run no longer draws
});

test("on touch screens only typed programs open the keyboard", () => {
  document.fire("pointerdown", { pointerType: "touch" });
  let focused = 0;
  $("cmd").focus = () => { focused++; };
  for (const id of ["snake", "hanoi", "cmatrix"]) run(id);
  const before = focused; // opening the prompt with "/" focuses it on purpose
  run("sl");
  assert.equal(focused, before);
  run("hangman");
  assert.equal(focused, before + 1);
});

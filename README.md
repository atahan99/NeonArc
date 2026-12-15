# NeonArc

[![ci](https://github.com/atahan99/NeonArc/actions/workflows/ci.yml/badge.svg)](https://github.com/atahan99/NeonArc/actions/workflows/ci.yml)

A terminal-style arcade that runs in the browser: eight small games and five
retro Unix toys, driven by a command prompt. Everything on screen, including
the boards, is monospace text, with no canvas, framework or runtime
dependencies.

**[Play it at neonarc.cybrsmr.xyz](https://neonarc.cybrsmr.xyz)**, or jump
straight into a game: [/#tetris](https://neonarc.cybrsmr.xyz/#tetris),
[/#2048](https://neonarc.cybrsmr.xyz/#2048),
[/#minesweeper](https://neonarc.cybrsmr.xyz/#minesweeper).

![Typing tetris at the prompt, clearing a row, switching to the amber theme, then starting cmatrix](screenshots/neonarc.gif)

| Phosphor theme | Amber theme | Phone |
|---|---|---|
| ![Minesweeper in the green phosphor theme](screenshots/neonarc-minesweeper-phosphor.png) | ![2048 in the amber theme](screenshots/neonarc-2048-amber.png) | ![2048 on a phone, with touch controls](screenshots/neonarc-mobile.png) |

## Why it exists

I wanted to see how far plain DOM text could go as a game renderer. Each frame
is a string: the board is built as text, coloured cells are wrapped in
`<span>`s, and the result is written to one `<pre>`.

It goes further than these games need. On an M4 Max, a 34x20 board with every
character in its own coloured span redraws in 2.3 ms. The limit turned out to
be the number of spans, and 60 frames per second leaves room for about 6,000
of them on that machine. [Measured limits](#measured-limits) has the numbers.

## What's inside

| # | Name | Type | Notes |
|---|------|------|-------|
| 1 | Snake | real-time | 24x15 board, buffered turns, best score saved |
| 2 | Tetris | real-time | 7-bag, next-piece preview, lock delay, wall kicks, speeds up every 10 lines, best score saved |
| 3 | Sudoku | puzzle | one built-in puzzle, reshuffled each game, live duplicate highlighting |
| 4 | Tower of Hanoi | puzzle | 3 to 7 disks (`restart 5`), moves typed as `1 3` |
| 5 | Minesweeper | puzzle | 8x8, 10 mines, the first click always opens an area |
| 6 | 2048 | puzzle | best score saved |
| 7 | Hangman | word | 50 words, 6 misses |
| 8 | Tic-Tac-Toe | two-player | hot-seat, the starter alternates, running score |
| 9 | cmatrix | toy | falling code rain |
| 10 | cowsay | toy | type a line and the cow says it |
| 11 | pipes | toy | the pipes screensaver |
| 12 | lolcat | toy | animated rainbow text |
| 13 | sl | toy | a steam locomotive crosses the screen |

## Controls

Type a number, a name or a command at the `>` prompt.

```
help               list commands
list               games and tools with descriptions
tools              only the Unix toys
play <name>        launch by name, e.g. play tetris
restart [n]        restart the current game (Hanoi takes a disk count)
quit, menu, exit   back to the menu
theme [name]       neon, phosphor or amber (or click the theme button)
clear              clear the terminal log
about              about NeonArc
```

Names have aliases (`mines`, `ttt`, `matrix`, `cow`, `train` and a few more),
menu entries are clickable, Up/Down walk the command history and Tab completes.

In Snake, Tetris, Sudoku, Minesweeper, 2048 and Tic-Tac-Toe the keyboard plays
the game. Press `/` or Esc to type a command, then Enter to run it or Esc to go
back. The game pauses while you type, and Snake and Tetris pause when you leave
the tab. A letter the game doesn't use (the `q` of `quit`, the `r` of
`restart`) opens the prompt by itself. Hangman, Hanoi, cowsay and lolcat are
played by typing, so their prompt is always open.

| Game | Keyboard | Touch |
|---|---|---|
| Snake, 2048 | arrows or WASD | swipe |
| Tetris | Left/Right or A/D moves, Up/W/Space rotates, Down/S soft-drops, Enter hard-drops | swipe to move or soft-drop, tap to rotate, buttons for rotate and drop |
| Sudoku | arrows or WASD move the cursor, 1-9 fills, 0 or Backspace clears | tap a cell, then the digit pad |
| Minesweeper | arrows or WASD move the cursor, Enter/Space reveals, F flags | tap reveals, long-press flags, or turn on flag mode |
| Tic-Tac-Toe | arrows or WASD and Enter/Space, or 1-9 | tap a square |
| Hanoi | type `1 3` | a button for each move |

The mouse can click cells too.

## How it works

```
public/               everything that is deployed
  index.html          markup only
  style.css           theme tokens and palette classes
  _headers            security headers for the hosted site
  og.png              link preview image
  src/main.js         the shell: commands, input modes, status bar, splitter, themes, boot
  src/registry.js     the list of games and toys, in menu order
  src/term.js         output: log lines, the board, fit-to-viewport, storage, timers
  src/touch.js        swipes, taps and long-presses turned into key presses
  src/theme-init.js   applies the saved theme before the first paint
  src/games/*.js      one module per game
  src/tools/*.js      one module per toy, plus bench
test/                 see Testing
wrangler.jsonc        Cloudflare Workers config
```

Every game module exports its pure rules (slide and merge, rotation and
collision, flood fill, conflict checks) for the tests, and a default object
the shell drives:

```js
export default {
  name, description,
  kind,                 // "tool" for the Unix toys, "hidden" for bench
  start(), restart(arg),
  stop(),               // only when a timer must be cleared
  handleKey(event),     // optional: the game owns the keyboard
  handleCommand(text),  // optional: the game is played by typing
  touch,                // optional: { swipe, tap, hold, keys } mapping touches to keys
  cellAt(line, col),    // optional: text position -> board cell, for tap-to-move
  cursorAt(),           // optional: current cursor cell
  statusText()          // optional: live status bar text
};
```

To add a game, write one module, then import it and add one line in
`registry.js`. Menu numbers and counts follow from that list.

### Decisions

- Text instead of canvas. Text scales with the font, and the renderer is only
  string building. The cost is that the whole board is rebuilt each frame.
- Touches become keys. A game declares a `touch` map, and the shell turns
  swipes, taps and long-presses into the key events the game already handles.
- Input modes are explicit. An earlier version guessed whether a key was a
  move or the start of a command, and got it wrong: pressing `s` then `l` in
  Snake looked like the `sl` command. Now a game owns the keys until you press
  `/`.
- Themes swap CSS variables behind classes like `.hi` and `.warn`. Nothing
  uses inline styles in the markup, which lets the Content-Security-Policy ban
  them.
- Animated games and toys share one timer wrapper, `gameTimer()`. The shell
  stops it when you leave, and it skips ticks while the game is paused.
- There is no build step. Module file names carry no hash, which is safe
  because Cloudflare serves them with `max-age=0, must-revalidate`. A longer
  `max-age` would need hashed names.

### What turned out to be hard

Most of the trouble was on phones.

- The board font is sized so the text grid fills the panel. That needs the
  real width of a character, so the page measures ten zeros at 100px once.
  The size is recalculated only when the grid grows or the window changes.
- iOS enlarges text it considers small. It overrode the fitted size, so boards
  overflowed and taps would have landed on the wrong cell.
- iOS also zooms into any input under 16px, and it shrinks `innerHeight` when
  the keyboard opens. The app now compares `visualViewport` with the page
  height to notice the keyboard and keep the board above it.
- Some phone keyboards send `Unidentified` in place of the key. Text that
  arrives without a usable key event opens the prompt.

### Measured limits

`bench` is a hidden program (type it, or open `/#bench`) that redraws a board
on every frame. It is a worst case: every character is its own coloured,
glowing span, and all of them change.

| Board | Spans | Chromium: time per redraw | fps | Safari: time per redraw | fps |
| --- | --- | --- | --- | --- | --- |
| 34x20, the largest used here | 680 | 2.3 ms | 120 (display maximum) | 5 ms | 60 (display maximum) |
| 80x40 | 3,200 | 8.5 ms | 92 | 16 ms | 52 |
| 160x60 | 9,600 | 25.7 ms | 32 | 48 ms | 13 |

Times are medians of the main-thread work for one frame: building the string,
parsing, style, layout and paint. Each cell is the middle of three runs on an
Apple M4 Max. Chromium is Brave 159 at 1280x723 on a 120 Hz display. Safari is
the iOS 27 simulator on the same Mac, so it compares browser engines and not
phones. No real phone has been measured yet.

- Spans cost time, characters barely do. The 160x60 board takes about 1 ms
  with one span per row instead of one per character. In Chromium each span
  costs roughly 2.7 microseconds.
- The glow is nearly free: removing it saved about 4% at 160x60.
- With the CPU slowed 6x in the developer tools, the 34x20 board still ran at
  55 frames per second. The fastest program here, pipes, redraws 14 times a
  second.

## Testing

```bash
npm test
```

The tests run on Node's built-in runner and need Node 22 or newer, with nothing
to install.

- `games.test.js` checks the pure rules of each game.
- `registry.test.js` checks that every module has the shape described above.
- `shell.test.js` runs the real shell against a small stand-in for the DOM. It
  launches every program and covers commands, input modes, touch, pausing and
  saved scores.

The stand-in has no layout, focus or CSS, so those are checked by hand in a
browser and in the iOS simulator.

## Accessibility

- The board is hidden from screen readers, because it would be read out again
  on every redraw. They get the log and a polite live region with score and
  status changes. This has not been tested with a real screen reader.
- Text meets the WCAG AA contrast ratio of 4.5:1 in all three themes. The
  fading tails in cmatrix and the darkest blues in lolcat are decoration and
  do not.
- Sudoku clues are bold and duplicates are underlined, and the winning
  Tic-Tac-Toe line is bracketed, so none of them rely on colour.
- With reduced motion turned on, the CRT flicker stops and the animated toys
  hold still.
- Everything in the menu works from the keyboard, and the panel divider moves
  with the arrow keys. On touch screens, buttons and menu entries are at least
  44px. Board cells are smaller.

## Browser support

Safari 16.2, Chrome 111 and Firefox 113 or newer. The limit is `color-mix()`
in the stylesheet. It has been run in Chromium 159 and in Safari on iOS 18.4
and 27 (simulator). Firefox and Android have not been tested.

## Run it locally

ES modules don't load from `file://`, so serve the `public/` folder:

```bash
git clone https://github.com/atahan99/NeonArc.git
cd NeonArc
python3 -m http.server -d public 8000
```

Then open http://localhost:8000. `npm run dev` uses `wrangler dev` instead,
which also applies the production security headers. It needs Node 22.19 or
newer.

## Deploying

The site is static assets on Cloudflare Workers, configured in
[`wrangler.jsonc`](wrangler.jsonc). CI runs the tests on pull requests and on
pushes to `main`. A push to `main` also deploys once the repo has the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets and the variable
`DEPLOY_ENABLED=true`. `npm run deploy` does it by hand.

## Security and privacy

- There is no backend, and the page sets no cookies. Best scores (Snake,
  Tetris, 2048) and the theme are kept in `localStorage` under `neonarc.*`.
- Log output uses `textContent`. Board text is escaped by `esc()`, directly or
  through the `span()` helper, so typed text can't inject HTML.
- The hosted site sends a Content-Security-Policy with no `'unsafe-inline'` for
  scripts or styles, and the other headers in
  [`public/_headers`](public/_headers).
- On `neonarc.cybrsmr.xyz` the page loads Cloudflare Web Analytics, which is
  cookieless and counts page views. A local copy loads nothing from other
  sites.

## Known limitations

- On a phone, Hangman, cowsay and lolcat need the on-screen keyboard.
- Screen-reader users can't play the games that use a cursor on the board.
- Every Sudoku comes from the same puzzle, so they all share its difficulty.
- With a phone held sideways, the taller boards have small text.

## License

[MIT](LICENSE) © atahan99

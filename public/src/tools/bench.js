// Hidden (type bench, or open /#bench): how big a board can the renderer redraw every frame?
// Worst case on purpose: every character is its own coloured, glowing span and all of them change.
import { print, setScreen, resetFit, span } from "../term.js";

const GRIDS = [[34, 20], [80, 40], [160, 60]]; // 34x20 is cmatrix and pipes, the largest boards here
const WARMUP = 10, FRAMES = 120, MAX_MS = 5000;
const COLORS = ["hi", "alt", "soft", "fg", "warn", "bad", "orange", "lime", "blue"];

/** The value a share p of the samples stays under. */
export const percentile = (samples, p) => [...samples].sort((a, b) => a - b)[Math.min(samples.length - 1, Math.floor(samples.length * p))];

// Characters change every frame, colours stay put, so the screen shimmers but does not flash.
function frame(cols, rows, n) {
  let out = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) out += span(String.fromCharCode(33 + ((r * 7 + c * 3 + n) % 94)), COLORS[(r + c) % COLORS.length]);
    out += "\n";
  }
  return out;
}

let run = null; // the current run; stop() replaces it, which ends the old loop

/** Calls draw(n) once per frame. Resolves to ms between frames and main-thread ms per frame. */
function measure(me, draw) {
  return new Promise((resolve) => {
    const gaps = [], costs = [], began = performance.now();
    let n = 0, last = 0, start = 0;
    // a message sent from inside a frame arrives once its style, layout and paint work is done
    me.port.onmessage = () => {
      if (run !== me) return;
      if (n > WARMUP) costs.push(performance.now() - start);
      if (n < WARMUP + FRAMES && performance.now() - began < MAX_MS) requestAnimationFrame(tick);
      else resolve({ gaps, costs });
    };
    function tick(now) {
      if (run !== me) return;
      if (n > WARMUP) gaps.push(now - last);
      last = now;
      start = performance.now();
      draw(n++);
      me.send();
    }
    requestAnimationFrame(tick);
  });
}

const row = (grid, spans, ms, p95, fps) => grid.padEnd(8) + spans.padStart(6) + ms.padStart(8) + p95.padStart(8) + fps.padStart(6) + "\n";
const fps = (gaps) => String(Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b, 0)));

async function begin() {
  stop();
  const { port1, port2 } = new MessageChannel();
  const me = run = { port: port1, send: () => port2.postMessage(0), close: () => port1.close() };
  setScreen("Measuring...\n");
  let table = row("grid", "spans", "ms", "p95 ms", "fps");
  table += row("idle", "0", "-", "-", fps((await measure(me, () => {})).gaps)); // the display's own rate
  for (const [cols, rows] of GRIDS) {
    resetFit();
    const { gaps, costs } = await measure(me, (n) => setScreen(frame(cols, rows, n)));
    table += row(`${cols}x${rows}`, String(cols * rows), percentile(costs, 0.5).toFixed(1), percentile(costs, 0.95).toFixed(1), fps(gaps));
  }
  stop();
  resetFit();
  setScreen(table + `\n${innerWidth}x${innerHeight} at ${devicePixelRatio}x\n`);
  print("Done. ms is the main-thread time for one full redraw; a 60 Hz screen allows 16.7.", "warn");
}

function stop() {
  if (run) run.close();
  run = null;
}

export default {
  name: "bench",
  description: "Times the text renderer.",
  kind: "hidden",
  start() {
    print("BENCH // redraws three grids as fast as the screen allows. Takes about ten seconds.", "hi");
    print("Keep this tab in front. restart = measure again | quit", "dim");
    begin();
  },
  restart: begin,
  stop,
};

// Every module has the shape the shell relies on (see "How it works" in the README).
import { test } from "node:test";
import assert from "node:assert/strict";

import { PROGRAMS, NAMES, NAME_TO_ID } from "../public/src/registry.js";

const TYPES = {
  name: "string", description: "string", kind: "string", start: "function", restart: "function", stop: "function",
  handleKey: "function", handleCommand: "function", touch: "object", cellAt: "function", cursorAt: "function", statusText: "function",
};

for (const [id, p] of PROGRAMS) {
  test(`${id}: follows the module contract`, () => {
    for (const key of ["name", "description", "start", "restart"]) assert.ok(p[key], `needs ${key}`);
    for (const key of Object.keys(p)) assert.equal(typeof p[key], TYPES[key], key); // also catches misspelt names
    if ("kind" in p) assert.ok(["tool", "hidden"].includes(p.kind));
    if (p.touch) assert.ok(p.handleKey || p.handleCommand, "buttons arrive as keys, or as commands in typed games");
    if (p.touch?.swipe || p.touch?.hold || p.touch?.tap !== undefined) assert.ok(p.handleKey, "gestures arrive as keys");
    if (p.cellAt) assert.ok(p.cursorAt && p.touch, "tap-to-move walks the cursor to the tapped cell");
  });
}

test("every id, menu number and alias launches a program that exists", () => {
  NAMES.forEach((id, i) => {
    assert.equal(NAME_TO_ID[id], id);
    assert.equal(NAME_TO_ID[i + 1], id);
  });
  for (const [name, id] of Object.entries(NAME_TO_ID)) assert.ok(PROGRAMS.has(id), name);
});

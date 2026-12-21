// NUM-103: open Oakstead / home wood, kite stamina glitch, kite on raft, state-overlap sweep.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const src = (p) => readFileSync(p, "utf8");
const dir = mkdtempSync(join(tmpdir(), "num103-"));
async function load(p, name) {
  writeFileSync(join(dir, name + ".mjs"), ts.transpileModule(src(p), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, name + ".mjs")).href);
}
const glide = await load("src/game/world3d/glideRules.ts", "glide");
const stam = await load("src/game/stamina.ts", "stam");

test("Oakstead town edge no longer turns the hero back", () => {
  const s = src("src/game/world3d/townEdge.ts");
  assert.match(s, /export const TOWN_EDGE_BLOCKER_ON = false;/);
  const fn = s.slice(s.indexOf("export function watchTownEdge"));
  const off = fn.indexOf("if (!TOWN_EDGE_BLOCKER_ON)");
  const set = fn.indexOf("live.townBack = { t: 0");
  assert.ok(off > 0 && off < set, "the off switch runs before any turn-back is started");
  assert.match(fn.slice(off, set), /live\.townBack = null;[\s\S]*return;/);
});

test("home wood ring no longer traps the hero inside or pushes him out", () => {
  const s = src("src/game/world3d/forestPocket.tsx");
  const step = s.slice(s.indexOf("export function stepForest"));
  assert.ok(!/live\.x = FOREST\.x \+ ux \* \(FOREST\.r - 0\.7\)/.test(step), "inside ring clamp removed");
  assert.ok(!/live\.x = FOREST\.x \+ ux \* \(FOREST\.r \+ 6\.2\)/.test(step), "outside band push removed");
  // Scenery stays.
  assert.match(s, /<Trees list=\{WALL_TREES\} \/>/);
  assert.match(s, /<Log \/>/);
});

const free = { raft: -1, mounted: false, wildRide: -1, swim: false, climbing: null, ledge: null, carry: null, hurtT: 0, knock: null, winded: false, stamina: 1 };

test("kite cannot open while winded or with no stamina", () => {
  assert.equal(glide.kiteBlocked(free), false);
  assert.equal(glide.kiteBlocked({ ...free, winded: true, stamina: 0.4 }), true, "winded blocks even with some stamina back");
  assert.equal(glide.kiteBlocked({ ...free, stamina: 0 }), true);
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /winded: Boolean\(heroStam\.winded\)/);
  assert.match(wc, /!kiteOff &&/);
});

test("stamina hitting 0 closes the kite in the same frame", () => {
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  const i = wc.indexOf('live.hint = "Out of stamina!";');
  assert.ok(i > 0);
  const before = wc.slice(i - 260, i);
  assert.match(before, /live\.gliding = false;/);
  assert.match(before, /kiteSpent\.current = true;/);
});

test("stamina does not refill while gliding", () => {
  assert.equal(glide.staminaHoldsWhileGliding(true, false), true);
  assert.equal(glide.staminaHoldsWhileGliding(true, true), false);
  assert.equal(glide.staminaHoldsWhileGliding(false, false), false);
  const sp = src("src/game/world3d/staminaPlay.tsx");
  assert.match(sp, /staminaHoldsWhileGliding\(Boolean\(live\.gliding\), Boolean\(live\.henGlide\)\)\) heroStam\.rest = 0;/);
  // Simulate: rest held at 0 each gliding frame, drain each frame -> never refills.
  const s = stam.freshStamina(1);
  s.cur = 0.3;
  for (let f = 0; f < 120; f++) {
    s.rest = 0;
    stam.stepStamina(s, 1 / 60, false, true);
    stam.spend(s, glide.kiteStaminaCost(1 / 60, false));
  }
  assert.ok(s.cur < 0.3, "stamina went down, not up");
});

test("boarding / riding a raft closes and blocks the kite", () => {
  assert.equal(glide.kiteBlocked({ ...free, raft: 0 }), true);
  assert.equal(glide.kiteBlocked({ ...free, raft: 3 }), true);
  const rp = src("src/game/world3d/raftPlay.ts");
  assert.match(rp, /function packKite\(\) \{\s*live\.gliding = false;/);
  const board = rp.slice(rp.indexOf("function board(i: number)"));
  assert.match(board.slice(0, 120), /packKite\(\);/);
  assert.equal((rp.match(/live\.raft = WW_RAFT_IDX;\s*packKite\(\);/g) || []).length, 2, "whitewater boarding packs the kite");
  assert.ok((rp.match(/if \(live\.gliding\) packKite\(\);/g) || []).length >= 2, "riding keeps the kite packed");
});

test("kite cancels on horse, water, chicken, climb and damage overlap", () => {
  assert.equal(glide.kiteBlocked({ ...free, mounted: true }), true);
  assert.equal(glide.kiteBlocked({ ...free, wildRide: 0 }), true);
  assert.equal(glide.kiteBlocked({ ...free, swim: true }), true);
  assert.equal(glide.kiteBlocked({ ...free, carry: "cucco" }), true);
  assert.equal(glide.kiteBlocked({ ...free, climbing: "wall:1" }), true);
  assert.equal(glide.kiteBlocked({ ...free, ledge: {} }), true);
  assert.equal(glide.kiteBlocked({ ...free, hurtT: 0.2 }), true);
  assert.equal(glide.kiteBlocked({ ...free, knock: { vx: 1, vz: 0, t: 0.2 } }), true);
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  // A held chicken keeps its own flap-glide.
  assert.match(wc, /const kiteOff =\s*!henCarry &&\s*kiteBlocked\(/);
});

test("a hit knocks the hero off the raft", () => {
  const rp = src("src/game/world3d/raftPlay.ts");
  assert.match(rp, /if \(live\.raft >= 0 && \(live\.knock \|\| \(live\.hurtT \?\? 0\) > 0\)\) \{\s*live\.raft = -1;/);
});

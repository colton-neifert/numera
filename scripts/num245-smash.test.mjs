// NUM-245: bombs are gone. Cracked / weak things break with 3 weapon hits or one spear-flurry strike,
// and the old bomb buttons (keyboard B, gamepad LB) hold the shield.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "num245-smash-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const built = new Set();
function build(file) {
  file = resolve(file);
  if (!existsSync(file)) file += ".ts";
  const name = basename(file, ".ts") + ".mjs";
  if (built.has(name)) return "./" + name;
  built.add(name);
  let js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/from\s+["']([^"']+)["']/g, (whole, spec) => {
    if (spec === "three") return 'from "' + pathToFileURL(join(root, "node_modules/three/build/three.module.js")).href + '"';
    if (spec.startsWith("three/")) return 'from "' + pathToFileURL(join(root, "node_modules", spec)).href + '"';
    if (spec.startsWith(".")) return 'from "' + build(resolve(dirname(file), spec)) + '"';
    return whole;
  });
  writeFileSync(join(dir, name), js);
  return "./" + name;
}
const load = (name) => import(pathToFileURL(join(dir, build(join(root, "src/game", name)))).href);
const S = await load("world3d/smash.ts");
const { live } = await load("world3d/live.ts");
const F = await load("world3d/spearFlurry.ts");
const P = await load("padMap.ts");
const src = (n) => readFileSync(join(root, n), "utf8");

let t = 0;
function frame() { t += 1 / 60; live.playT = t; }
function swingStart(flurry = false) {
  live.swingSeq = (live.swingSeq ?? 0) + 1;
  live.holding = "sword";
  F.spearFlurry.phase = flurry ? "flurry" : "idle";
  live.slash = { x: 1.5, z: 0, r: 2.25 };
  frame();
}
function swingEnd() { live.slash = null; frame(); frame(); }
function setup() {
  S.resetSmash();
  F.resetSpearFlurry(F.spearFlurry);
  live.x = 0; live.z = 0; live.slash = null; live.holding = "sword";
  frame();
}

test("three normal weapon hits break a cracked target; one swing counts once", () => {
  setup();
  assert.equal(S.smashHit("wall", 1.6, 0).broke, false);
  swingStart();
  const a = S.smashHit("wall", 1.6, 0);
  assert.equal(a.hit, true);
  assert.equal(a.hits, 1);
  frame(); frame();
  assert.equal(S.smashHit("wall", 1.6, 0).hit, false, "same swing is not counted twice");
  swingEnd();
  swingStart();
  assert.equal(S.smashHit("wall", 1.6, 0).broke, false);
  swingEnd();
  swingStart();
  assert.equal(S.smashHit("wall", 1.6, 0).broke, true, "third hit breaks it");
});

test("one spear-flurry strike breaks a cracked target", () => {
  setup();
  swingStart(true);
  assert.equal(S.smashHit("rock", 1.6, 0).broke, true);
});

test("hits far away from the target do not count", () => {
  setup();
  swingStart(true);
  assert.equal(S.smashHit("far", 30, 30).broke, false);
});

test("gamepad LB (old bomb button) holds the shield; no bomb actions", () => {
  const sample = (buttons = {}) => {
    const pressed = [];
    for (const [k, v] of Object.entries(buttons)) pressed[P.PAD[k]] = v;
    return { connected: true, buttons: pressed, axes: [0, 0, 0, 0] };
  };
  const holds = P.freshHolds();
  const down = P.mapPadFrame(sample(), sample({ LB: true }), "field", 0, holds, false);
  assert.ok(down.actions.some((a) => a.type === "shieldBtn" && a.held === true));
  assert.ok(!down.actions.some((a) => a.type === "bombLb"));
  const up = P.mapPadFrame(sample({ LB: true }), sample(), "field", 16, holds, false);
  assert.ok(up.actions.some((a) => a.type === "shieldBtn" && a.held === false));
});

test("keyboard B holds the shield and bombs are never granted", () => {
  const input = src("src/game/input.ts");
  assert.match(input, /isHeld\("KeyB"\)/);
  const fresh = src("src/game/freshStart.ts");
  assert.match(fresh, /"hasBombs"/);
  assert.match(fresh, /o\.hasShield = true/);
  const store = src("src/game/store.ts");
  assert.match(store, /grantBombs: \(\) => \{\}/);
});

test("bomb puzzles use the smash trigger", () => {
  for (const f of ["secrets.tsx", "secretCave.tsx", "nooks.tsx", "landmarks.tsx", "canyonWall.tsx", "crackedWalls.tsx", "bombRocks.tsx", "years.tsx", "finds.tsx"]) {
    assert.match(src("src/game/world3d/" + f), /smashHit\(|smashRocksTick/, f + " uses smash");
  }
});

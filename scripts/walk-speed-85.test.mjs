// NUM-85 WALK_SLOWER (Kal t1453u: "Make it a little slower ... ur walking"): the hero's on-foot walk is a little
// slower (4.6 -> 3.8 m/s), the run / sprint pace is unchanged, and the walk-cycle cadence still follows ground speed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SPRINT_SPEED_MUL } from "../src/game/stamina.ts";

const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
const num = (re, label) => {
  const m = wc.match(re);
  assert.ok(m, "missing " + label);
  return Number(m[1]);
};

const OLD_WALK = 4.6;

test("NUM-85 + NUM-132: on-foot walk is slower than 4.6 (NUM-132 slowed it again), sneaking and mounts unchanged", () => {
  const walk = num(/const HERO_WALK_CAP = ([\d.]+);/, "HERO_WALK_CAP");
  const cut = 1 - walk / OLD_WALK;
  assert.ok(cut >= 0.15, "walk cut " + (cut * 100).toFixed(1) + "%");
  assert.match(wc, /const walkCap = sneaking \? 2\.6 : live\.mounted \? 4\.6 : HERO_WALK_CAP;/);
});

test("NUM-85 + NUM-132: run is slower than 10.0 (NUM-132) and still clearly faster than the walk", () => {
  const run = num(/: ([\d.]+) \* runScale\(live\.blade, live\.holding\)\)/, "run cap");
  const walk = num(/const HERO_WALK_CAP = ([\d.]+);/, "HERO_WALK_CAP");
  assert.ok(run <= 10.0 && run >= 7.5, "run cap " + run);
  assert.ok(run > walk * 2, "full-stick run is still well over twice the walk");
  assert.ok(run * SPRINT_SPEED_MUL > run, "sprint is faster than the run");
  assert.match(wc, /if \(stickPush < 0\.45\) speedMag = walkCap \* \(\(stickPush - 0\.1\) \/ 0\.35\);/);
  assert.match(wc, /else speedMag = walkCap \+ \(runCap - walkCap\) \* Math\.min\(1, \(stickPush - 0\.45\) \/ 0\.55\);/);
});

test("NUM-85: hero stride cadence and footsteps follow ground speed, so the slower walk keeps its feet planted", () => {
  assert.match(actors, /Math\.max\(4\.2, 3\.0 \+ mover \* 1\.45\) \* surfCad/);
});

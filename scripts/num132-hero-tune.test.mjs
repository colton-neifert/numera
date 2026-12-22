// NUM-132 (Kal, Dec 22): "The character shouldn't be too fast. But he should climb faster and do higher jumps.
// And use less stamina for all of it."
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SPRINT_SECONDS_PER_WHEEL } from "../src/game/stamina.ts";
import * as C from "../src/game/world3d/cliffClimb.ts";
import { KITE_STAMINA_PER_S } from "../src/game/world3d/glideRules.ts";
import { P2_TUNE } from "../src/game/world3d/splitCoopRules.ts";

const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const num = (src, re, label) => {
  const m = src.match(re);
  assert.ok(m, "missing " + label);
  return Number(m[1]);
};

test("NUM-132: ground walk and run are modestly slower (about 15-20%)", () => {
  const walk = num(wc, /const HERO_WALK_CAP = ([\d.]+);/, "walk");
  const run = num(wc, /: ([\d.]+) \* runScale\(live\.blade, live\.holding\)\)/, "run");
  const walkCut = 1 - walk / 3.8;
  const runCut = 1 - run / 10.0;
  assert.ok(walkCut >= 0.15 && walkCut <= 0.2, "walk cut " + walkCut);
  assert.ok(runCut >= 0.15 && runCut <= 0.2, "run cut " + runCut);
  assert.equal(P2_TUNE.walkCap, walk);
  assert.equal(P2_TUNE.walk, run);
});

test("NUM-132: jumps are noticeably higher (about 20%)", () => {
  const jump = num(wc, /const JUMP = ([\d.]+);/, "JUMP");
  const hRatio = (jump / 11.3) ** 2; // height ~ v^2
  assert.ok(hRatio >= 1.15 && hRatio <= 1.3, "jump height ratio " + hRatio);
  assert.equal(P2_TUNE.jump, jump);
});

test("NUM-132: climbing is noticeably faster", () => {
  assert.ok(C.CLIFF_UP >= 0.85 * 1.3, "cliff up " + C.CLIFF_UP);
  assert.ok(C.CLIFF_SIDE >= 0.95 * 1.3, "cliff side " + C.CLIFF_SIDE);
  const walls = readFileSync("src/game/world3d/walls.tsx", "utf8");
  assert.ok(num(walls, /live\.climbV = throttle \* ([\d.]+);/, "wall climb") > 3.05);
  assert.ok(num(wc, /live\.climbV = throttle \* ([\d.]+);/, "ladder climb") > 3.55);
});

test("NUM-132: stamina lasts longer for sprinting, climbing, climb leaps and the kite", () => {
  assert.ok(SPRINT_SECONDS_PER_WHEEL >= 6.5 * 1.25, "sprint " + SPRINT_SECONDS_PER_WHEEL);
  // per second of climbing straight up, even at the faster climb speed
  const oldPerS = 0.85 * 0.028 + 0.006;
  const newPerS = C.CLIFF_UP * C.DRAIN_PER_M + C.DRAIN_HANG;
  assert.ok(newPerS < oldPerS * 0.9, "climb drain/s " + newPerS + " vs " + oldPerS);
  assert.ok(C.LEAP_COST <= 0.3 * 0.8, "leap " + C.LEAP_COST);
  assert.ok(KITE_STAMINA_PER_S <= (1 / 14) * 0.8, "kite " + KITE_STAMINA_PER_S);
});

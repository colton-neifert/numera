// Run 546 SPLIT_POLISH (NUM-45): Player 2 sword hits, Player 2 swimming, Player 2 camera vs walls / terrain, and
// Player 1's projected screen point kept inside the left (or top) pane while split screen is on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("Run 546: wiring — P2 slash in FoeBody, P2 strike path, water + camera clamp in coopBuddy, 1-player lock projection kept", () => {
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /if \(splitCoop\.p2Slash && p2SlashHits\(splitCoop\.p2Slash, spot\.id, pos\.current\.x, pos\.current\.z, bodyR, live\.playT, splitCoop\.p2FoeHitT\)\)/);
  assert.match(wc, /const splash = gearSplash \|\| p2Strike !== null;/);
  assert.match(wc, /if \(!p2Strike\) rumble\("swordHit"\);/);
  // 1-player projection exactly as before when split screen is off
  assert.match(wc, /if \(splitCoop\.on\) \{[\s\S]{0,260}projectP1Split\(p\.x, p\.y, window\.innerWidth, window\.innerHeight, splitCoop\.layout\)[\s\S]{0,140}\} else \{\s*lockScreen\.x = \(p\.x \* 0\.5 \+ 0\.5\) \* window\.innerWidth;\s*lockScreen\.y = \(-p\.y \* 0\.5 \+ 0\.5\) \* window\.innerHeight;/);
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.match(cb, /stepP2\(prev, inp, splitCoop\.cam2\.yaw, dt, ground, collide, P2_TUNE, water\)/);
  assert.match(cb, /cam2Keep\(next, pose, blocked, ground\)/);
  assert.match(cb, /cam2Clamp\(next, pose, splitCoop\.cam2Keep, ground\)/);
  assert.match(cb, /splitCoop\.p2Slash = frozen \|\| !hasMelee \? null : p2SlashAt\(next, splitCoop\.p2Slash\)/);
  assert.match(src("src/game/world3d/compendium/CompendiumFoes.tsx"), /const ev2 = hitFoeFrom\(f, \{ x: p2\.x, z: p2\.z/);
  assert.match(src("src/game/world3d/island/regionFoes.tsx"), /if \(!hit && splitCoop\.p2Slash && p2SlashHits\(splitCoop\.p2Slash, `hopper-\$\{i\}`/);
  const sc = src("src/game/world3d/splitCoop.ts");
  assert.match(sc, /p2Slash: null as P2Slash \| null,/);
  assert.match(sc, /splitCoop\.p2Slash = null;/);
});

const probe = String.raw`globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
import assert from "node:assert/strict";
const R = await import("./src/game/world3d/splitCoopRules.ts");
const S = await import("./src/game/world3d/splitCoop.ts");
const NO = R.NO_INPUT;
const flat = () => 0;
const open = () => null;
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// ---------- P2 sword
assert.equal(S.splitCoop.p2Slash, null, "no slash in 1-player");
let s = R.freshP2(0, 0, 0, 0); // facing +z
assert.equal(R.p2SlashAt(s, null), null, "no swing, no slash");
s = R.stepP2(s, { ...NO, swing: true }, 0, 0.016, flat, open);
assert.equal(s.swings, 1);
assert.equal(R.p2SlashAt(s, null), null, "wind-up does not cut yet");
// advance into the cutting window
let slash = null;
let frames = 0;
while (s.swingT > 0 && frames < 60) {
  s = R.stepP2(s, { ...NO, swing: true }, 0, 0.016, flat, open);
  slash = R.p2SlashAt(s, slash) ?? slash;
  frames++;
  if (slash) break;
}
assert.ok(slash, "slash appears mid-swing");
assert.ok(slash.z > 1 && near(slash.x, 0, 1e-6), "in front of P2 (+z)");
const lastHit = {};
assert.equal(R.p2SlashHits(slash, "foeA", 0, 1.8, 0.4, 10, lastHit), true, "foe in front is hit");
assert.equal(R.p2SlashHits(slash, "foeA", 0, 1.8, 0.4, 10.02, lastHit), false, "once per swing per foe");
assert.equal(R.p2SlashHits(slash, "foeB", 0, -2.5, 0.4, 10, lastHit), false, "foe behind is not hit");
assert.equal(R.p2SlashHits(slash, "foeC", 4, 4, 0.4, 10, lastHit), false, "far foe is not hit");
assert.equal(R.p2SlashHits(null, "foeA", 0, 1.8, 0.4, 20, lastHit), false, "no slash, no hit");
// same swing keeps its hit list; a new swing starts fresh but the cooldown still holds
const sameSwing = R.p2SlashAt({ ...s }, slash);
assert.deepEqual(sameSwing.hit, ["foeA"]);
const next = R.p2SlashAt({ ...s, swings: 2 }, slash);
assert.deepEqual(next.hit, []);
assert.equal(R.p2SlashHits(next, "foeA", 0, 1.8, 0.4, 10.1, lastHit), false, "P2 per-foe cooldown");
assert.equal(R.p2SlashHits(next, "foeA", 0, 1.8, 0.4, 10 + R.P2_SLASH.cooldown + 0.01, lastHit), true, "after cooldown, a new swing hits again");
// knockback straight away from P2
const kb = R.awayFrom({ x: 0, z: 0 }, 3, 4, 0);
assert.ok(near(kb.nx, 0.6) && near(kb.nz, 0.8));
const kb0 = R.awayFrom({ x: 0, z: 0 }, 0, 0, Math.PI / 2);
assert.ok(near(kb0.nx, 1) && near(kb0.nz, 0, 1e-9), "on top: along P2's facing");

// compendium foes: a second hero's hit uses the same rules, knocks the foe away from Player 2
const B = await import("./src/game/world3d/compendium/foeBrain.ts");
const D = await import("./src/game/world3d/compendium/foeDefs.ts");
const spId = Object.keys(D.SPECIES).find((k) => D.SPECIES[k].ai === "brute") ?? Object.keys(D.SPECIES).find((k) => D.SPECIES[k].ai !== "flyer" && D.SPECIES[k].ai !== "charger" && D.SPECIES[k].ai !== "biter");
const cfoe = B.makeFoe("t1", spId, 0, 2, 0);
cfoe.x = 0; cfoe.z = 2; cfoe.st = "idle"; cfoe.hitCool = 0;
const hp0 = cfoe.hp;
const hero2 = { x: 0, z: 0, y: 0, shieldBlocks: false, slash: { x: 0, z: 1.3, r: 1.5 / 0.6 }, shot: false, power: 0 };
const ev = B.hitFoeFrom(cfoe, hero2, null);
assert.ok(ev.some((e) => e.k === "struck"), "struck " + spId + " " + JSON.stringify(ev));
if (ev.some((e) => e.k === "struck" && !e.glance)) {
  assert.ok(cfoe.hp < hp0, "damaged");
  if (cfoe.st === "hit") assert.ok(cfoe.z >= 2, "knocked away from Player 2 (or held)");
}
assert.deepEqual(B.hitFoeFrom(cfoe, hero2, null), [], "hit cooldown: no double hit");
const farFoe = B.makeFoe("t2", spId, 0, 9, 0); farFoe.x = 0; farFoe.z = 9;
assert.deepEqual(B.hitFoeFrom(farFoe, hero2, null), [], "out of reach");

// ---------- P2 swimming
assert.equal(R.p2SwimFloor(null, -3), null);
assert.equal(R.p2SwimFloor(0, -3), -R.P2_SWIM_SINK);
assert.equal(R.p2SwimFloor(0, -0.5), null, "too shallow to swim");
const bed = () => -4; // deep lake bed
const lake = () => ({ swimY: -1, wade: false }); // surface 0, feet 1 m under
let w = R.freshP2(0, -4, 0, 0); // walked in, standing on the bed
for (let i = 0; i < 120; i++) w = R.stepP2(w, NO, 0, 1 / 60, bed, open, R.P2_TUNE, lake);
assert.ok(w.swim, "deep water: swimming");
assert.ok(near(w.y, -1, 0.02), "floats at the surface (not the bed): " + w.y);
// no jump while swimming, stays at the surface
const jw = R.stepP2(w, { ...NO, jump: true }, 0, 1 / 60, bed, open, R.P2_TUNE, lake);
assert.equal(jw.jumps, w.jumps);
assert.ok(near(jw.y, -1, 0.02));
// falling in from above is caught at the surface
let f = R.freshP2(0, 3, 0, 0);
f.grounded = false;
for (let i = 0; i < 120; i++) f = R.stepP2(f, NO, 0, 1 / 60, bed, open, R.P2_TUNE, lake);
assert.ok(f.swim && near(f.y, -1, 0.02), "fall caught at the surface");
// swimming is slower than walking
let sw = { ...w };
for (let i = 0; i < 120; i++) sw = R.stepP2(sw, { ...NO, moveY: 1 }, 0, 1 / 60, bed, open, R.P2_TUNE, lake);
let wk = R.freshP2(0, 0, 0, 0);
for (let i = 0; i < 120; i++) wk = R.stepP2(wk, { ...NO, moveY: 1 }, 0, 1 / 60, flat, open);
assert.ok(sw.speed < wk.speed * 0.5 && sw.speed > 0.5, "swim speed " + sw.speed + " vs walk " + wk.speed);
// wading slows, not swimming
let wd = R.freshP2(0, 0, 0, 0);
for (let i = 0; i < 120; i++) wd = R.stepP2(wd, { ...NO, moveY: 1 }, 0, 1 / 60, flat, open, R.P2_TUNE, () => ({ swimY: null, wade: true }));
assert.ok(wd.wade && !wd.swim && wd.speed < wk.speed * 0.8 && wd.speed > wk.speed * 0.6);
// out of the water: back to walking on the ground
let out = R.stepP2(w, NO, 0, 1 / 60, () => -0.5, open, R.P2_TUNE, () => ({ swimY: null, wade: false }));
for (let i = 0; i < 60; i++) out = R.stepP2(out, NO, 0, 1 / 60, () => -0.5, open, R.P2_TUNE, () => ({ swimY: null, wade: false }));
assert.ok(!out.swim && near(out.y, -0.5, 0.02));
// no water fn: unchanged old behaviour
assert.equal(R.stepP2(R.freshP2(0, 0, 0), NO, 0, 0.016, flat, open).swim, false);

// ---------- P2 camera vs walls / terrain
const p = { x: 0, y: 0, z: 0 };
const cam = { x: 0, z: -7 };
assert.equal(R.cam2Keep(p, cam, () => false, flat), 1, "open field: full distance");
const wall = (x, z) => z < -3; // a wall 3 m behind P2
const kw = R.cam2Keep(p, cam, wall, flat);
assert.ok(kw < 3 / 7 && kw >= R.CAM2_COLLIDE.minKeep, "pulled in front of the wall: " + kw);
const spot = R.cam2Clamp(p, { x: 0, y: 3, z: -7 }, kw, flat);
assert.ok(!wall(spot.x, spot.z), "camera ends up on P2's side of the wall");
const cliff = (x, z) => (z < -4 ? 5 : 0); // a 5 m cliff face behind
const kc = R.cam2Keep(p, cam, () => false, cliff);
assert.ok(kc < 4 / 7, "cliff face pulls the camera in: " + kc);
assert.ok(R.cam2Clamp(p, { x: 0, y: 3, z: -7 }, kc, cliff).z > -4, "camera stays in front of the cliff");
// ground clamp: a hill under the camera lifts it
const hill = (x, z) => (z < -5 ? 4 : 0);
const hs = R.cam2Clamp(p, { x: 0, y: 2, z: -7 }, 1, hill);
assert.ok(hs.y >= 4 + R.CAM2_COLLIDE.groundGap - 1e-9, "above the ground under the lens");
// easing: in fast, out slow
const inK = R.easeKeep(1, 0.3, 0.05);
const outK = R.easeKeep(0.3, 1, 0.05);
assert.ok(1 - inK > outK - 0.3, "pull-in faster than let-out");

// ---------- P1 projection into the left / top pane
// side by side 1280x720: centre of P1's view maps to the centre of the left half
let q = R.projectP1Split(0, 0, 1280, 720, "side");
assert.ok(near(q.x, 320) && near(q.y, 360) && q.inside);
// full-aspect NDC x = 0.5 is twice as far out in the half-width pane (same vertical FOV): x = 1 -> right edge of pane
q = R.projectP1Split(0.5, 0, 1280, 720, "side");
assert.ok(near(q.x, 640 - 8) && !q.inside, "clamped inside the left pane: " + q.x);
q = R.projectP1Split(0.25, 0, 1280, 720, "side");
assert.ok(near(q.x, 480) && q.inside, "quarter maps to 3/4 of the left pane: " + q.x);
for (const nx of [-3, -1, -0.4, 0, 0.3, 0.9, 1, 4]) {
  for (const ny of [-2, -1, 0, 1, 2]) {
    const r = R.projectP1Split(nx, ny, 1280, 720, "side");
    assert.ok(r.x >= 8 && r.x <= 640 - 8 && r.y >= 8 && r.y <= 720 - 8, "never across the divider");
  }
}
// stacked (portrait 800x1200): P1 is the top half, x squeezes by half, y maps into 0..600
q = R.projectP1Split(0.5, 0, 800, 1200, "stack");
assert.ok(near(q.x, 500) && near(q.y, 300) && q.inside, JSON.stringify(q));
q = R.projectP1Split(0, -1, 800, 1200, "stack");
assert.ok(q.y <= 600 - 8, "never below the divider");
console.log("SPLIT546_OK");
`;

test("Run 546: P2 sword hit + cooldown, P2 swim buoyancy, P2 camera wall/terrain clamp, P1 split projection", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  assert.match(raw, /SPLIT546_OK/);
});

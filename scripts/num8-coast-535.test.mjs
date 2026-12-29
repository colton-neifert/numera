// NUM-8 COAST (Run 535): the island sea is real water (the hero's floor used to be held at 0 out past the beach, so he
// walked on an invisible floor ~2 m over the sea), one coastal sailing raft off the south beach with an outer sea ring,
// and four valley landmarks. Island on (?island=1) in the probe; off in node by default.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const FI = await import("./src/game/world3d/field.ts");
const I = await import("./src/game/world3d/island/islandShape.ts");
const R = await import("./src/game/world3d/raftSail.ts");
const E = await import("./src/game/world3d/worldEdgeRules.ts");
const V = await import("./src/game/world3d/island/valleyMarkRules.ts");
const H = FI.fieldHeight;
const out = { draft: R.RAFT_DRAFT, on: I.ISLAND_ON, sea: I.SEA_Y, edge: I.SEA_EDGE_Q };
// 1) south beach: shoreline, seabed under the sea past it, swim surface
const south = [];
for (const x of [-300, -40, 200]) {
  let shore = null; for (let z = -1450; z > -1900; z -= 0.5) if (H(x, z) < I.SEA_Y) { shore = z; break; }
  const s = { x, shore };
  s.bed = [10, 25, 45].map((d) => +(H(x, shore - d) - I.SEA_Y).toFixed(2));
  s.swim = [FI.seaSwimY(x, shore - 25), FI.seaSwimY(x, shore - 45), FI.seaSwimY(x, shore - 40)];
  s.wade = FI.seaSwimY(x, shore + 1.5);
  s.inSea = [FI.inIslandSea(x, shore - 10), FI.inIslandSea(x, shore + 30)];
  s.drops = true; let prev = H(x, shore + 20); for (let z = shore + 20; z > shore - 50; z -= 1) { const h = H(x, z); if (h > prev + 0.05) s.drops = false; prev = h; }
  south.push(s);
}
out.south = south;
out.mirror = { bed: H(-3050, -250) - I.SEA_Y, swim: FI.seaSwimY(-3050, -250) };
out.heart = [FI.seaSwimY(0, -100), FI.inIslandSea(0, -100)];
// 2) coastal raft
const fleet = R.makeRafts();
out.fleet = fleet.map((r) => r.id);
const sea = fleet.find((r) => r.id === "raft-sea-south");
out.raft = { x: sea.x, z: sea.z, yaw: sea.yaw, q: I.coastQ(sea.x, sea.z), floats: R.hullFloats(R.raftWater, sea.x, sea.z, sea.yaw), depth: I.SEA_Y - H(sea.x, sea.z) };
const s = { ...sea };
let maxQ = 0, bad = 0, pushed = false, maxSd = -1e9;
const check = () => { for (const p of R.hullPoints(s.x, s.z, s.yaw)) { const w = R.raftWater(p.x, p.z); if (!w || w.edge || w.depth < R.RAFT_DRAFT) bad++; } };
for (let i = 0; i < 30 * 40; i++) { if (i % 12 === 0) { s.fanCd = 0; R.fanGust(s); } R.stepRaftPhysics(s, 1 / 30, R.raftWater); maxQ = Math.max(maxQ, I.coastQ(s.x, s.z)); maxSd = Math.max(maxSd, E.edgeSD(s.x, s.z)); check(); if (s.vz > 0.3) pushed = true; }
out.out = { maxQ, maxSd, bad, pushed, vz: s.vz, pos: [s.x, s.z] };
// turn east and sail along the coast
let f = 0; while (s.yaw > -Math.PI / 2 && f < 900) { R.stepRaftPhysics(s, 1 / 30, R.raftWater, 1, 0); f++; }
let along = 0;
for (let i = 0; i < 30 * 40; i++) { if (i % 12 === 0) { s.fanCd = 0; R.fanGust(s); } along += R.stepRaftPhysics(s, 1 / 30, R.raftWater).moved; maxQ = Math.max(maxQ, I.coastQ(s.x, s.z)); maxSd = Math.max(maxSd, E.edgeSD(s.x, s.z)); check(); }
const hop = R.hopDir(s, R.raftWater);
const hopQ = I.coastQ(s.x + hop.x * 3.2, s.z + hop.z * 3.2);
out.along = { x: s.x, along, maxQ, maxSd, bad, hopQ, hopSd: E.edgeSD(s.x + hop.x * 3.2, s.z + hop.z * 3.2) };
// sailing home: the shallows stop it near the shore
{ const b = { ...sea }; b.yaw = Math.PI; let bumped = false;
  for (let i = 0; i < 30 * 40; i++) { if (i % 12 === 0) { b.fanCd = 0; R.fanGust(b); } bumped ||= R.stepRaftPhysics(b, 1 / 30, R.raftWater).bumped; }
  let minHull = Infinity; for (const p of R.hullPoints(b.x, b.z, b.yaw)) minHull = Math.min(minHull, I.SEA_Y - H(p.x, p.z));
  out.home = { bumped, depth: I.SEA_Y - H(b.x, b.z), z: b.z, moved: b.z - sea.z, speed: Math.hypot(b.vx, b.vz), minHull }; }
out.lakeRafts = fleet.filter((r) => r.lake !== "sea").map((r) => ({ id: r.id, floats: R.hullFloats(R.raftWater, r.x, r.z, r.yaw) }));
// 3) islandStep: swim stop at the ring, return allowed, heartland untouched
const g = (x, z) => H(x, z);
let ringZ = -1600; while (I.coastQ(0, ringZ - 0.25) <= I.SEA_EDGE_Q) ringZ -= 0.25;
out.step = {
  ringZ,
  inside: I.islandStep(0, ringZ + 20, 0, ringZ + 19.7, g, false),
  outward: I.islandStep(0, ringZ - 0.2, 0, ringZ - 0.6, g, false),
  outwardAir: I.islandStep(0, ringZ - 0.2, 0, ringZ - 0.6, g, true),
  back: I.islandStep(0, ringZ - 1.5, 0, ringZ - 1.1, g, false),
  far: I.islandStep(0, -1700, 0, -1760, g, false),
  core: I.islandStep(0, -100, 0, -100.3, () => 999, false),
  ...(() => { let wz = -1700; while (E.edgeSD(0, wz - 1) <= E.EDGE_WALL_M) wz -= 1; return { wallZ: wz, wallOut: I.islandStep(0, wz - 0.2, 0, wz - 0.8, g, false), wallOutAir: I.islandStep(0, wz - 0.2, 0, wz - 0.8, g, true), wallBack: I.islandStep(0, wz - 2, 0, wz - 1, g, false), rimRaft: R.seaWater(0, wz - 20) }; })(),
  deep: g(0, ringZ + 20) < I.SEA_Y - 1.05,
};
// 4) landmarks
const seg = (x, z, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); return Math.hypot(x - (ax + vx * t), z - (az + vz * t)); };
out.marks = V.VALLEY_MARKS.map((m) => {
  const h = H(m.x, m.z); let lo = h, hi = h;
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; for (const rr of [m.r * 0.5, m.r]) { const y = H(m.x + Math.cos(a) * rr, m.z + Math.sin(a) * rr); lo = Math.min(lo, y); hi = Math.max(hi, y); } }
  return { id: m.id, h, rise: hi - lo, q: I.coastQ(m.x, m.z), core: I.coreKeep(m.x, m.z), trader: seg(m.x, m.z, -20, -800, -40, -1280) };
});
out.solids = V.valleySolids().map((so) => { const c = V.collideValleyMarks(so.x, so.z); const out0 = c ? Math.hypot(c.x - so.x, c.z - so.z) : 0;
  return { mark: so.mark, pushed: !!c, out: out0, need: so.r + V.HERO_R - 1e-6 }; });
// the arch opening and the ring's gap stay walkable
{ const arch = V.markById("arch"); const t = V.toWorld(arch, 0, 0); out.archOpen = V.collideValleyMarks(t.x, t.z);
  const ring = V.markById("ring"); const gap = V.toWorld(ring, 0, V.RING_R); out.ringGap = V.collideValleyMarks(gap.x, gap.z);
  const stash = V.stashSpot(); out.stash = { free: V.collideValleyMarks(stash.x, stash.z), d: Math.hypot(stash.x - ring.x, stash.z - ring.z), h: H(stash.x, stash.z) }; }
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const R = JSON.parse(raw.trim().split("\n").pop());

test("Run 535: the island is on in the probe and the sea sits at SEA_Y", () => {
  assert.equal(R.on, true);
  assert.equal(R.sea, -2.2);
});

test("Run 535: past the south beach shoreline the seabed drops under the sea, so there is real water to swim", () => {
  for (const s of R.south) {
    assert.ok(s.shore != null, "shoreline found at x " + s.x);
    assert.ok(s.bed[1] < -0.8, "x " + s.x + ": 25 m past the shore the bed is " + s.bed[1] + " under the sea");
    assert.ok(s.bed[2] < s.bed[1], "x " + s.x + ": the bed keeps getting deeper");
    assert.ok(s.bed[1] < 0, "x " + s.x + ": 25 m past the shore is under water (wading)");
    assert.equal(s.swim[2], -2.2, "x " + s.x + ": swims at sea level 40 m out");
    assert.equal(s.swim[1], -2.2, "x " + s.x + ": swims at sea level 45 m out");
    assert.equal(s.wade, null, "x " + s.x + ": at the water line he wades, not swims");
    assert.deepEqual(s.inSea, [true, false], "x " + s.x + ": sea floor only where the ground is under the sea");
    assert.ok(s.drops, "x " + s.x + ": smooth walk-out slope from the beach into the sea");
  }
});

test("Run 535: Mirrormere's bowl is swimmable water; the heartland is untouched", () => {
  assert.ok(R.mirror.bed < -1.1, "Mirrormere bed under the sea plane");
  assert.equal(R.mirror.swim, -2.2);
  assert.deepEqual(R.heart, [null, false]);
});

test("Run 535: one coastal raft off the south beach, afloat, bow out to sea", () => {
  assert.deepEqual(R.fleet, ["raft-bluemere", "raft-northmere", "raft-willowmere", "raft-sea-south"]);
  assert.equal(R.raft.yaw, 0, "bow toward -z (south, out to sea)");
  assert.ok(R.raft.floats);
  assert.ok(R.raft.depth >= 0.45, "deep enough under the hull");
  assert.ok(R.raft.depth < 1.6, "still wadeable from the beach");
  assert.ok(R.raft.q > 0.99, "past the shoreline");
  for (const l of R.lakeRafts) assert.ok(l.floats, l.id + " still afloat");
});

test("Run 535 / NUM-163: the coastal raft may sail past the old sea ring but never over the world-edge rim", () => {
  assert.ok(R.out.maxQ > R.edge + 0.01, "sailed past the old ring, max q " + R.out.maxQ);
  assert.ok(R.out.maxSd <= -1.5 + 0.01, "never past the rim, max sd " + R.out.maxSd);
  assert.equal(R.out.bad, 0, "hull always in floatable water");
  // NUM-163: the old ring no longer pushes; the rim is far out to sea.
  assert.ok(R.along.along > 80, "sailed " + R.along.along + " m along the coast");
  assert.ok(R.along.maxSd <= -1.5 + 0.01, "along the coast, never past the rim");
  assert.equal(R.along.bad, 0);
  assert.ok(R.along.hopSd <= -1.5 + 0.01, "hop off never lands past the rim");
  assert.ok(R.home.moved > 2 && R.home.moved < 25, "sailing home moves toward the beach then stops (" + R.home.moved.toFixed(1) + " m)");
  assert.equal(R.home.speed, 0, "stopped in the shallows");
  assert.ok(R.home.minHull < R.draft + 0.15, "a hull point is in the shallows");
});

test("Run 535 / NUM-163: swimming out passes the old sea ring; the wall 30 ft past the world rim stops him, heading back is allowed", () => {
  assert.ok(R.step.deep, "start is in deep water");
  assert.equal(R.step.inside, null);
  assert.equal(R.step.outward, null, "stepping out past the old ring is open now");
  assert.equal(R.step.outwardAir, null);
  assert.ok(R.step.wallOut, "stepping out past the wall is refused");
  assert.ok(R.step.wallOutAir);
  assert.equal(R.step.wallBack, null, "heading back from past the wall is allowed");
  assert.equal(R.step.rimRaft?.edge, true, "raft water past the rim is an edge");
  assert.equal(R.step.back, null, "heading home from past the ring is allowed");
  assert.equal(R.step.far, null, "far out at sea is open now");
  assert.equal(R.step.core, null);
});

test("Run 535: four valley landmarks on gentle ground above the water, clear of the beach trader route", () => {
  assert.deepEqual(R.marks.map((m) => m.id), ["arch", "ring", "cairn", "camp"]);
  for (const m of R.marks) {
    assert.ok(m.h > R.sea + 3, m.id + " height " + m.h);
    if (m.id === "cairn") assert.ok(m.rise <= 0.7, m.id + " rise " + m.rise);
    assert.ok(m.rise <= 1.2, m.id + " rise " + m.rise);
    assert.ok(m.q < 0.86, m.id + " inland of the beach");
    assert.ok(m.trader >= 15, m.id + " is " + m.trader.toFixed(1) + " m off the trader line");
  }
});

test("Run 535: landmark solids push the hero out; the arch opening, ring gap and purse spot stay walkable", () => {
  assert.ok(R.solids.length >= 12);
  for (const s of R.solids) {
    assert.ok(s.pushed, s.mark);
    assert.ok(s.out >= s.need, s.mark + " pushed " + s.out + " of " + s.need);
  }
  assert.equal(R.archOpen, null);
  assert.equal(R.ringGap, null);
  assert.equal(R.stash.free, null);
});

test("Run 535: wiring - sea floor under the hero, sea swimming, landmark art and collision", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /inIslandSea\(live\.x, live\.z\)\) ground = terrain \+ sink/);
  assert.match(wc, /bigLakeSwimY\(live\.x, live\.z\) \?\? seaSwimY\(live\.x, live\.z\)/);
  assert.match(wc, /collideValleyMarks\(x, z\)/);
  assert.match(read("src/game/world3d/island/islandArt.tsx"), /<ValleyMarks \/>/);
  assert.match(read("src/game/world3d/raftPlay.ts"), /raftWater/);
  assert.match(read("src/game/world3d/island/valleyMarks.tsx"), /payOnce\(RING_STASH\.key/);
});

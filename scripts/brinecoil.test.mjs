// Brief 20 phase 10: Brinecoil's lake + fight rules (pure).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "brine-"));
const load = async (f, n) => {
  writeFileSync(join(dir, n), ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, n)).href);
};
const b = await load("src/game/world3d/brinecoilRules.ts", "b.mjs");
const d = await load("src/game/world3d/dungeonLayout.ts", "d.mjs");

test("the lake fits inside the Reed Crypt's last room", () => {
  assert.equal(d.dungeonRoomCount("marsh") - 1, b.BRINE_ROOM);
  assert.equal(d.roomZ(b.BRINE_ROOM) + 23, b.LAKE.z);
  const front = d.splitZ(b.BRINE_ROOM - 1), back = d.splitZ(b.BRINE_ROOM);
  assert.ok(b.LAKE.z + b.LAKE_HOLE < front - 6, "a dry shore in front of the lake by the door");
  assert.ok(b.LAKE.z - b.LAKE_HOLE > back + 2, "lake clear of the back wall");
  assert.ok(b.LAKE_HOLE < 26, "inside the atrium's side posts");
});

test("five platforms, four pillars: none overlap, all inside the lake, swim gaps are short", () => {
  assert.equal(b.PLATFORMS.length, 5);
  assert.equal(b.PILLARS.length, 4);
  for (const p of b.PLATFORMS) assert.ok(b.distLake(p.x, p.z) + b.PLAT_R < b.LAKE.r - 1);
  for (const p of b.PILLARS) {
    assert.ok(b.distLake(p.x, p.z) + b.PILLAR_R < b.LAKE.r);
    for (const q of b.PLATFORMS) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > b.PILLAR_R + b.PLAT_R + 1.5, "a pillar never crowds a platform");
  }
  // from the north shore to the north platform, and from it to the middle one: a short swim
  const north = b.PLATFORMS[1];
  assert.ok(north.z > b.LAKE.z);
  assert.ok(b.LAKE.z + b.LAKE.r - (north.z + b.PLAT_R) < 4.5);
  assert.ok(north.z - b.PLAT_R - (b.LAKE.z + b.PLAT_R) < 4.5);
});

test("floor: platforms one step out of the water, the lake is swimmable, the shore is dry", () => {
  const [mid] = b.PLATFORMS;
  assert.equal(b.lakeFloor(mid.x, mid.z), b.PLAT_TOP);
  assert.ok(b.PLAT_TOP - b.LAKE_BED < 0.85, "climbable from the water");
  assert.equal(b.lakeFloor(b.LAKE.x + 4.9, b.LAKE.z), b.LAKE_BED);
  assert.equal(b.lakeFloor(b.LAKE.x, b.LAKE.z + b.LAKE.r + 1), null);
  assert.ok(b.inLakeWater(b.LAKE.x + 4.9, b.LAKE.z));
  assert.ok(!b.inLakeWater(mid.x, mid.z));
  assert.ok(!b.inLakeWater(mid.x + b.PLAT_R + 0.1, mid.z), "the edge of a platform isn't deep water");
});

test("rise spots are open water, away from the platforms and pillars", () => {
  for (const s of [...b.RISE_SPOTS, b.HOME]) {
    assert.ok(b.inLakeWater(s.x, s.z), `${s.x},${s.z}`);
    assert.ok(!b.onPillar(s.x, s.z, b.NECK_R + 0.3));
    assert.equal(b.platformAt(s.x, s.z, b.NECK_R), -1);
  }
});

test("dive and rise: it bursts beside your platform, never in its middle; standing in the middle is safe", () => {
  for (const p of b.PLATFORMS) {
    const edge = { x: p.x + 2.0, z: p.z, y: b.PLAT_TOP };
    const s = b.burstSpot(edge);
    assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > b.PLAT_R, "in the water");
    assert.ok(b.burstHits(s, edge), "standing at that edge gets hit");
    const mid = { x: p.x, z: p.z, y: b.PLAT_TOP };
    assert.ok(!b.burstHits(b.burstSpot(mid), mid), "the middle of the platform is safe");
  }
  const swimmer = { x: b.LAKE.x + 4.9, z: b.LAKE.z, y: -0.5 };
  assert.deepEqual(b.burstSpot(swimmer), { x: swimmer.x, z: swimmer.z });
  assert.ok(b.burstHits(b.burstSpot(swimmer), swimmer));
  assert.ok(!b.burstHits(b.burstSpot(swimmer), { ...swimmer, y: 3 }), "a jump over it is safe");
});

test("water spout: the ball lands where you stood; the splash hurts close by; a pillar shelters", () => {
  const from = { x: b.HOME.x, y: 7, z: b.HOME.z };
  const to = { x: 0, z: b.LAKE.z + 9 };
  const end = b.ballAt(from, to, 1);
  assert.ok(Math.abs(end.x - to.x) < 1e-9 && Math.abs(end.z - to.z) < 1e-9 && Math.abs(end.y) < 1e-9);
  assert.ok(b.ballAt(from, to, 0.5).y > 3);
  assert.ok(b.waveHits(to, { ...to, y: 0 }));
  assert.ok(!b.waveHits(to, { x: to.x + b.WAVE_R + 0.2, z: to.z, y: 0 }));
  // a pillar between the serpent and the hero
  const pil = b.PILLARS[0];
  const out = { x: b.LAKE.x + (pil.x - b.LAKE.x) * 1.35, z: b.LAKE.z + (pil.z - b.LAKE.z) * 1.35 };
  assert.ok(b.pillarShelters({ x: b.LAKE.x, z: b.LAKE.z }, out));
  assert.ok(!b.pillarShelters({ x: b.LAKE.x, z: b.LAKE.z }, b.PLATFORMS[1]));
});

test("next rise: never the spot it left, never right under you", () => {
  const hero = { x: b.RISE_SPOTS[0].x, z: b.RISE_SPOTS[0].z };
  for (let k = 0; k < 20; k++) {
    const s = b.nextRise(hero, b.RISE_SPOTS[1], k);
    assert.ok(Math.hypot(s.x - hero.x, s.z - hero.z) > 5.5);
    assert.ok(!(s.x === b.RISE_SPOTS[1].x && s.z === b.RISE_SPOTS[1].z));
  }
});

test("the fight adds up: roars come round, shells to slump, phase 2 at half, old saves skip it", () => {
  assert.ok(b.PHASE1_SEQ.filter((m) => m === "roar").length >= 3);
  assert.ok(b.SHELLS >= b.SHELLS_TO_SLUMP * 2);
  assert.equal(b.PHASE2_HP * 2, b.MAX_HP);
  assert.ok(b.brinecoilGone({}, true, false));
  assert.ok(b.brinecoilGone({}, false, true));
  assert.ok(b.brinecoilGone({ brinecoil: 1 }, false, false));
  assert.ok(!b.brinecoilGone({}, false, false));
  assert.ok(!b.brinecoilGone(undefined, false, false));
});

test("tail sweep: frill row platforms, jump clears it, next row flips", () => {
  assert.equal(b.SWEEP_ROWS.length, 2);
  assert.ok(b.PHASE1_SEQ.includes("sweep"));
  const row = b.SWEEP_ROWS[0];
  const mid = b.PLATFORMS[row[1]];
  const onMid = { x: mid.x, z: mid.z, y: b.PLAT_TOP };
  assert.ok(b.sweepHits(row, onMid, 0.55), "standing on the mid platform during the sweep is hit");
  assert.ok(!b.sweepHits(row, { ...onMid, y: b.SWEEP_SAFE_Y }, 0.55), "a hop clears the sweep");
  assert.ok(!b.sweepHits(row, onMid, 0.05), "early in the sweep the mid platform is not yet reached");
  const off = { x: b.LAKE.x + 4.9, z: b.LAKE.z, y: 0 };
  assert.ok(!b.sweepHits(row, off, 0.5), "swimming off the row is safe");
  assert.notEqual(b.nextSweepRow(0, 0), 0);
  assert.notEqual(b.nextSweepRow(1, 1), 1);
});

test("spout lift timing matches the Ashmaw / Thornmantis float-out", () => {
  assert.ok(b.SPOUT_LIFT.riseMax >= 5);
  assert.ok(b.SPOUT_LIFT.warpAt > 2);
  assert.ok(b.SPOUT_LIFT.speed > 1);
  assert.ok(b.TIMES.sweepTell > 0.4 && b.TIMES.sweep > 0.8);
});

test("phase 2 lure trick + coil squeeze: seq, hit checks, lake drop", () => {
  assert.ok(b.PHASE2_SEQ.includes("lure"));
  assert.ok(b.PHASE2_SEQ.includes("coil"));
  assert.ok(b.PHASE2_SEQ.filter((m) => m === "roar").length >= 2);
  assert.ok(b.TIMES.lureTell > 1 && b.TIMES.lureSnap > 0.5);
  assert.ok(b.TIMES.coilTell > 0.5 && b.TIMES.coil > 1);
  assert.ok(b.LAKE_DROP < 0);
  const plat = 1;
  const on = { x: b.PLATFORMS[plat].x, z: b.PLATFORMS[plat].z, y: b.PLAT_TOP };
  assert.ok(b.lureHits(plat, on), "standing on the baited platform is hit by the jaw snap");
  assert.ok(!b.lureHits(plat, { ...on, y: b.SWEEP_SAFE_Y }), "a hop clears the lure snap");
  assert.ok(!b.lureHits(plat, { x: b.LAKE.x + 4.9, z: b.LAKE.z, y: 0 }), "off the platform is safe");
  assert.ok(b.coilHits(0, { x: b.PLATFORMS[0].x, z: b.PLATFORMS[0].z, y: b.PLAT_TOP }, 0.7), "still on coiled platform late is hit");
  assert.ok(!b.coilHits(0, { x: b.PLATFORMS[0].x, z: b.PLATFORMS[0].z, y: b.PLAT_TOP }, 0.2), "early coil is not yet closed");
  assert.ok(!b.coilHits(0, { x: b.PLATFORMS[1].x, z: b.PLATFORMS[1].z, y: b.PLAT_TOP }, 0.8), "jumped to neighbour is safe");
  assert.notEqual(b.nextCoilPlat(0, 0), 0);
  const underHero = b.nextLurePlat({ x: b.PLATFORMS[2].x, z: b.PLATFORMS[2].z }, 0, 0);
  assert.equal(underHero, 2);
});

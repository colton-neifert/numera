// Brief 20 phase 12: Thornmantis's glade + fight rules (pure).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "thorn-"));
const load = async (f, n) => {
  writeFileSync(join(dir, n), ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, n)).href);
};
const t = await load("src/game/world3d/thornmantisRules.ts", "t.mjs");
const d = await load("src/game/world3d/dungeonLayout.ts", "d.mjs");

test("the glade fits inside the Sun Hollow's last room", () => {
  assert.equal(d.dungeonRoomCount("cavern") - 1, t.THORN_ROOM);
  assert.equal(d.roomZ(t.THORN_ROOM) + 22, t.ARENA.z);
  const front = d.splitZ(t.THORN_ROOM - 1), back = d.splitZ(t.THORN_ROOM);
  assert.ok(t.ARENA.z + t.GLADE_R < front - 4, "dry shore by the boss door");
  assert.ok(t.ARENA.z - t.GLADE_R > back + 2, "glade clear of the back wall");
  const half = d.CAVERN_SHAPE[t.THORN_ROOM].halfW;
  assert.ok(t.GLADE_R + t.TRUNK_R < half - 2, "inside the last room's side walls");
});

test("trunks and roots sit on the floor, none overlap the home spot", () => {
  assert.equal(t.TRUNKS.length, 6);
  assert.equal(t.ROOTS.length, 4);
  for (const p of t.TRUNKS) {
    assert.ok(t.inGlade(p.x, p.z));
    assert.ok(Math.hypot(p.x - t.HOME.x, p.z - t.HOME.z) > t.TRUNK_R + t.BODY_R + 1);
  }
  for (const r of t.ROOTS) {
    assert.ok(t.onFloor(r.x, r.z));
    assert.ok(Math.hypot(r.x - t.HOME.x, r.z - t.HOME.z) > r.r + t.BODY_R);
  }
});

test("swipe is wide; chop is narrow; step back clears the chop", () => {
  const boss = { x: t.ARENA.x, z: t.ARENA.z };
  const yaw = 0;
  assert.ok(t.inSwipe(boss, yaw, { x: 0, z: boss.z + 5 }));
  assert.ok(t.inSwipe(boss, yaw, { x: 4, z: boss.z + 5 }));
  assert.ok(!t.inSwipe(boss, yaw, { x: 0, z: boss.z - 5 }));
  assert.ok(t.inChop(boss, yaw, { x: 0, z: boss.z + 3 }));
  assert.ok(!t.inChop(boss, yaw, { x: 3.5, z: boss.z + 3 }), "wide of the chop cone");
  assert.ok(!t.inChop(boss, yaw, { x: 0, z: boss.z + t.CHOP.reach + 0.5 }), "step back clears it");
});

test("roots and trunks shelter from a swipe line", () => {
  const boss = { ...t.HOME };
  const root = t.ROOTS[0];
  const behind = {
    x: root.x + (root.x - boss.x) * 0.15,
    z: root.z + (root.z - boss.z) * 0.15,
  };
  assert.ok(t.rootShelters(boss, behind));
  assert.ok(!t.rootShelters(boss, { x: t.ARENA.x, z: t.ARENA.z + 2 }));
  const trunk = t.TRUNKS[0];
  const hide = {
    x: trunk.x + (trunk.x - boss.x) * 0.2,
    z: trunk.z + (trunk.z - boss.z) * 0.2,
  };
  assert.ok(t.trunkBlocks(boss, hide));
});

test("eye catch: near the eye and not sailing over; seed walls split the floor", () => {
  const eye = { x: 0, y: 4.2, z: 0 };
  assert.ok(t.eyeCatch(eye, { x: 0.5, y: 4.0, z: 0.4 }));
  assert.ok(!t.eyeCatch(eye, { x: 0, y: 7, z: 0 }));
  assert.ok(!t.eyeCatch(eye, { x: 4, y: 4, z: 0 }));
  const walls = t.seedWallSpots(t.HOME, { x: t.ARENA.x, z: t.ARENA.z + 6 });
  assert.equal(walls.length, 3);
  for (const w of walls) assert.ok(t.onFloor(w.x, w.z));
  assert.ok(t.wallBlocks(walls, t.HOME, { x: t.ARENA.x, z: t.ARENA.z + 8 }));
});

test("canopy drop hits the landing circle; wind / fight numbers add up; old saves skip it", () => {
  const spot = { x: t.ARENA.x, z: t.ARENA.z };
  assert.ok(t.dropHits(spot, { ...spot, y: 0 }));
  assert.ok(!t.dropHits(spot, { x: spot.x + t.DROP_R + 0.5, z: spot.z, y: 0 }));
  assert.ok(!t.dropHits(spot, { ...spot, y: 2 }));
  assert.ok(t.PHASE1_SEQ.filter((m) => m === "chop").length >= 3);
  assert.ok(t.PHASE2_SEQ.includes("canopy") && t.PHASE2_SEQ.includes("wind"));
  assert.equal(t.PHASE2_HP * 2, t.MAX_HP);
  assert.ok(t.TIMES.stuck >= 3);
  assert.ok(t.thornmantisGone({}, true, false));
  assert.ok(t.thornmantisGone({}, false, true));
  assert.ok(t.thornmantisGone({ thornmantis: 1 }, false, false));
  assert.ok(!t.thornmantisGone({}, false, false));
  assert.ok(!t.thornmantisGone(undefined, false, false));
});

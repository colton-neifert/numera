// Brief 20 phase 7: Ashmaw's arena + fight rules (pure).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "ash-"));
const load = async (f, n) => {
  writeFileSync(join(dir, n), ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, n)).href);
};
const a = await load("src/game/world3d/ashmawRules.ts", "a.mjs");
const d = await load("src/game/world3d/dungeonLayout.ts", "d.mjs");

test("the arena fits inside the Fire Temple's last room", () => {
  assert.equal(d.FIRE_ROOMS - 1, a.ASHMAW_ROOM);
  assert.equal(d.roomZ(a.ASHMAW_ROOM) + 22, a.ARENA.z);
  const front = d.splitZ(a.ASHMAW_ROOM - 1), back = d.splitZ(a.ASHMAW_ROOM);
  assert.ok(a.ARENA.z + a.RING_OUT < front - 2, "room for the bridge foot in front of the ring");
  assert.ok(a.ARENA.z - a.RING_OUT > back + 2, "ring clear of the back wall");
  assert.ok(a.RING_OUT < d.HALL_HALF - 4);
});

test("lava ring: the bridge is safe, the island is safe, the ring burns", () => {
  assert.ok(!a.inLavaRing(a.ARENA.x, a.ARENA.z + 15));
  assert.ok(a.inLavaRing(a.ARENA.x + 5, a.ARENA.z + 14.3));
  assert.ok(a.inLavaRing(a.ARENA.x, a.ARENA.z - 15));
  assert.ok(!a.inLavaRing(a.ARENA.x + 3, a.ARENA.z));
  assert.ok(!a.inLavaRing(a.ARENA.x + 18, a.ARENA.z));
});

test("pillars stand on the island, inside the wolf's circle edge, and hide the hero", () => {
  for (const p of a.PILLARS) assert.ok(a.onIsland(p.x, p.z));
  const p = a.PILLARS[0];
  const wolf = { x: a.ARENA.x, z: a.ARENA.z };
  const behind = { x: p.x + (p.x - wolf.x) * 0.25, z: p.z + (p.z - wolf.z) * 0.25 };
  assert.ok(a.pillarBlocks(wolf, behind, [true, true, true, true]));
  assert.ok(!a.pillarBlocks(wolf, behind, [false, true, true, true]));
});

test("breath cone and wolf clamp", () => {
  const m = { x: 0, z: 0 };
  assert.ok(a.inBreath(m, 0, { x: 0, z: 6 }));
  assert.ok(!a.inBreath(m, 0, { x: 0, z: -6 }));
  assert.ok(!a.inBreath(m, 0, { x: 6, z: 6 }));
  assert.ok(!a.inBreath(m, 0, { x: 0, z: 12 }));
  const c = a.clampWolf({ x: a.ARENA.x + 40, z: a.ARENA.z });
  assert.ok(Math.abs(a.distArena(c.x, c.z) - a.WOLF_R) < 1e-6);
});

test("bomb in the mouth: near and low counts, over the head does not", () => {
  const mouth = { x: 0, y: 1.8, z: 0 };
  assert.ok(a.mouthCatch(mouth, { x: 1, y: 1, z: 1 }));
  assert.ok(!a.mouthCatch(mouth, { x: 0, y: 4, z: 0 }));
  assert.ok(!a.mouthCatch(mouth, { x: 4, y: 1, z: 0 }));
});

test("old saves: a finished temple has no Ashmaw", () => {
  assert.ok(a.ashmawGone({}, true, false));
  assert.ok(a.ashmawGone({}, false, true));
  assert.ok(a.ashmawGone({ ashmaw: 1 }, false, false));
  assert.ok(!a.ashmawGone({}, false, false));
  assert.ok(!a.ashmawGone(undefined, false, false));
});

test("phase 2: the slam ring runs out and can be jumped", () => {
  assert.equal(a.slamRadius(0), a.SLAM.r0);
  assert.equal(a.slamRadius(10), null);
  const r = a.slamRadius(0.5);
  const hero = { x: a.ARENA.x + r, z: a.ARENA.z, y: 0 };
  assert.ok(a.slamHits(r, hero));
  assert.ok(!a.slamHits(r, { ...hero, y: 0.9 }), "jumping clears it");
  assert.ok(!a.slamHits(r, { ...hero, x: hero.x + 2 }));
});

test("phase 2: ember rain lands on the island, never right on top of the hero", () => {
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647), (s - 1) / 2147483646);
  const hero = { x: a.ARENA.x + 1, z: a.ARENA.z + 2 };
  const spots = a.rainSpots(hero, rnd);
  assert.equal(spots.length, a.RAIN.n);
  for (const p of spots) {
    assert.ok(a.onIsland(p.x, p.z));
    assert.ok(Math.hypot(p.x - hero.x, p.z - hero.z) >= a.RAIN.minFromHero);
    assert.ok(p.at >= a.RAIN.warn);
  }
  assert.ok(a.PHASE2_SEQ.includes("slam") && a.PHASE2_SEQ.includes("howl"));
});

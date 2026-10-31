// Brief 20 phase 9: Reed Crypt (Water Temple) pools - pure geometry rules for the swim-and-climb rooms.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "reed-"));
mkdirSync(join(dir, "w"));
const tr = (src, out, fix = (s) => s) => writeFileSync(join(dir, out), fix(ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText));
tr("src/game/order.ts", "order.mjs");
tr("src/game/world3d/dungeonLayout.ts", "w/dungeonLayout.mjs");
tr("src/game/world3d/swirlPool.ts", "w/swirlPool.mjs", (s) => s.replace('"../order"', '"../order.mjs"').replace('"./dungeonLayout"', '"./dungeonLayout.mjs"'));
const m = await import(pathToFileURL(join(dir, "w/swirlPool.mjs")).href);
const STEP = 0.85; // the hero's step-up limit (WorldCanvas NO_LAUNCH)

test("9a: the swirl pool is a dip you can climb out of, inside its deck hole", () => {
  assert.ok(m.SWIRL_POOL.r < m.POOL_HOLE);
  assert.equal(m.marshFloor(m.SWIRL_POOL.x, m.SWIRL_POOL.z), m.POOL_BED);
  assert.ok(-m.POOL_BED < STEP, "pool bed to deck is one step");
  assert.ok(m.inSwirlPool(m.SWIRL_POOL.x, m.SWIRL_POOL.z));
  assert.equal(m.marshFloor(0, 16.2), 0, "the temple's normal start spot stays dry");
});

test("9b: the islet can't be climbed from the water, only from the rafts", () => {
  const I = m.RAFT_ISLE;
  assert.ok(I.top - m.POOL_BED > STEP, "too high from the water");
  assert.ok(I.top - m.RAFT_TOP < STEP, "one step up from a raft");
  assert.ok(m.RAFT_TOP - m.POOL_BED < STEP, "a raft is one step up from the water");
  assert.equal(m.marshFloor(I.x, I.z), I.top);
  assert.equal(m.inMarshPool(I.x, I.z), false);
  assert.equal(m.inMarshPool(I.x + I.r + 1, I.z), true);
});

test("9b: the rafts make one unbroken path from the deck to the islet, all inside the pool", () => {
  const P = m.RAFT_POOL, R = m.RAFT_R, I = m.RAFT_ISLE;
  const rs = m.RAFTS;
  // first raft reaches within half a metre of the pool's deck edge (a small hop of water at most)
  assert.ok(P.x + P.hx - (rs[0].x + R) < 0.5);
  for (const r of rs) {
    assert.ok(Math.abs(r.x - P.x) + R <= P.hx + 1e-6 && Math.abs(r.z - P.z) + R <= P.hz, "raft fully inside (it must not lift the deck)");
  }
  for (let k = 1; k < rs.length; k++) assert.ok(Math.hypot(rs[k].x - rs[k - 1].x, rs[k].z - rs[k - 1].z) < 2 * R, `raft ${k} touches raft ${k - 1}`);
  const last = rs[rs.length - 1];
  assert.ok(Math.hypot(last.x - I.x, last.z - I.z) < R + I.r, "the last raft touches the islet");
});

test("9b: the small key sits on the islet, out of reach from the water", () => {
  const src = readFileSync("src/game/world3d/puzzles.ts", "utf8");
  const k = src.match(/id: "wk", x: (-?[\d.]+), z: roomZ\(1\) \+ ([\d.]+)/);
  assert.ok(k, "wk is in room 1");
  const I = m.RAFT_ISLE;
  const kx = Number(k[1]), kz = 16 - 64 + Number(k[2]);
  assert.ok(Math.hypot(kx - I.x, kz - I.z) + 1.2 < I.r, "pickup circle (1.2 m) is inside the islet");
});

test("pools have deck holes, and there is always a dry way past each (the hook moat: the hookshot is the way)", () => {
  assert.equal(m.POOL_HOLES.length, m.SWIRL_POOL_ON ? 4 : 0);
  for (const h of m.POOL_HOLES) {
    if (h.room === 6) continue;
    assert.ok(Math.abs(h.x) > h.hx || 25.2 - (Math.abs(h.x) + h.hx) >= 4, "a dry way past each pool (beside it, or the walkway)");
  }
});

test("9d: the hook moat runs wall to wall; near bank climbable, far curb not; the rings pull you onto dry ground", () => {
  const M = m.MOAT, C = m.CURB;
  assert.ok(M.hx >= m.HALL_X, "no walking round it");
  assert.equal(m.marshFloor(0, M.z), m.POOL_BED);
  assert.ok(m.inMarshPool(0, M.z));
  assert.ok(0 - m.POOL_BED < STEP, "near bank: one step up from the water");
  assert.equal(m.marshFloor(0, M.z + M.hz + 0.2), 0);
  assert.equal(m.marshFloor(0, (C.z0 + C.z1) / 2 - 0.01), C.top);
  assert.ok(C.top - m.POOL_BED > STEP, "far curb: too high from the water");
  for (const r of m.HOOK_RINGS) {
    assert.ok(m.marshFloor(r.x, r.z) >= 0 && !m.inMarshPool(r.x, r.z), "ring on dry ground");
    // the hookshot stops 0.95 m short of the ring: still dry ground, never back in the water
    for (const a of [0, 0.5, -0.5, 1, -1]) {
      const sx = r.x + Math.sin(a) * 0.95, sz = r.z + Math.cos(a) * 0.95;
      assert.ok(!m.inMarshPool(sx, sz) && m.marshFloor(sx, sz) >= 0, `pull stop dry (${a})`);
    }
    // reachable from the near bank within hook range (22 m)
    assert.ok(Math.hypot(r.x, r.z - (M.z + M.hz + 0.5)) < 22);
  }
  const src = readFileSync("src/game/world3d/puzzles.ts", "utf8");
  assert.match(src, /id: "whook", x: 22\.2, z: splitZ\(5\) - 11, need: "none", coins: 0, item: "hook"/);
  assert.equal(m.HOOK_CHEST.x, 22.2);
  assert.ok(m.HOOK_CHEST.z > M.z + M.hz, "the chest is on the near side (no hookshot needed to get it)");
  assert.doesNotMatch(src, /id: "chook"[^\n]*item: "hook"/, "Sun Hollow no longer gives the hookshot");
  const rel = readFileSync("src/game/relics.ts", "utf8");
  assert.match(rel, /hook: "marsh"/);
});

test("9c: the ring current carries you round; the island and banks are climbable from it", () => {
  const R = m.RING;
  const mid = (R.r0 + R.r1) / 2;
  const f = m.ringFlow(R.x + mid, R.z);
  assert.ok(Math.abs(f.vx) < 1e-9 && f.vz > 0, "tangential at the channel's middle");
  assert.ok(Math.hypot(f.vx, f.vz) <= R.flow + 1e-9);
  assert.equal(m.marshFloor(R.x + mid, R.z), m.POOL_BED);
  assert.equal(m.marshFloor(R.x, R.z), 0, "island");
  assert.ok(m.inMarshPool(R.x + mid, R.z));
  assert.ok(R.r1 < m.RING_HOLE, "the channel sits inside its deck hole");
  const src = readFileSync("src/game/world3d/puzzles.ts", "utf8");
  assert.match(src, /id: "wdFoes", x: 0, z: splitZ\(4\), w: DOOR_W, need: "foes"/);
  assert.match(src, /id: "wg1", x: 0, z: roomZ\(4\) \+ 27, need: "none", coins: 20/);
});

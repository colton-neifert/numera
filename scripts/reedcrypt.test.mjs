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
tr("src/game/templePlan.ts", "templePlan.mjs"); // run 234: order.ts reads the 8-temple plan
tr("src/game/order.ts", "order.mjs", (s) => s.replace('"./templePlan"', '"./templePlan.mjs"'));
tr("src/game/world3d/dungeonLayout.ts", "w/dungeonLayout.mjs");
tr("src/game/world3d/jewelGraph.ts", "w/jewelGraph.mjs", (s) => s.replace('"../types"', '"../types.mjs"').replace('"./dungeonLayout"', '"./dungeonLayout.mjs"'));
tr("src/game/world3d/brinecoilRules.ts", "w/brinecoilRules.mjs", (s) => s.replace('"./dungeonLayout"', '"./dungeonLayout.mjs"'));
tr("src/game/world3d/swirlPool.ts", "w/swirlPool.mjs", (s) => s.replace('"../order"', '"../order.mjs"').replace('"./dungeonLayout"', '"./dungeonLayout.mjs"').replace('"./brinecoilRules"', '"./brinecoilRules.mjs"').replace('"./jewelGraph"', '"./jewelGraph.mjs"'));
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
  assert.equal(m.POOL_HOLES.length, m.SWIRL_POOL_ON ? 7 : 0);
  for (const h of m.POOL_HOLES) {
    if (h.room === 6 || h.room === 8 || h.room === 10 || h.room === 11) continue; // 11: Brinecoil's lake (dry bank all round)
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
    // the hook bites the ring's near side (0.55) and stops 0.95 m short of that: still dry ground, never the water
    for (const a of [0, 0.5, -0.5, 1, -1]) {
      const sx = r.x + Math.sin(a) * 1.5, sz = r.z + Math.cos(a) * 1.5;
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

test("9e: the Hook Crossing - can't swim it, can't hook straight over; bank -> islet -> far bank; heart ledge hook-only", () => {
  const C = m.CROSS, K = m.CROSS_CURB, I = m.CROSS_ISLE, H = m.HEART_LEDGE, RANGE = 22;
  assert.ok(C.hx >= m.HALL_X, "wall to wall");
  assert.ok(C.flow > 3.4, "the current beats a swimmer (swim is 0.42 x run speed)");
  assert.ok(m.crossFlow(0, C.z) > 0 && m.crossFlow(0, C.z - C.hz + 0.5) > 0, "it pushes back toward the near bank everywhere");
  assert.ok(K.top - m.POOL_BED > STEP && I.top - m.POOL_BED > STEP && H.top - m.POOL_BED > STEP, "far curb, islet and ledge can't be climbed from the water");
  assert.equal(m.marshFloor(I.x, I.z), I.top);
  assert.equal(m.marshFloor((H.x0 + H.x1) / 2, (H.z0 + H.z1) / 2), H.top);
  const nearZ = C.z + C.hz + 0.5;
  const [isle, ledge, ...far] = m.CROSS_RINGS;
  for (const f of far) {
    for (let x = -m.HALL_X + 0.5; x < m.HALL_X; x += 0.5) assert.ok(Math.hypot(f.x - x, f.z - nearZ) - 0.55 > RANGE, "far rings out of reach from the near bank");
    assert.ok(Math.hypot(f.x - isle.x, f.z - isle.z) < RANGE, "far ring in reach from the islet");
  }
  assert.ok(Math.hypot(isle.x - isle.x, isle.z - nearZ) < RANGE, "islet ring in reach from the bank");
  assert.ok(Math.hypot(ledge.x - isle.x, ledge.z - isle.z) < RANGE, "ledge ring in reach from the islet");
  // pull stops (0.95 m short, from each place you'd hook from) land dry
  const stop = (from, r) => { const d = Math.hypot(r.x - from.x, r.z - from.z); return { x: r.x - ((r.x - from.x) / d) * 1.5, z: r.z - ((r.z - from.z) / d) * 1.5 }; }; // ring side 0.55 + 0.95
  const dry = (p) => !m.inMarshPool(p.x, p.z) && m.marshFloor(p.x, p.z) >= 0;
  assert.ok(dry(stop({ x: isle.x, z: nearZ }, isle)), "onto the islet");
  assert.ok(dry(stop(isle, ledge)) && dry(stop({ x: ledge.x, z: nearZ }, ledge)), "onto the ledge");
  for (const f of far) assert.ok(dry(stop(isle, f)) && dry(stop(ledge, f)), "onto the far bank");
  const src = readFileSync("src/game/world3d/puzzles.ts", "utf8");
  assert.match(src, /id: "whp", x: 23\.4, z: roomZ\(8\) \+ 18, need: "none", coins: 0, item: "heart", y: 0\.3/);
  assert.ok(m.HEART_CHEST.x > H.x0 && m.HEART_CHEST.z < H.z0 && m.HEART_CHEST.z > H.z1, "heart chest on the ledge");
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /OWN_HEART_ID = new Set\(\["whp"\]\)/, "its heart has its own id (no clash with other heart chests)");
});

test("9f: the Water Gates - only 3 + 6 makes 9; full, the channel can't be crossed; drained, the causeway can", () => {
  const S = m.SLUICE, K = m.SLUICE_CURB, CW = m.CAUSEWAY;
  // the sum rule: exactly one way to make the target, and no single gate is it
  const ways = [];
  for (let b = 0; b < 8; b++) {
    const open = [0, 1, 2].map((i) => Boolean(b & (1 << i)));
    if (m.sluiceSolved(open)) ways.push(open);
  }
  assert.equal(ways.length, 1);
  assert.deepEqual(ways[0].map((o, i) => (o ? m.SLUICE_GATES[i].n : 0)).filter(Boolean), [3, 6]);
  assert.equal(m.sluiceSum([true, true, true]), 14);
  assert.ok(S.hx >= m.HALL_X, "wall to wall");
  m.sluice.drained = false;
  assert.ok(m.inMarshPool(CW.x, S.z), "full: you swim over the causeway");
  assert.equal(m.marshFloor(CW.x, S.z), m.POOL_BED);
  assert.ok(K.top - m.POOL_BED > STEP, "full: the far curb is too high from the water");
  m.sluice.drained = true;
  try {
    assert.equal(m.inMarshPool(CW.x, S.z), false, "drained: no swimming");
    assert.equal(m.marshFloor(CW.x, S.z), CW.top);
    assert.ok(0 - CW.top < STEP && K.top - CW.top < STEP, "drained: the causeway is a step from both banks");
  } finally {
    m.sluice.drained = false;
  }
  for (const g of m.SLUICE_GATES) assert.ok(g.wz > S.z + S.hz, "each wheel stands on the near bank");
  const src = readFileSync("src/game/world3d/puzzles.ts", "utf8");
  assert.match(src, /caption: "Open the gates that add up to 9\."/);
  assert.match(src, /id: "wg2", x: -16, z: roomZ\(10\) \+ 11, need: "none", coins: 50/);
  assert.equal(m.SLUICE_TARGET, 9);
});

test("9g: Drift Jellies drift toward you slowly, go home when you're far, float over dry floor, zap gently", () => {
  const J = m.JELLY;
  assert.ok(J.speed < 1.5, "slow (you can always walk away)");
  assert.ok(J.zap <= 1, "a small zap");
  const j = { x: 0, z: 0, hx: 0, hz: 0 };
  const a = m.jellyStep(j, 5, 0, 1);
  assert.ok(a.x > 0 && a.x <= J.speed + 1e-9, "toward you, no faster than its speed");
  const far = m.jellyStep({ x: 3, z: 0, hx: 0, hz: 0 }, 50, 0, 1);
  assert.ok(far.x < 3, "home when you're far");
  for (const h of m.JELLY_HOMES) {
    assert.equal(m.marshFloor(h.x, h.z), 0, "over dry floor");
    assert.ok(h.room === 7 || h.room === 9);
    const lo = 8.4 - h.room * 64, hi = h.room === 0 ? 28.4 : 8.4 - (h.room - 1) * 64;
    assert.ok(h.z < hi - 3 && h.z > lo + 3, "inside its room");
  }
});

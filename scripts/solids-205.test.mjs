import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

const WT = new URL("..", import.meta.url).pathname;
const wcSrc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
const wildSrc = readFileSync(new URL("../src/game/world3d/wildHorse.tsx", import.meta.url), "utf8");

function probe(code) {
  const raw = execFileSync(
    process.execPath,
    ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", code],
    { cwd: WT, encoding: "utf8" },
  );
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("NUM-205 solid world & swept movement", () => {
  it("sweeps all fast/secondary hero moves in WorldCanvas and collides wild horses", () => {
    assert.match(wcSrc, /const kh = stepSolids\(live\.x, live\.z, kx, kz, worldId, rt\);/);
    assert.match(wcSrc, /const c = stepSolids\(live\.x, live\.z, live\.x \+ sl\.dx, live\.z \+ sl\.dz, worldId, rt\);/);
    assert.match(wcSrc, /const c = stepSolids\(live\.x, live\.z, live\.x \+ cf\.dx, live\.z \+ cf\.dz, worldId, rt\);/);
    assert.match(wcSrc, /const bh = stepSolids\(live\.x, live\.z, live\.x - bounce\.dirX \* bo\.moveBack/);
    assert.match(wcSrc, /const rh = stepSolids\(live\.x, live\.z, tx, tz, worldId, rt\);/);
    assert.match(wcSrc, /const dp = stepSolids\(live\.x, live\.z, live\.x - ux \* DROP_PUSH/);
    assert.match(wcSrc, /const hit = collideWorld\(tx, tz, worldId, rt, skipBlock, people\);/);
    assert.match(wcSrc, /if \(hit\.blocked\) return \{ x, z \};/);
    assert.match(wildSrc, /npcSolid\(tx, tz\)/);
  });

  it("blocks every Oakstead Hill terrace wall (including Terrace 6 past z=-420) while keeping stairs & doors open", () => {
    const r = probe(`
      const H = await import("./src/game/world3d/oakHill.ts");
      const C = await import("./src/game/world3d/oakHillCollide.ts");
      let wallFail = 0;
      for (const w of H.OAK_WALLS) {
        const mx = (w.x0 + w.x1) / 2, mz = (w.z0 + w.z1) / 2;
        if (!C.collideOakHill(mx, mz)) wallFail++;
      }
      let stairFail = 0;
      for (const s of H.OAK_STAIRS) {
        for (let k = 0; k <= 10; k++) {
          const z = s.zPath - (k / 10) * (s.zPath - s.zTop + 3);
          if (C.collideOakHill(s.x, z)) stairFail++;
        }
      }
      console.log(JSON.stringify({ total: H.OAK_WALLS.length, wallFail, stairFail }));
    `);
    assert.equal(r.wallFail, 0);
    assert.equal(r.stairFail, 0);
  });

  it("blocks all Waystone monoliths while leaving arrival & touch rings clear", () => {
    const r = probe(`
      const W = await import("./src/game/world3d/island/waystoneRules.ts");
      let centerFail = 0, arriveBlocked = 0;
      for (const w of W.WAYSTONES) {
        const c = W.collideWaystones(w.x, w.z);
        if (!c || Math.hypot(c.x - w.x, c.z - w.z) < W.WAY_SOLID_R - 0.01) centerFail++;
        const a = W.arriveAt(w);
        if (W.collideWaystones(a.x, a.z)) arriveBlocked++;
      }
      console.log(JSON.stringify({ count: W.WAYSTONES.length, centerFail, arriveBlocked }));
    `);
    assert.ok(r.count >= 26); // 25 original Waystones + New Town (main added it)
    assert.equal(r.centerFail, 0);
    assert.equal(r.arriveBlocked, 0);
  });

  it("blocks Wind Cliff Workshop props while leaving hatch/dial/bell interaction zones reachable", () => {
    const r = probe(`
      const W = await import("./src/game/world3d/island/windWorkshopRules.ts");
      const wreckHit = Boolean(W.collideWindWorkshop(W.WS_WRECK.x, W.WS_WRECK.z, W.WS.top));
      const benchHit = Boolean(W.collideWindWorkshop(W.WS_BENCH.x, W.WS_BENCH.z, W.WS.top));
      const dialHits = W.WS_DIALS.every((d) => Boolean(W.collideWindWorkshop(d.x, d.z, W.WS.top)));
      const bellHits = W.WS_BELLS.every((b) => Boolean(W.collideWindWorkshop(b.x, b.z, W.WS.top)));
      const hatchClear = !W.collideWindWorkshop(W.WS_HATCH.x, W.WS_HATCH.z, W.WS.top);
      console.log(JSON.stringify({ wreckHit, benchHit, dialHits, bellHits, hatchClear }));
    `);
    assert.deepEqual(r, { wreckHit: true, benchHit: true, dialHits: true, bellHits: true, hatchClear: true });
  });

  it("blocks Island rocks & cliff slabs across sampled cells and stays passable when gliding high above", () => {
    const r = probe(`
      const I = await import("./src/game/world3d/island/islandShape.ts");
      let tested = 0, blocked = 0, flyOverClear = 0;
      for (const [ci, cj] of [[0, 0], [3, 0], [0, 5], [-4, 5]]) {
        for (const rk of I.islandRocksCell(ci, cj, false).slice(0, 6)) {
          tested++;
          if (I.collideIslandRocks(rk.x, rk.z, rk.y)) blocked++;
          if (!I.collideIslandRocks(rk.x, rk.z, rk.y + rk.sy * 2 + 5)) flyOverClear++;
        }
      }
      console.log(JSON.stringify({ tested, blocked, flyOverClear }));
    `);
    assert.ok(r.tested > 0);
    assert.equal(r.blocked, r.tested);
    assert.equal(r.flyOverClear, r.tested);
  });

  it("blocks Alderhaven buildings, fountain, Inn porch posts, and villagers (when people=true) while keeping Duskspire & Ringhold gates open", () => {
    const r = probe(`
      const A = await import("./src/game/world3d/alderhavenRules.ts");
      const D = await import("./src/game/world3d/duskspireCastleRules.ts");
      const C = await import("./src/game/world3d/cityShape.ts");
      const postZ = A.ALDERHAVEN_INN.z - A.ALDERHAVEN_INN.hz - 2.6;
      const porchSolid = Boolean(A.collideAlderhaven(A.ALDERHAVEN_INN.x - 4.8, postZ, A.ALDERHAVEN.y));
      const npcSolid = A.ALDERHAVEN_NPCS.every((n) => Boolean(A.collideAlderhaven(n.x, n.z, A.ALDERHAVEN.y, 0.65, true)));
      const npcCamClear = A.ALDERHAVEN_NPCS.every((n) => !A.collideAlderhaven(n.x, n.z, A.ALDERHAVEN.y, 0.65, false));
      const duskGateOpen = !D.collideDuskspireCastle(D.DUSKSPIRE.x - D.DUSKSPIRE.wallHalfX, D.DUSKSPIRE.z, D.DUSKSPIRE.y);
      const ringSouthGateOpen = !C.collideCity(C.CITY.x, C.CITY.z - C.CITY_R, 0);
      console.log(JSON.stringify({ porchSolid, npcSolid, npcCamClear, duskGateOpen, ringSouthGateOpen }));
    `);
    assert.deepEqual(r, { porchSolid: true, npcSolid: true, npcCamClear: true, duskGateOpen: true, ringSouthGateOpen: true });
  });
});

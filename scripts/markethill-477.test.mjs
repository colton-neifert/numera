import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

const art = readFileSync(new URL("../src/game/world3d/market.tsx", import.meta.url), "utf8");

function probe(code) {
  const pre = 'globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", pre + code], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("MARKET_HILL_477", () => {
  it("draws the terraced Market art and gives every house its own roof", () => {
    assert.match(art, /<MarketHillArt \/>/);
    const m = art.match(/const MKT_ROOFS = \[([\s\S]*?)\];/);
    assert.ok(m);
    const cols = [...m[1].matchAll(/col: "(#[0-9a-f]{6})"/g)].map((x) => x[1]);
    assert.equal(cols.length, 12);
    assert.equal(new Set(cols).size, 12);
  });
  it("every Market door is reached from the square up its own stair, houses level, sizes all different", () => {
    const r = probe(`
      const H = await import("./src/game/world3d/marketHill.ts");
      const L = await import("./src/game/world3d/townHouseList.ts");
      const F = await import("./src/game/world3d/field.ts");
      const M = { x: 5400, z: 5300 };
      const fh = (lx, lz) => F.fieldHeight(M.x + lx, M.z + lz);
      const bad = [];
      const list = L.marketTownHouses(M);
      if (list.length !== 12) bad.push("not 12 houses");
      const sizes = new Set(list.map((c) => c.w + "x" + c.d + "x" + c.h));
      if (sizes.size !== 12) bad.push("sizes not all different");
      if (Math.abs(fh(0, 0) - 6) > 0.01) bad.push("square not flat");
      H.MKT_HOUSES.forEach((h, i) => {
        const c = list[i];
        if (Math.hypot(c.x - (M.x + h.lx), c.z - (M.z + h.lz)) > 1e-6) bad.push("house " + i + " list mismatch");
        const T = fh(h.lx, h.lz);
        if (Math.abs(T - (6 + h.rise)) > 0.02) bad.push("house " + i + " not on its terrace");
        const rc = Math.hypot(h.lx, h.lz);
        // corners of the house footprint level
        for (const sv of [-1, 1]) for (const su of [-1, 1]) {
          const u = rc + su * (h.d / 2 + 0.3), v = sv * (h.w / 2 + 0.3);
          const [lx, lz] = H.mktLocal(i, u, v);
          if (Math.abs(fh(lx, lz) - T) > 0.05) bad.push("house " + i + " floor not level");
        }
        // walk from the square up the stair to the doorstep
        let prev = fh(h.ox * 15.5, h.oz * 15.5);
        for (let u = 15.5; u <= rc - h.d / 2 - 0.9; u += 0.2) {
          const [lx, lz] = H.mktLocal(i, u, 0);
          const y = fh(lx, lz);
          if (Math.abs(y - prev) > 0.45) { bad.push("house " + i + " stair jump " + (y - prev).toFixed(2)); break; }
          prev = y;
          if (u > 17.6) {
            const w = H.collideMarketHill(lx, lz);
            if (w) { bad.push("house " + i + " stair blocked"); break; }
          }
        }
        const [dx, dz] = H.mktLocal(i, rc - h.d / 2 - 0.9, 0);
        if (Math.abs(fh(dx, dz) - T) > 0.05) bad.push("house " + i + " doorstep off terrace");
        // front wall blocks beside the stair
        const [wx, wz] = H.mktLocal(i, H.MKT_GEOM.FRONT_R + 0.5, h.w / 2 + 0.6);
        if (!H.collideMarketHill(wx, wz)) bad.push("house " + i + " front wall not solid");
      });
      console.log(JSON.stringify({ bad }));
    `);
    assert.deepEqual(r.bad, []);
  });
});

// NUM-206: the roof edge data matches the drawn roofs.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

const store = new Map();
globalThis.location ??= { search: "?island=1", href: "http://localhost/?island=1", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
// detect-gpu (pulled in by the world modules) reads navigator at import.
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };

const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
after(async () => { await server.close(); });
const H = await server.ssrLoadModule("/src/game/world3d/house.tsx");
const R = await server.ssrLoadModule("/src/game/world3d/roofEdge.ts");
const RG = await server.ssrLoadModule("/src/game/world3d/roofGeo.ts");
const HL = await server.ssrLoadModule("/src/game/world3d/houseLook.tsx");

describe("NUM-206 roof edges", () => {
  const out = (() => {
    const res = {};
    for (const id of ["home","cabin","shop","oak0","oak1","farm","ash","village0","mkt3","ring-a0","ring-b12"]) {
      const h = H.HOUSES.find(q=>q.id===id);
      const s = R.roofShapeOf(h);
      const yaw = h.yaw ?? 0;
      const f = [Math.sin(yaw), Math.cos(yaw)];
      const e = R.roofEdgeNear(h, h.x + f[0]*(s.d/2+0.4), h.z + f[1]*(s.d/2+0.4));
      const b = R.roofEdgeNear(h, h.x - f[0]*(s.d/2+0.4), h.z - f[1]*(s.d/2+0.4));
      const dims = RG.roofDims(H.houseSize(h).d);
      res[id] = { kind: s.kind, eaveZ: s.eaveZ, half: dims.half, tall: HL.houseTallOf(id), door: e.side, back: b.side,
        doorY: e.y - s.baseY, yE: dims.yE, ridge: R.roofSurfaceAt(h, h.x + s.zOff*f[0], h.z + s.zOff*f[1]) - s.baseY,
        outside: R.roofSurfaceAt(h, h.x + f[0]*(s.eaveZ+0.5), h.z + f[1]*(s.eaveZ+0.5)) };
    }
    return res;
  })();

  it("story houses: eave is the drawn eave (d/2 + 0.62) at 2.92 * tall", () => {
    for (const id of ["home", "cabin", "shop", "oak0", "oak1", "farm", "ash"]) {
      const r = out[id];
      assert.equal(r.kind, "story", id);
      assert.ok(Math.abs(r.eaveZ - r.half) < 1e-9, id);
      assert.equal(r.door, "door", id);
      assert.equal(r.back, "back", id);
      assert.ok(Math.abs(r.doorY - (r.yE * r.tall + 0.08 * r.tall)) < 0.02, `${id} door edge ${r.doorY}`);
      assert.equal(r.outside, 0, id);
      assert.ok(r.ridge > r.doorY + 2, id);
    }
  });

  it("town kit and Ringhold houses use their own drawn roofs", () => {
    assert.equal(out.village0.kind, "townkit");
    assert.ok(Math.abs(out.village0.doorY - 5.4) < 1e-3);
    assert.equal(out.mkt3.kind, "townkit");
    assert.ok(Math.abs(out.mkt3.doorY - 6.6) < 1e-3);
    assert.equal(out["ring-a0"].kind, "city");
    assert.ok(out["ring-a0"].doorY > 8.3 && out["ring-a0"].doorY < 8.8, String(out["ring-a0"].doorY));
    assert.equal(out["ring-b12"].kind, "city");
    for (const id of ["village0", "mkt3", "ring-a0", "ring-b12"]) {
      assert.equal(out[id].door, "door", id);
      assert.equal(out[id].back, "back", id);
    }
  });
  it("gable-side edge follows the roof slope along the wall (ridge only at the ridge)", () => {
    for (const id of ["home", "oak0", "cabin", "village0", "mkt3", "ring-a0", "ring-b12"]) {
      const h = H.HOUSES.find((q) => q.id === id);
      const sh = R.roofShapeOf(h);
      const yaw = h.yaw ?? 0;
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const W = (lx, lz) => ({ x: h.x + lx * c + lz * sn, z: h.z - lx * sn + lz * c });
      const ys = [];
      for (const t of [-0.9, -0.5, 0, 0.5, 0.9]) {
        const lz = sh.zOff + t * sh.eaveZ;
        for (const sx of [1, -1]) {
          const p = W(sx * (sh.endX + 0.4), lz);
          const e = R.roofEdgeNear(h, p.x, p.z);
          assert.equal(e.side, sx > 0 ? "right" : "left", id);
          const surf = R.roofSurfaceAt(h, W(sx * (sh.endX - 0.05), lz).x, W(sx * (sh.endX - 0.05), lz).z);
          assert.ok(Math.abs(e.y - surf) < 0.02, `${id} gable edge ${e.y} vs surface ${surf} at lz ${lz}`);
          if (sx > 0) ys.push(e.y - sh.baseY);
        }
      }
      const ridge = ys[2];
      assert.ok(ys[0] < ys[1] && ys[1] < ridge && ridge > ys[3] && ys[3] > ys[4], `${id} gable profile ${ys.map((v) => v.toFixed(2))}`);
      assert.ok(ridge - ys[0] > 1.5 && ridge - ys[4] > 1.5, `${id} gable drop ${ys}`);
      assert.ok(Math.abs(ys[1] - ys[3]) < 0.05 || sh.kind === "townkit", `${id} symmetric ${ys}`);
    }
  });
});

// NUM-206: the roof pull-up starts at the hero's real feet, goes out around the overhang and over the lip,
// never through the roof or wall, and moves at most 0.15 m per frame at 60 fps.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

const store = new Map();
globalThis.location ??= { search: "?island=1", href: "http://localhost/?island=1", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };

const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
after(async () => { await server.close(); });
const H = await server.ssrLoadModule("/src/game/world3d/house.tsx");
const R = await server.ssrLoadModule("/src/game/world3d/roofEdge.ts");
const M = await server.ssrLoadModule("/src/game/world3d/roofMantle.ts");

const TALL = 1.6;
const UNDER = 0.1; // roof slab thickness under the tiles
const IDS = ["home", "oak0", "oak1", "cabin", "shop", "village0", "village1", "mkt3", "mkt7", "ring-a0", "ring-b12", "ring-b14", "ring-d33"];

function starts(h) {
  const s = R.roofShapeOf(h);
  const out = [];
  for (const side of ["door", "back", "left", "right"]) {
    for (const off of [-0.6, 0, 0.6]) {
      const gable = side === "left" || side === "right";
      const lx = gable ? (side === "left" ? -1 : 1) * (s.wallX + 0.36) : off * s.wallX;
      const lz = gable ? s.zOff + off * s.eaveZ : side === "door" ? s.wallZ + 0.36 : -(s.wallZ + 0.36);
      const p = R.toWorld(s, h, lx, lz);
      const e = R.roofEdgeNear(h, p.x, p.z);
      // He climbs until the roof is in the way: head just under the lowest part of the edge.
      const sy = Math.min(e.y - 1.35, e.y - UNDER - TALL - 0.03);
      out.push({ side, off, s, p, e, sy });
    }
  }
  return out;
}

function run(h, st, dt) {
  const m = M.createMantle();
  const o = M.createMantlePose();
  M.startMantle(m, { sx: st.p.x, sy: st.sy, sz: st.p.z, ex: st.e.x, ey: st.e.y, ez: st.e.z, nx: st.e.nx, nz: st.e.nz, over: st.e.over, tall: TALL, roofY: (x, z) => R.roofSurfaceAt(h, x, z) });
  const t0 = { x: 0, y: 0, z: 0 };
  M.sampleMantle(m, 0, o);
  t0.x = o.x; t0.y = o.y; t0.z = o.z;
  const frames = [{ x: o.x, y: o.y, z: o.z, phase: o.phase, t: 0 }];
  for (let i = 0; i < 400 && m.t < M.MANTLE_T.end; i++) {
    M.stepMantle(m, dt, false, o);
    frames.push({ x: o.x, y: o.y, z: o.z, phase: o.phase, t: m.t });
  }
  return { m, t0, frames, done: o.done };
}

describe("NUM-206 roof mantle", () => {
  it("phases: reach until 0.2, then hang, pull, knee, stand, done at 0.9", () => {
    assert.equal(M.mantlePhaseAt(0), "reach");
    assert.equal(M.mantlePhaseAt(0.199), "reach");
    assert.equal(M.mantlePhaseAt(0.2), "hang");
    assert.equal(M.mantlePhaseAt(0.379), "hang");
    assert.equal(M.mantlePhaseAt(0.38), "pull");
    assert.equal(M.mantlePhaseAt(0.6), "knee");
    assert.equal(M.mantlePhaseAt(0.8), "stand");
    assert.equal(M.mantlePhaseAt(0.9), "done");
  });

  it("starts exactly at the hero's feet with no dip or jump", () => {
    for (const id of IDS) {
      const h = H.HOUSES.find((q) => q.id === id);
      for (const st of starts(h)) {
        const { t0, frames } = run(h, st, 1 / 60);
        assert.ok(Math.hypot(t0.x - st.p.x, t0.y - st.sy, t0.z - st.p.z) < 1e-6, `${id} ${st.side} start`);
        for (const f of frames) assert.ok(f.y >= st.sy - 1e-6, `${id} ${st.side} dipped to ${f.y} from ${st.sy}`);
        const first = frames[1];
        assert.ok(Math.hypot(first.x - st.p.x, first.y - st.sy, first.z - st.p.z) <= 0.15, `${id} ${st.side} first frame jump`);
      }
    }
  });

  it("goes out around the overhang and over the lip, never through roof or wall, <= 0.15 m per 60 fps frame", () => {
    let checked = 0;
    for (const id of IDS) {
      const h = H.HOUSES.find((q) => q.id === id);
      assert.ok(R.roofShapeOf(h), id);
      for (const st of starts(h)) {
        const { frames, done } = run(h, st, 1 / 60);
        const tag = `${id} ${st.side} ${st.off}`;
        assert.ok(done, tag + " finished");
        let wentOut = false;
        for (let i = 1; i < frames.length; i++) {
          const a = frames[i - 1], b = frames[i];
          const step = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
          assert.ok(step <= 0.15 + 1e-6, `${tag} step ${step.toFixed(3)} at t ${b.t.toFixed(3)}`);
        }
        for (const f of frames) {
          const sd = (f.x - st.e.x) * st.e.nx + (f.z - st.e.z) * st.e.nz;
          if (sd > 0.15 && f.phase !== "reach") wentOut = true;
          const surf = R.roofSurfaceAt(h, f.x, f.z);
          if (surf > 0) {
            const under = surf - UNDER;
            // Under the roof (feet below its underside): the head stays under it.
            if (f.y < under - 0.01) assert.ok(f.y + TALL <= under + 0.03, `${tag} head in roof at t ${f.t.toFixed(2)} y ${f.y.toFixed(2)} surf ${surf.toFixed(2)}`);
            // Otherwise the feet are on or above the tiles, never sunk into them.
            else assert.ok(f.y >= surf - 0.03, `${tag} feet in tiles at t ${f.t.toFixed(2)}`);
          }
          // Below the edge, the body stays outside the wall.
          if (f.y < st.e.y - 0.3) {
            const L = R.toLocal(st.s, h, f.x, f.z);
            const inWall = Math.abs(L.lx) < st.s.wallX - 0.02 && Math.abs(L.lz) < st.s.wallZ - 0.02;
            assert.ok(!inWall, `${tag} inside wall at t ${f.t.toFixed(2)}`);
          }
          // Crossing the lip line: feet already above the edge.
          if (Math.abs(sd) < 0.03 && f.t > 0.4) assert.ok(f.y >= st.e.y - 0.02, `${tag} crossed lip low at t ${f.t.toFixed(2)}`);
        }
        assert.ok(wentOut, tag + " swung out past the edge");
        const end = frames[frames.length - 1];
        const endSurf = R.roofSurfaceAt(h, end.x, end.z);
        assert.ok(endSurf > 0 && Math.abs(endSurf - end.y) < 0.05, `${tag} ends standing on the roof (${endSurf} vs ${end.y})`);
        const endS = (end.x - st.e.x) * st.e.nx + (end.z - st.e.z) * st.e.nz;
        assert.ok(endS < -0.4, `${tag} ends inside the edge`);
        checked++;
      }
    }
    assert.ok(checked >= 12 * 12, String(checked));
  });

  it("same path at 30 fps, and letting go only works while hanging", () => {
    const h = H.HOUSES.find((q) => q.id === "home");
    const st = starts(h)[0];
    const a = run(h, st, 1 / 60), b = run(h, st, 1 / 30);
    const ea = a.frames[a.frames.length - 1], eb = b.frames[b.frames.length - 1];
    assert.ok(Math.hypot(ea.x - eb.x, ea.y - eb.y, ea.z - eb.z) < 1e-6);
    const m = M.createMantle(), o = M.createMantlePose();
    M.startMantle(m, { sx: st.p.x, sy: st.sy, sz: st.p.z, ex: st.e.x, ey: st.e.y, ez: st.e.z, nx: st.e.nx, nz: st.e.nz, over: st.e.over, tall: TALL, roofY: (x, z) => R.roofSurfaceAt(h, x, z) });
    M.stepMantle(m, 0.1, true, o);
    assert.equal(o.dropped, false, "cannot let go during reach");
    M.stepMantle(m, 0.15, false, o);
    assert.equal(o.phase, "hang");
    const hx = o.x, hz = o.z, hy = o.y;
    M.stepMantle(m, 0.02, true, o);
    assert.equal(o.dropped, true);
    assert.ok(Math.hypot(o.x - hx, o.z - hz) < 0.05 && Math.abs(o.y - hy) < 1e-6, "drop stays where he hung");
  });
});

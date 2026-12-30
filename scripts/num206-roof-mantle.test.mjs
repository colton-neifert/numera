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
const C = await server.ssrLoadModule("/src/game/world3d/cliffPlay.ts");
const { live } = await server.ssrLoadModule("/src/game/world3d/live.ts");
const ST = await server.ssrLoadModule("/src/game/world3d/staminaPlay.tsx");
const F = await server.ssrLoadModule("/src/game/world3d/field.ts");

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

  it("same path at 30 fps, and letting go works at any point of the pull-up", () => {
    const h = H.HOUSES.find((q) => q.id === "home");
    const st = starts(h)[0];
    const a = run(h, st, 1 / 60), b = run(h, st, 1 / 30);
    const ea = a.frames[a.frames.length - 1], eb = b.frames[b.frames.length - 1];
    assert.ok(Math.hypot(ea.x - eb.x, ea.y - eb.y, ea.z - eb.z) < 1e-6);
    const sOf = (o) => (o.x - st.e.x) * st.e.nx + (o.z - st.e.z) * st.e.nz;
    const begin = (m) => M.startMantle(m, { sx: st.p.x, sy: st.sy, sz: st.p.z, ex: st.e.x, ey: st.e.y, ez: st.e.z, nx: st.e.nx, nz: st.e.nz, over: st.e.over, tall: TALL, roofY: (x, z) => R.roofSurfaceAt(h, x, z) });
    // New rule (cc04b578): back input or A lets go at any point. Below the overhang he drops outside it;
    // already over the roof he stays standing on it.
    for (const at of [0.1, 0.3, 0.5]) {
      const m = M.createMantle(), o = M.createMantlePose();
      begin(m);
      M.stepMantle(m, at, false, o);
      M.stepMantle(m, 0.02, true, o);
      assert.equal(o.phase, "dropped", "let go at " + at);
      assert.equal(o.dropped, true, "let go at " + at + " drops");
      assert.ok(sOf(o) >= 0.3, "let go at " + at + " drops outside the overhang (s " + sOf(o).toFixed(2) + ")");
    }
    {
      const m = M.createMantle(), o = M.createMantlePose();
      begin(m);
      for (let i = 0; i < 200 && m.t < 0.84; i++) M.stepMantle(m, 1 / 60, false, o);
      M.stepMantle(m, 0.01, true, o);
      assert.equal(o.phase, "dropped");
      assert.equal(o.onRoof, true, "let go once over the roof stays on the roof");
      const surf = R.roofSurfaceAt(h, o.x, o.z);
      assert.ok(surf > 0 && Math.abs(surf - o.y) < 0.05, "standing on the tiles");
    }
  });

  const refill = () => { ST.heroStam.cur = ST.heroStam.max; ST.heroStam.winded = false; };

  /** Deepest a body point (centre and 0.3 m ring, 0.3-0.97 of his height) is inside the drawn roof. */
  function thickAt(h, p) {
    let worst = 0;
    for (const fr of [0.3, 0.55, 0.75, 0.97]) for (let k = -1; k < 8; k++) {
      const a = k * Math.PI / 4, rr = k < 0 ? 0 : 0.3;
      const x = p.x + Math.cos(a) * rr, z = p.z + Math.sin(a) * rr;
      const top = R.roofSurfaceAt(h, x, z);
      if (!(top > 0)) continue;
      const un = R.roofUnderAt(h, x, z);
      const by = p.y + fr * TALL;
      if (by > un + 0.01 && by < top - 0.01) worst = Math.max(worst, Math.min(by - un, top - by));
    }
    return worst;
  }

  /** Climb a house side like the probes. */
  function climbSide(h, side, startY) {
    const s = R.roofShapeOf(h);
    const g = side === "left" || side === "right";
    const sign = side === "left" || side === "back" ? -1 : 1;
    const off = side === "door" ? Math.min(1.7, s.wallX - 0.4) : 0;
    const nx = g ? sign : 0, nz = g ? 0 : sign;
    const dist = g ? s.wallX : side === "back" ? s.d / 2 : s.wallZ;
    const p = R.toWorld(s, h, g ? sign * (dist + 0.42) : off, g ? s.zOff : sign * (dist + 0.42));
    const n = R.toWorld(s, { x: 0, z: 0 }, nx, nz);
    C.dropCliff(); live.climbing = null; live.climbCool = 0; live.raining = false; refill();
    live.x = p.x; live.z = p.z; live.grounded = false;
    live.y = startY ? startY(h, s, p) : F.heightAt(p.x, p.z) + 1.4;
    let started = false;
    for (let i = 0; i < 4 && !started; i++) started = C.maybeStartSolid(0.11, true, 1, -n.x, -n.z);
    const frames = [];
    let r = "climb";
    if (started) for (let i = 0; i < 900; i++) {
      refill();
      r = C.tickCliff(1 / 60, 1, 0, false);
      const m = C.roofMantleNow();
      frames.push({ x: live.x, y: live.y, z: live.z, m: m ? { ...m } : null, r });
      if (r !== "climb") break;
    }
    return { s, started, frames, r };
  }
  const doorMidY = (h, s, p) => { const e = R.roofEdgeNear(h, p.x, p.z); return Math.min(e.y - 1.8, Math.max(F.heightAt(p.x, p.z) + 1.4, s.baseY + 2.2)); };

  function checkClimb(h, res, tag) {
    assert.ok(res.started, tag + " starts climbing");
    assert.equal(res.r, "off", tag + " ends standing");
    const mi = res.frames.findIndex((f) => f.m);
    assert.ok(mi >= 0, tag + " pulls up over the roof edge");
    const end = res.frames[res.frames.length - 1];
    const surf = R.roofSurfaceAt(h, end.x, end.z);
    assert.ok(surf > 0 && Math.abs(surf - end.y) < 0.05, tag + " ends on the roof");
    let grabT = null;
    for (let i = mi; i < res.frames.length; i++) {
      const f = res.frames[i];
      if (i > mi) {
        const a = res.frames[i - 1];
        const step = Math.hypot(f.x - a.x, f.y - a.y, f.z - a.z);
        assert.ok(step <= 0.151, tag + " step " + step.toFixed(3));
      }
      const d = thickAt(h, f);
      if (f.m && grabT == null) grabT = f.m.t;
      const onRoof = !f.m || f.m.phase === "knee" || f.m.phase === "stand" || f.m.phase === "done";
      // Strict once he is on the roof.
      if (onRoof) assert.ok(d <= 0.01, tag + " in the roof once on it: " + d.toFixed(3) + " at frame " + i);
      // Grab moment: the first ~0.1 s while he takes hold of the edge may overlap up to 15 cm (too small to see).
      else if (f.m && f.m.t - grabT <= 0.1) assert.ok(d <= 0.15, tag + " grab overlap " + d.toFixed(3));
      else assert.ok(d <= 0.02, tag + " in the roof " + d.toFixed(3) + " at frame " + i + " " + (f.m ? f.m.phase : "-"));
    }
    return mi;
  }

  it("door side: a closed door can be climbed and ends with the pull-up onto the roof", () => {
    for (const id of ["home", "cabin", "farm", "shop", "oak1"]) {
      const h = H.HOUSES.find((q) => q.id === id);
      checkClimb(h, climbSide(h, "door"), id + " door");
    }
  });

  it("thickness: the pull-up clears the real roof underside (soffit, fascia, barge boards)", () => {
    for (const id of ["home", "cabin", "farm", "oak0", "oak1", "shop", "ash"]) {
      const h = H.HOUSES.find((q) => q.id === id);
      for (const side of ["door", "back", "left", "right"]) checkClimb(h, climbSide(h, side), id + " " + side);
    }
  });

  it("too-high start: grabbed from door height, he slides down to the hang spot first, then pulls up", () => {
    let settled = 0;
    for (const id of ["home", "cabin", "farm", "oak0", "oak1", "shop", "ash"]) {
      const h = H.HOUSES.find((q) => q.id === id);
      const res = climbSide(h, "doorMid", doorMidY);
      const tag = id + " doorMid";
      const mi = checkClimb(h, res, tag);
      let down = 0;
      for (let i = 1; i < mi; i++) if (res.frames[i].y < res.frames[i - 1].y - 1e-4) down++;
      if (down > 0) {
        settled++;
        assert.ok(down >= 5 && down <= 10, tag + " slide lasts about 0.1-0.15 s (" + down + " frames)");
      }
    }
    assert.ok(settled >= 7, "door-height starts slide down first (" + settled + ")");
  });

  it("drop: letting go during the pull-up drops him outside the overhang", () => {
    const h = H.HOUSES.find((q) => q.id === "home");
    const s = R.roofShapeOf(h);
    const p = R.toWorld(s, h, 0, -(s.wallZ + 0.42));
    C.dropCliff(); live.climbing = null; live.climbCool = 0; refill();
    live.x = p.x; live.z = p.z; live.y = F.heightAt(p.x, p.z) + 1.4; live.grounded = false;
    for (let i = 0; i < 4 && live.climbing !== "cliff"; i++) C.maybeStartSolid(0.11, true, 1, 0, 1);
    let m = null;
    for (let i = 0; i < 900; i++) {
      refill();
      C.tickCliff(1 / 60, 1, 0, false);
      m = C.roofMantleNow();
      if (m && m.t >= 0.3) break;
    }
    assert.ok(m, "in the pull-up");
    const e = R.roofEdgeNear(h, live.x, live.z);
    const r = C.tickCliff(1 / 60, -1, 0, false);
    assert.equal(r, "fall", "back input lets go");
    const sd = (live.x - e.x) * e.nx + (live.z - e.z) * e.nz;
    assert.ok(sd >= 0.3, "drops outside the overhang (s " + sd.toFixed(2) + ")");
    assert.equal(C.roofMantleNow(), null);
  });
});

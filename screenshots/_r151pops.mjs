// Run 151: pop census. Steps the hero along ROUTE (STEP m per frame, real follow camera) and, every frame, records each
// mesh whose drawn state flips (mounted / .visible chain / camera layer). A flip is a visible "pop" when the mesh is in
// front of the camera, nearer than 0.75 x fog.far and bigger than MINPX on screen. Groups pops by owner (nearest named
// ancestor + geometry + colour) with counts and distances: pops_<TAG>.json.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const ROUTE = JSON.parse(process.env.ROUTE || "[[14,-58],[0,-100],[0,-130],[30,-122],[60,-80],[100,-40],[60,0],[0,40],[0,56],[14,-58]]");
const TAG = process.env.TAG || "v", STEP = +(process.env.STEP || 2.5), MINPX = +(process.env.MINPX || 6);
const { browser, page, L } = await boot(process.env.GFX || "low", { width: 1024, height: 768 });
await L((r) => { const l = window.__gameTest.live(); l.x = r[0][0]; l.z = r[0][1]; }, ROUTE);
await page.waitForTimeout(12000);
const res = await L(async ([R, STEP, MINPX]) => {
  const { scene, camera, gl } = window.__three;

  const V = new (Object.getPrototypeOf(camera.position).constructor)();
  const C = new (Object.getPrototypeOf(camera.position).constructor)();
  const state = new Map();
  const drawn = (m) => { if (!m.layers.test(camera.layers)) return false; for (let p = m; p; p = p.parent) if (!p.visible) return false; return true; };
  const owner = (m) => { let p = m; while (p && !p.name) p = p.parent; const col = m.material && !Array.isArray(m.material) && m.material.color ? "#" + m.material.color.getHexString() : "-"; return `${p ? p.name : "?"}|${m.geometry?.type}|${col}|${m.isInstancedMesh ? "inst" : "one"}`; };
  const pops = {}; let frames = 0;

  const H = 768, k = H / (2 * Math.tan((camera.fov * Math.PI) / 360));
  const fwd = new V.constructor();
  const tick = (where) => {
    const now = new Set();
    camera.getWorldDirection(fwd);
    const far = scene.fog ? scene.fog.far : 1e9;
    scene.traverse((m) => { if (!m.isMesh) return; now.add(m);
      const d0 = drawn(m), was = state.get(m);
      if (was !== undefined && was !== d0 || was === undefined && frames > 0 && d0) {
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const bs = m.isInstancedMesh ? (m.boundingSphere || (m.computeBoundingSphere(), m.boundingSphere)) : m.geometry.boundingSphere;
        if (bs) { C.copy(bs.center).applyMatrix4(m.matrixWorld); const e = m.matrixWorld.elements; const sc = Math.hypot(e[0], e[1], e[2]); const r = bs.radius * sc;
          V.copy(C).sub(camera.position); const d = V.length(); const front = V.dot(fwd) > -r; const px = 2 * r * k / Math.max(1, d);
          if (front && d - r < far * 0.75 && px > MINPX && r < 60) { const o = owner(m); const P = pops[o] || (pops[o] = { n: 0, ins: 0, outs: 0, d: [], at: [] }); P.n++; d0 ? P.ins++ : P.outs++; if (P.d.length < 6) { P.d.push(Math.round(d)); P.at.push(where); } } }
      }
      state.set(m, d0);
    });
    for (const m of state.keys()) if (!now.has(m)) state.delete(m);
    frames++;
  };
  const seg = []; for (let i = 1; i < R.length; i++) seg.push(Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
  for (let i = 1; i < R.length; i++) { const A = R[i - 1], B = R[i]; const n = Math.ceil(seg[i - 1] / STEP);
    for (let j = 1; j <= n; j++) { const u = j / n; const l = window.__gameTest.live(); l.x = A[0] + (B[0] - A[0]) * u; l.z = A[1] + (B[1] - A[1]) * u; l.yaw = Math.atan2(A[0] - B[0], A[1] - B[1]); l.day = 0.42;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); tick(`${Math.round(l.x)},${Math.round(l.z)}`); } }
  return { frames, pops };
}, [ROUTE, STEP, MINPX]);
const list = Object.entries(res.pops).sort((a, b) => b[1].n - a[1].n);
console.log("frames", res.frames, "owners", list.length, "pops", list.reduce((s, x) => s + x[1].n, 0));
for (const [o, p] of list.slice(0, 30)) console.log(p.n, `in ${p.ins} out ${p.outs}`, o, "d", p.d.join(","), "at", p.at.slice(0, 3).join(" "));
fs.writeFileSync(`run151/pops_${TAG}.json`, JSON.stringify(list, null, 1));
await browser.close();

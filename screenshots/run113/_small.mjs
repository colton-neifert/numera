// Run 113 small fixes: (A) grab-pull on stone mb with the sword: blade visibility per frame incl. the grab pause;
// (B) rider seat: hero hip pivot vs saddle seat top per gait; (C) gallop stop -> rear: hoof clearance per frame.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "after";
const { browser, page, L, errors } = await boot("high", { width: 640, height: 480 });
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts")); window.__field = await import(pick("/src/game/world3d/field.ts"));
  window.__gameTest.set({ hasSword: true, hasHorse: true });
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -87.4, z: 42.75 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.speed = 0; l.holding = "sword"; });
await page.waitForTimeout(800);
const A = await L(async () => {
  const l = window.__gameTest.live(), ts = window.__inp.touchState, s = window.__three.scene; const raf = () => new Promise((r) => requestAnimationFrame(r));
  let blades = []; s.traverse((o) => { if (o.name === "steel" && o.parent) blades.push(o.parent); });
  const bl = () => { s.updateMatrixWorld(true); let b = null, d = 9; for (const o of blades) { const e = o.matrixWorld.elements, q = Math.hypot(e[12] - l.x, e[14] - l.z); if (q < d) { d = q; b = o; } } return b; };
  const log = []; ts.talkHeld = true;
  for (let i = 0; i < 34; i++) { ts.stickY = i < 3 ? 0 : i < 14 ? 0.6 : i < 20 ? 0 : 0.6; if (i === 28) ts.talkHeld = false; await raf();
    const b = bl(); log.push([i, l.pulling ? "P" : "-", l.gripStow ? "S" : "-", b ? (b.visible ? "V" : "h") : "?"]); }
  ts.stickY = 0; ts.talkHeld = false; return log;
});
console.log("A", JSON.stringify(A));
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -140, z: 50 }; });
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.horseX = l.x; l.horseZ = l.z; l.yaw = 0; l.horseYaw = 0; l.mounted = true; l.mountT = 1; l.horseStam = 1; l.holding = "none";
  let S = 0; window.__S = (v) => { S = v; }; Object.defineProperty(l, "speed", { configurable: true, get: () => S, set: () => {} }); });
await page.waitForTimeout(1500);
const B = await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(), H = window.__field.heightAt; const raf = () => new Promise((r) => requestAnimationFrame(r));
  const near = (o) => { const e = o.matrixWorld.elements; return Math.hypot(e[12] - l.x, e[14] - l.z) < 3; };
  s.updateMatrixWorld(true);
  const hooves = [], saddles = [], hips = [];
  s.traverse((o) => { const p = o.geometry?.parameters;
    if (o.isMesh && o.geometry.type === "CylinderGeometry" && p.radiusTop === 0.065 && p.radiusBottom === 0.078 && p.height === 0.09 && near(o)) hooves.push(o);
    if (o.isMesh && o.geometry.type === "BoxGeometry" && p.width === 0.34 && p.height === 0.1 && p.depth === 0.42 && near(o)) saddles.push(o);
    if (o.isGroup && Math.abs(o.position.y - 0.46) < 1e-6 && Math.abs(o.position.z - 0.04) < 1e-6 && o.position.x < -0.17 && near(o)) hips.push(o); });
  const low = (o) => { const p = o.geometry.attributes.position, e = o.matrixWorld.elements; let m = { y: Infinity, x: 0, z: 0 };
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < m.y) m = { y: wy, x: e[0] * x + e[4] * y + e[8] * z + e[12], z: e[2] * x + e[6] * y + e[10] * z + e[14] }; }
    return Math.round((m.y - H(m.x, m.z)) * 100); };
  const seat = () => { const sd = saddles[0], h = hips[0]; if (!sd || !h) return null; const v = sd.localToWorld(new sd.position.constructor(0, 0.05, 0)); const w = h.getWorldPosition(new sd.position.constructor()); return Math.round((w.y - v.y) * 100); };
  const shot = () => { const cam = st.camera.clone(); const rx = Math.cos(l.yaw), rz = -Math.sin(l.yaw); cam.position.set(l.x - rx * 4.6, l.y + 1.0, l.z - rz * 4.6); cam.lookAt(l.x, l.y + 1.0, l.z); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.82); };
  const out = { n: [hooves.length, saddles.length, hips.length], seat: {}, rear: [], frames: [] };
  for (const [g, v] of [["stand", 0], ["walk", 2.5], ["trot", 6.5], ["gallop", 14]]) {
    window.__S(0); await raf(); await raf(); l.x = -140; l.z = 50; l.yaw = 0; l.horseYaw = 0; window.__S(v);
    for (let i = 0; i < 8; i++) await raf();
    const a = []; for (let i = 0; i < 20; i++) { await raf(); s.updateMatrixWorld(true); a.push(seat()); if (i === 10) out.frames.push([`seat ${g}`, shot()]); }
    out.seat[g] = a;
  }
  // gallop then stop: wait for the rear (22%/frame), force it if it never comes
  let forced = false; window.__S(0);
  for (let i = 0; i < 30 && l.horseRear < 0.9; i++) await raf();
  if (l.horseRear < 0.9) { forced = true; l.horseRear = 1; }
  for (let i = 0; i < 40; i++) { await raf(); s.updateMatrixWorld(true); out.rear.push([+l.horseRear.toFixed(2), hooves.map(low), seat()]); if (i % 6 === 1) out.frames.push([`rear ${l.horseRear.toFixed(2)}`, shot()]); if (l.horseRear < 0.02) break; }
  // heading 90 degrees: pitch must stay in her own frame (no sideways roll)
  l.yaw = Math.PI / 2; l.horseYaw = Math.PI / 2; l.horseRear = 1; out.rear90 = [];
  for (let i = 0; i < 8; i++) { await raf(); s.updateMatrixWorld(true); out.rear90.push([+l.horseRear.toFixed(2), hooves.map(low), seat()]); if (i === 3) out.frames.push([`rear90 ${l.horseRear.toFixed(2)}`, shot()]); }
  out.forced = forced; return out;
});
B.frames.forEach(([lab, u], k) => fs.writeFileSync(`screenshots/run113/${TAG}-small-${k}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run113/${TAG}-small.json`, JSON.stringify({ A, ...B, frames: B.frames.map((f) => f[0]) }));
console.log("n", B.n, "labels", JSON.stringify(B.frames.map((f) => f[0])));
for (const [g, a] of Object.entries(B.seat)) console.log("seat", g, "min", Math.min(...a), "max", Math.max(...a), JSON.stringify(a));
console.log("rear forced", B.forced); for (const r of B.rear) console.log("rear", JSON.stringify(r));
console.log("rear90", JSON.stringify(B.rear90)); console.log("errors", errors.slice(0, 3));
await browser.close();

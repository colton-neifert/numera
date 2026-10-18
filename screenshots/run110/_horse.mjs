// Run 110: horse review. Mounted in the open field (60,-30), speed pinned to walk 2.5 / trot 6.5 / gallop 14 m/s.
// Per frame: each hoof's lowest point vs the ground under it (cm), hoof sounds (sfx counter), horsePhase. Frames
// from the gameplay camera and a low side camera; then a mount and a dismount from the gameplay camera.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 768 });
page.on("crash", () => console.log("PAGE CRASHED"));
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__field = await import(pick("/src/game/world3d/field.ts"));
  window.__gameTest.set({ hasHorse: true });
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -140, z: 50 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.horseX = l.x; l.horseZ = l.z; l.yaw = 0; l.horseYaw = 0; l.mounted = true; l.mountT = 1; l.horseStam = 1; l.speed = 0;
  let S = 0; window.__S = (v) => { S = v; }; Object.defineProperty(l, "speed", { configurable: true, get: () => S, set: () => {} }); });
await page.waitForTimeout(1500);
const r = await L(async (ON) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(), H = window.__field.heightAt;
  const hooves = []; s.traverse((o) => { const p = o.geometry?.parameters; if (o.isMesh && o.geometry.type === "CylinderGeometry" && p.radiusTop === 0.065 && p.radiusBottom === 0.078 && p.height === 0.09) hooves.push(o); });
  const low = (o) => { const p = o.geometry.attributes.position, e = o.matrixWorld.elements; let m = { y: Infinity, x: 0, z: 0 };
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < m.y) m = { y: wy, x: e[0] * x + e[4] * y + e[8] * z + e[12], z: e[2] * x + e[6] * y + e[10] * z + e[14] }; }
    return Math.round((m.y - H(m.x, m.z)) * 100); };
  const near = hooves.filter((o) => { const e = o.matrixWorld.elements; return Math.hypot(e[12] - l.x, e[14] - l.z) < 3; });
  const shot = (side) => { let cam = st.camera; if (side) { cam = st.camera.clone(); const rx = Math.cos(l.yaw), rz = -Math.sin(l.yaw); cam.position.set(l.x - rx * 4.2, l.y + 0.9, l.z - rz * 4.2); cam.lookAt(l.x, l.y + 0.8, l.z); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    st.gl.render(s, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.82); };
  const out = { n: near.length, gaits: {}, frames: [] };
  for (const [name, v, off] of [["stand", 0, 1], ["walk", 2.5, 1], ["trot", 6.5, 1], ["gallop", 14, 1], ["stand", 0, 0], ["walk", 2.5, 0], ["trot", 6.5, 0], ["gallop", 14, 0]].filter(([n, v, o]) => !(ON && o)).map(([n, v, o]) => [(o ? "old " : "new ") + n, v, o])) {
    globalThis.__hlOff = Boolean(off);
    window.__S(0); for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); l.x = -140; l.z = 50; l.yaw = 0; l.horseYaw = 0; window.__S(v);
    for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
    const log = []; let h0 = (window.__sfxCount || {}).hoof || 0;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => requestAnimationFrame(r)); s.updateMatrixWorld(true);
      const h = (window.__sfxCount || {}).hoof || 0;
      log.push({ ph: +(l.horsePhase % (Math.PI * 2)).toFixed(2), c: near.map(low), snd: h - h0, gw: +(l.horseGallopW || 0).toFixed(2), sp: v }); h0 = h;
      if (i % 30 === 15) out.frames.push([`${name} game`, shot(false)]);
      if (i % 10 === 3) out.frames.push([`${name} side`, shot(true)]);
    }
    out.gaits[name] = log;
  }
  globalThis.__hlOff = false; window.__S(0);
  for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
  // dismount then mount, gameplay camera
  out.mlog = []; l.mountT = 0; l.mounted = false;
  for (let i = 0; i < 24; i++) { await new Promise((r) => requestAnimationFrame(r)); out.mlog.push(['d', l.mounted, +(l.dismountT||0).toFixed(2), +(l.mountT||0).toFixed(2)]); if (i % 5 === 2 && l.dismountT > 0) out.frames.push([`dismount ${l.dismountT.toFixed(2)}`, shot(false)]); }
  for (let i = 0; i < 8; i++) await new Promise((r) => requestAnimationFrame(r));
  l.mountCool = 0; l.mountT = 0.01;
  for (let i = 0; i < 60; i++) { await new Promise((r) => requestAnimationFrame(r)); out.mlog.push(['m', l.mounted, +(l.mountT||0).toFixed(2), +(l.mountPose||0).toFixed(2)]); if (i % 5 === 2 && !l.mounted) out.frames.push([`mount ${l.mountT.toFixed(2)} p${(l.mountPose || 0).toFixed(2)}`, shot(false)]); if (l.mounted) break; }
  out.frames.push([`mounted`, shot(false)]);
  return out;
}, Boolean(process.env.ONLY_NEW));
r.mlog = r.mlog || [];
r.frames.forEach(([lab, u], k) => fs.writeFileSync(`screenshots/run110/${TAG}-horse-${k}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run110/${TAG}-horse.json`, JSON.stringify({ n: r.n, gaits: r.gaits, labels: r.frames.map((f) => f[0]), mlog: r.mlog }));
console.log('mlog', JSON.stringify(r.mlog));
console.log("hooves", r.n, "labels", JSON.stringify(r.frames.map((f) => f[0])));
for (const [g, log] of Object.entries(r.gaits)) {
  const mins = [0, 1, 2, 3].map((j) => Math.min(...log.map((e) => e.c[j])));
  const maxs = [0, 1, 2, 3].map((j) => Math.max(...log.map((e) => e.c[j])));
  // at each sound: lowest hoof clearance; frames with no hoof within 3 cm of the ground
  const atSnd = log.filter((e) => e.snd).map((e) => Math.min(...e.c));
  const air = log.filter((e) => Math.min(...e.c) > 3).length;
  console.log(g, "min", mins, "max", maxs, "sounds", log.reduce((a, e) => a + e.snd, 0), "lowestAtSound", JSON.stringify(atSnd), "framesNoHoofDown", air, "/", log.length);
}
console.log("errors", errors.slice(0, 3));
await browser.close();

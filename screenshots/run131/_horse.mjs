// Run 131 (from run130/_horse.mjs): horse survey in-world. Idle runs last: dismounted with horseLeft set at the spot so she waits there. Also logs the rider's head turn (live.gazeA, rad).
// Run 130: States: idle (unridden), ridden stand / walk / gallop. Four views each (front = the
// horse's forward, -z of the rig at yaw 0), plus per-state hoof depth (lowest hoof vertex vs heightAt, cm, < 0 = in
// the ground) over 20 frames. Speed is forced (as run115/_seat.mjs); the hero is reset to the spot every frame.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "survey";
const { browser, page, L, errors } = await boot("high", { width: 420, height: 420 });
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__field = await import(pick("/src/game/world3d/field.ts"));
  window.__gameTest.set({ hasSword: true, hasHorse: true });
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.noBlink = true; l.warpTo = { x: -140, z: 50 };
});
await page.waitForTimeout(4000);
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -140, z: 50 }; });
await page.waitForTimeout(4000);
const out = {};
for (const [st8, v, ride] of [["ridden", 0, true], ["walk", 2.5, true], ["gallop", 14, true], ["idle", 0, false]]) {
  const r = await L(async ([v, ride]) => {
    const st = window.__three, s = st.scene, l = window.__gameTest.live(), H = window.__field.heightAt; const raf = () => new Promise((r) => requestAnimationFrame(r));
    if (!window.__S) { let S = 0; window.__S = (q) => { S = q; }; Object.defineProperty(l, "speed", { configurable: true, get: () => S, set: () => {} }); }
    window.__S(0); await raf();
    const X = -140, Z = 50;
    if (ride) { l.x = X; l.z = Z; l.horseX = X; l.horseZ = Z; l.yaw = 0; l.horseYaw = 0; l.mounted = true; l.mountT = 1; l.horseStam = 1; l.holding = "none"; }
    else { l.mounted = false; l.mountT = 0; l.horseLeft = { x: X, z: Z }; l.horseX = X; l.horseZ = Z; l.horseYaw = 0; l.x = X + 4; l.z = Z + 3; }
    for (let i = 0; i < 4; i++) await raf();
    window.__S(v);
    const hooves = []; s.updateMatrixWorld(true);
    s.traverse((o) => { const p = o.geometry?.parameters; if (o.isMesh && (o.name === "horseHoof" || (o.geometry.type === "CylinderGeometry" && p.radiusTop === 0.065 && p.radiusBottom === 0.078 && p.height === 0.09))) { const e = o.matrixWorld.elements; if (Math.hypot(e[12] - X, e[14] - Z) < 4) hooves.push(o); } });
    const low = (o) => { const p = o.geometry.attributes.position, e = o.matrixWorld.elements; let m = Infinity, mx = 0, mz = 0;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < m) { m = wy; mx = e[0] * x + e[4] * y + e[8] * z + e[12]; mz = e[2] * x + e[6] * y + e[10] * z + e[14]; } }
      return Math.round((m - H(mx, mz)) * 100); };
    const depth = [], gaze = [];
    let hx = X, hz = Z, hy = H(X, Z);
    const shots = [];
    for (let i = 0; i < 20; i++) {
      if (ride) { l.x = X; l.z = Z; l.yaw = 0; }
      await raf(); s.updateMatrixWorld(true);
      depth.push(hooves.map(low)); gaze.push(Math.abs(l.gazeA || 0));
      if (i === 12) {
        hx = l.horseX ?? X; hz = l.horseZ ?? Z; hy = H(hx, hz);
        const yaw = l.horseYaw ?? 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
        for (const [dx, dz] of [[fx, fz], [rx, rz], [-fx, -fz], [(fx + rx) * 0.7, (fz + rz) * 0.7]]) {
          const cam = st.camera.clone(); cam.position.set(hx + dx * 5.2, hy + 1.6, hz + dz * 5.2); cam.lookAt(hx, hy + 1.0, hz); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); shots.push(st.gl.domElement.toDataURL("image/jpeg", 0.85)); }
      }
    }
    window.__S(0);
    return { n: hooves.length, depth, shots, gaze: +Math.max(...gaze).toFixed(2) };
  }, [v, ride]);
  ["front", "side", "back", "three"].forEach((c, i) => fs.writeFileSync(`screenshots/run131/${TAG}-horse-${st8}-${c}.jpg`, Buffer.from(r.shots[i].split(",")[1], "base64")));
  const flat = r.depth.flat(); out[st8] = { hooves: r.n, min: Math.min(...flat), max: Math.max(...flat), headTurnMax: r.gaze };
  console.log(st8, JSON.stringify(out[st8]));
}
fs.writeFileSync(`screenshots/run131/${TAG}-horse.json`, JSON.stringify(out));
console.log("errors", errors.slice(0, 3));
await browser.close();

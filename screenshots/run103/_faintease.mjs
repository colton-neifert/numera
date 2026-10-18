// Run 103 (copy of run102/_faintease.mjs, output to run103): does the faint kneel dip the legs into the ground while it eases in? Starts a real faint
// (passedOut, wakeT from 0; the game warps him home at 1.5 s) and logs, every rendered frame, wakeT and the
// lowest leg vertex vs the standing sole height (cm, negative = in the ground). Side frames saved too.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const { browser, page, L, errors } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1500);
const r = await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live();
  const low = () => Math.min(...["heroLegL", "heroLegR"].map((nm) => { const o = s.getObjectByName(nm); o.updateWorldMatrix(true, true); let m = Infinity;
    o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
      for (let i = 0; i < p.count; i++) { const wy = e[1] * p.getX(i) + e[5] * p.getY(i) + e[9] * p.getZ(i) + e[13]; if (wy < m) m = wy; } }); return m - l.y; }));
  const base = low();
  l.passedOut = true; l.wakeT = 0;
  const log = [], frames = [];
  while (l.passedOut && log.length < 60) {
    await new Promise((res) => requestAnimationFrame(res));
    log.push({ t: +l.wakeT.toFixed(2), cm: +((low() - base) * 100).toFixed(1) });
    if (log.length % 2 === 0 && frames.length < 8) { const cam = st.camera.clone(); cam.position.set(l.x + 3, l.y + 0.8, l.z); cam.lookAt(l.x, l.y + 0.55, l.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.85)); }
  }
  return { log, frames };
});
r.frames.forEach((u, i) => fs.writeFileSync(`screenshots/run103/${TAG}-faintease-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run103/${TAG}-faintease.json`, JSON.stringify(r.log));
console.log(r.log.map((e) => `${e.t}:${e.cm}`).join(" "));
console.log("min", Math.min(...r.log.map((e) => e.cm)), "errors", errors.slice(0, 3));
await browser.close();

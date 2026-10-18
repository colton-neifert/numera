// Run 125: four views (front = the rig's -z, right, back, left) of chosen NPCs, real y from the npc-<id> group, blinks off.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "views";
const ONLY = JSON.parse(process.env.ONLY || '["cobb","rook"]');
const { browser, page, L } = await boot("high", { width: 480, height: 480 });
await L((w) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.noBlink = true; if (w) l.warpTo = { x: w[0], z: w[1] }; }, JSON.parse(process.env.WARP || "null"));
await page.waitForTimeout(6000);
const r = await L(async (only) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(); const out = [];
  for (const id of only) {
    const g = s.getObjectByName(`npc-${id}`); if (!g) { out.push({ id, missing: true }); continue; }
    const p = g.position, yaw = g.rotation.y; const shots = [];
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const fx = -Math.sin(yaw + a), fz = -Math.cos(yaw + a); const cam = st.camera.clone();
      cam.position.set(p.x + fx * 3, p.y + 1.3, p.z + fz * 3); cam.lookAt(p.x, p.y + 1.0, p.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); shots.push(st.gl.domElement.toDataURL("image/jpeg", 0.85)); }
    out.push({ id, x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1), yaw: +yaw.toFixed(2), hero: [+l.x.toFixed(1), +l.z.toFixed(1)], shots });
  }
  return out;
}, ONLY);
for (const e of r) { (e.shots || []).forEach((u, i) => fs.writeFileSync(`screenshots/run125/${TAG}-${e.id}-${i}.jpg`, Buffer.from(u.split(",")[1], "base64"))); delete e.shots; console.log(JSON.stringify(e)); }
await browser.close();

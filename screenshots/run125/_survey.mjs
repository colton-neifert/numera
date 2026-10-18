// Run 125: fresh-eyes survey. Front close-ups (rig faces -z: forward = (-sin yaw, -cos yaw)) of the NPCs near the hero,
// the hero idle, and a 2-frame-apart pair per NPC to see whether idles move. TAG names the shots.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "survey";
const WARP = JSON.parse(process.env.WARP || "null");
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
await L((w) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; if (w) l.warpTo = { x: w[0], z: w[1] }; }, WARP);
await page.waitForTimeout(6000);
const r = await L(async (only) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live();
  const ids = Object.entries(l.npcPos || {}).filter(([, p]) => p && Number.isFinite(p.x)).map(([id, p]) => ({ id, d: Math.hypot(p.x - l.x, p.z - l.z) }))
    .sort((a, b) => a.d - b.d).filter((e) => !only || only.includes(e.id)).slice(0, 10);
  const shot = (x, y, z, yaw, dist, hgt, fov) => { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); const cam = st.camera.clone(); cam.position.set(x + fx * dist, y + hgt, z + fz * dist);
    cam.lookAt(x, y + hgt * 0.8, z); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.85); };
  const out = [];
  for (const { id, d } of ids) {
    const p = l.npcPos[id]; const y = p.y ?? window.__gameTest.live().y;
    const a = shot(p.x, y, p.z, p.yaw ?? 0, p.kid ? 2.2 : 2.8, p.kid ? 0.9 : 1.25, 40);
    for (let k = 0; k < 6; k++) await new Promise((res) => requestAnimationFrame(res));
    const q = l.npcPos[id]; const b = shot(q.x, y, q.z, q.yaw ?? 0, q.kid ? 2.2 : 2.8, q.kid ? 0.9 : 1.25, 40);
    out.push({ id, d: +d.toFixed(1), yaw: +(p.yaw ?? 0).toFixed(2), kid: !!p.kid, keys: Object.keys(p).join(","), a, b });
  }
  out.push({ id: "hero", a: shot(l.x, l.y, l.z, l.yaw, 2.8, 1.25, 40), b: shot(l.x, l.y, l.z, l.yaw + Math.PI / 2, 2.8, 1.25, 40) });
  return out;
}, JSON.parse(process.env.ONLY || "null"));
for (const e of r) { for (const k of ["a", "b"]) fs.writeFileSync(`screenshots/run125/${TAG}-${e.id}-${k}.jpg`, Buffer.from(e[k].split(",")[1], "base64")); delete e.a; delete e.b; console.log(JSON.stringify(e)); }
await browser.close();

// Run 106: climbing (pinned climb flags, climbPhase running), worst thigh poke through the tunic skirt (cm, > 0 =
// through), measured in the skirt's own lathe space, over 10 frames per setting. V = list of TEMP __clT settings
// [tip share, flare] (probe only; "null" = shipped code).
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "climb";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0;
  const p = { climbing: () => "wall", climbV: () => 0.6, climbPhase: () => performance.now() * 0.005 };
  for (const k in p) Object.defineProperty(l, k, { configurable: true, get: p[k], set: () => {} }); });
await page.waitForTimeout(1500);
const V = JSON.parse(process.env.V || "[null]");
const res = {};
for (const v of V) {
  await L((v) => { globalThis.__clT = v ?? undefined; }, v);
  const r = await L(async (shots) => {
    const st = window.__three, s = st.scene, l = window.__gameTest.live();
    const PROF = [[0.2, 0.11], [0.226, 0.1], [0.232, 0.03], [0.236, 0.004], [0.262, -0.025], [0.272, -0.07], [0.282, -0.13], [0.288, -0.175]];
    const R = (y) => { for (let i = 0; i < PROF.length - 1; i++) { const [r0, y0] = PROF[i], [r1, y1] = PROF[i + 1]; if (y <= y0 && y >= y1) return r0 + ((y0 - y) / (y0 - y1)) * (r1 - r0); } return null; };
    let skirt = null; s.traverse((o) => { if (!skirt && o.isMesh && o.geometry.type === "LatheGeometry" && o.geometry.parameters.points.length === 10 && Math.abs(o.geometry.parameters.points[0].x - 0.26) < 1e-6) skirt = o; });
    const th = ["heroLegL", "heroLegR"].map((n) => s.getObjectByName(n).children.find((c) => c.isMesh));
    const V3 = skirt.position.clone(); const out = [], frames = [];
    for (let f = 0; f < 10; f++) {
      await new Promise((r) => setTimeout(r, 140)); await new Promise((r) => requestAnimationFrame(r));
      s.updateMatrixWorld(true); const M = skirt.matrixWorld.clone().invert(); let w = -1;
      for (const t of th) { const p = t.geometry.attributes.position; for (let i = 0; i < p.count; i++) { V3.fromBufferAttribute(p, i).applyMatrix4(t.matrixWorld).applyMatrix4(M); const rr = R(V3.y); if (rr === null) continue; w = Math.max(w, Math.hypot(V3.x, V3.z) - rr); } }
      out.push(+(w * 105).toFixed(1));
      if (shots && f % 3 === 0) { const cam = st.camera.clone(); cam.position.set(l.x + 2.6, l.y + 0.8, l.z); cam.lookAt(l.x, l.y + 0.5, l.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.85)); }
    }
    return { out, frames };
  }, true);
  const k = JSON.stringify(v);
  r.frames.forEach((u, i) => fs.writeFileSync(`screenshots/run106/${TAG}-${k === "null" ? "ship" : k.replace(/[^0-9.]+/g, "_")}-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
  res[k] = r.out; console.log(k, "worst", Math.max(...r.out), r.out.join(" "));
}
fs.writeFileSync(`screenshots/run106/${TAG}-climbskirt.json`, JSON.stringify(res));
await browser.close();

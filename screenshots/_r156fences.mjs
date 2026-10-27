// Run 156 WALL_AUDIT: which village fence runs (solid in collideVillage) are actually drawn?
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 20, z: -80 }; }); await page.waitForTimeout(2000); }
await page.waitForTimeout(1500);
const r = await L(() => {
  const st = window.__three; const V = st.camera.position.constructor; const rc = st.raycaster;
  st.scene.traverse((o) => { if (o.isInstancedMesh) o.computeBoundingSphere(); });
  return window.__fenceRuns().map((s, i) => {
    const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    let hits = 0, n = 0;
    for (let t = 0.1; t < 0.95; t += 0.12) {
      if (s.gate && Math.abs(t - s.gate.t) * len < s.gate.w * 0.6) continue;
      const x = s.ax + dx * t, z = s.az + dz * t;
      rc.far = 400; rc.set(new V(x, 200, z), new V(0, -1, 0));
      const g = rc.intersectObject(st.scene, true)[0]; const gy = g ? g.point.y : 0;
      n++;
      let hit = false;
      for (const hy of [0.35, 0.6, 0.85]) {
        rc.far = 1.6; rc.set(new V(x - nx * 0.8, gy + hy, z - nz * 0.8), new V(nx, 0, nz));
        if (rc.intersectObject(st.scene, true).some((h) => h.distance > 0.3 && h.distance < 1.3)) { hit = true; break; }
      }
      if (hit) hits++;
    }
    return { i, ax: +s.ax.toFixed(1), az: +s.az.toFixed(1), bx: +s.bx.toFixed(1), bz: +s.bz.toFixed(1), drawn: `${hits}/${n}` };
  });
});
for (const x of r) console.log(JSON.stringify(x));
await browser.close();

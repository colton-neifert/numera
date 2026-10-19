// Run 148 pass 2: trees from the real gameplay camera (behind the hero). SPOTS=[[x,z,lookX,lookZ],...]: hero held at x,z,
// facing (yaw and camYaw) toward lookX,lookZ; the page itself is screenshotted. GFX=high|low. -> screenshots/<DIR>/play_<TAG>_<i>.jpg
import { boot } from "./_r26lib.mjs";
const S = JSON.parse(process.env.SPOTS);
const TAG = process.env.TAG || "v", DIR = process.env.DIR || "run148";
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 1024, height: 700 });
let k = 0;
for (const [x, z, lx, lz] of S) {
  // The follow camera sits at hero + (sin yaw, cos yaw) * 8.6, so it looks along -(sin, cos): face yaw away from the target.
  const yaw = Math.atan2(x - lx, z - lz);
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z, yaw];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.day = 0.42; l.speed = 0; requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
  for (let i = 0; i < 30; i++) { await page.waitForTimeout(1000); const ok = await L(([x, z]) => { const c = window.__three.camera.position; return Math.hypot(c.x - x, c.z - z) < 16; }, [x, z]); if (ok && i > 6) break; }
  await page.waitForTimeout(2500);
  const name = `screenshots/${DIR}/play_${TAG}_${k++}.jpg`;
  await page.screenshot({ path: name, type: "jpeg", quality: 85 });
  console.log(name, x, z, "->", lx, lz);
}
await browser.close();

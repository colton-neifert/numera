// Run 120: walk-up to the castle gate at the gameplay (chase) camera. Held spots on the road from the field to the
// drawbridge, day. TAG names the shots; also logs draw calls.
import { boot } from "./_r26lib.mjs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const spots = JSON.parse(process.env.SPOTS || "[[0,-10],[0,20],[0,42],[0,58]]");
const hold = (x, z, yaw) => L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z, yaw];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; l.day = 0.36; requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
const settle = async () => { for (let i = 0; i < 30; i++) { await page.waitForTimeout(1500); const d = await L(() => { const c = window.__three.camera.position, l = window.__gameTest.live(); return Math.hypot(c.x - l.x, c.z - l.z); }); if (d < 12) break; } await page.waitForTimeout(3000); };
for (const [x, z] of spots) {
  await hold(x, z, Math.PI); await settle();
  const info = await L(() => { const r = window.__three.gl.info.render; return { calls: r.calls, tris: r.triangles, gate: window.__gameTest.live().day }; });
  console.log(TAG, x, z, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/run120/castle-${z}-${TAG}.jpg`, quality: 72 });
}
await browser.close();

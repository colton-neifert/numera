// Run 124 (from run120 _r120castle): walk-up to the castle gate at the gameplay (chase) camera. Held spots on the road from the field to the
// drawbridge, day. TAG names the shots; also logs draw calls.
import { boot } from "../_r26lib.mjs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const spots = JSON.parse(process.env.SPOTS || "[[0,-10],[0,42],[0,50],[0,58]]");
const hold = (x, z, yaw) => L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z, yaw];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; l.day = 0.36; requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
const settle = async () => { for (let i = 0; i < 30; i++) { await page.waitForTimeout(1500); const d = await L(() => { const c = window.__three.camera.position, l = window.__gameTest.live(); return Math.hypot(c.x - l.x, c.z - l.z); }); if (d < 12) break; } await page.waitForTimeout(3000); };
for (const [x, z] of spots) {
  await hold(x, z, Math.PI); await settle();
  const info = await L(() => { const r = window.__three.gl.info.render; const cam = window.__three.camera; const V = cam.position.clone(); const d = new V.constructor(0, 1, 0.5).unproject(cam).sub(V).normalize(); const t = (78 - V.z) / d.z; const l = window.__gameTest.live(); const top = t > 0 ? V.y + d.y * t - l.y : null; return { calls: r.calls, camDist: +Math.hypot(V.x - l.x, V.z - l.z).toFixed(2), camUp: +(V.y - l.y).toFixed(2), topAtGateWall: top === null ? null : +top.toFixed(1) }; });
  console.log(TAG, x, z, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/run124/gate-${z}-${TAG}.jpg`, quality: 72 });
}
await browser.close();

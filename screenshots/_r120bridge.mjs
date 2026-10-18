// Run 120: the keep-road "broken span" (WOW_BRIDGE (0.2,-10)) at the chase camera: walking up the road, standing on
// it, and from the side. TAG names the shots.
import { boot } from "./_r26lib.mjs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const spots = [["road", 0, -18, yawTo(0, -18, 0, -10)], ["on", 0, -10, Math.PI], ["side", 7, -12, yawTo(7, -12, 0, -10)]];
const hold = (x, z, yaw) => L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z, yaw];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; l.day = 0.36; requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
const settle = async () => { for (let i = 0; i < 30; i++) { await page.waitForTimeout(1500); const d = await L(() => { const c = window.__three.camera.position, l = window.__gameTest.live(); return Math.hypot(c.x - l.x, c.z - l.z); }); if (d < 12) break; } await page.waitForTimeout(3000); };
for (const [name, x, z, yaw] of spots) { await hold(x, z, yaw); await settle(); await page.screenshot({ path: `screenshots/run120/bridge-${name}-${TAG}.jpg`, quality: 72 }); }
await browser.close();

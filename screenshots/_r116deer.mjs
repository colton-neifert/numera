// Run 116: real walk through the new Deer Trail gap in the ring, from the field side toward the hush mouth.
// Logs distance from the ring centre (wall band ~210-232 m here) before/after, and shoots the gap.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const r = () => L(() => { const l = window.__gameTest.live(); return [l.x.toFixed(1), l.z.toFixed(1), Math.hypot(l.x, l.z + 8).toFixed(1)]; });
await L(([y]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.x = -84; l.z = -190; l.yaw = y; l.camYaw = y; l.speed = 0; }, [yawTo(-84, -190, -146, -226)]);
await page.waitForTimeout(6000);
await page.screenshot({ path: "screenshots/run116/deer-gap.jpg", quality: 72 });
console.log("start", await r());
await page.keyboard.down("w");
const p0 = await L(() => window.__gameTest.live().playT);
for (let i = 0; i < 400; i++) { await page.waitForTimeout(500); const t = await L(() => window.__gameTest.live().playT); if (t - p0 > 9) break;
  await L(([tx, tz]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(tx - l.x), -(tz - l.z)); }, [-150, -228]); }
await page.keyboard.up("w");
console.log("after walk", await r());
await page.waitForTimeout(3000);
await page.screenshot({ path: "screenshots/run116/deer-through.jpg", quality: 72 });
await browser.close();

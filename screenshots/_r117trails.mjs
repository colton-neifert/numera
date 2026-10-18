// Run 117: the cliff trail start (Side Cave) and the south trail at the canyon, held chase-cam shots. TAG=before|after.
import { boot } from "./_r26lib.mjs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const spots = [["cliff", -150, -160, yawTo(-150, -160, -172, -182)], ["south", -196, -262, yawTo(-196, -262, -198, -300)], ["river", -198, -280, yawTo(-198, -280, -206, -306)]];
for (const [name, x, z, yaw] of spots) {
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z, yaw];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; } requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
  await page.waitForTimeout(22000);
  await page.screenshot({ path: `screenshots/run117/trail-${name}-${TAG}.jpg`, quality: 72 });
}
await browser.close();

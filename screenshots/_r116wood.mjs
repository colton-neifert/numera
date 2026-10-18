// Run 116: hush wood look. Day, chase camera, three spots held every frame: the mouth looking in, mid-bowl looking
// at the pool, the pool's south bank looking north. Logs renderer draw calls / triangles at each.
import { boot } from "./_r26lib.mjs";
const TAG = process.env.TAG || "after";
const Q = process.env.GFX || "high";
const DIR = process.env.DIR || "run116";
const { browser, page, L } = await boot(Q, { width: 640, height: 480 });
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const spots = [["mouth", -146, -229, yawTo(-146, -229, -196, -228)], ["mid", -172, -238, yawTo(-172, -238, -206, -228)], ["bank", -198, -246, yawTo(-198, -246, -200, -200)]];
for (const [name, x, z, yaw] of spots) {
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z, yaw];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; } requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
  await page.waitForTimeout(9000);
  const info = await L(() => { const r = window.__three.gl.info.render; return { calls: r.calls, tris: r.triangles }; });
  console.log(TAG, Q, name, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/${DIR}/wood-${name}-${Q}-${TAG}.jpg`, quality: 72 });
}
await browser.close();

// Run 117: quick field survey for dull stretches. Held chase-cam shots at spread spots inside the ring; logs calls.
import { boot } from "./_r26lib.mjs";
const SP = JSON.parse(process.env.SPOTS || "[[120,60,0],[-120,40,1.6],[150,-120,0.8],[60,130,3.1],[-70,130,2.4],[190,10,-1.6]]");
const TAG = process.env.TAG || "s";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
for (const [x, z, yaw] of SP) {
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z, yaw];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.camYaw = h[2]; l.speed = 0; } requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
  await page.waitForTimeout(20000);
  const info = await L(() => { const r = window.__three.gl.info.render; return { calls: r.calls, tris: r.triangles }; });
  console.log(TAG, x, z, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/${process.env.DIR || "run117"}/${TAG}_${x}_${z}.jpg`, quality: 70 });
}
await browser.close();

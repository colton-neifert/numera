import { boot } from "../run55/_lib.mjs";
// In game (the viewer forces ocarina off): play the flute and look at the hero's face, front and side.
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
await L(() => { const l = window.__gameTest.live(); Object.defineProperty(l, "ocarina", { configurable: true, get: () => true, set: () => {} }); });
await page.waitForTimeout(1500);
for (const [n, a] of [["front", 0], ["q34", Math.PI * 0.25], ["side", Math.PI / 2]]) {
  await L(([a, d]) => { const l = window.__gameTest.live(); const ang = l.yaw + a; l.shotCam = { x: l.x - Math.sin(ang) * d, y: l.y + 1.55, z: l.z - Math.cos(ang) * d, lx: l.x, ly: l.y + 1.3, lz: l.z }; }, [a, +process.env.D || 1.7]);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `screenshots/run85/${process.env.TAG || "after"}-flute-game-${n}.png`, clip: { x: 287, y: 64, width: 450, height: 500 }, timeout: 120000 });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();

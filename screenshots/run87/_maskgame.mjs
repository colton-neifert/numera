import { boot } from "../run55/_lib.mjs";
// In game at Oakstead in daylight: the hero wearing the mask, front and 3/4.
const tag = process.argv[2] || "after";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
await L(() => { const l = window.__gameTest.live(); Object.defineProperty(l, "hat", { configurable: true, get: () => "mask", set: () => {} }); });
await page.waitForTimeout(1500);
for (const [n, a, d] of [["front", 0, 2.6], ["q34", Math.PI * 0.25, 2.6]]) {
  await L(([a, d]) => { const l = window.__gameTest.live(); const ang = l.yaw + a; l.shotCam = { x: l.x - Math.sin(ang) * d, y: l.y + 1.55, z: l.z - Math.cos(ang) * d, lx: l.x, ly: l.y + 1.3, lz: l.z }; }, [a, d]);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `screenshots/run87/${tag}-mask-game-${n}.png`, timeout: 120000 });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();

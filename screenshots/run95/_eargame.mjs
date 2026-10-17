import { boot } from "../run55/_lib.mjs";
// In game at Oakstead daylight: close shots of the hero's ears from the front, 3/4 front, and the back, from a little
// above (the inner ear faces forward and up).
const tag = process.argv[2] || "after";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
for (const [n, a, up] of [["front", 0, 0.55], ["q34", Math.PI * 0.3, 0.45], ["back", Math.PI, 0.45], ["backq34", Math.PI * 0.75, 0.4]]) {
  await L(([a, up]) => { const l = window.__gameTest.live(); const ang = l.yaw + a; const hy = l.y + 1.62; l.shotCam = { x: l.x - Math.sin(ang) * 1.25, y: hy + up, z: l.z - Math.cos(ang) * 1.25, lx: l.x, ly: hy, lz: l.z }; }, [a, up]);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `screenshots/run95/${tag}-eargame-${n}.png`, clip: { x: 212, y: 84, width: 600, height: 450 }, timeout: 120000 });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();

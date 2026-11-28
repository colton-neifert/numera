// Run 340: deterministic sink frames (the sink clock is pinned per shot).
import { boot, hold, release, snap } from "./_qa340.mjs";
const out = "screenshots/run340/lava";
const V = { x: -900, z: 870 };
const px = V.x + Math.cos(-0.55) * 270, pz = V.z + Math.sin(-0.55) * 270;
const { browser, page } = await boot(process.env.Q || "low");
await hold(page, { x: px + 14, z: pz, heroY: "g+0", cam: { x: px + 10, y: 200, z: pz - 20, lx: px, ly: 0, lz: pz } });
await page.waitForTimeout(8000);
await release(page);
await page.evaluate(({ px, pz }) => {
  const L = window.__gameTest.live();
  L.x = px; L.z = pz; L.y = window.__controlsTest.getHeight(px, pz) + 4; L.grounded = false; L.speed = 0; L.yaw = 0.6;
  const tick = () => {
    const sk = L.lavaSink;
    if (sk && window.__sinkHold != null) { sk.t = window.__sinkHold; sk.died = true; }
    const sy = sk ? sk.surf : 87;
    const c = { x: px + 2.2, y: sy + 0.8, z: pz + 3.0, lx: px, ly: sy + 0.3, lz: pz };
    L.shotCam = c; window.__controlsTest.setShot(c);
    requestAnimationFrame(tick);
  };
  tick();
}, { px, pz });
for (let i = 0; i < 100; i++) { if (await page.evaluate(() => Boolean(window.__gameTest.live().lavaSink))) break; await page.waitForTimeout(100); }
for (const [name, t] of [["a", 0.5], ["b", 1.2], ["c", 1.75], ["d", 2.3]]) {
  await page.evaluate((t) => { window.__sinkHold = t; }, t);
  await page.waitForTimeout(1500);
  await snap(page, `${out}/sinkpin-${name}.png`);
}
await browser.close();

// Run 340 deep-lava sink QA: drop the hero into a big pool, log the sink, take frames, check respawn + save.
import { boot, hold, release, snap } from "./_qa340.mjs";
const out = "screenshots/run340/lava";
const V = { x: -900, z: 870 };
const px = V.x + Math.cos(-0.55) * 270, pz = V.z + Math.sin(-0.55) * 270;
const { browser, page } = await boot(process.env.Q || "low");
// first get the area loaded
await hold(page, { x: px + 14, z: pz, heroY: "g+0", cam: { x: px + 10, y: 200, z: pz - 20, lx: px, ly: 0, lz: pz } });
await page.waitForTimeout(8000);
await release(page);
const st = () => page.evaluate(() => { const L = window.__gameTest.live(); const g = window.__gameTest.get(); return { t: L.lavaSink ? +L.lavaSink.t.toFixed(2) : null, y: +L.y.toFixed(2), hp: g.hp, out: L.passedOut, wake: +L.wakeT.toFixed(2), x: +L.x.toFixed(0), z: +L.z.toFixed(0), screen: g.screen }; });
await page.evaluate(({ px, pz }) => {
  const L = window.__gameTest.live();
  L.x = px; L.z = pz; L.y = window.__controlsTest.getHeight(px, pz) + 4; L.grounded = false; L.speed = 0; L.yaw = 0.6;
  const fl = window.__controlsTest.getHeight(px, pz);
  const tick = () => {
    const sk = L.lavaSink;
    const sy = sk ? sk.surf : fl + 1;
    const c = { x: px + 2.6, y: sy + 0.9, z: pz + 3.4, lx: px, ly: sy + 0.1, lz: pz };
    L.shotCam = c; window.__controlsTest.setShot(c);
    requestAnimationFrame(tick);
  };
  tick();
}, { px, pz });
const frames = [];
let shot = 0;
for (let i = 0; i < 120; i++) {
  const s = await st();
  frames.push(s);
  if (s.t != null && ((shot === 0 && s.t > 0.15) || (shot === 1 && s.t > 0.9) || (shot === 2 && s.t > 1.7) || (shot === 3 && s.t > 2.3))) {
    await snap(page, `${out}/sink-${shot}.png`);
    shot++;
  }
  if (s.out && s.wake > 1.6) break;
  if (s.t == null && frames.length > 3 && frames.at(-2).t != null && !s.out) break;
  await page.waitForTimeout(120);
}
console.log(JSON.stringify(frames.filter((_, i) => i % 6 === 0)));
await page.waitForTimeout(3500);
console.log("after respawn", JSON.stringify(await st()));
console.log("sink cleared", await page.evaluate(() => window.__gameTest.live().lavaSink));
await browser.close();

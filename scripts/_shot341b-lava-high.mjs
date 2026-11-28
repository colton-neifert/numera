import { boot, hold, release, snap } from "./_qa340.mjs";
const out = "screenshots/run341b/lava";
const V = { x: -900, z: 870 };
const { browser, page } = await boot(process.env.Q || "low");
let calm = 0;
for (let i = 0; i < 40 && calm < 5; i++) {
  const busy = await page.evaluate(() => { const L = window.__gameTest.live(); return Boolean(L.cine || L.flyover || L.shotCam); });
  const sk = page.getByRole("button", { name: /skip/i }).first();
  const has = (await sk.count()) > 0;
  if (has) await sk.click({ force: true }).catch(() => {});
  calm = busy || has ? 0 : calm + 1;
  await page.waitForTimeout(500);
}
const cam = { x: V.x + 30, y: 640, z: V.z - 150, lx: V.x, ly: 0, lz: V.z - 10 };
await hold(page, { x: V.x + 160, z: V.z - 130, heroY: "g+0", cam });
await page.waitForTimeout(4000);
await snap(page, `${out}/rivers-high.png`);
await release(page);
await browser.close();

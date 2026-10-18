// Run 136: bazaar board framing on iPad sizes. VW,VH viewport, TAG, SHOP x (default Bram -8.6). Logs hero/camera; shot run136/baz_<TAG>_<VW>.jpg
import { boot } from "./run55/_lib.mjs";
const VW = +(process.env.VW || 1024), VH = +(process.env.VH || 768), TAG = process.env.TAG || "before", SX = +(process.env.SX ?? -8.6);
const { browser, page, errors, L } = await boot("low", { width: VW, height: VH }, true);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
await L((sx) => { const l = window.__gameTest.live(); l.warpTo = { x: sx, z: 85.1 }; }, SX);
await page.waitForTimeout(12000);
await page.keyboard.press("f");
await page.waitForTimeout(3500);
const info = await L(() => {
  const l = window.__gameTest.live(); const c = window.__three.camera;
  return { shop: l.bazaar?.shop ?? null, hero: [+l.x.toFixed(2), +l.y.toFixed(2), +l.z.toFixed(2), +l.yaw.toFixed(2)], cam: [+c.position.x.toFixed(2), +c.position.y.toFixed(2), +c.position.z.toFixed(2)], dist: +Math.hypot(c.position.x - l.x, c.position.z - l.z).toFixed(2), fov: c.fov };
});
console.log(JSON.stringify(info));
await page.screenshot({ path: `screenshots/run136/baz_${TAG}_${VW}.jpg`, quality: 70 });
console.log("errors", errors.length, errors.slice(0, 2));
await browser.close();

// Run 161 HAIR_WIND QA: hero + villager hair stirs in the wind. node screenshots/_r161hair.mjs [port]
// Shots: close hero head (wind on twice, wind off twice) -> pixel diffs in python; a villager close-up; console errors.
import { chromium } from "playwright";
const [port = "8080"] = process.argv.slice(2);
const OUT = "screenshots/run161";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 } })).newPage();
page.setDefaultTimeout(180000);
const errs = [];
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
page.on("pageerror", (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(4000);
for (let k = 0; k < 6; k++) {
  await page.evaluate(() => { window.__gameTest.live().warpTo = { x: 4, z: -96 }; });
  await page.waitForTimeout(2000);
  if (await page.evaluate(() => { const l = window.__gameTest.live(); return Math.hypot(l.x - 4, l.z + 96) < 3; })) break;
}
await page.waitForTimeout(2000);
const info = await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.day = 5 / 24; // late morning light
  const c = { x: l.x + 1.3, y: l.y + 1.85, z: l.z - 1.1, lx: l.x, ly: l.y + 1.55, lz: l.z };
  window.__qaCam = setInterval(() => { l.shotCam = c; }, 16);
  return { x: l.x, z: l.z, hasWind: Boolean(window.__hairWind) };
});
await page.waitForTimeout(3000);
const W = () => page.evaluate((a) => { window.__hairWind.amt.value = a; }, 1);
const shot = (n) => page.screenshot({ path: `${OUT}/hair-${n}.png` });
await W(); await shot("on-a"); await page.waitForTimeout(450); await shot("on-b");
await page.evaluate(() => { window.__hairWind.amt.value = 0; });
await page.waitForTimeout(300); await shot("off-a"); await page.waitForTimeout(450); await shot("off-b");
await page.evaluate(() => { window.__hairWind.amt.value = 1; });
// Villager: nearest NPC from the scene graph
const npc = await page.evaluate(() => {
  const l = window.__gameTest.live();
  const sc = window.__scene || null;
  return { scene: Boolean(sc), x: l.x, z: l.z };
});
console.log(JSON.stringify({ info, npc, errs: errs.slice(0, 5), nErr: errs.length }));
await browser.close();

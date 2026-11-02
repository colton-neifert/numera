// Run 175 BOW_AIM: drawn bow / slingshot = over-the-shoulder close camera beside the weapon + gold reticle.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/bow"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.waitForTimeout(2500);
const res = [];
for (const w of (process.env.WEAPONS || "bow,sling").split(",")) {
  await p.evaluate((w) => {
    window.__gameTest.set({ hasBow: true, hasSling: true, arrows: 30, seeds: 30, holding: w });
    const l = window.__gameTest.live(); l.holding = w; l.x = 86; l.z = 15; l.yaw = 0; l.shotCam = null;
  }, w);
  await p.waitForTimeout(3500);
  await p.evaluate(() => { const l = window.__gameTest.live(); l.itemsAway = false; l.itemLatch = false; });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/${w}-0-normal.png` });
  await p.evaluate(() => window.__controlsTest.setKeys(["KeyV"]));
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/${w}-1-drawing.png` });
  await p.waitForTimeout(2200);
  await p.screenshot({ path: `${OUT}/${w}-2-aimed.png` });
  if (process.env.SIDE) {
    await p.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x - 0.55, y: l.y + 2.15, z: l.z - 1.1, lx: l.x, ly: l.y + 1.85, lz: l.z }; });
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}/${w}-2b-face.png` });
    await p.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 2.6, y: l.y + 1.3, z: l.z + 0.2, lx: l.x, ly: l.y + 1.0, lz: l.z - 0.3 }; });
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}/${w}-2c-side.png` });
    await p.evaluate(() => { window.__gameTest.live().shotCam = null; });
  }
  const st = await p.evaluate(() => { const l = window.__gameTest.live(); return { pull: +l.slingPull.toFixed(2), holding: l.holding }; });
  await p.evaluate(() => window.__controlsTest.setKeys([]));
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${w}-3-shot.png` });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/${w}-4-back.png` });
  res.push({ w, ...st });
}
console.log(JSON.stringify(res));
console.log("errors", errs.length, errs.slice(0, 2).join(" | "));
await b.close();

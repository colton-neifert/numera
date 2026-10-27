// Run 158 bug sweep before/after shots. node screenshots/_r158sweep.mjs tag port
import { chromium } from "playwright";
import fs from "fs";
const tag = process.argv[2] ?? "after", port = process.argv[3] ?? "8080";
const D = `screenshots/run158/sweep-${tag}`; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
await page.waitForTimeout(3000);
// [id, standX, standZ, camX, camZ, camUp, lookX, lookZ, lookUp] (cam/look relative heights over ground at the look point)
const S = await page.evaluate(async () => {
  const f = await import("/src/game/world3d/field.ts");
  const sw = f.SWING_AT;
  return [
    ...(process.env.ONLY2 ? [] : [["count-stump", -24, -129, -20.2, -131.0, 1.5, -21.6, -132.4, 0.3],
    ["stone-slot", -60, -150, -62.4, -152.2, 1.9, -63.9, -154.4, 0.1]]),
    ["swing", sw.x - 3, sw.z - 3, sw.x - 2.4, sw.z - 2.8, 1.6, sw.x, sw.z, 1.3],
    ["horn-peak", 50, 120, 50, 110, 30, 92, 214, 30],
    ["sky-clouds", 0, -150, 0, -150, 3, 60, -40, 40],
  ];
});
for (const [id, sx, sz, cx, cz, cu, lx, lz, lu] of S) {
  for (let k = 0; k < 2; k++) { await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [sx, sz]); await page.waitForTimeout(2200); }
  await page.evaluate(async ([cx, cz, cu, lx, lz, lu]) => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); const y = f.heightAt(lx, lz); const yc = f.heightAt(cx, cz); l.shotCam = { x: cx, y: Math.max(yc, y) + cu, z: cz, lx, ly: y + lu, lz }; }, [cx, cz, cu, lx, lz, lu]);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${D}/${id}.png` });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}
await browser.close();
console.log("done", tag);

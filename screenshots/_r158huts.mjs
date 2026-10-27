// Run 158: print brick hut spots (browser import), then shoot each from 9 m at 4 m up. node screenshots/_r158huts.mjs
import { chromium } from "playwright";
import fs from "fs";
fs.mkdirSync("/tmp/huts", { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
const H = await page.evaluate(async () => { const m = await import("/src/game/world3d/house.tsx"); return m.HOUSES.filter((h) => h.world === "meadow" && (["oak1","oak6","ash","manor"].includes(h.id) || ["inn","smith","eatery"].includes(h.kind))).map((h) => ({ id: h.id, kind: h.kind, x: h.x, z: h.z })); });
console.log(JSON.stringify(H));
for (const h of H) for (const [k, a] of [[0, 0.6], [1, 2.2], [2, 3.8], [3, 5.4]]) {
  const sx = h.x + Math.cos(a) * 9, sz = h.z + Math.sin(a) * 9;
  for (let j = 0; j < 2; j++) { await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [sx, sz]); await page.waitForTimeout(1500); }
  await page.evaluate(async ([x, z, hx, hz]) => { const f = await import("/src/game/world3d/field.ts"); window.__gameTest.live().shotCam = { x, y: f.heightAt(x, z) + 4.5, z, lx: hx, ly: f.heightAt(hx, hz) + 0.8, lz: hz }; }, [h.x + Math.cos(a) * 11, h.z + Math.sin(a) * 11, h.x, h.z]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `/tmp/huts/${h.id}-${k}.png` });
}
await browser.close();

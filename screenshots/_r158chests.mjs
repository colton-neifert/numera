// Chest audit: shoot every meadow chest from 4 m. node screenshots/_r158chests.mjs tag
import { chromium } from "playwright";
import fs from "fs";
const tag = process.argv[2] ?? "before";
const D = `screenshots/run158/chests-${tag}`; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const C = await page.evaluate(async () => {
  const p = await import("/src/game/world3d/puzzles.ts");
  const f = await import("/src/game/world3d/field.ts");
  const spec = (p.PUZZLES ?? p.puzzles ?? p.default)?.meadow;
  const out = (spec?.chests ?? []).map((c) => ({ id: c.id, x: c.x, z: c.z }));
  out.push({ id: "lookout", x: -90.2, z: 356.4 });
  if (f.POLE_CHEST) out.push({ id: "dock-pole", x: f.POLE_CHEST.x, z: f.POLE_CHEST.z });
  return out;
});
console.log(JSON.stringify(C));
for (const c of C) {
  for (let k = 0; k < 2; k++) { await page.evaluate((c) => { const l = window.__gameTest.live(); l.warpTo = { x: c.x + 5, z: c.z + 6 }; l.yaw = 0; }, c); await page.waitForTimeout(2200); }
  await page.evaluate(async (c) => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); const y = f.heightAt(c.x, c.z); l.shotCam = { x: c.x + 2.2, y: y + 2.4, z: c.z + 3.4, lx: c.x, ly: y + 0.4, lz: c.z }; }, c);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${D}/${c.id}.png` });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}
await browser.close();

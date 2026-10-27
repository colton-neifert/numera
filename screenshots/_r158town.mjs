// Run 158: overview shots of a town from high corners to hunt placeholders. node screenshots/_r158town.mjs cx cz tag [r] [h]
import { chromium } from "playwright";
import fs from "fs";
const [CX, CZ] = [+process.argv[2], +process.argv[3]]; const tag = process.argv[4] ?? "town"; const R = +(process.argv[5] ?? 30); const H = +(process.argv[6] ?? 16);
const D = `/tmp/town-${tag}`; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 8080}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
for (let k = 0; k < 8; k++) {
  const a = (k / 8) * Math.PI * 2;
  const sx = CX + Math.cos(a) * R * 0.5, sz = CZ + Math.sin(a) * R * 0.5;
  for (let j = 0; j < 2; j++) { await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [sx, sz]); await page.waitForTimeout(2000); }
  await page.evaluate(async ([cx, cz, a, R, H]) => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; l.shotCam = { x, y: f.heightAt(x, z) + H, z, lx: cx, ly: f.heightAt(cx, cz), lz: cz }; }, [CX, CZ, a, R, H]);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${D}/${k}.png` });
}
await browser.close();
console.log("done");

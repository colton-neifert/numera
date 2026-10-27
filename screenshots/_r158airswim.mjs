// In-game air + swim shots: jump at the top and on the fall, glide if he has it, then swim in the pond.
import { chromium } from "playwright";
const tag = process.argv[2] ?? "after";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 520 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(320, 200).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
await page.waitForTimeout(2500);
await page.evaluate(() => { const s = window.__gameTest.store(); s.grantSword?.(); window.__gameTest.set({ hasShield: true }); });
for (let k = 0; k < 2; k++) { await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 20, z: -40 }; l.yaw = 1.2; }); await page.waitForTimeout(2000); }
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { g: l.grounded, vy: l.airVy, y: l.y, swim: l.swim, glide: l.gliding }; });
await page.keyboard.down("w"); await page.waitForTimeout(600);
await page.keyboard.down("Space"); await page.waitForTimeout(120); await page.keyboard.up("Space"); await page.screenshot({ path: `/tmp/as-${tag}-jump0.png` });
let up = false, down = false;
for (let i = 0; i < 40 && !(up && down); i++) {
  const s = await st(); if (i < 8) console.log(i, JSON.stringify(s));
  if (!s.g && s.vy > 0.5 && !up) { await page.screenshot({ path: `/tmp/as-${tag}-jump.png` }); up = true; console.log("jump", JSON.stringify(s)); }
  if (!s.g && s.vy < -1 && !down) { await page.screenshot({ path: `/tmp/as-${tag}-fall.png` }); down = true; console.log("fall", JSON.stringify(s)); }
  await page.waitForTimeout(30);
}
await page.keyboard.up("w");
await page.waitForTimeout(1500);
const pond = await page.evaluate(async () => { const f = await import("/src/game/world3d/field.ts"); return f.POND; });
console.log("pond", JSON.stringify(pond));
for (let k = 0; k < 2; k++) { await page.evaluate((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; }, pond); await page.waitForTimeout(2500); }
console.log("swim?", JSON.stringify(await st()));
await page.screenshot({ path: `/tmp/as-${tag}-tread.png` });
await page.evaluate((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x - 2, z: p.z }; }, pond); await page.waitForTimeout(2500); await page.evaluate(() => { window.__gameTest.live().yaw = Math.PI / 2; }); await page.keyboard.down("w"); await page.waitForTimeout(450);
await page.screenshot({ path: `/tmp/as-${tag}-swim.png` });
console.log("swimming", JSON.stringify(await st()));
await page.keyboard.up("w");
await browser.close();

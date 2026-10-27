import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 520, height: 900 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.evaluate(() => { const l = window.__gameTest.live(); l.charView = true; l.viewerAnim = "idle"; });
await page.waitForTimeout(3000);
console.log(JSON.stringify(await page.evaluate(() => {
  const out = []; const l = window.__gameTest.live();
  window.__viewScene.traverse((o) => { if (o.geometry?.parameters?.height === 0.58 && o.geometry.parameters.width === 0.055) { const ch = []; for (let a = o; a; a = a.parent) ch.push(a.visible ? 1 : 0); const w = o.getWorldPosition(new o.position.constructor()); out.push({ ch: ch.join(""), w: [w.x, w.y, w.z].map((v) => +v.toFixed(2)) }); } });
  return { out, holding: l.holding, hasSword: l.hasSword };
})));
await browser.close();

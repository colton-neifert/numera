import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 620 } });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const name = process.argv[2] || "center";
await page.evaluate((f) => { const g = window.__gameTest; const q = { ...(g.get().quests || {}) }; if (f) q.flippers = 1; g.set({ quests: q, hasSword: true, hasShield: true }); const l = g.live(); l.god = true; l.warpTo = { x: -104, z: -173 }; }, process.argv[3] === "flip");
await page.evaluate(() => { const l = window.__gameTest.live(); });
await page.waitForTimeout(6000);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), swim: l.swim, under: l.under, diveU: +(l.diveU||0).toFixed(2), air: l.air, hint: l.hint }; });
console.log("float", JSON.stringify(await st()));
await page.screenshot({ path: `screenshots/run249/${name}-float.jpg`, type: "jpeg", quality: 82 });
if (process.argv[4] === "dive") {
  await page.evaluate(() => window.__controlsTest.setKeys(["KeyF"]));
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(1200); console.log("dive", i, JSON.stringify(await st())); }
  await page.screenshot({ path: `screenshots/run249/${name}-deep.jpg`, type: "jpeg", quality: 82 });
  await page.evaluate(() => window.__controlsTest.setKeys(["KeyF", "KeyW"])); await page.waitForTimeout(2500); await page.evaluate(() => window.__controlsTest.setKeys(["KeyF"]));
  console.log("moved", JSON.stringify(await st()));
  await page.screenshot({ path: `screenshots/run249/${name}-deep2.jpg`, type: "jpeg", quality: 82 });
  await page.evaluate(() => window.__controlsTest.setKeys([]));
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(600); console.log("rise", i, JSON.stringify(await st())); }
  await page.screenshot({ path: `screenshots/run249/${name}-up.jpg`, type: "jpeg", quality: 82 });
}
await browser.close();

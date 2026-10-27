import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
for (let k=0;k<2;k++){ await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 32.8, z: -78.6 }; setInterval(() => { l.night = true; }, 16); }); await page.waitForTimeout(3000); }
await page.screenshot({ path: process.argv[2] });
console.log(JSON.stringify(await page.evaluate(() => [window.__placeholders, (window.__phInfo ?? []).slice(-1)])));
await browser.close();

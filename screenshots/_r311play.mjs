import { chromium } from "playwright";
const tag = process.argv[2]||"p";
const spots = JSON.parse(process.argv[3]||"[[40,-14,0.25],[40,-14,0.75]]");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto("http://127.0.0.1:8080/?quality=high&enemies=0&island=0", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
let i=0;
for (const [x,z,day] of spots) {
  await page.evaluate((s) => { const l = window.__gameTest.live(); Object.assign(l, { x: s.x, z: s.z, day: s.day, hint: "" }); l.warpTo = { x: s.x, z: s.z }; }, {x,z,day});
  await page.waitForTimeout(6000);
  await page.evaluate((d)=>{window.__gameTest.live().day=d},day);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `screenshots/run311/${tag}_${i++}.jpg`, type: "jpeg", quality: 82, timeout: 180000 });
}
await browser.close();

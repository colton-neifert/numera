import { chromium } from "playwright";
const tag = process.argv[2] || "a";
const views = JSON.parse(process.argv[3] || "null") || [
 ["day_meadow",0.25,40,-14,1.8,140,4,14],["night_meadow",0.75,40,-14,1.8,140,4,14],
 ["day_sky",0.25,40,-14,1.8,140,4,60],["day_other",0.25,0,0,2,100,100,10]];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto("http://127.0.0.1:8080/?quality=high&enemies=0&isle=canyon", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
await page.waitForTimeout(2000);
for (const [name, day, cx, cz, cy, lx, lz, ly] of views) {
  await page.evaluate((s) => { const l = window.__gameTest.live(); Object.assign(l, { x: s.cx, z: s.cz, day: s.day, hint: "" }); l.warpTo = { x: s.cx, z: s.cz }; l.shotCam=null; }, {cx,cz,day});
  await page.waitForTimeout(9000);
  await page.evaluate((s) => { const l = window.__gameTest.live(); const g = window.__groundAt?.(s.cx, s.cz) ?? 0; const gy = window.__groundAt?.(s.lx, s.lz) ?? g; l.day = s.day; l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: gy + s.ly, lz: s.lz }; }, {cx,cz,cy,lx,lz,ly,day});
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `screenshots/run313/${tag}_${name}.jpg`, type: "jpeg", quality: 82, timeout: 180000 });
}
await browser.close();

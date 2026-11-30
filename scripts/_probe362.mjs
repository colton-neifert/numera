import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=low", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
for (let i = 0; i < 30; i++) { await page.waitForTimeout(700);
 console.log(await page.evaluate(() => { const l = window.__gameTest.live(); return JSON.stringify({x:+l.x.toFixed(1),hx:+(l.horseX??0).toFixed(1),y:+l.y.toFixed(2),rear:+(l.horseRear||0).toFixed(2),rock:+(l.horseRock||0).toFixed(2),sp:l.speed,rk:l.rideKind}); })); }
await browser.close();

import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const out = "screenshots/run362";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=low" + (process.argv[2]||""), { waitUntil: "domcontentloaded", timeout: 60000 });
const shot = async (n) => { const cdp = await page.context().newCDPSession(page); const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 85, fromSurface: true }); writeFileSync(`${out}/${n}.jpg`, Buffer.from(data, "base64")); await cdp.detach(); };
for (let i = 0; i < 10; i++) { await page.waitForTimeout(2700); await shot("title-" + i); }
await browser.close();

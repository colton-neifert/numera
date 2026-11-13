// Run 197: hero at normal gameplay camera distance (standing, then walking with W held). node scripts/hero-gameplay-shot.mjs OUTDIR
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] || "screenshots/run197"; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__gameTest?.live?.() && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => { const l = window.__gameTest.live(); l.day = 0.45; });
await page.waitForTimeout(6000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
const shot = async (name) => { await page.screenshot({ path: `${out}/${name}`, type: "jpeg", quality: 90 }); console.log(name); };
await shot("gameplay-idle.jpg");
await page.mouse.click(640, 360);
await page.keyboard.down("w");
await page.waitForTimeout(1600);
await shot("gameplay-walk.jpg");
await page.keyboard.up("w");
await page.waitForTimeout(1800);
await shot("gameplay-stand.jpg");
console.log("errors", JSON.stringify(errs.slice(0, 5)));
await browser.close();

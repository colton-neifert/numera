// Run 158: story battle frames at fixed times (charlab ?dad=1, __dadT). node screenshots/_r158dad.mjs tag port
import { chromium } from "playwright";
import fs from "fs";
const tag = process.argv[2] ?? "after", port = process.argv[3] ?? "8080";
const D = `screenshots/run158/dad-${tag}`; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${port}/charlab?dad=1`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
for (let i = 0; i < 4; i++) { await page.mouse.click(480, 270); await page.waitForTimeout(500); }
await page.waitForSelector("canvas", { timeout: 60000 });
await page.waitForTimeout(4000);
for (const t of (process.env.T ? process.env.T.split(",").map(Number) : [2, 5.5, 9, 12, 14, 16.5, 17.6])) {
  await page.evaluate((t) => { window.__dadT = t; }, t);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${D}/t${String(t).replace(".", "_")}.png` });
}
await browser.close();
console.log("done", tag);

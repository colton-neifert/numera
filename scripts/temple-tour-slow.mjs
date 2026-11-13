import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "screenshots/run193";
const only = process.argv[3] ? process.argv[3].split(",") : ["crater","marsh","cavern","keep","grove","lake","grave","waste","echo","ridge","spire","fen","hollow","vault"];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
for (const w of only) {
  await page.evaluate((w) => { window.__gameTest.set({ hp: 44 }); window.__gameTest.enter(w); }, w);
  await page.waitForTimeout(Number(process.env.W||40000));
  await page.screenshot({ path: `${out}/${w}-entry.png` });
  await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: 0, y: 6, z: 30, lx: 0, ly: 2, lz: -30 }; });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${w}-hall.png` });
  console.log(w);
}
await browser.close();

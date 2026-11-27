import { chromium } from "playwright";
const out = "screenshots/run249/probe";
import { mkdirSync } from "fs"; mkdirSync(out, { recursive: true });
const world = process.argv[2] || "lake";
const spots = JSON.parse(process.argv[3] || "[]");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);
if (world !== "meadow") { await page.evaluate((w) => window.__gameTest.enter(w), world); await page.waitForTimeout(7000); }
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
for (const [i, s] of spots.entries()) {
  await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x, z }; l.shotCam = { x: x + 0.01, y: 22, z: z + 10, lx: x, ly: 0, lz: z }; }, s);
  await page.waitForTimeout(2200);
  const p = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2) }; });
  console.log(i, JSON.stringify(s), JSON.stringify(p));
  await page.screenshot({ path: `${out}/${world}-${i}.jpg`, type: "jpeg", quality: 70 });
}
await browser.close();

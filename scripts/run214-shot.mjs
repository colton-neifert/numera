import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run214";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(4000);
const err = await page.evaluate(() => document.body.innerText.slice(0, 200));
console.log("page-text", JSON.stringify(err).slice(0, 180));
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

const shots = [
  { n: "woods-wide", hour: 17.6, x: -96, z: -168, cx: -92, cy: 5.5, cz: -172, lx: -120, ly: 4, lz: -150 },
  { n: "mushrooms", hour: 17.6, x: -108, z: -148, cx: -104, cy: 1.35, cz: -144, lx: -110, ly: 0.5, lz: -150 },
  { n: "wizard", hour: 17.6, x: -124, z: -149, cx: -123.5, cy: 2.15, cz: -148.5, lx: -130, ly: 2.4, lz: -155 },
  { n: "animals", hour: 17.6, x: -116, z: -138, cx: -110, cy: 2.4, cz: -128, lx: -124, ly: 1.2, lz: -140 },
  { n: "ruins", hour: 17.6, x: -112, z: -132, cx: -108, cy: 2.2, cz: -128, lx: -118, ly: 1.0, lz: -138 },
];

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    Object.assign(l, { x: s.x, z: s.z, speed: 0, day, lock: null, hint: "", house: null, yaw: 0, mounted: false, horseJump: false, cine: null, shotCam: null });
    l.warpTo = { x: s.x, z: s.z };
  }, s);
  await page.waitForTimeout(2800);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const lg = window.__groundAt?.(s.lx, s.lz) ?? 0;
    l.day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    l.x = s.x; l.z = s.z;
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: lg + s.ly, lz: s.lz };
  }, s);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n);
}

await browser.close();
console.log("done", out);

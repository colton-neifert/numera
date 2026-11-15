import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run215";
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
await page.addStyleTag({ content: `
  body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }
  [data-testid="minimap"] { display: none !important; opacity: 0 !important; }
` });

// 18.7 is the Field sunset band (orange/pink). Woods mood stays local.
const dusk = 17.9;
const shots = [
  { n: "woods-wide", hour: dusk, x: -90, z: -172, cx: -88, cy: 5.0, cz: -174, lx: -116, ly: 3.4, lz: -152 },
  { n: "mushrooms", hour: dusk, x: -108, z: -149, cx: -104.5, cy: 1.15, cz: -145, lx: -109, ly: 0.35, lz: -151 },
  // Mossbeard facing 0.7 looks along (-sin,-cos). Player stands in front; camera sits to the side for a 3/4 portrait
  // that also shows the house, door glow, long beard and the sleepy owl on the cap.
  { n: "wizard", hour: dusk, x: -132.4, z: -160.2, cx: -132.8, cy: 1.85, cz: -159.8, lx: -129.4, ly: 2.15, lz: -155.6 },
  // Cave clearing: sleeping bear in front of the mouth.
  { n: "animals", hour: dusk, x: -110, z: -120, cx: -121.5, cy: 1.7, cz: -133.5, lx: -123.6, ly: 0.55, lz: -137.4 },
  { n: "animals-fox", hour: dusk, x: -108, z: -122, cx: -116, cy: 1.2, cz: -131.5, lx: -118, ly: 0.4, lz: -134 },
  { n: "animals-fish", hour: dusk, x: -100, z: -158, cx: -105, cy: 3.1, cz: -160.2, lx: -105, ly: 0.25, lz: -164.6 },
  { n: "ruins", hour: dusk, x: -112, z: -126, cx: -118, cy: 2.35, cz: -132.5, lx: -118, ly: 1.05, lz: -138 },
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

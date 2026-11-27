// Run 310: realistic night (moon, stars, moonlit clouds, moonlit trees/grass) + a day control shot.
// OUT=screenshots/run310 Q=high node scripts/run310-night-shot.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.env.OUT ?? "screenshots/run310";
const Q = process.env.Q ?? "high";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
mkdirSync(out, { recursive: true });

const N = 0.75;
const shots = [
  // Wide sky: from the open field looking east, up a little, at the low moon.
  { n: "night_sky_moon", day: N, cx: 52, cz: -22, cy: 2.2, lx: 152, lz: -5, ly: 15 },
  // Meadow at night (same framing as the day control below).
  { n: "night_meadow", day: N, cx: 52, cz: -22, cy: 2.2, lx: 90, lz: -24, ly: 1.5 },
  // Village at night: looking in over the fountain.
  { n: "night_village", day: N, cx: 18, cz: -84, cy: 5, lx: 0, lz: -112, ly: 2 },
  // Trees close: moonlit canopy, not flat black.
  { n: "night_trees", day: N, cx: 30, cz: -40, cy: 2, lx: 60, lz: -70, ly: 5 },
  { n: "day_meadow", day: 0.29, cx: 52, cz: -22, cy: 2.2, lx: 90, lz: -24, ly: 1.5 },
  { n: "day_sky", day: 0.29, cx: 52, cz: -22, cy: 2.2, lx: 152, lz: -5, ly: 15 },
  { n: "day_village", day: 0.29, cx: 18, cz: -84, cy: 5, lx: 0, lz: -112, ly: 2 },
].filter((s) => !ONLY || ONLY.includes(s.n));

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
await page.goto(`${process.env.BASE ?? "http://127.0.0.1:8080"}/?quality=${Q}&enemies=0&island=0`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid=minimap] { display: none !important; }` });

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    Object.assign(l, { x: s.cx, z: s.cz, yaw: 0.6, speed: 0, day: s.day, lock: null, hint: "", house: null, shotCam: null });
    l.warpTo = { x: s.cx, z: s.cz };
  }, s);
  await page.waitForTimeout(1800);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const gy = window.__groundAt?.(s.lx, s.lz) ?? g;
    l.x = s.cx; l.z = s.cz; l.day = s.day; l.hint = "";
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: gy + s.ly, lz: s.lz };
  }, s);
  await page.waitForTimeout(2600);
  const path = `${out}/${s.n}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 90, timeout: 120000, animations: "disabled" });
  console.log(path);
}
await browser.close();

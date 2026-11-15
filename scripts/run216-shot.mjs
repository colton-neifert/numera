import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run216";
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
console.log("page-text", JSON.stringify(await page.evaluate(() => document.body.innerText.slice(0, 180))).slice(0, 180));
await page.addStyleTag({ content: `
  body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }
  [data-testid="minimap"] { display: none !important; opacity: 0 !important; }
` });

const cineShots = [
  { n: "cine-swoop", phase: "swoop", t: 2.6 },
  { n: "cine-roar", phase: "roar", t: 6.4 },
  { n: "cine-fire", phase: "fire", t: 9.6 },
  { n: "cine-land", phase: "land", t: 15.4 },
];

for (const s of cineShots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    // Keep the played-once flag off so the cine can be sought.
    if (g.setQuest) g.setQuest("onyxFieldSwoop", 0);
    else if (window.__gameTest.store) {
      const st = window.__gameTest.store();
      st.setQuest?.("onyxFieldSwoop", 0);
    }
    l.onyxHold = true;
    l.house = null;
    l.inForest = false;
    l.x = 8; l.z = -72; l.speed = 0;
    l.cine = { kind: "onyx", phase: s.phase, t: s.t, short: false };
    l.day = (((17.9 - 6) % 24) + 24) % 24 / 24;
  }, s);
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n);
}

// Woods follow-up shots: mark the cine seen so it does not steal the camera.
await page.evaluate(() => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.store?.() ?? window.__gameTest.get?.();
  g?.setQuest?.("onyxFieldSwoop", 1);
  l.cine = null;
  l.shotCam = null;
  l.onyxHold = false;
});

const dusk = 17.9;
const woods = [
  { n: "woods-wide", hour: dusk, x: -90, z: -172, cx: -88, cy: 5.0, cz: -174, lx: -116, ly: 3.4, lz: -152 },
  { n: "mushrooms", hour: dusk, x: -108, z: -149, cx: -104.5, cy: 1.2, cz: -145, lx: -109, ly: 0.4, lz: -151 },
  { n: "ruins", hour: dusk, x: -112, z: -126, cx: -118, cy: 2.35, cz: -132.5, lx: -118, ly: 1.05, lz: -138 },
];

for (const s of woods) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    Object.assign(l, { x: s.x, z: s.z, speed: 0, day, lock: null, hint: "", house: null, yaw: 0, mounted: false, horseJump: false, cine: null, shotCam: null, onyxHold: false });
    l.warpTo = { x: s.x, z: s.z };
  }, s);
  await page.waitForTimeout(2500);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const lg = window.__groundAt?.(s.lx, s.lz) ?? 0;
    l.day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    l.x = s.x; l.z = s.z;
    l.cine = null;
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: lg + s.ly, lz: s.lz };
  }, s);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n);
}

await browser.close();
console.log("done", out);

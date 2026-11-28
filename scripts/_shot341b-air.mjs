// Run 341b: air aim camera only (fall + glide). Resets the bow button so a leftover nock cannot eat the hold.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run341b/bow";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + `/?quality=${q}&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
let calm = 0;
for (let i = 0; i < 40 && calm < 4; i++) {
  const busy = await page.evaluate(() => { const L = window.__gameTest.live(); return Boolean(L.cine || L.flyover || L.shotCam); });
  const sk = page.getByRole("button", { name: /skip/i }).first();
  const has = (await sk.count()) > 0;
  if (has) await sk.click({ force: true }).catch(() => {});
  calm = busy || has ? 0 : calm + 1;
  await page.waitForTimeout(600);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  return { y: +L.y.toFixed(2), g: L.grounded, gl: L.gliding, pull: +L.slingPull.toFixed(2), nock: L.bowNock, u: +L.aimAirU.toFixed(2), ts: +L.timeScale.toFixed(3), xh: getComputedStyle(document.querySelector('[data-testid="bow-crosshair"]') || { style: { display: "none" } }).display };
});

async function prep(height, glide) {
  await ku("KeyV").catch(() => {});
  await page.evaluate(({ height, glide }) => {
    const L = window.__gameTest.live();
    if (glide) window.__gameTest.store().grantGlider?.();
    window.__controlsTest.resetBow();
    L.cine = null; L.shotCam = null; L.house = null; L.paused = false;
    L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1;
    L.x = 80; L.z = 70; L.yaw = 0; L.speed = 0; L.aimPitch = 0;
    window.__gameTest.set({ hasBow: true, arrows: 20, arrowsMax: 20 });
    window.__gameTest.store().holdTool("bow");
    L.holding = "bow";
    L.y = window.__controlsTest.getHeight(80, 70) + height;
    L.grounded = false;
  }, { height, glide });
  await page.waitForTimeout(80);
  await kd("KeyV");
}

await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.house = null; L.cine = null; L.warpTo = { x: 80, z: 70 };
  window.__gameTest.set({ hasBow: true, arrows: 20, arrowsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
});
await page.waitForFunction(() => { const L = window.__gameTest.live(); return Math.hypot(L.x - 80, L.z - 70) < 4 && !L.warpTo; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);

async function waitAim(tag, maxMs = 2500) {
  const t0 = Date.now();
  let s;
  while (Date.now() - t0 < maxMs) {
    s = await state();
    if (!s.g && s.pull > 0.7 && s.u > 0.85 && s.xh === "block") return s;
    await page.waitForTimeout(80);
  }
  return s;
}

await prep(55, false);
const fall = await waitAim("fall");
console.log("air fall", JSON.stringify(fall));
await page.screenshot({ path: `${out}/air-fall.png` });
await page.screenshot({ path: `${out}/air-fall-2.png` });
await ku("KeyV");
await page.waitForTimeout(400);
console.log("fall released", JSON.stringify(await state()));
for (let i = 0; i < 8; i++) { await page.waitForTimeout(500); if ((await state()).g) break; }

await prep(55, true);
const glide = await waitAim("glide");
console.log("air glide", JSON.stringify(glide));
await page.screenshot({ path: `${out}/air-glide.png` });
await ku("KeyV");
await page.waitForTimeout(800);
console.log("glide released", JSON.stringify(await state()));
await browser.close();

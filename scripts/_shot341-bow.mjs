// Run 341 BOW_AIM_PLAY QA: ground crosshair + rooted aim turning + tap-tap + hold-release; air close-up bow view.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run341/bow";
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
await page.waitForTimeout(3000);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /^skip/i }).first();
  if (await sk.count()) { await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(800); } else break;
}
let calm = 0;
for (let i = 0; i < 40 && calm < 4; i++) {
  const busy = await page.evaluate(() => { const L = window.__gameTest.live(); return Boolean(L.cine || L.flyover || L.shotCam); });
  const sk = page.getByRole("button", { name: /skip/i }).first();
  const has = (await sk.count()) > 0;
  if (has) await sk.click({ force: true }).catch(() => {});
  calm = busy || has ? 0 : calm + 1;
  await page.waitForTimeout(700);
}
await page.waitForTimeout(1500);

const AT = { x: Number(process.env.AX || 80), z: Number(process.env.AZ || 70) };
const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const tap = async (ms = 90) => { await kd("KeyV"); await page.waitForTimeout(ms); await ku("KeyV"); };
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null; L.sit = false; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.yaw = 0; L.warpTo = { x, z };
  window.__gameTest.set({ hasBow: true, arrows: 20, arrowsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
}, AT);
await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo; }, AT, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
const state = () => page.evaluate(() => { const L = window.__gameTest.live(); const h = L.aimHit; return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2), yaw: +L.yaw.toFixed(2), pitch: +L.aimPitch.toFixed(2), g: L.grounded, gl: L.gliding, pull: +L.slingPull.toFixed(2), nock: L.bowNock, ts: +L.timeScale.toFixed(3), mp: +L.mp.toFixed(2), n: L.arrows.length, arr: L.arrows[0] ? { x: +L.arrows[0].x.toFixed(1), y: +L.arrows[0].y.toFixed(1), z: +L.arrows[0].z.toFixed(1), vy: +L.arrows[0].vy.toFixed(1) } : null, hit: h ? { k: h.kind, d: +h.d.toFixed(1), x: +h.x.toFixed(1), y: +h.y.toFixed(1), z: +h.z.toFixed(1) } : null, xh: getComputedStyle(document.querySelector('[data-testid="bow-crosshair"]')).display }; });
console.log("start", JSON.stringify(await state()));

// 1. Tap: bow comes out (itemsAway first), nocked, crosshair on.
await page.evaluate(() => { const L = window.__gameTest.live(); L.itemsAway = true; L.itemLatch = false; });
await tap();
await page.waitForTimeout(900);
console.log("after tap1", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/ground-nocked.png` });

// 2. Rooted: hold A (turn left) and W (tilt up); the hero must not walk.
const before = await state();
await kd("KeyA"); await kd("KeyW");
await page.waitForTimeout(500);
await ku("KeyW"); await page.waitForTimeout(400); await ku("KeyA");
const mid = await state();
console.log("after turning", JSON.stringify(mid), "moved", Math.hypot(mid.x - before.x, mid.z - before.z).toFixed(3));
await page.screenshot({ path: `${out}/ground-turned.png` });
await kd("KeyD"); await page.waitForTimeout(450); await ku("KeyD");
await kd("KeyS"); await page.waitForTimeout(600); await ku("KeyS");
await page.waitForTimeout(300);
const s3 = await state();
console.log("before shot", JSON.stringify(s3));
await page.screenshot({ path: `${out}/ground-aim.png` });

// 3. Tap again: fire quickly.
await tap(60);
await page.waitForTimeout(120);
console.log("after tap2", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/ground-fired.png` });
await page.waitForTimeout(1500);
console.log("later", JSON.stringify(await state()));

// 4. Hold to draw, release to fire.
await kd("KeyV");
await page.waitForTimeout(150);
const d1 = await state();
await page.waitForTimeout(800);
console.log("hold early/late", d1.pull, JSON.stringify(await state()));
await page.screenshot({ path: `${out}/ground-hold.png` });
await ku("KeyV");
await page.waitForTimeout(150);
console.log("after release", JSON.stringify(await state()));
await page.waitForTimeout(2200);
console.log("exit", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/ground-exit.png` });

// 5. Air: drop from 30 m with the bow nocked by a hold.
async function drop(height, glide) {
  await page.evaluate(({ height, glide }) => {
    const L = window.__gameTest.live();
    if (glide) window.__gameTest.store().grantGlider?.();
    L.cine = null; L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.mp = 1; L.x = 80; L.z = 70; L.yaw = 0; L.speed = 0;
    L.y = window.__controlsTest.getHeight(80, 70) + height; L.grounded = false;
  }, { height, glide });
}
await drop(40, false);
await kd("KeyV");
await page.waitForTimeout(1600);
console.log("air fall", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/air-fall.png` });
await kd("KeyA"); await page.waitForTimeout(300); await ku("KeyA");
await kd("KeyW"); await page.waitForTimeout(250); await ku("KeyW");
await page.screenshot({ path: `${out}/air-fall-turned.png` });
await ku("KeyV");
await page.waitForTimeout(400);
console.log("air released", JSON.stringify(await state()));
for (let i = 0; i < 10; i++) { await page.waitForTimeout(700); const s = await state(); if (s.g) break; }

await drop(40, true);
await kd("KeyV");
await page.waitForTimeout(1600);
console.log("air glide", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/air-glide.png` });
await ku("KeyV");
await page.waitForTimeout(2500);
console.log("glide exit", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/air-glide-exit.png` });
await browser.close();

// Run 380: map close-ups at several spots / yaws. SPOTS="name:x:z:yawDeg,..." OUT=dir TAG=x
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run380/hud";
mkdirSync(out, { recursive: true });
const tag = process.env.TAG || "map";
const spots = (process.env.SPOTS || "field:40:40:0").split(",").map((s) => { const [n, x, z, y] = s.split(":"); return { n, x: +x, z: +z, yaw: (+y * Math.PI) / 180 }; });
const W = +(process.env.W || 1180), H = +(process.env.H || 820);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: process.env.TOUCH !== "0", deviceScaleFactor: +(process.env.DSF || 2) });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 6; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.evaluate(() => { window.__gameTest.live().cine = null; }); await page.waitForTimeout(100); }
for (const s of spots) {
  await page.evaluate(({ x, z, yaw }) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null; L.speed = 0; L.yaw = yaw;
    L.warpTo = { x, z };
    window.__pinYaw = yaw;
    if (!window.__yawTick) { window.__yawTick = true; const t = () => { const L = window.__gameTest.live(); if (window.__pinYaw != null) { L.yaw = window.__pinYaw; L.speed = 0; } requestAnimationFrame(t); }; t(); }
  }, s);
  await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 8 && !L.warpTo; }, s, { timeout: 30000 }).catch(() => console.log("warp slow", s.n));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__miniBakeNow?.());
  await page.waitForTimeout(+(process.env.WAIT || 1800));
  const mm = page.locator('[data-testid="minimap"]');
  const bb = await mm.boundingBox();
  const pad = 16;
  const f = `${out}/${tag}-${s.n}.png`;
  await page.screenshot({ path: f, clip: { x: Math.max(0, bb.x - pad), y: Math.max(0, bb.y - pad), width: bb.width + pad * 2, height: bb.height + pad * 2 } });
  console.log("wrote", f);
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);

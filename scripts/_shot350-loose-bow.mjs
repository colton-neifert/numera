// Run 350: loose-line ground bow — lower tip must sit clearly above the bottom edge. HUD buttons hidden; crosshair kept.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run350/bow";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERR", e.message); });
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + `/?quality=${q}&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(400);
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__gameTest.get();
  window.__gameTest.set({ quests: { ...(g.quests || {}), onyxFieldSwoop: 1 } });
  const L = window.__gameTest.live();
  L.cine = null; L.shotCam = null; L.banner = "";
});
for (let i = 0; i < 12; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
  await page.waitForTimeout(200);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
// Hide HUD chrome (hearts, pads, map), but keep the bow crosshair.
await page.addStyleTag({ content: `
  .pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }
  [data-testid="bow-crosshair"], [data-testid="bow-crosshair"] * { opacity: 1 !important; visibility: visible !important; }
` });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const xh = () => page.evaluate(() => {
  const r = document.querySelector('[data-testid="bow-crosshair"]');
  if (!r) return null;
  const ammo = r.querySelector("[data-ammo]");
  const cs = getComputedStyle(r);
  return {
    display: cs.display,
    gap: +(parseFloat(cs.getPropertyValue("--xg")) || 0).toFixed(1),
    color: cs.getPropertyValue("--xh").trim(),
    ammo: ammo ? ammo.textContent : "",
  };
});
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  const cam = window.__controlsTest?.cam?.() || null;
  return {
    x: +L.x.toFixed(2), z: +L.z.toFixed(2), y: +L.y.toFixed(2),
    g: L.grounded, pull: +L.slingPull.toFixed(2), u: +L.aimAirU.toFixed(2),
    holding: L.holding, itemsAway: L.itemsAway,
    cam: cam && { x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2) },
    camD: cam ? +Math.hypot(cam.x - L.x, cam.z - L.z).toFixed(2) : null,
    camUp: cam ? +(cam.y - L.y).toFixed(2) : null,
  };
});

await page.waitForFunction(() => Boolean(window.__controlsTest), null, { timeout: 60000 });
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.house = null; L.cine = null; L.shotCam = null; L.speed = 0; L.yaw = 0; L.aimPitch = 0;
  L.warpTo = { x: 40, z: 40 };
  window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20, hasSling: true, seeds: 8, seedsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
  L.itemsAway = false;
  L.itemLatch = false;
  window.__controlsTest.resetBow?.();
});
await page.waitForFunction(() => { const L = window.__gameTest.live(); return Math.hypot(L.x - 40, L.z - 40) < 4 && !L.warpTo; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.yaw = 0; L.speed = 0; L.holding = "bow"; L.itemsAway = false; L.itemLatch = false; L.aimPitch = 0;
  window.__controlsTest.resetBow?.();
});
await kd("KeyV");
await page.waitForFunction(() => window.__gameTest.live().slingPull > 0.02, null, { timeout: 3000 }).catch(() => {});
await page.evaluate(() => {
  window.__holdPull = 0.16;
  const tick = () => {
    if (window.__holdPull == null) return;
    window.__gameTest.live().slingPull = window.__holdPull;
    requestAnimationFrame(tick);
  };
  tick();
});
for (let i = 0; i < 50; i++) {
  const mark = await xh();
  const s = await state();
  const near = s.camD != null && s.camD < 2.2;
  if (mark?.display === "block" && mark.gap >= 15 && near && !s.itemsAway) {
    await page.waitForTimeout(800);
    console.log("ground loose", JSON.stringify({ ...await state(), xh: await xh() }));
    await page.screenshot({ path: `${out}/ground-loose.png` });
    break;
  }
  if (i === 49) {
    console.log("ground loose TIMEOUT", JSON.stringify({ ...s, xh: mark }));
    await page.screenshot({ path: `${out}/ground-loose.png` });
  }
  await page.waitForTimeout(80);
}

// Drawn tight, same camera family, so we can check we didn't lose the bow or the mark.
await page.evaluate(() => { window.__holdPull = 0.98; });
await page.waitForTimeout(700);
console.log("ground drawn", JSON.stringify({ ...await state(), xh: await xh() }));
await page.screenshot({ path: `${out}/ground-drawn.png` });

await page.evaluate(() => { window.__holdPull = null; });
await ku("KeyV");
console.log("unique page errors", [...new Set(errors)]);
await browser.close();

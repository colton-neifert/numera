// Run 365: side gallop, mid crop-tap on a carrot boost, and the title-screen ride.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run365/ride";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERR", e.message); });
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";

// --- Title ride first (don't boot past it). ---
await page.goto(base + `/?quality=low&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForSelector('[data-testid="title-ride"]', { timeout: 60000 }).catch(() => {});
// Wait for a side-ish camera (shot 2) with the fade mostly down.
for (let i = 0; i < 40; i++) {
  const ok = await page.evaluate(() => {
    const fade = window.__introMood?.rideFade ?? window.introMood?.rideFade;
    // We may not have introMood on window; just wait a beat after load.
    return true;
  });
  await page.waitForTimeout(400);
  if (i >= 12) break;
}
// Prefer a moment ~11s in (shot 2).
await page.waitForTimeout(2000);
console.log("title", await page.evaluate(() => document.querySelector('[data-testid="title-ride"]')?.getAttribute("data-mode") || "present"));
await page.screenshot({ path: `${out}/title.png` });

// --- Gameplay: boot, mount, gallop and tap. ---
await page.evaluate(() => window.__gameTest?.boot?.());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 }).catch(() => {});
for (let i = 0; i < 10; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest?.live?.(); if (L) { L.cine = null; L.shotCam = null; } });
  await page.waitForTimeout(180);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.addStyleTag({ content: `
  .pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }
` });
await page.evaluate(() => {
  const g = window.__gameTest.get();
  window.__gameTest.set({ hasHorse: true, quests: { ...(g.quests || {}), onyxFieldSwoop: 1 } });
  const L = window.__gameTest.live();
  L.house = null; L.cine = null; L.shotCam = null; L.banner = "";
  L.rideKind = "horse";
  L.warpTo = { x: 40, z: 40 };
});
await page.waitForFunction(() => { const L = window.__gameTest.live(); return Math.hypot(L.x - 40, L.z - 40) < 5 && !L.warpTo; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await page.evaluate(() => {
  const L = window.__gameTest.live();
  const y = L.y;
  L.x = 40; L.z = 40; L.y = y; L.yaw = 0; L.speed = 16;
  L.mounted = true; L.mountPose = 1; L.mountT = 0; L.dismountT = 0;
  L.rideKind = "horse"; L.horseGallop = true; L.horseStam = 1; L.horseTired = false;
  L.horseRear = 0; L.horseWhip = 0; L.grounded = true; L.airVy = 0;
  L.horseX = 40; L.horseZ = 40; L.horseYaw = 0;
  window.__hold = { x: 40, y, z: 40, yaw: 0, speed: 16 };
  window.__holdWhip = null;
  if (!window.__holdTick) {
    window.__holdTick = true;
    const tick = () => {
      const h = window.__hold;
      if (h) {
        L.x = h.x; L.y = h.y; L.z = h.z; L.yaw = h.yaw;
        L.speed = h.speed; L.mounted = true; L.rideKind = "horse";
        L.horseGallop = true; L.grounded = true; L.airVy = 0; L.cine = null;
        L.horseX = h.x; L.horseZ = h.z; L.horseYaw = h.yaw;
        if (window.__holdWhip != null) L.horseWhip = window.__holdWhip;
        if (window.__shot) L.shotCam = window.__shot;
      }
      if (h) requestAnimationFrame(tick);
    };
    tick();
  }
});
const sideCam = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const hy = L.y;
  // yaw 0: forward -Z, right +X. Side view from his right, a little behind.
  return {
    x: L.x + 4.5,
    y: hy + 1.38,
    z: L.z + 1.15,
    lx: L.x,
    ly: hy + 1.0,
    lz: L.z - 0.12,
  };
});
await page.evaluate((cam) => { window.__shot = cam; window.__gameTest.live().shotCam = cam; }, sideCam);
await page.waitForTimeout(1800);
const st = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2), sp: +L.speed.toFixed(1), mounted: L.mounted, rk: L.rideKind, gallop: L.horseGallop, whip: +L.horseWhip.toFixed(2) };
});
console.log("gallop", JSON.stringify(await st()));
await page.screenshot({ path: `/tmp/ride-warmup.png` });
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/gallop-side.png` });



// Mid-tap: freeze the whip at the peak (~halfway through 0.35 s).
const tapCam = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const hy = L.y;
  return {
    x: L.x + 4.2,
    y: hy + 1.42,
    z: L.z + 2.05,
    lx: L.x,
    ly: hy + 1.02,
    lz: L.z - 0.05,
  };
});
await page.evaluate((cam) => { window.__shot = cam; window.__gameTest.live().shotCam = cam; }, tapCam);
await page.evaluate(() => { window.__holdWhip = 0.175; window.__gameTest.live().horseWhip = 0.175; });
await page.waitForTimeout(700);
console.log("tap", JSON.stringify(await st()));
await page.screenshot({ path: `${out}/boost-tap.png` });

await page.evaluate(() => { window.__holdWhip = null; window.__shot = null; window.__gameTest.live().shotCam = null; });
console.log("unique page errors", [...new Set(errors)]);
await browser.close();

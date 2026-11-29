// Run 357: left-hand longbow — 3/4 loose grip, drawn aim cam, and put-away (must be hidden, not on the back).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run357/bow";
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
await page.addStyleTag({ content: `
  .pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }
  [data-testid="bow-crosshair"], [data-testid="bow-crosshair"] * { opacity: 1 !important; visibility: visible !important; }
` });

await page.waitForFunction(() => Boolean(window.__controlsTest), null, { timeout: 60000 });

const kd = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true })), code);
const ku = (code) => page.evaluate((code) => window.dispatchEvent(new KeyboardEvent("keyup", { code, key: code, bubbles: true })), code);
const xh = () => page.evaluate(() => {
  const r = document.querySelector('[data-testid="bow-crosshair"]');
  if (!r) return null;
  const ammo = r.querySelector("[data-ammo]");
  const cs = getComputedStyle(r);
  return { display: cs.display, gap: +(parseFloat(cs.getPropertyValue("--xg")) || 0).toFixed(1), ammo: ammo ? ammo.textContent : "" };
});
const state = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  const cam = window.__controlsTest?.cam?.() || null;
  return {
    x: +L.x.toFixed(2), z: +L.z.toFixed(2), y: +L.y.toFixed(2),
    g: L.grounded, pull: +L.slingPull.toFixed(2), holding: L.holding, itemsAway: L.itemsAway,
    bowOff: { x: +L.bowOff.x.toFixed(2), y: +L.bowOff.y.toFixed(2), z: +L.bowOff.z.toFixed(2) },
    cam: cam && { x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2) },
    bowVis: +(L.bowOff.y.toFixed ? 1 : 0),
  };
});

function holdPull(p) {
  return page.evaluate((p) => {
    window.__holdPull = p;
    if (!window.__holdPullTick) {
      window.__holdPullTick = true;
      const tick = () => {
        if (window.__holdPull == null) { window.__holdPullTick = false; return; }
        const L = window.__gameTest.live();
        L.slingPull = window.__holdPull;
        L.holding = "bow";
        if (!window.__holdStow) L.itemsAway = false;
        requestAnimationFrame(tick);
      };
      tick();
    }
  }, p);
}

// Open grass used by earlier bow shots. yaw = 0: forward is -Z, his left is -X, behind is +Z.
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.house = null; L.cine = null; L.shotCam = null; L.speed = 0; L.yaw = 0; L.aimPitch = 0;
  L.warpTo = { x: 40, z: 40 };
  window.__gameTest.set({ hasBow: true, arrows: 17, arrowsMax: 20, hasSword: true, hasSling: true, seeds: 8, seedsMax: 20 });
  window.__gameTest.store().holdTool("bow");
  L.holding = "bow";
  L.itemsAway = false;
  L.itemLatch = false;
  window.__controlsTest.resetBow?.();
});
await page.waitForFunction(() => { const L = window.__gameTest.live(); return Math.hypot(L.x - 40, L.z - 40) < 4 && !L.warpTo; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(900);

// Pin to the settled ground height (do not mix getHeight from another tile).
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.yaw = 0; L.speed = 0; L.airVy = 0; L.holding = "bow"; L.itemsAway = false; L.aimPitch = 0; L.grounded = true;
  window.__controlsTest.resetBow?.();
  window.__holdStow = false;
  window.__hold = { x: L.x, y: L.y, z: L.z, yaw: 0 };
  if (!window.__holdTick) {
    window.__holdTick = true;
    const tick = () => {
      const h = window.__hold;
      if (h) {
        L.x = h.x; L.y = h.y; L.z = h.z; L.yaw = h.yaw;
        L.speed = 0; L.airVy = 0; L.grounded = true; L.cine = null;
        if (window.__holdStow) { L.itemsAway = true; L.slingPull = 0; }
        if (window.__shot) L.shotCam = window.__shot;
      }
      if (h) requestAnimationFrame(tick);
    };
    tick();
  }
});

const pin = await page.evaluate(() => {
  const L = window.__gameTest.live();
  return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2) };
});
console.log("pinned", JSON.stringify(pin));

// 1. Third-person 3/4 from his left and a little behind, loose hold, so the left-hand grip is clear.
const looseCam = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const hy = L.y;
  return {
    x: L.x - 2.15,
    y: hy + 1.45,
    z: L.z + 2.35,
    lx: L.x - 0.1,
    ly: hy + 0.95,
    lz: L.z - 0.15,
  };
});
await page.evaluate((cam) => {
  const L = window.__gameTest.live();
  L.shotCam = cam;
  L.holding = "bow";
  L.itemsAway = false;
  window.__holdStow = false;
  window.__shot = cam;
}, looseCam);
await holdPull(0.22);
await page.waitForTimeout(2200);
console.log("loose 3/4", JSON.stringify({ ...await state(), xh: await xh() }));
await page.screenshot({ path: "/tmp/loose-warmup.png" });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/loose-left.png` });

// 2. Drawn aim-cam (no shotCam), tight crosshair, longbow should stay in frame.
await page.evaluate(() => { window.__shot = null; window.__gameTest.live().shotCam = null; });
await holdPull(0.98);
await kd("KeyV");
await page.waitForFunction(() => {
  const L = window.__gameTest.live();
  const cam = window.__controlsTest?.cam?.();
  if (!cam) return false;
  // yaw 0: right is +X. Wait until the aim camera is actually over the right shoulder.
  return cam.x > L.x + 0.35 && Math.abs(cam.z - (L.z + 1.5)) < 2;
}, null, { timeout: 4000 }).catch(() => {});
await page.waitForTimeout(600);
console.log("drawn aim", JSON.stringify({ ...await state(), xh: await xh() }));
await page.screenshot({ path: `${out}/drawn-aim.png` });
await page.evaluate(() => { window.__holdPull = null; });
await ku("KeyV");
await page.waitForTimeout(500);

// 3. Put the bow away: items stowed, hasBow still true. Camera behind, no bow on the back.
await page.evaluate(() => {
  const L = window.__gameTest.live();
  window.__holdPull = null;
  window.__holdStow = true;
  L.slingPull = 0;
  L.itemsAway = true;
  L.itemLatch = false;
  L.holding = "bow";
  const hy = L.y;
  const cam = {
    x: L.x + 0.35,
    y: hy + 1.55,
    z: L.z + 2.9,
    lx: L.x,
    ly: hy + 1.0,
    lz: L.z,
  };
  L.shotCam = cam;
  window.__shot = cam;
});
await page.waitForTimeout(1200);
console.log("stowed away", JSON.stringify(await state()));
await page.screenshot({ path: `${out}/put-away.png` });

await page.evaluate(() => {
  window.__holdPull = null;
  window.__holdStow = false;
  window.__shot = null;
  window.__gameTest.live().shotCam = null;
});
console.log("unique page errors", [...new Set(errors)]);
await browser.close();

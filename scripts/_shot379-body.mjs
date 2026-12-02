// Run 379 body proportions QA: before/after standing (front/side/back), running, horse, gliding, sword swing.
// 1280x720 page screenshots. TAG=before|after (default before). ONLY=stand-front,stand-side,... to subset.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const tag = process.env.TAG || "before";
const out = process.env.OUT || "screenshots/run379/body";
mkdirSync(out, { recursive: true });
const pick = (process.env.ONLY || "stand-front,stand-side,stand-back,run,horse,glide,swing").split(",");

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(
  () => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"),
  { timeout: 60000 },
);
await page.waitForTimeout(2500);
for (let i = 0; i < 8; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; });
  await page.waitForTimeout(100);
}
await page.addStyleTag({
  content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
});

await page.evaluate(() => {
  window.__gameTest.store().grantGlider?.();
  window.__gameTest.set({ hasShield: true, hasSword: true, hasGlider: true });
  const L = window.__gameTest.live();
  L.hasShield = true;
  L.hasSword = true;
  L.shieldUp = false;
  L.holding = "sword";
  L.cine = null;
  L.house = null;
  L.paused = false;
});

function hourToDay(hr) {
  return (((hr - 6) / 24) % 1 + 1) % 1;
}
const DAY = hourToDay(12.5);

const AT = { x: 40, z: 40 };
await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null;
  L.sit = false; L.bigDaddy = false; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.strafe = 0; L.shieldUp = false; L.gliding = false;
  L.warpTo = { x, z };
}, AT);
await page.waitForFunction(({ x, z }) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - x, L.z - z) < 6 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);

const ground = await page.evaluate(({ x, z }) => {
  const h = window.__fieldLedges?.heightAt?.(x, z);
  const L = window.__gameTest.live();
  return { h, y: L.y, x: L.x, z: L.z };
}, AT);
console.log("ground", JSON.stringify(ground));
const gy = Number.isFinite(ground.h) ? ground.h : (ground.y ?? 3);
const yaw = 0; // faces -Z
const hx = AT.x, hz = AT.z;

function camFor(kind, hy, airY) {
  if (kind === "stand-front") return { cx: hx, cy: hy + 1.05, cz: hz - 2.7, lx: hx, ly: hy + 0.82, lz: hz };
  if (kind === "stand-side") return { cx: hx + 2.7, cy: hy + 1.05, cz: hz, lx: hx, ly: hy + 0.82, lz: hz };
  if (kind === "stand-back") return { cx: hx, cy: hy + 1.15, cz: hz + 2.7, lx: hx, ly: hy + 0.88, lz: hz };
  if (kind === "run") return { cx: hx + 3.1, cy: hy + 1.1, cz: hz + 0.6, lx: hx, ly: hy + 0.85, lz: hz - 0.2 };
  if (kind === "horse") return { cx: hx + 4.2, cy: hy + 1.45, cz: hz + 1.3, lx: hx, ly: hy + 1.05, lz: hz - 0.1 };
  if (kind === "glide") {
    const ay = airY;
    return { cx: hx + 4.6, cy: ay + 1.2, cz: hz + 1.8, lx: hx, ly: ay + 0.5, lz: hz };
  }
  // swing: 3/4 front
  return { cx: hx + 1.7, cy: hy + 1.1, cz: hz - 2.5, lx: hx, ly: hy + 0.9, lz: hz };
}

async function pin(kind, hy, airY) {
  const spec = camFor(kind, hy, airY);
  const cam = { x: spec.cx, y: spec.cy, z: spec.cz, lx: spec.lx, ly: spec.ly, lz: spec.lz };
  await page.evaluate(({ cam, hero, kind, day }) => {
    window.__pinCam = true;
    const L = window.__gameTest.live();
    const hold = () => {
      const L = window.__gameTest.live();
      L.x = hero.x;
      L.z = hero.z;
      L.y = hero.y;
      L.yaw = hero.yaw;
      L.strafe = 0;
      L.cine = null;
      L.house = null;
      L.paused = false;
      L.shotCam = cam;
      if (window.__pinDay != null) L.day = window.__pinDay;
      L.hasShield = true;
      L.hasSword = true;
      L.shieldUp = false;
      if (kind !== "horse") {
        L.mounted = false;
        L.mountPose = 0;
        L.mountT = 0;
        L.dismountT = 0;
        L.horseX = hero.x + 80;
        L.horseZ = hero.z + 80;
      }
      if (kind === "glide") {
        L.grounded = false;
        L.gliding = true;
        L.airVy = 0;
        L.speed = 0;
        L.mounted = false;
        L.holding = "sword";
        if (window.__kiteDebug) window.__kiteDebug.forceOpen = 1;
      } else if (kind === "horse") {
        window.__gameTest.set({ hasHorse: true });
        L.grounded = true;
        L.gliding = false;
        L.airVy = 0;
        L.speed = 0;
        L.mounted = true;
        L.mountPose = 1;
        L.mountT = 0;
        L.dismountT = 0;
        L.rideKind = "horse";
        L.horseGallop = false;
        L.horseX = hero.x;
        L.horseZ = hero.z;
        L.horseYaw = hero.yaw;
      } else if (kind === "run") {
        L.grounded = true;
        L.gliding = false;
        L.mounted = false;
        L.airVy = 0;
        L.speed = 7.2;
        L.groundSpeed = 7.2;
        L.holding = "sword";
        if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
      } else if (kind === "swing") {
        L.grounded = true;
        L.gliding = false;
        L.mounted = false;
        L.airVy = 0;
        L.speed = 0;
        L.holding = "sword";
        L.swinging = true;
        L.swingKind = 0;
        L.swingU = 0.38;
        if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
      } else {
        L.grounded = true;
        L.gliding = false;
        L.mounted = false;
        L.airVy = 0;
        L.speed = 0;
        L.holding = "sword";
        L.swinging = false;
        if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
      }
      if (window.__pinCam) requestAnimationFrame(hold);
    };
    window.__pinDay = day;
    L.day = day;
    hold();
  }, { cam, hero: { x: hx, y: kind === "glide" ? airY : hy, z: hz, yaw }, kind, day: DAY });
  await page.waitForTimeout(kind === "horse" || kind === "glide" ? 1400 : 900);
}

const airY = gy + 14;
for (const kind of pick) {
  const hy = gy;
  await pin(kind, hy, airY);
  const probe = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed?.(2), grounded: l.grounded, gliding: l.gliding, mounted: l.mounted, speed: l.speed, swinging: l.swinging, swingU: l.swingU, hasShield: l.hasShield };
  });
  console.log(tag, kind, JSON.stringify(probe));
  const path = `${out}/${tag}-${kind}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("wrote", path);
}

await page.evaluate(() => {
  window.__pinCam = false;
  window.__pinDay = null;
  if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
  const L = window.__gameTest.live();
  L.shotCam = null;
  L.gliding = false;
  L.swinging = false;
  L.mounted = false;
}).catch(() => {});
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);

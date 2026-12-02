// Run 393 Spark jump: the high pond-bank shelf, a mid-air leap with spark trails, and the woken swirl.
// HUD hidden. Names stay spoiler-free.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run393/spark";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + "/?quality=low&island=1&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2000);
for (let i = 0; i < 6; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { window.__gameTest.live().cine = null; });
  await page.waitForTimeout(80);
}
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }` });
await page.evaluate(() => {
  for (const el of document.querySelectorAll("button, p, label, span")) {
    if ((el.textContent || "").trim() === "Cheats") {
      el.style.display = "none";
      if (el.parentElement) el.parentElement.style.display = "none";
    }
  }
});

const FOOT = { x: -99, z: -159.6 };
const SHELF = { x: -99, z: -164.2 };
const SHELF_H = 3.3;
const SPARK_S = 0.78;
const SPARK_EXTRA = 3.7;
const FACE = 0;
const STAND = { x: FOOT.x, z: FOOT.z, yaw: FACE };

function sparkAt(t, fromY) {
  const u0 = t / SPARK_S;
  const u = u0 <= 0 ? 0 : u0 >= 1 ? 1 : u0 * u0 * (3 - 2 * u0);
  const y = fromY + SHELF_H * u + Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * SPARK_EXTRA;
  return {
    x: FOOT.x + (SHELF.x - FOOT.x) * u,
    z: FOOT.z + (SHELF.z - FOOT.z) * u,
    y,
    hop: y - fromY,
    u,
  };
}

async function flags(extra = {}) {
  await page.evaluate((extra) => {
    const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_spark: 1, ...extra };
    if (extra.clearSpark) delete q.sparked_pond_shelf;
    const gems = { ...(window.__gameTest.get().gems || {}) };
    gems.sapphire = false;
    window.__gameTest.set({
      hasShield: true,
      hasSword: true,
      worldsCleared: ["grove", "cavern", "lake"],
      quests: q,
      gems,
    });
  }, extra);
}

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
    L.growCast = null; L.lightCast = null; L.dashCast = null; L.sparkCast = null;
  }, at);
  await page.waitForFunction((s) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
  }, at, { timeout: 20000 }).catch(() => console.log("warp slow", at));
  await page.waitForTimeout(800);
  const y = await page.evaluate(() => window.__gameTest.live().y);
  console.log("floorY", y, "at", at);
  return y;
}

async function pin(s) {
  await page.evaluate((s) => {
    const gy = s.hy != null ? s.hy : window.__gameTest.live().y;
    const py = s.py != null ? s.py : gy;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const side = s.side || 0;
    const cam = {
      x: s.px - fx * s.back + rx * side,
      y: Math.max(gy, py) + s.up,
      z: s.pz - fz * s.back + rz * side,
      lx: s.px + fx * (s.ahead || 0),
      ly: Math.max(gy, py) + (s.lookDy ?? 1.3),
      lz: s.pz + fz * (s.ahead || 0),
    };
    const day = (((12.5 - 6) / 24) % 1 + 1) % 1;
    window.__pinState = { cam, hx: s.hx, hy: gy + (s.hop || 0), hz: s.hz, yaw: s.yaw, day, spark: s.spark || null, keepClosed: s.keepClosed || false };
    window.__pinDay = day;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const hold = () => {
        const L = window.__gameTest.live();
        const p = window.__pinState;
        if (!p) return;
        L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw;
        L.speed = 0; L.vy = 0; L.cine = null; L.house = null; L.paused = false;
        L.grounded = !p.spark; L.gliding = false; L.mounted = false; L.swim = false;
        L.swinging = false; L.grabT = 0; L.crouch = false; L.landSquash = 0;
        L.banner = ""; L.hint = ""; L.listen = "";
        L.sparkCast = p.spark ? { ...p.spark } : null;
        L.shotCam = p.cam; L.day = p.day;
        if (p.keepClosed) {
          L.sparkClimb = false;
          const q = { ...(window.__gameTest.get().quests || {}) };
          if (q.sparked_pond_shelf) {
            delete q.sparked_pond_shelf;
            window.__gameTest.set({ quests: q });
          }
        }
        requestAnimationFrame(hold);
      };
      requestAnimationFrame(hold);
    }
  }, s);
  await page.waitForTimeout(s.wait ?? 1000);
}

async function shot(name) {
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("SHOT", path);
}

await flags({ clearSpark: true });
const floorY = await warp(STAND);

// Before and after share one east 3/4 that shows the shelf, the pond, and room for the swirl.
const look = { x: SHELF.x - 1.4, z: SHELF.z - 4.6 };
const front = { hy: floorY, yaw: FACE, px: look.x, py: floorY, pz: look.z, back: 5.4, up: 3.6, ahead: 2.6, lookDy: 2.0, side: 8.8, wait: 1200 };
const midT = SPARK_S * 0.5;
const mid = sparkAt(midT, floorY);
// Flatter true side view at hop height, so air and water read under him.
const side = { hy: floorY, yaw: FACE, px: mid.x, py: floorY, pz: mid.z, back: 2.8, up: mid.hop, ahead: 0, lookDy: mid.hop, side: 7.6, wait: 1100 };
const sparkHold = { id: "pond-shelf", fromX: FOOT.x, fromZ: FOOT.z, toX: SHELF.x, toZ: SHELF.z, fromY: floorY, toY: floorY + SHELF_H, yaw: FACE, t: midT };

await pin({ ...front, hx: STAND.x, hz: STAND.z, spark: null, keepClosed: true });
await shot("shelf-before");
await pin({ ...side, hx: mid.x, hz: mid.z, hop: mid.hop, spark: sparkHold, keepClosed: true, wait: 900 });
await shot("spark-mid");
await flags({ sparked_pond_shelf: 1 });
await pin({ ...front, hx: SHELF.x, hz: SHELF.z, hop: SHELF_H, spark: null, wait: 1100 });
await shot("shelf-after");

await browser.close();

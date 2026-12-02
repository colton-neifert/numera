// Run 391 Dash: the ravine before the blue arch, a mid-burst with a motion streak, and the open plank.
// HUD hidden. Names stay spoiler-free.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run391/dash";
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
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; } .pointer-events-none.absolute.inset-x-0.top-20 { opacity: 0 !important; }` });
await page.evaluate(() => {
  for (const el of document.querySelectorAll("button, p, label, span")) {
    if ((el.textContent || "").trim() === "Cheats") {
      el.style.display = "none";
      if (el.parentElement) el.parentElement.style.display = "none";
    }
  }
});

const ARCH = { x: -116, z: -118 };
const yawArch = Math.atan2(-ARCH.x, -ARCH.z);
const alongPoint = (along, side = 0) => {
  const s = Math.sin(yawArch), c = Math.cos(yawArch);
  return { x: ARCH.x + s * along + c * side, z: ARCH.z + c * along - s * side };
};
const GAP_ALONG = 5, GAP_HALF = 3.2, PAD = 0.55, DASH_S = 0.55, DASH_HOP = 1.15;
const NEAR = alongPoint(GAP_ALONG + GAP_HALF + PAD);
const FAR = alongPoint(GAP_ALONG - GAP_HALF - PAD);
const GAP = alongPoint(GAP_ALONG);
const FACE = yawArch; // from the Field, face the arch (game forward is -sin/-cos)
const STAND = { x: NEAR.x, z: NEAR.z, yaw: FACE };

function dashAt(t) {
  const u0 = t / DASH_S;
  const u = u0 <= 0 ? 0 : u0 >= 1 ? 1 : u0 * u0 * (3 - 2 * u0);
  const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, u0))) * DASH_HOP;
  return {
    x: NEAR.x + (FAR.x - NEAR.x) * u,
    z: NEAR.z + (FAR.z - NEAR.z) * u,
    hop,
  };
}

async function flags(extra = {}) {
  await page.evaluate((extra) => {
    const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_dash: 1, ...extra };
    if (extra.clearDash) delete q.dashed_lake_gap;
    window.__gameTest.set({
      hasShield: true,
      hasSword: true,
      worldsCleared: ["grove", "cavern"],
      quests: q,
    });
  }, extra);
}

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
    L.growCast = null; L.lightCast = null; L.dashCast = null;
  }, at);
  await page.waitForFunction((s) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
  }, at, { timeout: 20000 }).catch(() => console.log("warp slow", at));
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__miniBakeNow?.());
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
    window.__pinState = { cam, hx: s.hx, hy: gy + (s.hop || 0), hz: s.hz, yaw: s.yaw, day, dash: s.dash || null };
    window.__pinDay = day;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const hold = () => {
        const L = window.__gameTest.live();
        const p = window.__pinState;
        if (!p) return;
        L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw;
        L.speed = 0; L.cine = null; L.house = null; L.paused = false;
        L.grounded = !p.dash; L.gliding = false; L.mounted = false; L.swim = false;
        L.banner = ""; L.hint = ""; L.listen = "";
        L.dashCast = p.dash ? { ...p.dash } : null;
        L.shotCam = p.cam; L.day = p.day;
        if (p.keepClosed) {
          L.dashPlank = false;
          const q = { ...(window.__gameTest.get().quests || {}) };
          if (q.dashed_lake_gap) {
            delete q.dashed_lake_gap;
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

await flags({ clearDash: true });
const floorY = await warp(STAND);

// Before and after share one elevated 3/4 view that looks down onto the dark water.
const front = { hy: floorY, yaw: FACE, px: GAP.x, py: floorY, pz: GAP.z, back: 7.8, up: 4.15, ahead: 0.1, lookDy: -1.05, side: -2.7, wait: 1200 };
// Mid-dash: flatter side / three-quarter at hop height, water under him, streak readable.
const midT = DASH_S * 0.5;
const mid = dashAt(midT);
const side = { hy: floorY, yaw: FACE, px: mid.x, py: floorY, pz: mid.z, back: 2.6, up: 1.8, ahead: 0.05, lookDy: mid.hop + 0.55, side: -6.6, wait: 1100 };
const dashHold = { id: "lake-gap", fromX: NEAR.x, fromZ: NEAR.z, toX: FAR.x, toZ: FAR.z, yaw: FACE, y: floorY, t: midT };

await pin({ ...front, hx: STAND.x, hz: STAND.z, dash: null, keepClosed: true });
await shot("gap-before");
await pin({ ...side, hx: mid.x, hz: mid.z, hop: mid.hop, dash: dashHold, keepClosed: true, wait: 900 });
await shot("dash-mid");
await flags({ dashed_lake_gap: 1 });
await pin({ ...front, hx: FAR.x, hz: FAR.z, dash: null, wait: 1100 });
await shot("gap-after");

await browser.close();

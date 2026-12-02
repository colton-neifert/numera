// Run 389 Grow: sleeping plants, the mid-cast bloom, and the living arch at the quiet crack.
// HUD hidden. Names stay spoiler-free.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run389/grow";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080") + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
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

const BLOOM = { x: -64, z: -88, yaw: 0 };
const CRACK = { x: -158.259, z: -69.238, yaw: 1.1583858851975093 };

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
    L.growCast = null;
    window.__gameTest.set({ hasShield: true, hasSword: true, quests: { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1 } });
  }, at);
  await page.waitForFunction((s) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
  }, at, { timeout: 20000 }).catch(() => console.log("warp slow", at));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__miniBakeNow?.());
}

async function pin(s) {
  await page.evaluate((s) => {
    const fY = (x, z) => window.__fieldLedges?.heightAt?.(x, z) ?? window.__gameTest.live().y;
    const gy = fY(s.hx, s.hz);
    const py = fY(s.px, s.pz);
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const side = s.side || 0;
    const cam = {
      x: s.px - fx * s.back + rx * side,
      y: Math.max(gy, py) + s.up,
      z: s.pz - fz * s.back + rz * side,
      lx: s.px + fx * (s.ahead || 0),
      ly: Math.max(gy, py) + (s.lookDy ?? 0.7),
      lz: s.pz + fz * (s.ahead || 0),
    };
    const day = (((12.5 - 6) / 24) % 1 + 1) % 1;
    window.__pinState = { cam, hx: s.hx, hy: gy, hz: s.hz, yaw: s.yaw, day, growT: s.growT ?? null, growId: s.growId ?? null, px: s.px, pz: s.pz, py };
    window.__pinDay = day;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const hold = () => {
        const L = window.__gameTest.live();
        const p = window.__pinState;
        if (!p) return;
        L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw;
        L.speed = 0; L.cine = null; L.house = null; L.paused = false;
        L.grounded = true; L.gliding = false; L.mounted = false; L.swim = false;
        L.banner = ""; L.hint = ""; L.listen = "";
        if (p.growT != null && p.growId) {
          L.growCast = { id: p.growId, x: p.px, z: p.pz, y: p.py, t: p.growT };
        } else {
          L.growCast = null;
        }
        L.shotCam = p.cam; L.day = p.day;
        requestAnimationFrame(hold);
      };
      requestAnimationFrame(hold);
    }
  }, s);
  await page.waitForTimeout(s.wait ?? 900);
}

async function shot(name) {
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("SHOT", path);
}

function standInFront(plant, dist) {
  const fx = -Math.sin(plant.yaw), fz = -Math.cos(plant.yaw);
  return { x: plant.x - fx * dist, z: plant.z - fz * dist, yaw: plant.yaw };
}

// --- sleeping shrub west of Oakstead ---
const bloomStand = { x: BLOOM.x + 1.35, z: BLOOM.z + 1.7, yaw: 0.55 };
await warp({ x: bloomStand.x, z: bloomStand.z, yaw: bloomStand.yaw });
await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests || {}) };
  delete q["grown_field-bloom"];
  window.__gameTest.set({ quests: { ...q, magic: 1, skill_grow: 1 } });
});
const bloomCam = { hx: bloomStand.x, hz: bloomStand.z, yaw: bloomStand.yaw, px: BLOOM.x, pz: BLOOM.z, back: 2.2, up: 1.35, ahead: 0.15, lookDy: 0.7, side: 2.8, wait: 1000 };
await pin({ ...bloomCam, growT: null, growId: null });
await shot("bloom-sleeping");
await pin({ ...bloomCam, growT: 0.7, growId: "field-bloom", wait: 800 });
await shot("bloom-cast");
await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1, "grown_field-bloom": 1 };
  window.__gameTest.set({ quests: q });
});
await pin({ ...bloomCam, growT: null, growId: null, wait: 1000 });
await shot("bloom-awake");

// --- quiet crack thicket ---
const crackStand = standInFront(CRACK, 2.6);
await warp({ x: crackStand.x, z: crackStand.z, yaw: CRACK.yaw });
await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1 };
  delete q["grown_grove-arch"];
  window.__gameTest.set({ quests: q });
});
await pin({ hx: crackStand.x, hz: crackStand.z, yaw: CRACK.yaw, px: CRACK.x, pz: CRACK.z, back: 5.2, up: 2.1, ahead: 0.4, lookDy: 1.15, growT: null, growId: null, wait: 1100 });
await shot("crack-sleeping");
await pin({ hx: crackStand.x, hz: crackStand.z, yaw: CRACK.yaw, px: CRACK.x, pz: CRACK.z, back: 5.2, up: 2.1, ahead: 0.4, lookDy: 1.15, growT: 0.75, growId: "grove-arch", wait: 800 });
await shot("crack-cast");
await pin({ hx: crackStand.x, hz: crackStand.z, yaw: CRACK.yaw, px: CRACK.x, pz: CRACK.z, back: 4.4, up: 1.7, ahead: 0.2, lookDy: 1.05, side: 3.6, growT: 0.75, growId: "grove-arch", wait: 700 });
await shot("crack-cast-side");
await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1, "grown_grove-arch": 1 };
  window.__gameTest.set({ quests: q });
});
await pin({ hx: crackStand.x, hz: crackStand.z, yaw: CRACK.yaw, px: CRACK.x, pz: CRACK.z, back: 5.2, up: 2.1, ahead: 0.4, lookDy: 1.15, growT: null, growId: null, wait: 1100 });
await shot("crack-open");
await pin({ hx: crackStand.x, hz: crackStand.z, yaw: CRACK.yaw, px: CRACK.x, pz: CRACK.z, back: 4.4, up: 1.7, ahead: 0.2, lookDy: 1.05, side: 3.6, growT: null, growId: null, wait: 800 });
await shot("crack-open-side");

await browser.close();

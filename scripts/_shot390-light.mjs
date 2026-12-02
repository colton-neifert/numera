// Run 390 Light: the dark root mouth, mid-cast glow, and the parted veil. HUD hidden. Names stay spoiler-free.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run390/light";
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

const MOUTH = { x: 59.8, z: -225, yaw: -Math.PI / 2 };
const STAND = { x: 56.0, z: -225, yaw: MOUTH.yaw };

async function flags(extra = {}) {
  await page.evaluate((extra) => {
    const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_light: 1, rootsOpen: 1, heard_cavern: 1, ...extra };
    if (extra.clearLit) delete q.lit_root_veil;
    window.__gameTest.set({
      hasShield: true,
      hasSword: true,
      worldsCleared: ["grove"],
      quests: q,
    });
  }, extra);
}

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
    L.growCast = null; L.lightCast = null;
  }, at);
  await page.waitForFunction((s) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
  }, at, { timeout: 20000 }).catch(() => console.log("warp slow", at));
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__miniBakeNow?.());
  const info = await page.evaluate((at) => {
    const L = window.__gameTest.live();
    const h = window.__fieldLedges?.heightAt;
    const disc = h ? h(45, -225) : L.y;
    const stand = h ? h(at.x, at.z) : L.y;
    const visual = Math.max(L.y, disc, stand);
    return { live: L.y, disc, stand, visual };
  }, at);
  console.log("floorY", info, "at", at);
  return info.visual;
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
    window.__pinState = { cam, hx: s.hx, hy: gy, hz: s.hz, yaw: s.yaw, day, lightT: s.lightT ?? null, lightId: s.lightId ?? null, px: s.px, pz: s.pz, py };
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
        if (p.lightT != null && p.lightId) {
          L.lightCast = { id: p.lightId, x: p.px, z: p.pz, y: p.py, t: p.lightT };
        } else {
          L.lightCast = null;
        }
        L.shotCam = p.cam; L.day = p.day;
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

await flags({ clearLit: true });
const floorY = await warp(STAND);

// Before and after share this exact front pin so the hero stands in the same spot.
const front = { hx: STAND.x, hy: floorY, hz: STAND.z, yaw: STAND.yaw, px: MOUTH.x, py: floorY, pz: MOUTH.z, back: 6.2, up: 1.75, ahead: 0.2, lookDy: 1.45, wait: 1200 };
// Mid-cast looks at a point between the hero and the mouth so the forward reach and the orb stay in frame.
const midX = (STAND.x + MOUTH.x) / 2;
const side = { hx: STAND.x, hy: floorY, hz: STAND.z, yaw: STAND.yaw, px: midX, py: floorY, pz: STAND.z, back: 3.0, up: 1.5, ahead: 0.1, lookDy: 1.15, side: -2.15, wait: 1100 };

await pin({ ...front, lightT: null, lightId: null });
await shot("dark-roots");
await pin({ ...side, lightT: 0.7, lightId: "root-veil", wait: 900 });
await shot("light-cast-side");
await pin({ ...front, lightT: 0.7, lightId: "root-veil", wait: 800 });
await shot("light-cast");

await flags({ lit_root_veil: 1 });
await pin({ ...side, lightT: null, lightId: null, wait: 1100 });
await shot("way-lit-side");
await pin({ ...front, lightT: null, lightId: null, wait: 1000 });
await shot("way-lit");

await browser.close();

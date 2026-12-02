// Run 394g Grow wall vine: bare wall, the vine racing up, then the climb.
// HUD hidden. Names stay spoiler-free. Pose is checked against the hero's real facing.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run394/grow-wall";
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

// Dismiss story/talk and mark the shadow-dragon swoop already seen, before any HUD hide.
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.cine = null;
  L.paused = false;
  L.talking = false;
  L.storyOpen = false;
  L.storybook = null;
  L.banner = "";
  L.hint = "";
  L.listen = "";
  L.shotCam = null;
  window.__gameTest.set({
    hasShield: true,
    hasSword: true,
    quests: {
      ...(window.__gameTest.get().quests || {}),
      magic: 1,
      skill_grow: 1,
      storybookSeen: 1,
      onyxFieldSwoop: 1,
      rescueIntro: 1,
    },
  });
});
await page.waitForTimeout(600);
for (let i = 0; i < 8; i++) {
  const book = page.locator('[data-testid="storybook-skip"]');
  if ((await book.count()) > 0 && await book.isVisible().catch(() => false)) {
    await book.click({ force: true }).catch(() => {});
  }
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0 && await sk.isVisible().catch(() => false)) {
    await sk.click({ force: true }).catch(() => {});
  }
  await page.evaluate(() => {
    const L = window.__gameTest.live();
    L.cine = null;
    L.paused = false;
    L.talking = false;
    L.storyOpen = false;
    L.storybook = null;
  });
  await page.waitForTimeout(80);
}

// Hide only HUD / Cheats / Bonus / goal card. Do NOT hide .pointer-events-none, or a paused
// canvas (talk/story) becomes a black frame.
await page.addStyleTag({
  content: `
    .oot-hearts, .oot-magic, .oot-kite, .oot-banner, .oot-action, .oot-a,
    [data-testid=place-reveal], [data-testid=minimap], [data-testid=whisper-slot],
    [data-testid=storybook], [data-testid=pad-menu], [data-testid=item-cluster],
    [data-testid=save-indicator],
    .item-cluster, [data-cbtn], .talk-prompt, .prompt-lift, [data-act] {
      opacity: 0 !important; visibility: hidden !important;
    }
  `,
});
await page.evaluate(() => {
  for (const el of document.querySelectorAll("button, p, label, span")) {
    const t = (el.textContent || "").trim();
    if (t === "Cheats" || t === "Big Daddy" || t.startsWith("Bonus")) {
      el.style.display = "none";
      if (t === "Cheats" && el.parentElement) el.parentElement.style.display = "none";
    }
  }
  const mini = document.querySelector("[data-testid=minimap]");
  if (mini) {
    const wrap = mini.closest("div.relative, div.pointer-events-none") || mini.parentElement;
    if (wrap) wrap.style.display = "none";
  }
  const cluster = document.querySelector("[data-testid=item-cluster], .item-cluster");
  if (cluster) {
    cluster.style.display = "none";
    if (cluster.parentElement) cluster.parentElement.style.display = "none";
  }
  for (const sel of ["[data-testid=save-indicator]", ".oot-action", ".oot-a", "[data-act]"]) {
    for (const el of document.querySelectorAll(sel)) el.style.display = "none";
  }
});

const YAW = Math.atan2(160, 70);
const D = 13.5;
const WALL = { x: -160 + Math.sin(YAW) * D, z: -70 + Math.cos(YAW) * D, yaw: YAW, h: 7.2 };
const fx = -Math.sin(YAW);
const fz = -Math.cos(YAW);
// Stand on the Field side, facing the wall (same yaw as the wall / crack).
const stand = { x: WALL.x - fx * 3.1, z: WALL.z - fz * 3.1, yaw: YAW };
const ladder = { x: WALL.x + fx * -0.58, z: WALL.z + fz * -0.58, yaw: YAW };

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.talking = false; L.storyOpen = false; L.storybook = null;
    L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
    L.growCast = null;
    const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1, storybookSeen: 1, onyxFieldSwoop: 1, rescueIntro: 1 };
    window.__gameTest.set({ hasShield: true, hasSword: true, quests: q });
  }, at);
  await page.waitForFunction((s) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
  }, at, { timeout: 20000 }).catch(() => console.log("warp slow", at));
  await page.waitForTimeout(800);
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
    const hy = s.hy ?? gy;
    const cam = {
      x: s.px - fx * s.back + rx * side,
      y: Math.max(gy, py) + s.up,
      z: s.pz - fz * s.back + rz * side,
      lx: s.px + fx * (s.ahead || 0),
      ly: Math.max(gy, py) + (s.lookDy ?? 0.7),
      lz: s.pz + fz * (s.ahead || 0),
    };
    const day = (((12.5 - 6) / 24) % 1 + 1) % 1;
    window.__pinState = { cam, hx: s.hx, hy, hz: s.hz, yaw: s.yaw, day, growT: s.growT ?? null, growId: s.growId ?? null, px: s.px, pz: s.pz, py, climb: s.climb || null, climbH: s.climbH ?? 0 };
    window.__pinDay = day;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const hold = () => {
        const L = window.__gameTest.live();
        const p = window.__pinState;
        if (!p) return;
        L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw;
        L.speed = 0; L.cine = null; L.house = null; L.paused = false;
        L.talking = false; L.storyOpen = false; L.storybook = null;
        L.gliding = false; L.mounted = false; L.swim = false;
        L.banner = ""; L.hint = ""; L.listen = "";
        if (p.growT != null && p.growId) {
          L.growCast = { id: p.growId, x: p.px, z: p.pz, y: p.py, t: p.growT };
        } else {
          L.growCast = null;
        }
        if (p.climb) {
          L.climbing = p.climb;
          L.climbH = p.climbH;
          L.climbPhase = (p.climbH || 0) * (Math.PI / 0.75);
          L.grounded = false;
        } else {
          L.climbing = null;
          L.grounded = true;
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
  const info = await page.evaluate(() => {
    const g = window.__gameTest?.get?.();
    return {
      screen: g?.screen ?? "none",
      hasCanvas: Boolean(document.querySelector("canvas")),
      cine: window.__gameTest?.live?.()?.cine?.kind ?? null,
    };
  });
  console.log("PRESHOT", name, info);
  if (info.screen !== "overworld" || !info.hasCanvas) {
    throw new Error(`refusing to shot ${name} on screen=${info.screen} canvas=${info.hasCanvas}`);
  }
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, type: "png", timeout: 90000 });
  console.log("SHOT", path);
}

await warp(stand);
await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1, storybookSeen: 1, onyxFieldSwoop: 1, rescueIntro: 1 };
  delete q["grown_grove-wall"];
  window.__gameTest.set({ quests: q });
});

// Tight 3/4 from the south side so the wall fills the frame and the far tower stays out.
const wallCam = { hx: stand.x, hz: stand.z, yaw: stand.yaw, px: WALL.x, pz: WALL.z, back: 8.2, up: 2.85, ahead: 0.15, lookDy: 2.55, side: 3.15, wait: 1400 };

await pin({ ...wallCam, growT: null, growId: null });
const faceBefore = await page.evaluate(() => {
  const L = window.__gameTest.live();
  return { yaw: L.yaw, x: L.x, z: L.z, climbing: L.climbing, cine: L.cine && L.cine.kind, paused: L.paused };
});
console.log("FACE wall-before", faceBefore, "want yaw", YAW);
await shot("wall-before");

await pin({ ...wallCam, growT: 0.45, growId: "grove-wall", wait: 1100 });
await shot("vine-growing");

await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_grow: 1, storybookSeen: 1, onyxFieldSwoop: 1, rescueIntro: 1, "grown_grove-wall": 1 };
  window.__gameTest.set({ quests: q });
});
await page.waitForTimeout(400);
const climbH = 3.55;
const climbY = await page.evaluate((s) => {
  const y = window.__fieldLedges?.heightAt?.(s.x, s.z) ?? 0;
  return y + s.h;
}, { x: ladder.x, z: ladder.z, h: climbH });
await pin({
  hx: ladder.x,
  hz: ladder.z,
  hy: climbY,
  yaw: YAW,
  px: WALL.x,
  pz: WALL.z,
  back: 7.4,
  up: 3.35,
  ahead: 0.1,
  lookDy: 3.45,
  side: 3.35,
  climb: "grow-wall",
  climbH,
  growT: null,
  growId: null,
  wait: 1400,
});
const faceClimb = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const fx = -Math.sin(L.yaw), fz = -Math.cos(L.yaw);
  return { yaw: L.yaw, x: L.x, y: L.y, z: L.z, climbing: L.climbing, climbH: L.climbH, fx, fz, cine: L.cine && L.cine.kind };
});
console.log("FACE vine-climb", faceClimb, "want yaw", YAW, "forward should point into the wall");
await shot("vine-climb");

await browser.close();

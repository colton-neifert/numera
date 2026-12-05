// Run 393 Spark jump: shelf-before, mid-air leap with trails, shelf-after.
// Move the camera, not the world. HUD hidden. Names stay spoiler-free.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run393/spark/before-probe";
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
  const q = {
    ...(window.__gameTest.get().quests || {}),
    magic: 1,
    skill_spark: 1,
    storybookSeen: 1,
    onyxFieldSwoop: 1,
    rescueIntro: 1,
  };
  delete q.sparked_pond_shelf;
  const gems = { ...(window.__gameTest.get().gems || {}), sapphire: false };
  window.__gameTest.set({ hasShield: true, hasSword: true, worldsCleared: ["grove", "cavern", "lake"], quests: q, gems });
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
  const st = await page.evaluate(() => window.__gameTest?.get?.()?.screen);
  if (st === "overworld") break;
  await page.waitForTimeout(200);
}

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
    if (t === "Cheats" || t === "Travel" || t === "Close" || t === "Big Daddy" || t.startsWith("Bonus") || t.startsWith("From ")) {
      el.style.display = "none";
      if ((t === "Cheats" || t === "Travel") && el.parentElement) el.parentElement.style.display = "none";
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
    const q = { ...(window.__gameTest.get().quests || {}), magic: 1, skill_spark: 1, storybookSeen: 1, onyxFieldSwoop: 1, rescueIntro: 1, ...extra };
    if (extra.clearSpark) delete q.sparked_pond_shelf;
    const gems = { ...(window.__gameTest.get().gems || {}), sapphire: false };
    window.__gameTest.set({ hasShield: true, hasSword: true, worldsCleared: ["grove", "cavern", "lake"], quests: q, gems });
  }, extra);
}

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.talking = false; L.storyOpen = false; L.storybook = null;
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
    const L0 = window.__gameTest.live();
    L0.cine = null; L0.paused = false; L0.talking = false; L0.storyOpen = false; L0.storybook = null;
    const ids = Object.keys(L0.npcPos || {});
    if (!ids.includes("finn")) ids.push("finn");
    window.__npcLineup = { x: 420, z: 420, spacing: 3, ids, yaw: 0 };
    const cam = s.cam;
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
        L.talking = false; L.storyOpen = false; L.storybook = null;
        L.grounded = !p.spark; L.gliding = false; L.mounted = false; L.swim = false;
        L.swinging = false; L.grabT = 0; L.crouch = false; L.landSquash = 0;
        L.banner = ""; L.hint = ""; L.listen = "";
        L.sparkCast = p.spark ? { ...p.spark } : null;
        L.shotCam = p.cam; L.day = p.day;
        if (window.__three?.scene) {
          window.__three.scene.traverse((o) => {
            const n = typeof o.name === "string" ? o.name : "";
            if (n.startsWith("npc-")) o.visible = false;
          });
        }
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
  const hid = await page.evaluate(() => {
    const st = window.__three;
    if (!st?.scene) return { hid: 0, why: "no-scene" };
    st.scene.updateMatrixWorld(true);
    let hid = 0;
    st.scene.traverse((o) => {
      const n = typeof o.name === "string" ? o.name : "";
      if (n.startsWith("npc-") || /^npc/i.test(n)) {
        if (o.visible) { o.visible = false; hid++; }
      }
    });
    const L = window.__gameTest.live();
    return { hid, screen: window.__gameTest.get()?.screen, hero: { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2) }, cam: L.shotCam };
  });
  console.log("PIN", s.tag || "", hid);
  await page.waitForTimeout(s.wait ?? 900);
}

async function shot(name) {
  const info = await page.evaluate(() => {
    const g = window.__gameTest?.get?.();
    const L = window.__gameTest?.live?.();
    return { screen: g?.screen ?? "none", hasCanvas: Boolean(document.querySelector("canvas")), y: L?.y, spark: Boolean(L?.sparkCast) };
  });
  console.log("PRESHOT", name, info);
  if (info.screen !== "overworld" || !info.hasCanvas) {
    throw new Error(`refusing to shot ${name} on screen=${info.screen}`);
  }
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, type: "png", timeout: 90000 });
  console.log("SHOT", path);
}

await flags({ clearSpark: true });
const floorY = await warp(STAND);
const midT = SPARK_S * 0.5;
const mid = sparkAt(midT, floorY);
console.log("mid hop", mid, "floorY", floorY);
const sparkHold = { id: "pond-shelf", fromX: FOOT.x, fromZ: FOOT.z, toX: SHELF.x, toZ: SHELF.z, fromY: floorY, toY: floorY + SHELF_H, yaw: FACE, t: midT };





// Before-only probe: find a clear view of the hero at the foot, then reuse that
// family for the official trio. Mid/after from take-sw1 were already close.
const probes = {
  "close-west": {
    x: FOOT.x - 4.4,
    y: floorY + 2.55,
    z: FOOT.z + 0.85,
    lx: FOOT.x,
    ly: floorY + 1.35,
    lz: (FOOT.z + SHELF.z) / 2,
  },
  "high-sw": {
    x: FOOT.x - 9.0,
    y: floorY + 8.5,
    z: FOOT.z + 4.0,
    lx: (FOOT.x + SHELF.x) / 2,
    ly: floorY + 1.2,
    lz: (FOOT.z + SHELF.z) / 2,
  },
  "nw-water": {
    x: FOOT.x - 4.2,
    y: floorY + 3.5,
    z: SHELF.z - 3.2,
    lx: FOOT.x,
    ly: floorY + 1.45,
    lz: FOOT.z,
  },
  "high-west": {
    x: FOOT.x - 9.0,
    y: floorY + 6.6,
    z: FOOT.z + 0.3,
    lx: FOOT.x + 0.2,
    ly: floorY + 1.3,
    lz: (FOOT.z + SHELF.z) / 2,
  },
};

await flags({ clearSpark: true });
for (const [name, cam] of Object.entries(probes)) {
  await pin({ tag: name, hx: STAND.x, hz: STAND.z, hy: floorY, yaw: FACE, cam, spark: null, keepClosed: true, wait: 1000 });
  await shot(name);
}

await browser.close();

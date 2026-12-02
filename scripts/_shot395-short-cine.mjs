// Short skippable cutscenes: waystone wake, teleport swirl out/in, new-magic pose + name card.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run395/short-cine";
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
      "way:oakstead": 1,
      "way:ringhold": 1,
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
  const st = await page.evaluate(() => window.__gameTest?.get?.()?.screen);
  if (st === "overworld") break;
  await page.waitForTimeout(200);
}

// Hide HUD, keep cine letterbox and the magic name card.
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

const OAK = { x: 12, z: -96, yaw: -Math.PI / 2 };
const RING = { x: 500, z: -60, yaw: Math.PI };

async function warp(at) {
  await page.evaluate((s) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
    L.talking = false; L.storyOpen = false; L.storybook = null;
    L.speed = 0; L.yaw = s.yaw; L.camYaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
    L.shotCam = null;
    L.day = (((12.5 - 6) / 24) % 1 + 1) % 1;
  }, at);
  await page.waitForFunction((s) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
  }, at, { timeout: 20000 }).catch(() => console.log("warp slow", at));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__miniBakeNow?.());
}

async function shot(name) {
  const info = await page.evaluate(() => {
    const g = window.__gameTest?.get?.();
    const L = window.__gameTest?.live?.();
    return {
      screen: g?.screen ?? "none",
      hasCanvas: Boolean(document.querySelector("canvas")),
      cine: L?.cine ? { kind: L.cine.kind, phase: L.cine.phase, t: L.cine.t } : null,
      cam: L?.shotCam ? true : false,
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

async function startCine(cine, extra) {
  await page.evaluate(({ cine, extra }) => {
    const L = window.__gameTest.live();
    L.paused = false;
    L.talking = false;
    L.storyOpen = false;
    L.storybook = null;
    L.banner = "";
    L.hint = "";
    L.listen = "";
    L.day = (((12.5 - 6) / 24) % 1 + 1) % 1;
    if (extra?.cheer) L.cheerT = 0.8;
    if (extra?.x != null) { L.x = extra.x; L.z = extra.z; L.yaw = extra.yaw ?? L.yaw; }
    L.cine = cine;
  }, { cine, extra: extra || {} });
  await page.waitForFunction(() => {
    const L = window.__gameTest.live();
    return Boolean(L.cine && L.shotCam);
  }, { timeout: 5000 }).catch(() => console.log("cine cam slow", cine.kind, cine.phase));
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("button, p, label, span")) {
      const t = (el.textContent || "").trim();
      if (t === "Travel" || t === "Close" || t.startsWith("From ")) {
        el.style.display = "none";
        if (el.parentElement && t === "Travel") el.parentElement.style.display = "none";
      }
    }
  });
  await page.waitForTimeout(280);
}

// --- wake: orbit the Oakstead stone with the gem already lit
await warp({ x: OAK.x + 2.2, z: OAK.z + 2.4, yaw: OAK.yaw });
await startCine({ kind: "wake", phase: "orbit", t: 1.15, short: true, tx: OAK.x, tz: OAK.z, skip: false, hold: true });
await shot("cine-wake");

// --- teleport swirl out at Oakstead
await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
await startCine({ kind: "teleport", phase: "out", t: 0.35, short: true, tx: RING.x, tz: RING.z, tyaw: RING.yaw, name: "Ringhold Gate", fade: 0.5, skip: false, hold: true });
await shot("cine-teleport-out");

// --- teleport swirl in at Ringhold (do the warp ourselves so the cine can stay on "in")
await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
await warp({ x: RING.x + Math.sin(RING.yaw) * 4.5, z: RING.z + Math.cos(RING.yaw) * 4.5, yaw: RING.yaw });
await startCine({ kind: "teleport", phase: "arrive", t: 0.35, short: true, tx: RING.x, tz: RING.z, tyaw: RING.yaw, name: "Ringhold Gate", fade: 0, skip: false, hold: true });
await shot("cine-teleport-in");

// --- new magic: pose, glow, name card. Use a pretty field spot just south of Oakstead.
await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
await warp({ x: 48, z: -40, yaw: 0.55 });
await startCine(
  { kind: "magic", phase: "pose", t: 0.55, short: true, name: "Grow", skip: false, hold: true },
  { cheer: true, x: 48, z: -40, yaw: 0.55 },
);
await page.evaluate(() => { window.__gameTest.live().cheerT = 0.7; });
await page.waitForTimeout(80);
await shot("cine-magic");

await browser.close();

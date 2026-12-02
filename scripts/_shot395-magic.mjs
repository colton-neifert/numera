// Reshoot only the new-magic cine on flat open ground.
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

// West meadow grass, a little east of the grow wall — open, flat, no roofs.
const AT = { x: 0, z: -108, yaw: 0.4 };

await page.evaluate((s) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
  L.talking = false; L.storyOpen = false; L.storybook = null;
  L.speed = 0; L.yaw = s.yaw; L.camYaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
  L.shotCam = null;
  L.day = (((12.5 - 6) / 24) % 1 + 1) % 1;
}, AT);
await page.waitForFunction((s) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(800);
await page.evaluate((s) => {
  const L = window.__gameTest.live();
  const y = window.__fieldLedges?.heightAt?.(s.x, s.z);
  if (typeof y === "number" && Number.isFinite(y)) L.y = y;
  L.x = s.x; L.z = s.z; L.yaw = s.yaw;
  L.grounded = true;
  L.day = (((12.5 - 6) / 24) % 1 + 1) % 1;
  L.banner = ""; L.hint = ""; L.listen = "";
  window.__miniBakeNow?.();
}, AT);
await page.waitForTimeout(400);

const floor = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const g = window.__fieldLedges?.heightAt?.(L.x, L.z);
  return { x: L.x, y: L.y, z: L.z, ground: g, dy: L.y - (g ?? L.y) };
});
console.log("FLOOR", floor);

await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.paused = false;
  L.talking = false;
  L.storyOpen = false;
  L.storybook = null;
  L.cheerT = 0.8;
  L.cine = { kind: "magic", phase: "pose", t: 0.55, short: true, name: "Grow", skip: false, hold: true };
});
await page.waitForFunction(() => {
  const L = window.__gameTest.live();
  return Boolean(L.cine && L.shotCam);
}, { timeout: 5000 }).catch(() => console.log("cine cam slow"));
await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.cheerT = 0.7;
  const cam = L.shotCam;
  if (cam) {
    const g = window.__fieldLedges?.heightAt?.(cam.x, cam.z);
    if (typeof g === "number" && cam.y < g + 2.6) cam.y = g + 2.8;
    if (cam.y < L.y + 3.1) cam.y = L.y + 3.3;
  }
  for (const el of document.querySelectorAll("button, p, label, span")) {
    const t = (el.textContent || "").trim();
    if (t === "Travel" || t === "Close" || t.startsWith("From ")) {
      el.style.display = "none";
      if (el.parentElement && t === "Travel") el.parentElement.style.display = "none";
    }
  }
});
await page.waitForTimeout(350);

const info = await page.evaluate(() => {
  const g = window.__gameTest?.get?.();
  const L = window.__gameTest?.live?.();
  return {
    screen: g?.screen ?? "none",
    hasCanvas: Boolean(document.querySelector("canvas")),
    cine: L?.cine ? { kind: L.cine.kind, phase: L.cine.phase, t: L.cine.t } : null,
    cam: L?.shotCam ?? null,
    hero: { x: L?.x, y: L?.y, z: L?.z },
  };
});
console.log("PRESHOT cine-magic", JSON.stringify(info));
if (info.screen !== "overworld" || !info.hasCanvas) {
  throw new Error(`refusing to shot cine-magic on screen=${info.screen}`);
}
const path = `${out}/cine-magic.png`;
await page.screenshot({ path, type: "png", timeout: 90000 });
console.log("SHOT", path);
await browser.close();

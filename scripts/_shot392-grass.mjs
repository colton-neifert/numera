// Run 392: one field camera, before/after the stronger grass color mix. HUD hidden.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const tag = process.env.SHOT_TAG || "before";
const out = process.env.OUT || "screenshots/run392/grass";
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
await page.waitForTimeout(1800);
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

// Open meadow east of Oakstead, looking across the fields (same pin for before and after).
const STAND = { x: 42, z: -28, yaw: -0.95 };
await page.evaluate((s) => {
  window.__gameTest.set({ hasShield: true, hasSword: true });
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false;
  L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
}, STAND);
await page.waitForFunction((s) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - s.x, L.z - s.z) < 8 && !L.warpTo;
}, STAND, { timeout: 20000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(900);
const floorY = await page.evaluate(() => window.__gameTest.live().y);
console.log("floorY", floorY);

await page.evaluate((s) => {
  const gy = s.hy;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  const cam = {
    x: s.hx - fx * s.back,
    y: gy + s.up,
    z: s.hz - fz * s.back,
    lx: s.hx + fx * s.ahead,
    ly: gy + s.lookDy,
    lz: s.hz + fz * s.ahead,
  };
  const day = (((12.5 - 6) / 24) % 1 + 1) % 1;
  window.__pinState = { cam, hx: s.hx, hy: gy, hz: s.hz, yaw: s.yaw, day };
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
      L.shotCam = p.cam; L.day = p.day;
      requestAnimationFrame(hold);
    };
    requestAnimationFrame(hold);
  }
}, { hy: floorY, yaw: STAND.yaw, hx: STAND.x, hz: STAND.z, back: 16.5, up: 7.2, ahead: 10, lookDy: 0.35 });
await page.waitForTimeout(1400);
const path = `${out}/field-${tag}.png`;
await page.screenshot({ path, type: "png" });
console.log("SHOT", path);
await browser.close();

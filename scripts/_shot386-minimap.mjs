// Run 386: prove the Oakstead minimap draws land (not a navy disc).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run386/minimap";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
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
await page.addStyleTag({ content: `[data-act], .talk-prompt, [data-testid=place-reveal] { opacity: 0 !important; } .pointer-events-none.absolute.inset-x-0.top-20 { opacity: 0 !important; }` });
const AT = { x: 7.5, z: -92.5, yaw: -Math.PI / 2 };
await page.evaluate((s) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.yaw = s.yaw; L.warpTo = { x: s.x, z: s.z };
}, AT);
await page.waitForFunction((s) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - s.x, L.z - s.z) < 6 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => console.log("warp slow"));
// Hold a fair Oakstead view, same as the kite-energy ground shots.
await page.evaluate((s) => {
  const fY = (x, z) => window.__fieldLedges?.heightAt?.(x, z) ?? window.__gameTest.live().y;
  const gy = fY(s.x, s.z);
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  const cam = { x: s.x - fx * 6.2, y: gy + 2.2, z: s.z - fz * 6.2, lx: s.x + fx * 8, ly: gy + 1.4, lz: s.z + fz * 8 };
  const day = (((12.5 - 6) / 24) % 1 + 1) % 1;
  if (!window.__pinTick) {
    window.__pinTick = true;
    const hold = () => {
      const L = window.__gameTest.live();
      const p = window.__pinState;
      if (!p) return;
      L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw; L.speed = 0;
      L.cine = null; L.house = null; L.paused = false; L.grounded = true; L.gliding = false;
      L.shotCam = p.cam; L.day = p.day;
      requestAnimationFrame(hold);
    };
    hold();
  }
  window.__pinState = { cam, hx: s.x, hy: gy, hz: s.z, yaw: s.yaw, day };
  window.__pinDay = day;
}, AT);
await page.waitForTimeout(400);
const natural = await page.evaluate(() => {
  window.__miniBakeNow?.();
  const c = document.querySelector("[data-testid=minimap]");
  if (!(c instanceof HTMLCanvasElement)) return { ok: false };
  const g = c.getContext("2d");
  const s = c.width;
  const d = g.getImageData(0, 0, s, s).data;
  // Sample a ring inside the disc, skip the centre (arrow) and the gold rim.
  let n = 0, r = 0, gg = 0, b = 0;
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    const x = Math.round(s / 2 + Math.cos(ang) * s * 0.28);
    const y = Math.round(s / 2 + Math.sin(ang) * s * 0.28);
    const o = (y * s + x) * 4;
    r += d[o]; gg += d[o + 1]; b += d[o + 2]; n++;
  }
  return { ok: true, r: Math.round(r / n), g: Math.round(gg / n), b: Math.round(b / n) };
});
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/oakstead-land.png` });
console.log("wrote", `${out}/oakstead-land.png`, JSON.stringify(natural));
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);

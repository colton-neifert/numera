// Run 348: one player-distance shot of lava dripping off a ledge (hero + open ground in frame), HUD hidden.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run348/volcano";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERR", e.message); });
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + `/?quality=${q}&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(400);
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__gameTest.get();
  window.__gameTest.set({ quests: { ...(g.quests || {}), onyxFieldSwoop: 1 } });
  const L = window.__gameTest.live();
  L.cine = null; L.shotCam = null; L.banner = "";
});
await page.waitForTimeout(1500);
for (let i = 0; i < 10; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
  await page.waitForTimeout(200);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }` });

// Lip 15: banded east-flank ledge, hero and hanging drips both fit in a normal 50° view.
const lip = { x: -770.71, y: 109.04, z: 912.19, yaw: 0.315 };
const ox = Math.cos(lip.yaw), oz = Math.sin(lip.yaw);
const sx = -oz, sz = ox;
const placed = await page.evaluate(({ lip, ox, oz, sx, sz }) => {
  const L = window.__gameTest.live();
  const H = window.__controlsTest.getHeight;
  const dist = 11, side = -6;
  const hx = lip.x + ox * dist + sx * side;
  const hz = lip.z + oz * dist + sz * side;
  const hy = H(hx, hz);
  // Face the lip (uphill). yaw 0 looks -z.
  const yaw = Math.atan2(-(lip.x - hx), -(lip.z - hz));
  const cam = {
    x: hx + ox * 5.5 + sx * -4.2,
    y: hy + 2.7,
    z: hz + oz * 5.5 + sz * -4.2,
    lx: hx * 0.42 + (lip.x + ox * 1.0) * 0.58,
    ly: (hy + 1.5) * 0.42 + (lip.y - 1.8) * 0.58,
    lz: hz * 0.42 + (lip.z + oz * 1.0) * 0.58,
  };
  L.x = hx; L.y = hy + 0.02; L.z = hz;
  L.yaw = yaw; L.grounded = true; L.airVy = 0; L.speed = 0;
  L.cine = null; L.house = null; L.holding = null; L.itemsAway = false; L.gliding = false;
  L.shotCam = cam;
  const hold = { x: hx, y: hy + 0.02, z: hz, yaw };
  window.__holdAir = hold;
  window.__shot = cam;
  if (!window.__holdAirTick) {
    window.__holdAirTick = true;
    const tick = () => {
      const a = window.__holdAir;
      if (a) {
        L.x = a.x; L.y = a.y; L.z = a.z; L.yaw = a.yaw;
        L.grounded = true; L.airVy = 0; L.speed = 0; L.cine = null;
        if (window.__shot) L.shotCam = window.__shot;
      }
      if (a) requestAnimationFrame(tick);
    };
    tick();
  }
  return { hx, hy, hz, yaw, cam, camDist: Math.hypot(cam.x - lip.x, cam.z - lip.z), heroDist: Math.hypot(hx - lip.x, hz - lip.z) };
}, { lip, ox, oz, sx, sz });
console.log("placed", JSON.stringify(placed));

await page.waitForTimeout(4000);
const still = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const s = L.shotCam;
  return { has: Boolean(s), cine: L.cine, hx: +L.x.toFixed(1), hy: +L.y.toFixed(1), hz: +L.z.toFixed(1), cam: s && { x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1) } };
});
console.log("still", JSON.stringify(still));
await page.screenshot({ path: `${out}/drip-play.jpg`, type: "jpeg", quality: 88 });
console.log("shot drip-play");
await page.evaluate(() => { window.__holdAir = null; window.__shot = null; const L = window.__gameTest.live(); L.shotCam = null; });
console.log("unique page errors", [...new Set(errors)]);
await browser.close();

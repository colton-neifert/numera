// Run 347: mid + far shots of lava drips (HUD hidden), plus a close check that pours aren't blown out worse.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run347/volcano";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERR", e.message, e.stack || ""); });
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

// A tall, wide banded-ledge pour on the west flank (lip 17).
// Cameras stand south of the lip and out from the slope, looking north along the face
// so hanging strands and falling drops read in profile (not looking straight up the river).
const lip = { x: -1011.4, y: 120.4, z: 919.7, yaw: 2.72 };
const ox = Math.cos(lip.yaw), oz = Math.sin(lip.yaw); // downhill / out from the cone
const sx = -Math.sin(lip.yaw), sz = Math.cos(lip.yaw);
const look = { lx: lip.x, ly: lip.y - 1.6, lz: lip.z };
const close = { x: lip.x + sx * 7.2 + ox * 4.2, y: lip.y - 1.6, z: lip.z + sz * 7.2 + oz * 4.2, lx: lip.x + ox * 0.35, ly: lip.y - 2.0, lz: lip.z + oz * 0.35 };
const mid = { x: lip.x + ox * 18, y: lip.y + 2.0, z: lip.z - 30, ...look };
const far = { x: lip.x + ox * 52, y: lip.y + 14, z: lip.z - 100, ...look };

// Park the hero on the opposite (east) flank so they stay off the west-face shots.
const park = await page.evaluate(({ hx, hz }) => {
  const L = window.__gameTest.live();
  const H = window.__controlsTest.getHeight;
  const hy = H(hx, hz);
  L.x = hx; L.z = hz; L.y = hy + 1.2;
  L.grounded = true; L.airVy = 0; L.speed = 0;
  L.cine = null; L.house = null;
  L.holding = null; L.itemsAway = false;
  return { hx, hz, hy, lava: Boolean(window.__controlsTest.lavaAt?.(hx, hz)) };
}, { hx: -820, hz: 870 });
console.log("park", JSON.stringify(park), "close", close, "mid", mid, "far", far);

async function snap(cam, name) {
  // Run 277 drops a shot camera >40 m from the hero after 0.5 s. Hold him just behind the lens.
  const ok = await page.evaluate((c) => {
    const L = window.__gameTest.live();
    const dx = c.x - c.lx, dy = c.y - c.ly, dz = c.z - c.lz;
    const n = Math.hypot(dx, dy, dz) || 1;
    const hold = { x: c.x + (dx / n) * 3, y: c.y, z: c.z + (dz / n) * 3 };
    L.x = hold.x; L.y = hold.y; L.z = hold.z;
    L.grounded = true; L.airVy = 0; L.speed = 0;
    L.cine = null;
    L.shotCam = c;
    window.__holdAir = hold;
    if (!window.__holdAirTick) {
      window.__holdAirTick = true;
      const tick = () => {
        const a = window.__holdAir;
        if (a) {
          L.x = a.x; L.y = a.y; L.z = a.z;
          L.grounded = true; L.airVy = 0; L.speed = 0;
          L.cine = null;
          if (window.__shot) L.shotCam = window.__shot;
        }
        if (a) requestAnimationFrame(tick);
      };
      tick();
    }
    window.__shot = c;
    return { shot: Boolean(L.shotCam), hold };
  }, cam);
  await page.waitForTimeout(3200);
  const still = await page.evaluate(() => {
    const L = window.__gameTest.live();
    const s = L.shotCam;
    return { has: Boolean(s), x: s?.x, z: s?.z, hx: L.x, hz: L.z };
  });
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 85 });
  console.log("shot", name, JSON.stringify({ ok, still }));
}

await snap(close, "drip-close");
await snap(mid, "drip-mid");
await snap(far, "drip-far");

await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
console.log("unique page errors", [...new Set(errors)]);
await browser.close();

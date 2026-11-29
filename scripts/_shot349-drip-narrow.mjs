// Run 349: inspect narrow ledge drips at 10 / 30 / 80 m, plus one player-distance shot with the hero in frame.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run349/volcano";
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

// Lip 17: wide west-flank ledge. Cameras sit almost due SIDE of the pour so the
// lava river stays a ribbon, not a face-on sheet. Distances are exact metres from the hang point.
const lip = { x: -1011.4, y: 120.41, z: 919.73, yaw: 2.722 };
const ox = Math.cos(lip.yaw), oz = Math.sin(lip.yaw);
const sx = -Math.sin(lip.yaw), sz = Math.cos(lip.yaw);
const look = { lx: lip.x + ox * 0.5, ly: lip.y - 3.4, lz: lip.z + oz * 0.5 };

function camAt(d, up) {
  // Mostly along -side (north of the west-flank lip) with a little downhill so we see the hanging face.
  let dx = -sx * 1.0 + ox * 0.22;
  let dz = -sz * 1.0 + oz * 0.22;
  const n = Math.hypot(dx, dz) || 1;
  dx /= n; dz /= n;
  return { x: look.lx + dx * d, y: look.ly + up, z: look.lz + dz * d, ...look };
}

async function snap(cam, name, holdNear) {
  const ok = await page.evaluate(({ cam, holdNear, lip, look }) => {
    const L = window.__gameTest.live();
    const H = window.__controlsTest.getHeight;
    const dx = cam.x - cam.lx, dy = cam.y - cam.ly, dz = cam.z - cam.lz;
    const n = Math.hypot(dx, dy, dz) || 1;
    const hold = holdNear
      ? { x: holdNear.x, y: H(holdNear.x, holdNear.z) + 0.02, z: holdNear.z }
      : { x: cam.x + (dx / n) * 3, y: cam.y, z: cam.z + (dz / n) * 3 };
    const yaw = Math.atan2(-(lip.x - hold.x), -(lip.z - hold.z));
    L.x = hold.x; L.y = hold.y; L.z = hold.z; L.yaw = yaw;
    L.grounded = true; L.airVy = 0; L.speed = 0; L.cine = null; L.house = null; L.holding = null;
    L.shotCam = cam;
    window.__holdAir = hold;
    window.__shot = cam;
    if (!window.__holdAirTick) {
      window.__holdAirTick = true;
      const tick = () => {
        const a = window.__holdAir;
        if (a) {
          L.x = a.x; L.y = a.y; L.z = a.z;
          L.grounded = true; L.airVy = 0; L.speed = 0; L.cine = null;
          if (window.__shot) L.shotCam = window.__shot;
        }
        if (a) requestAnimationFrame(tick);
      };
      tick();
    }
    return { cam, hold, dist: Math.hypot(cam.x - look.lx, cam.y - look.ly, cam.z - look.lz) };
  }, { cam, holdNear, lip, look });
  await page.waitForTimeout(3200);
  const still = await page.evaluate(() => Boolean(window.__gameTest.live().shotCam));
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 });
  console.log("shot", name, JSON.stringify({ still, dist: +ok.dist.toFixed(1), hold: { x:+ok.hold.x.toFixed(1), y:+ok.hold.y.toFixed(1), z:+ok.hold.z.toFixed(1) } }));
}

await page.waitForFunction(() => Boolean(window.__controlsTest?.getHeight), null, { timeout: 60000 });

// Distance checks: exact 10 / 30 / 80 m, side-on, not pressed into the slope.
await snap(camAt(10, 2.2), "drip-10m", null);
await snap(camAt(30, 8), "drip-30m", null);
await snap(camAt(80, 18), "drip-80m", null);

// Official player-distance shot: hero on the ash shelf ~23 m to the side and slightly downhill.
const playHold = { x: -1007.9, z: 942.3 };
const playCam = await page.evaluate(({ lip, look }) => {
  const H = window.__controlsTest.getHeight;
  const hx = -1007.9, hz = 942.3, hy = H(hx, hz);
  const dx = hx - look.lx, dz = hz - look.lz;
  const n = Math.hypot(dx, dz) || 1;
  return {
    x: hx + (dx / n) * 6.5,
    y: hy + 2.35,
    z: hz + (dz / n) * 6.5,
    lx: look.lx,
    ly: look.ly,
    lz: look.lz,
  };
}, { lip, look });
await snap(playCam, "drip-play", playHold);

await page.evaluate(() => { window.__holdAir = null; window.__shot = null; window.__gameTest.live().shotCam = null; });
console.log("unique page errors", [...new Set(errors)]);
await browser.close();

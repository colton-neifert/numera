// Run 374 official grass-color before/after. Cameras within 40 m. No Cheats.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const tag = process.env.SHOT_TAG || "before";
const out = process.env.OUT || `screenshots/run374/grass/${tag}`;
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 220)));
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
  window.__gameTest.set({ quests: { ...(g.quests || {}), hook: 1 }, hasSword: true, holding: "sword" });
  const L = window.__gameTest.live();
  L.cine = null; L.shotCam = null; L.banner = "";
});
for (let i = 0; i < 12; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
  await page.waitForTimeout(160);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }` });

async function pin(cam, hero) {
  await page.evaluate(({ cam, hero }) => {
    window.__pinCam = true;
    const L = window.__gameTest.live();
    if (hero) {
      L.x = hero.x; L.y = hero.y; L.z = hero.z;
      L.yaw = hero.yaw ?? 0;
      L.speed = 0; L.airVy = 0; L.grounded = true;
      L.house = null; L.cine = null; L.hook = null; L.mounted = false;
      L.itemsAway = true;
    }
    L.shotCam = cam;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const tick = () => {
        const L = window.__gameTest.live();
        if (window.__pinCam && window.__pinState) {
          const { cam, hero } = window.__pinState;
          if (hero) {
            L.x = hero.x; L.y = hero.y; L.z = hero.z;
            L.yaw = hero.yaw ?? 0;
            L.speed = 0; L.airVy = 0; L.grounded = true;
            L.house = null; L.cine = null; L.hook = null;
            L.itemsAway = true;
          }
          L.shotCam = cam;
        }
        requestAnimationFrame(tick);
      };
      tick();
    }
    window.__pinState = { cam, hero };
  }, { cam, hero });
  await page.waitForTimeout(900);
}

const hAt = (x, z) => page.evaluate(({ x, z }) => window.__fieldLedges?.heightAt?.(x, z) ?? 4, { x, z });

const spots = [
  // Oakstead lawn west of the square, looking toward the village green
  { id: "oakstead", x: -20, z: -90, yaw: Math.atan2(20, 18) },
  // Open meadow east of the keep road
  { id: "meadow", x: 40, z: -30, yaw: -0.9 },
  // Hillside further east
  { id: "hillside", x: 60, z: -40, yaw: -2.05 },
];

for (const s of spots) {
  const gy = await hAt(s.x, s.z);
  const hero = { x: s.x, z: s.z, y: gy + 0.9, yaw: s.yaw };
  const back = 6.2, up = 3.3;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  const cam = {
    x: s.x - fx * back,
    y: gy + up,
    z: s.z - fz * back,
    lx: s.x + fx * 2.4,
    ly: gy + 1.15,
    lz: s.z + fz * 2.4,
  };
  const d = Math.hypot(cam.x - hero.x, cam.y - hero.y, cam.z - hero.z);
  console.log(s.id, "gy", gy.toFixed(2), "dist", d.toFixed(1), "yaw", s.yaw.toFixed(2));
  await pin(cam, hero);
  const path = `${out}/${s.id}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("wrote", path);
}

await page.evaluate(() => { window.__pinCam = false; window.__gameTest.live().shotCam = null; });
await browser.close();

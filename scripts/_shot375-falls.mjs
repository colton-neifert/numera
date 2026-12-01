// Run 375 official waterfall before/after. Cameras within ~40 m. No Cheats.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const tag = process.env.SHOT_TAG || "before";
const out = process.env.OUT || `screenshots/run375/falls/${tag}`;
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
  await page.waitForTimeout(1000);
}

const hAt = (x, z) => page.evaluate(({ x, z }) => window.__fieldLedges?.heightAt?.(x, z) ?? 4, { x, z });

// Look-from cameras: pos looks at target. Hero stands near the view, not in the water/curtain.
const shots = [
  // Oakstead hill fall, close from the east stream looking at the curtain
  { id: "oak-hill-close", hx: 89, hz: -30, cx: 94, cyAdd: 2.8, cz: -33, lx: 79.4, lz: -25.4, lyAdd: 3.6 },
  // Same fall from a little back, three-quarter
  { id: "oak-hill-back", hx: 96, hz: -16, cx: 105, cyAdd: 5.4, cz: -10, lx: 79.4, lz: -25.4, lyAdd: 3.8 },
  // Far canyon-wall fall, close enough to see the foot in the river and the curtain
  { id: "far-cliff-close", hx: 80, hz: -246, cx: 88, cyAdd: 5.2, cz: -238, lx: 72, lz: -256, lyAdd: 10 },
  // Same far fall from a little back in the vale, whole height if we can
  { id: "far-cliff-back", hx: 58, hz: -228, cx: 98, cyAdd: 12, cz: -210, lx: 72, lz: -256, lyAdd: 14 },
];

for (const s of shots) {
  const gy = await hAt(s.hx, s.hz);
  const lyBase = await hAt(s.lx, s.lz);
  const cyBase = await hAt(s.cx, s.cz);
  const hero = { x: s.hx, z: s.hz, y: gy + 0.9, yaw: Math.atan2(s.lx - s.hx, s.lz - s.hz) };
  const cam = { x: s.cx, y: cyBase + s.cyAdd, z: s.cz, lx: s.lx, ly: lyBase + s.lyAdd, lz: s.lz };
  const d = Math.hypot(cam.x - hero.x, cam.y - hero.y, cam.z - hero.z);
  console.log(s.id, "heroY", gy.toFixed(2), "camY", cam.y.toFixed(2), "lookY", cam.ly.toFixed(2), "distHero", d.toFixed(1));
  await pin(cam, hero);
  const path = `${out}/${s.id}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("wrote", path);
}

await page.evaluate(() => { window.__pinCam = false; window.__gameTest.live().shotCam = null; });
await browser.close();

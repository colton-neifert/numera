// Run 372 official Oakstead wall before/after shots. Cameras stay within 40 m of the hero.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const tag = process.env.SHOT_TAG || "after";
const out = process.env.OUT || `screenshots/run372/oakstead/${tag}`;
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
  await page.waitForTimeout(800);
}

const h80 = await page.evaluate(() => window.__fieldLedges?.heightAt?.(0, -80) ?? 4.2);
const h108 = await page.evaluate(() => window.__fieldLedges?.heightAt?.(0, -108) ?? 4.5);
console.log("h", h80, h108);

const shots = [
  {
    id: "overview",
    hero: { x: 0, z: -70, y: h80 + 0.9, yaw: Math.PI },
    cam: { x: 8, y: h80 + 18, z: -48, lx: 0, ly: h80 + 3, lz: -125 },
  },
  {
    id: "square-elev",
    hero: { x: 4, z: -92, y: h108 + 0.9, yaw: Math.PI },
    cam: { x: 14, y: h108 + 9, z: -78, lx: 2, ly: h108 + 2, lz: -120 },
  },
  {
    id: "square",
    hero: { x: 0, z: -108, y: h108 + 0.9, yaw: 0 },
    cam: { x: 8, y: h108 + 6.2, z: -90, lx: 0, ly: h108 + 1.4, lz: -114 },
  },
];

for (const s of shots) {
  const d = Math.hypot(s.cam.x - s.hero.x, s.cam.y - s.hero.y, s.cam.z - s.hero.z);
  console.log(s.id, "dist", d.toFixed(1));
  await pin(s.cam, s.hero);
  const path = `${out}/${s.id}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("wrote", path);
}

await page.evaluate(() => { window.__pinCam = false; window.__gameTest.live().shotCam = null; });
await browser.close();

// Run 376 official waterfall after. Cameras stay near the hero when we can. No Cheats.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const tag = process.env.SHOT_TAG || "before";
const out = process.env.OUT || `screenshots/run376/falls/${tag}`;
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
  // Close from the east stream, looking at the hill face and the drop
  { id: "oak-hill-close", hx: 91, hz: -32, cx: 98, cy: 7.6, cz: -36, lx: 74, lz: -25, ly: 8.6 },
  // Back three-quarter: stream, tall lip, AND the source pool on the high ground
  { id: "oak-hill-back", hx: 100, hz: -6, cx: 114, cy: 20.5, cz: 8, lx: 70, lz: -25, ly: 11.0 },
  // On the high ground, looking along the pool and run to the lip
  { id: "oak-hill-source", hx: 94, hz: -16, cx: 93, cy: 18.0, cz: -14, lx: 62, lz: -25, ly: 11.3 },
  // Far cliff close: foot in the river, mist, ripples, uneven curtain
  { id: "far-cliff-close", hx: 82, hz: -246, cx: 92, cyAdd: 4.2, cz: -238, lx: 72, lz: -256, lyAdd: 5.5 },
  // Far cliff from a little back
  { id: "far-cliff-back", hx: 60, hz: -230, cx: 94, cyAdd: 9, cz: -216, lx: 72, lz: -256, lyAdd: 12 },
  // Lip / source on the canyon crest, looking over the pool into the fall
  { id: "far-cliff-source", hx: 64.2, hz: -266.6, hyCliff: 0.9, cx: 63.0, cy: 53.2, cz: -268.4, lx: 71.0, lz: -261.6, ly: 44.2 },
  { id: "far-cliff-source-e", hx: 84.5, hz: -267.5, hyCliff: 0.9, cx: 84, cy: 53.5, cz: -267, lx: 72, lz: -261.5, ly: 45.0 },
  { id: "far-cliff-source-w", hx: 61.5, hz: -266.5, hyCliff: 0.9, cx: 61, cy: 53.5, cz: -266, lx: 72, lz: -261.5, ly: 45.0 },
  { id: "far-cliff-crest-eye", hx: 66.6, hz: -265.9, hyCliff: 0.9, cx: 65.3, cy: 50.2, cz: -267.4, lx: 72, lz: -260.2, ly: 43.4 },
  // Village-pond fall check after the shared shader change
  { id: "pond-check", hx: -104, hz: -168, cx: -100, cyAdd: 3.2, cz: -164, lx: -111.4, lz: -183.3, lyAdd: 4.2 },
];

for (const s of shots) {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(s.id)) continue;
  const cliffAt = (px, pz) => page.evaluate(([a, b]) => window.__cliffSurfaceY?.(a, b) ?? null, [px, pz]);
  if (s.hyCliff != null) s.hy = ((await cliffAt(s.hx, s.hz)) ?? 48) + s.hyCliff;
  if (s.cyCliff != null) s.cy = ((await cliffAt(s.cx, s.cz)) ?? 48) + s.cyCliff;
  const gy = s.hy ?? (await hAt(s.hx, s.hz)) + 0.9;
  const lyBase = await hAt(s.lx, s.lz);
  const cyBase = await hAt(s.cx, s.cz);
  const hero = { x: s.hx, z: s.hz, y: typeof s.hy === "number" ? s.hy : gy, yaw: Math.atan2(s.lx - s.hx, s.lz - s.hz) };
  const cam = {
    x: s.cx,
    y: typeof s.cy === "number" ? s.cy : cyBase + s.cyAdd,
    z: s.cz,
    lx: s.lx,
    ly: typeof s.ly === "number" ? s.ly : lyBase + s.lyAdd,
    lz: s.lz,
  };
  const d = Math.hypot(cam.x - hero.x, cam.y - hero.y, cam.z - hero.z);
  console.log(s.id, "heroY", gy.toFixed(2), "camY", cam.y.toFixed(2), "lookY", cam.ly.toFixed(2), "distHero", d.toFixed(1));
  await pin(cam, hero);
  const path = `${out}/${s.id}.png`;
  await page.screenshot({ path, type: "png" });
  console.log("wrote", path);
}

await page.evaluate(() => { window.__pinCam = false; window.__gameTest.live().shotCam = null; });
await browser.close();

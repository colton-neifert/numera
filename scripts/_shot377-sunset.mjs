// Run 377 sunset/haze shots: evening, midday, dawn, night from the same land views. No Cheats.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const tag = process.env.SHOT_TAG || "before";
const out = process.env.OUT || `screenshots/run377/sunset/${tag}`;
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
          if (window.__pinDay != null) L.day = window.__pinDay;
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


console.log("haze", JSON.stringify(await page.evaluate(() => (window.__lowHaze || []).map((b) => [Math.round(b.x), Math.round(b.z), Math.round(b.y)]))));
// evening 18.4 is peak glow; eve2 18.8 is still in the burn. 19.2 is already past the glow band
// (dusk ~0.61, glow ~0.06, into blue hour) — shot as "late" so we do not mistake the edge for the peak.
const TIMES = { dawn: 6.3, sunrise: 6.9, aft: 15.5, noon: 12.5, afternoon: 16.2, evening: 18.4, eve2: 18.8, late: 19.2, night: 23.0 };
const pickT = (process.env.TIMES || "dawn,sunrise,noon,aft,evening,eve2,late,night").split(",");
// Sun on the Field sits toward -x/+z (WorldCanvas DayNight), so these views face that way.
const views = [
  { id: "oak-vista", hx: 108, hz: -44, cx: 112, cyAdd: 15, cz: -50, lx: 50, lz: 12, lyAdd: 6 },
  { id: "valley", hx: -14, hz: -238, cx: -8, cyAdd: 7, cz: -236, lx: -200, lz: -240, lyAdd: 4 },
  { id: "vista", hx: 64.2, hz: -266.6, hyCliff: 0.9, cx: 63, cy: 54.5, cz: -268.4, lx: -60, lz: -190, ly: 22 },
  // Looks INTO the gorge floor along the river, from the north rim — not from the grassy hill that hid the floor.
  // Hero stays within STALE_SHOT_FAR (40 m) of the camera, just behind it, so the game does not
  // drop shotCam after 0.5 s and snap back to the chase cam (that was the flaky plant/cliff close-ups).
  { id: "floor", hx: 136, hz: -289, hy: 40, cx: 130, cy: 42, cz: -289, lx: -40, lz: -289, ly: 8 },
];
for (const tn of pickT) {
  const hr = TIMES[tn];
  const day = (((hr - 6) / 24) % 1 + 1) % 1;
  await page.evaluate((d) => { window.__pinDay = d; window.__gameTest.live().day = d; }, day);
  for (const s of views) {
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(s.id)) continue;
    const cliffAt = (px, pz) => page.evaluate(([a, b]) => window.__cliffSurfaceY?.(a, b) ?? null, [px, pz]);
    if (s.hyCliff != null && s.hy == null) s.hy = ((await cliffAt(s.hx, s.hz)) ?? 48) + s.hyCliff;
    const gy = s.hy ?? (await hAt(s.hx, s.hz)) + 0.9;
    const hero = { x: s.hx, z: s.hz, y: gy, yaw: Math.atan2(s.lx - s.hx, s.lz - s.hz) };
    const cam = { x: s.cx, y: typeof s.cy === "number" ? s.cy : (await hAt(s.cx, s.cz)) + s.cyAdd, z: s.cz, lx: s.lx, ly: typeof s.ly === "number" ? s.ly : (await hAt(s.lx, s.lz)) + s.lyAdd, lz: s.lz };
    await pin(cam, hero);
    await page.waitForTimeout(600);
    const path = `${out}/${tn}-${s.id}.png`;
    await page.screenshot({ path, type: "png" });
    const st = await page.evaluate(() => ({ dusk: window.__gameTest.live().dusk }));
    console.log("wrote", path, "hr", hr, "dusk", (st.dusk ?? 0).toFixed?.(2));
  }
}
await page.evaluate(() => { window.__pinCam = false; window.__pinDay = null; window.__gameTest.live().shotCam = null; });
await browser.close();

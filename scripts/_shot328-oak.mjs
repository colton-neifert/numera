import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { marketTownHouses } from "../src/game/world3d/townHouseList.ts";
const out = "screenshots/run328b";
mkdirSync(out, { recursive: true });
const log = (...a) => console.log(...a);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => log("PAGEERR", e.message.slice(0, 220)));
page.on("crash", () => log("CRASH"));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 45000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
log("overworld");
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `[data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }` });

async function warp(x, z, yaw = 0) {
  await page.evaluate(({ x, z, yaw }) => {
    const L = window.__gameTest.live();
    L.house = null; L.doorUse = null; L.paused = false; L.cine = null; L.shotCam = null;
    L.speed = 0; L.yaw = yaw; L.day = 0.42; L.night = false;
    L.warpTo = { x, z };
  }, { x, z, yaw });
  await page.waitForFunction(({ x, z }) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo;
  }, { x, z }, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1800);
  return page.evaluate(() => {
    const L = window.__gameTest.live();
    return { x: L.x, y: L.y, z: L.z, house: L.house, near: L.nearHouse, hint: L.hint };
  });
}
async function shot(cam, path) {
  await page.evaluate((cam) => {
    const L = window.__gameTest.live();
    L.shotCam = cam;
    window.__controlsTest?.setShot?.(cam);
  }, cam);
  await page.waitForTimeout(1200);
  await page.screenshot({ path, type: "jpeg", quality: 88, timeout: 90000 });
  const st = await page.evaluate(() => {
    const L = window.__gameTest.live();
    return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2), house: L.house, near: L.nearHouse };
  });
  log("wrote", path, st);
  return st;
}



const hs = await page.evaluate(async () => { const m = await import("/src/game/world3d/house.tsx"); return m.HOUSES.map((h) => ({ id: h.id, x: h.x, z: h.z, d: h.d ?? 9.6, kind: h.kind, yaw: h.yaw ?? 0 })); });
log("houses", hs.length);
for (const id of (process.env.IDS || "shop,smith,farm,inn,oak0").split(",")) {
  const h = hs.find((x) => x.id === id);
  if (!h) { log("nohouse", id); continue; }
  await warp(h.x, h.z + h.d / 2 + 2.2, 0);
  await page.evaluate((id) => { const L = window.__gameTest.live(); L.shotCam = null; L.doorUse = { id, t: 0, dir: "in", opened: false }; L.doorReach = true; }, id);
  for (let i = 0; i < 30; i++) { await page.waitForTimeout(250); if ((await page.evaluate(() => window.__gameTest.live().house)) === id) break; }
  await page.waitForTimeout(900);
  const st = await page.evaluate(() => { const L = window.__gameTest.live(); return { x: L.x, y: L.y, z: L.z, house: L.house }; });
  log("inside", id, st);
  const cx = h.x, cz = h.z, cy = st.y, k = id === "inn" ? 1.3 : 1.0;
  await shot({ x: cx + 0.5, y: cy + 4.2 * k, z: cz + 9 * k, lx: cx - 1, ly: cy + 1.2, lz: cz - 0.5 }, `${out}/${id}-a.jpg`);
  await shot({ x: cx + 6 * k, y: cy + 3.6 * k, z: cz + 6 * k, lx: cx - 2.5, ly: cy + 1.2, lz: cz }, `${out}/${id}-b.jpg`);
  await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.shotCam = null; L.x = x; L.z = z; }, { x: cx, z: cz + 4.0 });
  await page.evaluate((id) => { const L = window.__gameTest.live(); L.doorUse = { id, t: 0, dir: "out", opened: true }; }, id);
  for (let i = 0; i < 30; i++) { await page.waitForTimeout(250); if (!(await page.evaluate(() => window.__gameTest.live().house))) break; }
}
await browser.close();

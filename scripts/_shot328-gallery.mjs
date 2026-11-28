import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { marketTownHouses } from "../src/game/world3d/townHouseList.ts";
const out = "screenshots/run328";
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



const hs = marketTownHouses();
const id = "mkt1";
const h = hs.find((x) => x.id === id);
const out0 = { x: h.x + Math.sin(h.yaw) * (h.d / 2 + 2.2), z: h.z + Math.cos(h.yaw) * (h.d / 2 + 2.2) };
await warp(out0.x, out0.z, h.yaw + Math.PI);
await page.evaluate((id) => { const L = window.__gameTest.live(); L.shotCam = null; L.doorUse = { id, t: 0, dir: "in", opened: false }; L.doorReach = true; }, id);
for (let i = 0; i < 30; i++) { await page.waitForTimeout(250); if ((await page.evaluate(() => window.__gameTest.live().house)) === id) break; }
await page.waitForTimeout(900);
const st0 = await page.evaluate(() => { const L = window.__gameTest.live(); return { x: L.x, y: L.y, z: L.z, house: L.house }; });
log("inside", id, st0);
const fl = -1; // mkt1 is mirrored
const base = st0.y;
const pos = () => page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2), house: L.house }; });
// stand at the foot of the stair (local x -3, z 4.6), face north (-z), hold W.
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.shotCam = null; L.x = x; L.z = z; L.yaw = 0; L.speed = 0; }, { x: h.x - 3 * fl, z: h.z + 4.6 });
await page.waitForTimeout(500);
await page.keyboard.down("w");
const trace = [];
for (let i = 0; i < 14; i++) { await page.waitForTimeout(300); trace.push(await pos()); }
await page.keyboard.up("w");
log("WALK_UP", JSON.stringify(trace.map((p) => [p.x - h.x, +(p.y - base).toFixed(2), +(p.z - h.z).toFixed(2)])));
const top = await pos();
log("TOP", top, "relY", +(top.y - base).toFixed(2));
await shot({ x: h.x + 5.5, y: top.y + 2.4, z: h.z + 5.8, lx: h.x + 3, ly: base + 1.6, lz: h.z + 0.8 }, `${out}/${id}-gallery.jpg`);
await shot({ x: h.x + 1.0, y: base + 2.2, z: h.z + 6.2, lx: h.x + 3.5, ly: base + 1.2, lz: h.z + 1 }, `${out}/${id}-stair.jpg`);
// walk back down: face south, hold W
await page.evaluate(() => { const L = window.__gameTest.live(); L.shotCam = null; L.yaw = Math.PI; });
await page.keyboard.down("w");
for (let i = 0; i < 14; i++) await page.waitForTimeout(300);
await page.keyboard.up("w");
const down = await pos();
log("DOWN", down, "relY", +(down.y - base).toFixed(2), "localZ", +(down.z - h.z).toFixed(2));
// ground-level: try to walk into the under-deck base from the west of the stair (face -x... world +x for flip -1)
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.x = x; L.z = z; L.yaw = 0; L.speed = 0; }, { x: h.x - 0 * fl + 0.0, z: h.z + 0.4 });
await page.waitForTimeout(400);
await page.evaluate(() => { window.__gameTest.live().yaw = Math.PI / 2; });
await page.keyboard.down("w");
for (let i = 0; i < 10; i++) await page.waitForTimeout(300);
await page.keyboard.up("w");
const under = await pos();
log("UNDER_DECK_PUSH", under, "relY", +(under.y - base).toFixed(2), "localX", +((under.x - h.x) * fl).toFixed(2));
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.x = x; L.z = z; }, { x: h.x, z: h.z + 4.6 });
await page.waitForTimeout(500);
await page.evaluate((id) => { const L = window.__gameTest.live(); L.doorUse = { id, t: 0, dir: "out", opened: true }; }, id);
for (let i = 0; i < 30; i++) { await page.waitForTimeout(250); if (!(await page.evaluate(() => window.__gameTest.live().house))) break; }
log("left", id, await page.evaluate(() => window.__gameTest.live().house));
await browser.close();

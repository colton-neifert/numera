import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { marketTownHouses } from "../src/game/world3d/townHouseList.ts";
const out = "screenshots/run330";
const M = { x: 5400, z: 5300 };
const log = (...a) => console.log(...a);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => log("PAGEERR", e.message.slice(0, 220)));
page.on("framenavigated", (f) => log("NAV", f.url().slice(0, 80)));
page.on("crash", () => log("CRASH"));
await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 45000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `[data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }` });

const cdp = await page.context().newCDPSession(page);
async function snap(path) { const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true }); writeFileSync(path, Buffer.from(data, "base64")); }
const pos = () => page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(2), z: +L.z.toFixed(2), realm: L.realm, house: L.house, near: L.nearHouse }; });
async function warp(x, z, yaw = 0) {
  await page.evaluate(({ x, z, yaw }) => { const L = window.__gameTest.live(); L.house = null; L.doorUse = null; L.paused = false; L.cine = null; L.shotCam = null; L.speed = 0; L.yaw = yaw; L.day = 0.42; L.night = false; L.realm = "market"; L.realmName = "The Market"; L.region = "The Market"; L.realmWarp = null; L.roomWarp = null; L.grounded = true; L.y = 6; L.x = x; L.z = z; }, { x, z, yaw });
  await page.waitForTimeout(2500);
}
async function shot(cam, name, hero) {
  await page.evaluate(({ cam, hero }) => { const L = window.__gameTest.live(); if (hero) { L.x = hero[0]; L.z = hero[1]; } L.shotCam = cam; window.__controlsTest?.setShot?.(cam); }, { cam, hero });
  await page.waitForTimeout(1500);
  await snap(`${out}/${name}.jpg`);
  log("wrote", name, JSON.stringify(await pos()));
}
await warp(M.x, M.z - 56, 0);
log("start", JSON.stringify(await pos()));
const y = 6;
await shot({ x: M.x, y: y + 4, z: M.z - 52, lx: M.x, ly: y + 4, lz: M.z - 66 }, "SPOILER-south-gate-inside", [M.x, M.z - 50]);
await shot({ x: M.x + 8, y: y + 2.5, z: M.z - 42, lx: M.x - 4, ly: y + 2, lz: M.z - 16 }, "SPOILER-street-south", [M.x + 8, M.z - 40]);
await shot({ x: M.x - 40, y: y + 38, z: M.z - 70, lx: M.x, ly: y, lz: M.z + 10 }, "SPOILER-aerial", [M.x - 20, M.z - 40]);
await shot({ x: M.x + 20, y: y + 3, z: M.z + 10, lx: M.x + 44, ly: y + 4, lz: M.z + 44 }, "SPOILER-houses-ring", [M.x + 20, M.z + 10]);
// real-key walk: from just inside the south gate walking north along the avenue, then into houses
await page.evaluate(() => { const L = window.__gameTest.live(); L.shotCam = null; });
await warp(M.x, M.z - 56, 0);
await page.keyboard.down("w");
for (let i = 0; i < 16; i++) await page.waitForTimeout(500);
await page.keyboard.up("w");
log("WALK_N", JSON.stringify(await pos()));
// wall push: west from the avenue at z=-30 -> hits a ring-2 house or street; try walking into wall at east
await warp(M.x + 50, M.z + 2, Math.PI / 2);
await page.keyboard.down("w");
for (let i = 0; i < 14; i++) await page.waitForTimeout(500);
await page.keyboard.up("w");
const p = await pos();
log("WALK_E_WALL", JSON.stringify(p), "r", Math.hypot(p.x - M.x, p.z - M.z).toFixed(2));
// house box push + door entry
const hs = marketTownHouses();
const h = hs.find((x) => x.id === "mkt20");
log("house", JSON.stringify(h));
const out0 = { x: h.x + Math.sin(h.yaw) * (h.d / 2 + 2.2), z: h.z + Math.cos(h.yaw) * (h.d / 2 + 2.2) };
await warp(out0.x, out0.z, h.yaw + Math.PI);
await page.keyboard.down("w");
for (let i = 0; i < 10; i++) await page.waitForTimeout(400);
await page.keyboard.up("w");
const q = await pos();
log("INTO_HOUSE_FACE", JSON.stringify(q), "dist from centre", Math.hypot(q.x - h.x, q.z - h.z).toFixed(2));
await page.keyboard.press("Enter");
await page.waitForTimeout(500);
await page.evaluate((id) => { const L = window.__gameTest.live(); L.doorUse = { id, t: 0, dir: "in", opened: false }; L.doorReach = true; }, h.id);
for (let i = 0; i < 30; i++) { await page.waitForTimeout(250); if ((await pos()).house === h.id) break; }
log("INSIDE", JSON.stringify(await pos()));
await page.waitForTimeout(800);
await snap(`${out}/SPOILER-city-house-inside.jpg`);
await browser.close();

import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { cityHouses } from "../src/game/world3d/cityShape.ts";
import { interiorStyleIdOf } from "../src/game/world3d/interiorStyle.ts";
const out = "screenshots/run363";
const log = (...a) => console.log(...a);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => log("PAGEERR", e.message.slice(0, 220)));
await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 45000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
await page.evaluate(() => window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }));
await page.addStyleTag({ content: `[data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }` });
const cdp = await page.context().newCDPSession(page);
async function snap(path) { const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true }); writeFileSync(path, Buffer.from(data, "base64")); }
const pos = () => page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(1), z: +L.z.toFixed(1), house: L.house, near: L.nearHouse }; });
const hs = cityHouses();
const want = process.argv.slice(2).length ? process.argv.slice(2) : ["brick", "drywall", "wood", "stone"];
for (const style of want) {
  const h = hs.find((q) => interiorStyleIdOf(q.id) === style && q.id !== "ring-a0");
  const outp = { x: h.x + Math.sin(h.yaw) * (h.d / 2 + 2.2), z: h.z + Math.cos(h.yaw) * (h.d / 2 + 2.2) };
  await page.evaluate(({ x, z, yaw }) => { const L = window.__gameTest.live(); L.house = null; L.doorUse = null; L.paused = false; L.cine = null; L.shotCam = null; L.speed = 0; L.yaw = yaw; L.day = 0.42; L.night = false; L.cine = null; L.warpTo = { x, z }; window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }); }, { x: outp.x, z: outp.z, yaw: h.yaw + Math.PI });
  await page.waitForTimeout(3500);
  await page.keyboard.down("w"); await page.waitForTimeout(1200); await page.keyboard.up("w");
  log(style, h.id, "near", JSON.stringify(await pos()));
  await page.evaluate((id) => { const L = window.__gameTest.live(); L.doorUse = { id, t: 0, dir: "in", opened: false }; L.doorReach = true; }, h.id);
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(250); if ((await pos()).house === h.id) break; }
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const L = window.__gameTest.live(); L.yaw = 0; L.camYaw != null && (L.camYaw = 0); }); await page.waitForTimeout(2500);
  await snap(`${out}/probe-${style}-a.jpg`);
  await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x, y: l.y + 1.3, z: l.z - 2.4, lx: l.x, ly: l.y + 0.9, lz: l.z }; });
  await page.waitForTimeout(2500);
  await snap(`${out}/probe-${style}-front.jpg`);
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });

  await page.evaluate(() => { (window.__hero.current ?? window.__hero).visible = true; });
  log("INSIDE", style, JSON.stringify(await pos()));
  await page.evaluate(() => { const L = window.__gameTest.live(); L.house = null; L.doorUse = null; });
}
await browser.close();

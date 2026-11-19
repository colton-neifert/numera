// Run 254: Dark Goggles proof shots (Night Grave chest, get, HUD chip, unseen path with goggles).
import { chromium } from "playwright";
const out = "screenshots/run254";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, hasTouch: true });
const errs = [];
page.on("pageerror", (e) => errs.push("PAGE " + e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const keys = (k) => page.evaluate((k) => window.__controlsTest.setKeys(k), k);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { w: window.__gameTest.get().world, x: +l.x.toFixed(1), z: +l.z.toFixed(1), hint: l.hint, getItem: l.getItem, gog: l.gogglesOn, q: window.__gameTest.get().quests.goggles ?? 0 }; });
await page.evaluate(() => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen"]) g.setQuest(k, 1); T.set({ hasSword: true, hasShield: true, hasLantern: true, worldsCleared: ["grove", "cavern", "lake", "marsh", "crater"] }); T.enter("grave"); });
await page.waitForTimeout(9000);
const CZ = 16 - 2 * 64 + 4;
await page.evaluate((CZ) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 18.2, z: CZ + 5 }; l.yaw = 0; }, CZ);
await page.waitForTimeout(3500);
await page.evaluate((CZ) => { const l = window.__gameTest.live(); l.shotCam = { x: 12.5, y: 3.4, z: CZ + 7.5, lx: 18.2, ly: 0.7, lz: CZ }; }, CZ);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/goggles-chest.jpg`, type: "jpeg", quality: 85 });
await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
console.log("before", JSON.stringify(await st()));
await page.evaluate((CZ) => { const l = window.__gameTest.live(); l.warpTo = { x: 18.2, z: CZ + 1.3 }; l.yaw = 0; }, CZ);
await page.waitForTimeout(2000);
console.log("near", JSON.stringify(await page.evaluate(() => window.__gameTest.live().nearChest)));
await keys(["KeyF"]); await page.waitForTimeout(400); await keys([]); await page.waitForTimeout(1500);
const qz = await page.evaluate(() => window.__gameTest.get().quiz);
if (qz) await page.evaluate(() => window.__gameTest.quiz(true));
for (let i = 0; i < 10; i++) { await page.waitForTimeout(800); const s = await st(); if (s.getItem) break; }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/goggles-get.jpg`, type: "jpeg", quality: 85 });
console.log("got", JSON.stringify(await st()));
for (let i = 0; i < 6; i++) { await page.mouse.click(550, 600); await page.waitForTimeout(700); if (!(await st()).getItem) break; }
await page.waitForTimeout(2500);
console.log("after", JSON.stringify(await st()));
await page.screenshot({ path: `${out}/goggles-on-hall.jpg`, type: "jpeg", quality: 85 });
// Unseen path: stand at the pit edge, compare with and without goggles.
const PZ = -128;
for (const gog of [0, 1]) {
  await page.evaluate(([PZ, gog]) => { const T = window.__gameTest; T.store().setQuest("goggles", gog); const l = T.live(); l.warpTo = { x: 0, z: PZ + 3 }; l.yaw = 0; }, [PZ, gog]);
  await page.waitForTimeout(3000);
  await page.evaluate((PZ) => { window.__gameTest.live().shotCam = { x: 0, y: 6.5, z: PZ + 9, lx: 0, ly: -1, lz: PZ - 8 }; }, PZ);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/goggles-unseen-path-${gog ? "on" : "off"}.jpg`, type: "jpeg", quality: 85 });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}
// Backpack
await page.evaluate(() => window.__gameTest.pause());
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/goggles-backpack.jpg`, type: "jpeg", quality: 85 });
console.log("errors", errs.length, JSON.stringify(errs.slice(0, 6)));
await browser.close();

// Run 249: Swim Flippers proof shots. node scripts/run249-shots.mjs lake|chest
import { chromium } from "playwright";
import { mkdirSync } from "fs";
const out = "screenshots/run249"; mkdirSync(out, { recursive: true });
const mode = process.argv[2] || "lake";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 680 } });
const errs = [];
page.on("pageerror", (e) => errs.push("PAGE " + e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const keys = (k) => page.evaluate((k) => window.__controlsTest.setKeys(k), k);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), swim: l.swim, under: l.under, hint: l.hint, getItem: l.getItem, coins: window.__gameTest.get().coins, flippers: window.__gameTest.get().quests.flippers ?? 0 }; });
const hideHud = () => page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
if (mode === "lake") {
  await page.evaluate(() => { const g = window.__gameTest; g.set({ quests: { ...g.get().quests, flippers: 1 }, hasSword: true, hasShield: true }); const l = g.live(); l.god = true; l.warpTo = { x: -98.6, z: -173.4 }; l.yaw = Math.PI * 0.75; });
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(1000); if ((await st()).y > 4.55) break; }
  console.log("float", JSON.stringify(await st()));
  await hideHud();
  // at the surface: low camera just above the water, side-on, so the fins show at the feet
  await page.evaluate(() => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); l.shotCam = { x: l.x - fx * 1.2 + fz * 2.4, y: l.y + 1.1, z: l.z - fz * 1.2 - fx * 2.4, lx: l.x - fx * 0.6, ly: l.y - 0.1, lz: l.z - fz * 0.6 }; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/flippers-surface.jpg`, type: "jpeg", quality: 86 });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
  await keys(["KeyF"]);
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(1200); console.log("dive", i, JSON.stringify(await st())); }
  await page.evaluate(() => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); l.shotCam = { x: l.x - fx * 0.8 + fz * 2.2, y: l.y + 0.6, z: l.z - fz * 0.8 - fx * 2.2, lx: l.x - fx * 0.5, ly: l.y, lz: l.z - fz * 0.5 }; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/flippers-deep-dive.jpg`, type: "jpeg", quality: 86 });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
  // swim along the bed to the gold rupee
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(1500); console.log("deeper", i, JSON.stringify(await st())); }
  await page.evaluate(() => { const l = window.__gameTest.live(); l.x = -100.2; l.z = -174.6; });
  await page.waitForTimeout(3000);
  console.log("chest", JSON.stringify(await st()), JSON.stringify(await page.evaluate(() => ({ hp: window.__gameTest.get().hp, max: window.__gameTest.get().maxHp, oc: (window.__gameTest.get().quests||{}) }))));
  await page.screenshot({ path: `${out}/sunken-open.jpg`, type: "jpeg", quality: 80 });
  await keys([]);
  await page.waitForTimeout(4000);
  console.log("up", JSON.stringify(await st()));
} else if (mode === "chest") {
  await page.evaluate(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true }); g.enter("lake"); });
  await page.waitForTimeout(9000);
  console.log("chests", JSON.stringify(await page.evaluate(() => window.__controlsTest.getChests())));
  await page.evaluate(() => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: -18.2, z: 16 - 6 * 64 + 2.2 }; l.yaw = 0; });
  await page.waitForTimeout(4000);
  await hideHud();
  await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 3.5, y: l.y + 2.6, z: l.z + 3.5, lx: -18.2, ly: 0.6, lz: 16 - 6 * 64 }; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/blue-lake-flippers-chest.jpg`, type: "jpeg", quality: 86 });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
  await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: -18.2, z: 16 - 6 * 64 + 1.3 }; });
  await page.waitForTimeout(2000);
  console.log("world", JSON.stringify(await page.evaluate(() => ({ w: window.__gameTest.get().world, near: window.__gameTest.live().nearChest }))));
  await keys(["KeyF"]); await page.waitForTimeout(400); await keys([]); await page.waitForTimeout(1500);
  console.log("quiz", JSON.stringify(await page.evaluate(() => ({ q: window.__gameTest.get().quiz, kind: window.__gameTest.get().doorKind }))));
  await page.evaluate(() => window.__gameTest.quiz(true));
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(900); const s = await st(); console.log("open", i, JSON.stringify(s)); if (s.getItem) break; }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/flippers-get.jpg`, type: "jpeg", quality: 86 });
  console.log("after", JSON.stringify(await st()));
}
console.log("errors", errs.length, JSON.stringify(errs.slice(0, 6)));
await browser.close();

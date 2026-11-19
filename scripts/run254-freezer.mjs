// Run 254: Time Freezer proof (Clock Tower chest, C button, freeze monsters, Far Tower timed lever pause).
import { chromium } from "playwright";
const out = "screenshots/run254";
const mode = process.argv[2] || "all";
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
const st = () => page.evaluate(() => { const T = window.__gameTest; const l = T.live(); const q = T.get().quests; return { w: T.get().world, x: +l.x.toFixed(1), z: +l.z.toFixed(1), getItem: l.getItem, tf: q.timeFreezer ?? 0, c: [q.c0, q.c1, q.c2, q.c3], until: +(l.timeFreezeUntil - l.playT).toFixed(1), frozen: Object.keys(l.foeFreeze).length }; });
await page.evaluate(() => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook", "goggles"]) g.setQuest(k, 1); T.set({ hasSword: true, hasShield: true, hasLantern: true, worldsCleared: ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge"] }); T.enter("spire"); });
await page.waitForTimeout(9000);
const CZ = 16 - 2 * 64 + 4;
await page.evaluate((CZ) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 18.2, z: CZ + 5 }; l.yaw = 0; }, CZ);
await page.waitForTimeout(3500);
await page.evaluate((CZ) => { const l = window.__gameTest.live(); l.shotCam = { x: 12.5, y: 3.4, z: CZ + 7.5, lx: 18.2, ly: 0.7, lz: CZ }; }, CZ);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/freezer-chest.jpg`, type: "jpeg", quality: 85 });
await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
await page.evaluate((CZ) => { const l = window.__gameTest.live(); l.warpTo = { x: 18.2, z: CZ + 1.3 }; l.yaw = 0; }, CZ);
await page.waitForTimeout(2000);
console.log("near", JSON.stringify(await page.evaluate(() => window.__gameTest.live().nearChest)));
await keys(["KeyF"]); await page.waitForTimeout(400); await keys([]); await page.waitForTimeout(1500);
if (await page.evaluate(() => window.__gameTest.get().quiz)) await page.evaluate(() => window.__gameTest.quiz(true));
for (let i = 0; i < 12; i++) { await page.waitForTimeout(800); const s = await st(); if (s.getItem) break; }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/freezer-get.jpg`, type: "jpeg", quality: 85 });
console.log("got", JSON.stringify(await st()));
for (let i = 0; i < 6; i++) { await page.mouse.click(550, 600); await page.waitForTimeout(700); if (!(await st()).getItem) break; }
await page.waitForTimeout(2000);
// Monsters: walk to the nearest tracked foe and press the C button (keyboard 3 = C up).
const foes = await page.evaluate(() => Object.entries(window.__gameTest.live().foeTrack).map(([id, p]) => ({ id, x: +p.x.toFixed(1), z: +p.z.toFixed(1) })));
console.log("foes", JSON.stringify(foes.slice(0, 8)));
const f = foes.find((p) => !/warden/.test(p.id));
if (f) {
  await page.evaluate((f) => { const l = window.__gameTest.live(); l.warpTo = { x: f.x + 4, z: f.z + 4 }; }, f);
  await page.waitForTimeout(3000);
}
await page.keyboard.press("Digit3");
await page.waitForTimeout(600);
console.log("pressed", JSON.stringify(await st()));
await page.screenshot({ path: `${out}/freezer-used.jpg`, type: "jpeg", quality: 85 });
await page.waitForTimeout(1500);
await page.keyboard.press("Digit3");
await page.waitForTimeout(500);
console.log("again (winding)", JSON.stringify(await page.evaluate(() => window.__gameTest.live().noItemMsg)), JSON.stringify(await st()));
// Far Tower timed lever pause
await page.evaluate(() => { const T = window.__gameTest; T.set({ worldsCleared: ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] }); T.enter("tower"); });
await page.waitForTimeout(9000);
await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 15, z: 16 - 3 * 64 + 26 }; });
await page.waitForTimeout(3000);
const pz = () => page.evaluate(() => { const r = window.__controlsTest.getPuzzle(); return { on: r?.switchOn, t: +(r?.timedT ?? -1).toFixed(2), hold: r?.holdTime }; });
await page.evaluate(() => { const r = window.__controlsTest.getPuzzle(); r.switchOn = true; r.timedT = 12; });
await page.waitForTimeout(1500);
const a = await pz();
await page.evaluate(() => { window.__gameTest.live().timeFreezeReady = -9; });
await page.keyboard.press("Digit3");
await page.waitForTimeout(300);
const b = await pz();
await page.waitForTimeout(3000);
const c = await pz();
await page.screenshot({ path: `${out}/freezer-lever-stopped.jpg`, type: "jpeg", quality: 85 });
await page.waitForTimeout(2500);
const d = await pz();
console.log("lever", JSON.stringify({ a, b, c, d }));
await page.evaluate(() => window.__gameTest.pause());
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/freezer-backpack.jpg`, type: "jpeg", quality: 85 });
console.log("errors", errs.length, JSON.stringify(errs.slice(0, 6)));
await browser.close();

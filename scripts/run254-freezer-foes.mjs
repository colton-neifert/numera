// Run 254: Time Freezer on real monsters (Far Tower wolves floor) + lever resumes after the freeze.
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.evaluate(() => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook", "timeFreezer"]) g.setQuest(k, 1); g.setQuest("c0", 11); T.set({ hasSword: true, hasShield: true, worldsCleared: ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] }); T.enter("tower"); });
await page.waitForTimeout(9000);
// lever resume check
await page.evaluate(() => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 15, z: 16 - 3 * 64 + 26 }; });
await page.waitForTimeout(3000);
const pz = () => page.evaluate(() => { const r = window.__controlsTest.getPuzzle(); const l = window.__gameTest.live(); return { t: +(r?.timedT ?? -1).toFixed(2), hold: r?.holdTime, left: +(l.timeFreezeUntil - l.playT).toFixed(2) }; });
await page.evaluate(() => { const r = window.__controlsTest.getPuzzle(); r.switchOn = true; r.timedT = 12; });
await page.keyboard.press("Digit3");
for (let i = 0; i < 8; i++) { await page.waitForTimeout(2500); console.log("lever", i, JSON.stringify(await pz())); }
// wolves floor
for (const room of [4, 5]) {
  await page.evaluate((room) => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: 16 - room * 64 + 20 }; l.timeFreezeReady = -9; }, room);
  await page.waitForTimeout(4000);
  const foes = await page.evaluate(() => Object.entries(window.__gameTest.live().foeTrack).map(([id, p]) => { const l = window.__gameTest.live(); return { id, d: +Math.hypot(p.x - l.x, p.z - l.z).toFixed(1) }; }));
  console.log("room", room, JSON.stringify(foes));
  await page.keyboard.press("Digit3");
  await page.waitForTimeout(400);
  const fr = await page.evaluate(() => { const l = window.__gameTest.live(); return Object.fromEntries(Object.entries(l.foeFreeze).map(([k, v]) => [k, +(v - l.playT).toFixed(1)])); });
  console.log("frozen", JSON.stringify(fr));
}
await browser.close();

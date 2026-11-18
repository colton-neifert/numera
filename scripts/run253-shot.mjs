// Run 253: Onyx final boss, Pip at the top, the crystal and the ending book. All SPOILER shots.
import { chromium } from "playwright";
const out = "screenshots/run253";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
await page.evaluate(() => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook"]) g.setQuest(k, 1); T.set({ hasSword: true, hasShield: true, worldsCleared: ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] }); T.enter("tower"); });
await page.waitForTimeout(6500);
const info = (extra = {}) => page.evaluate((extra) => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: +l.x.toFixed(1), z: +l.z.toFixed(1), hint: l.hint, boss: l.bossTitle, story: l.storyOpen, ...extra }; }, extra);
const rz = (i) => 16 - i * 64;
const W = { x: 0, z: rz(6) + 22 };
// Onyx: stand a bit away, side camera.
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x, z }; }, [W.x + 2, W.z + 9]);
await page.waitForTimeout(3000);
for (let i = 0; i < 6; i++) {
  const s = await page.evaluate((W) => {
    const l = window.__gameTest.live(); const p = (l.foeTrack && l.foeTrack["tower-warden"]) || W;
    const dx = p.x - l.x, dz = p.z - l.z; const d = Math.hypot(dx, dz) || 1; const sx = dz / d, sz = -dx / d;
    l.shotCam = { x: p.x - dx / d * 11 + sx * 5, y: 4.2, z: p.z - dz / d * 11 + sz * 5, lx: p.x, ly: 1.8, lz: p.z };
    return { p, title: l.bossTitle };
  }, W);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/SPOILER-onyx-boss-${i}.jpg`, type: "jpeg", quality: 85 });
  console.log(i, JSON.stringify(s));
}
// Beat Onyx (test shortcut), then go up.
await page.evaluate(() => { const T = window.__gameTest; T.store().markDefeated("tower", "tower-warden"); const l = T.live(); l.shotCam = null; });
await page.waitForTimeout(1500);
console.log("doors", JSON.stringify(await page.evaluate(() => window.__gameTest.live().dungeonDoors)), JSON.stringify(await info()));
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = 0; }, [0, rz(7) + 26]);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/SPOILER-top-room.jpg`, type: "jpeg", quality: 85 });
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = 0; }, [1.5, rz(7) + 16]);
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/SPOILER-pip-knew-youd-come.jpg`, type: "jpeg", quality: 85 });
console.log("pip", JSON.stringify(await info()));
await page.waitForTimeout(3500);
await page.screenshot({ path: `${out}/SPOILER-pip-take-crystal.jpg`, type: "jpeg", quality: 85 });
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; }, [0, rz(7) + 6.5]);
await page.waitForTimeout(2500);
console.log("crystal", JSON.stringify(await info()), JSON.stringify(await page.evaluate(() => { const q = window.__gameTest.get().quests; return { foundPip: q.foundPip, crystal: q.towerCrystal, good: q.onyxGood, glider: window.__gameTest.store().hasGlider }; })));
for (let i = 0; i < 7; i++) {
  await page.screenshot({ path: `${out}/SPOILER-ending-page-${i + 1}.jpg`, type: "jpeg", quality: 85 });
  const sb = page.getByTestId("storybook");
  if (!(await sb.count())) { console.log("no book at", i); break; }
  await sb.click({ position: { x: 20, y: 20 } });
  await page.waitForTimeout(700);
}
await page.waitForTimeout(6000);
console.log("after", JSON.stringify(await info()), JSON.stringify(await page.evaluate(() => window.__gameTest.get().quests.endingSeen)));
// Field: look up at gold Onyx on the tower.
await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: 2, y: 9, z: -70, lx: -40, ly: 28, lz: -24 }; });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/SPOILER-field-gold-onyx.jpg`, type: "jpeg", quality: 85 });
await browser.close();

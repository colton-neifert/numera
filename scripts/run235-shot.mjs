// Run 235: Far Tower high door + hook ring — real follow camera + the hook-up cutscene.
import { chromium } from "playwright";
const out = "screenshots/run235";
const cleared = process.argv[2] ? process.argv[2].split(",") : ["grove", "cavern", "lake"];
const tag = process.argv[3] || "three";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
const stand = await page.evaluate(async (cleared) => {
  const T = window.__gameTest;
  const g = T.store();
  for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook"]) g.setQuest(k, 1);
  T.set({ hasSword: true, hasShield: true, worldsCleared: cleared, holding: "hook" });
  const l = T.live();
  const a = 0.4, p = { x: -40 + Math.cos(a) * 19, z: -24 + Math.sin(a) * 19 }; // farDoor.doorWorld(19)
  window.__trace = []; let px = null, pz = null;
  setInterval(() => { const q = window.__gameTest.live(); if (px !== null && Math.hypot(q.x - px, q.z - pz) > 5) window.__trace.push({ t: performance.now() | 0, from: [px | 0, pz | 0], to: [q.x | 0, q.z | 0], cine: q.cine?.kind, house: q.house, story: q.story, world: window.__gameTest.get().currentWorld }); px = q.x; pz = q.z; }, 50);
  l.warpTo = { x: p.x, z: p.z }; l.cine = null; l.shotCam = null; l.house = null; l.day = 0.33;
  return p;
}, cleared);
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.yaw = Math.atan2(-(-40 - l.x), -(-24 - l.z));
  l.camYaw = l.yaw;
  l.holding = "hook";
});
await page.waitForTimeout(3000);
const aim = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { ...window.__gameTest.hookPeek(), hint: l.hint, x: l.x, z: l.z, y: l.y, holding: l.holding };
});
console.log("aim", JSON.stringify(aim));
await page.screenshot({ path: `${out}/${tag}-approach.jpg`, type: "jpeg", quality: 88 });
// First B tap takes the stowed hook out (laser on); the second fires it.
{
  const b0 = await page.locator('[aria-label^="B ·"]').first().boundingBox();
  if (b0) await page.touchscreen.tap(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${tag}-aim.jpg`, type: "jpeg", quality: 88 });
}
// Fire with a finger tap on the on-screen B button (swing = fire while the hook is out).
const b = page.locator('[aria-label^="B ·"]').first();
const bb = await b.boundingBox();
console.log("B box", JSON.stringify(bb));
if (bb) await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
else await page.keyboard.press("v");
await page.waitForTimeout(900);
const st = await page.evaluate(() => ({ cine: window.__gameTest.live().cine?.kind ?? null, hook: window.__gameTest.live().hook?.phase ?? null }));
console.log("after tap", JSON.stringify(st));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/${tag}-lift.jpg`, type: "jpeg", quality: 88 });
await page.waitForTimeout(1500);
console.log("door", JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { t: l.cine?.t?.toFixed(2), x: l.x.toFixed(1), y: l.y.toFixed(1), z: l.z.toFixed(1), hook: l.hook?.phase ?? null, holding: l.holding, away: l.itemsAway }; })));
await page.screenshot({ path: `${out}/${tag}-door.jpg`, type: "jpeg", quality: 88 });
await page.waitForTimeout(1600);
console.log("door2", JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { t: l.cine?.t?.toFixed(2), x: l.x.toFixed(1), y: l.y.toFixed(1), z: l.z.toFixed(1), hook: l.hook?.phase ?? null, holding: l.holding, away: l.itemsAway }; })));
await page.screenshot({ path: `${out}/${tag}-door2.jpg`, type: "jpeg", quality: 88 });
await page.waitForTimeout(4000);
const end = await page.evaluate(() => { const l = window.__gameTest.live(); const q = window.__gameTest.get().quests; return { cine: l.cine?.kind ?? null, x: Math.round(l.x), z: Math.round(l.z), y: +l.y.toFixed(1), hint: l.hint, seen: q.farDoorSeen, open: q.farDoorOpen }; });
console.log("end", JSON.stringify(end));
await page.screenshot({ path: `${out}/${tag}-after.jpg`, type: "jpeg", quality: 88 });
console.log("trace", JSON.stringify(await page.evaluate(() => window.__trace)));
await browser.close();

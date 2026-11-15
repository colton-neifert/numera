// Run 230: verify staff pickup (real tap) + slow heal, and Shiny Magic Sword freeze (real tap attack).
import { chromium } from "playwright";
const out = process.argv[2] || "screenshots/run230";
import fs from "node:fs"; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 640 }, hasTouch: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__gameTest.store();
  for (const k of ["pipHideoutOpen", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "lakeDrainCine", "lakeDrained", "leftTown"]) g.setQuest(k, 1);
  g.openChest("pay:woods-tower-map");
  window.__gameTest.set({ hasSword: true, hasShield: true });
  const l = window.__gameTest.live(); l.day = 0.45; l.storyOpen = false; l.god = false;
});
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); const s = window.__gameTest.get(); return { realm: l.realm, hint: l.hint, hp: s.hp, staff: s.quests.treasureStaff, shiny: s.quests.treasureShiny, blade: l.blade }; });
const tapA = async () => { const bb = await page.locator('[aria-label^="A"]').first().boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const warp = (x, z, yaw) => page.evaluate(([x, z, yaw]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.speed = 0; if (yaw != null) l.yaw = yaw; }, [x, z, yaw]);
const DY = 0.35, fx = -105.4 + Math.sin(DY) * 2.1, fz = -178 + Math.cos(DY) * 2.1;
await warp(fx, fz, DY);
for (let i = 0; i < 30; i++) { await page.waitForTimeout(700); const s = await st(); if (/map/i.test(s.hint || "")) break; }
await page.evaluate((y) => { window.__gameTest.live().yaw = y; }, DY);
await page.waitForTimeout(1200);
await tapA();
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.__gameTest.live().cine, null, { timeout: 30000 });
await page.waitForTimeout(1800);
await warp(-105.4 + Math.sin(0.35) * 0.3, -178 + Math.cos(0.35) * 0.3, 0.35);
await page.waitForFunction(() => window.__gameTest.live().realm === "treasure", null, { timeout: 30000 });
await page.waitForTimeout(3000);
const R = { x: 4100, z: 3800 };
const take = async (lx, lz) => {
  const sx = R.x + lx * 0.72, sz = R.z + lz * 0.72;
  await warp(sx, sz);
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(500); const s = await st(); if (/Tap/.test(s.hint || "")) break; }
  await page.evaluate(([lx, lz, sx, sz]) => { window.__gameTest.live().yaw = Math.atan2(-(4100 + lx - sx), -(3800 + lz - sz)); }, [lx, lz, sx, sz]);
  await page.waitForTimeout(600);
  await tapA(); await page.waitForTimeout(2500);
  const ok = page.getByRole("button", { name: /ok|got it|continue|close/i }).first();
  if (await ok.count()) await ok.tap({ force: true }).catch(() => {}); else await page.touchscreen.tap(550, 320);
  await page.waitForTimeout(1200);
};
await take(-4.3, 1.4);
for (let k = 0; k < 3 && !(await st()).staff; k++) { console.log('retry staff', JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, talking: l.talking, cine: l.cine?.kind, gi: !!l.getItem, hint: l.hint }; }))); await take(-4.3, 1.4); }
console.log("after staff tap", JSON.stringify(await st()));
await take(-3.6, -2.2);
console.log("after shiny tap", JSON.stringify(await st()));
// heal: set hp to 1, wait ~14s
await page.evaluate(() => window.__gameTest.set({ hp: 1 }));
const h0 = (await st()).hp;
await page.waitForTimeout(14000);
console.log("heal hp", h0, "->", (await st()).hp);
// leave to meadow, equip shiny, attack meadow-e0
await warp(18, -38.6, 0);
await page.waitForFunction(() => window.__gameTest.live().realm !== "treasure", null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3000);
await page.evaluate(() => { const l = window.__gameTest.live(); l.blade = "shiny"; l.holding = "sword"; l.hasSword = true; l.god = true; l.paused = false; l.talking = false; l.house = null; l.engaged = false; l.x = 18; l.z = -38.6; });
const hasBlade = await page.evaluate(() => window.__gameTest.live().blade);
console.log("blade", hasBlade);
let frozen = null;
const attack = page.locator('[aria-label*="ttack"], [aria-label^="B"], [aria-label*="word"]').first();
for (let i = 0; i < 6 && !frozen; i++) {
  if (await attack.count()) { const bb = await attack.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); } else await page.keyboard.press("v");
  await page.waitForTimeout(500);
  frozen = await page.evaluate(() => { const l = window.__gameTest.live(); return Object.keys(l.foeFreeze).length ? { f: l.foeFreeze, t: l.playT } : null; });
}
console.log("freeze", JSON.stringify(frozen), "attackBtn", await attack.count());
await page.screenshot({ path: `${out}/freeze.jpg`, type: "jpeg", quality: 85 });
await browser.close();

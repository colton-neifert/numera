import { chromium } from "playwright";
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
  for (const k of ["onyxFieldSwoop", "storybookSeen", "leftTown", "treasureShiny"]) g.setQuest(k, 1);
  window.__gameTest.set({ hasSword: true, hasShield: true, holding: "sword", grade: "k1", mathRung: 0 });
  const l = window.__gameTest.live(); l.day = 0.45; l.storyOpen = false; l.blade = "shiny"; l.holding = "sword"; l.hasSword = true; l.god = true;
  l.warpTo = { x: -90, z: -181 }; l.yaw = 0;
});
await page.waitForTimeout(3000);
await page.evaluate(() => { const l = window.__gameTest.live(); const t = l.foeTrack['meadow-e13']; if (t) { l.warpTo = { x: t.x, z: t.z + 1.6 }; l.yaw = 0; } });
await page.waitForTimeout(2500);
console.log("tracks", JSON.stringify(await page.evaluate(() => Object.entries(window.__gameTest.live().foeTrack).slice(0, 6))));
console.log(await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, blade: l.blade, hold: l.holding, track: l.foeTrack["meadow-e13"], hp: l.foeHp["meadow-e13"], realm: l.realm }; }));
const btns = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") || b.title || b.innerText).filter(Boolean).slice(0, 30));
console.log(btns);
let res = null;
for (let i = 0; i < 8 && !res; i++) {
  await page.evaluate(() => { const l = window.__gameTest.live(); const t = l.foeTrack['meadow-e13']; if (t) { l.warpTo = { x: t.x, z: t.z + 1.4 }; l.speed = 0; l.yaw = 0; } });
  await page.waitForTimeout(1500);
  console.log("pos", JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.foeTrack['meadow-e13']]; })));
  const bb = await page.locator('[aria-label^="B"]').first().boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); // attack (green sword) button
  await page.waitForTimeout(700);
  res = await page.evaluate(() => { const l = window.__gameTest.live(); return Object.keys(l.foeFreeze).length || l.foeHitT["meadow-e13"] ? { f: l.foeFreeze, hitT: l.foeHitT["meadow-e13"], hp: l.foeHp["meadow-e13"], q: window.__gameTest.get().quiz } : null; });
}
console.log("state", JSON.stringify(await page.evaluate(() => { const g = window.__gameTest.get(); const l = window.__gameTest.live(); return { quiz: g.quiz, combat: g.combat, swinging: l.swinging, engaged: l.engaged, hitKeys: Object.keys(l.foeHitT), hpKeys: Object.keys(l.foeHp), freeze: l.foeFreeze }; })));
console.log("res", JSON.stringify(res));
await page.screenshot({ path: "screenshots/run230/freeze.jpg", type: "jpeg", quality: 85 });
await browser.close();

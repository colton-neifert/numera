// Run 228: real walk-in through the pond waterfall with the normal follow camera (no shotCam).
import { chromium } from "playwright";
const out = process.argv[2] || "screenshots/run228";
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
  for (const k of ["pipHideoutOpen", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "introSeen"]) g.setQuest?.(k, 1);
  const l = window.__gameTest.live(); l.day = 0.45; if (!g.hasSword) {} l.storyOpen = false;
});
await page.waitForTimeout(2500);
const FALL = { x: -104 - 7.4, z: -176 - 9.4 * 0.78 };
await page.evaluate((f) => { const l = window.__gameTest.live(); window.__gameTest.get().setQuest; window.__gameTest.store().setQuest("leftTown", 1); window.__gameTest.set({ hasSword: true, hasShield: true }); l.warpTo = { x: f.x, z: f.z + 0.2 }; l.speed = 0; l.cine = null; l.shotCam = null; }, FALL);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(800); const s = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), cave: l.cave, house: l.house, realm: l.realm, cine: l.cine?.kind, story: l.storyOpen, scr: window.__gameTest.get().screen }; }); console.log(JSON.stringify(s)); if (s.cave) break; }
await page.waitForTimeout(3000);
await page.evaluate(() => { const l = window.__gameTest.live(); l.yaw = 0; });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, y: l.y, z: l.z, cave: l.cave, hint: l.hint }; });
console.log(JSON.stringify(info));
await page.screenshot({ path: `${out}/walkin-play.jpg`, type: "jpeg", quality: 90 });
// Walk toward the lever with the stick key, then tap talk to pull it.
await page.keyboard.down("w"); await page.waitForTimeout(500); await page.keyboard.up("w");
await page.waitForTimeout(1200);
console.log(JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, y: l.y, z: l.z, hint: l.hint }; })));
await page.screenshot({ path: `${out}/walkin-lever.jpg`, type: "jpeg", quality: 90 });
const btns = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim()).filter(Boolean).slice(0, 30));
console.log(JSON.stringify(btns));
const labels = await page.evaluate(() => [...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).filter((t) => /^A( |$)/.test(t)));
console.log("A labels", JSON.stringify(labels));
const aBtn = page.locator('[aria-label^="A"]').filter({ hasNotText: "zzz" }).first();
const bb = await aBtn.boundingBox();
console.log("A box", JSON.stringify(bb));
if (bb) await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
await page.waitForTimeout(2500);
console.log(JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { cine: l.cine?.kind, drained: window.__gameTest.get().quests.lakeDrained, by: window.__talkBy, paused: l.paused, ledge: !!l.ledge, wp: !!l.wallPath, tb: !!l.townBack, rw: !!l.roomWarp, du: !!l.doorUse, fly: !!l.flyover, swirl: !!l.swirl, tun: !!l.tunnel }; })));
await page.screenshot({ path: `${out}/walkin-pulled.jpg`, type: "jpeg", quality: 90 });
await browser.close();

import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
const t0 = Date.now(); const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0), ...a);
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
log("loaded");
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
log("gameTest");
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
log("overworld");
await page.evaluate(() => {
  const q = { ...(window.__gameTest.get().quests ?? {}) };
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) q[k] = 1;
  window.__gameTest.set({ quests: q });
  const l = window.__gameTest.live(); l.house = null; l.cine = null; l.storyOpen = false; l.shotCam = null; l.x = -60; l.z = -26; l.day = ((10.5 - 6) / 24 + 1) % 1; l.god = true; });
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(15000);
  log(JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x|0, z: l.z|0, house: l.house, cine: !!l.cine, folk: window.__folk ? window.__folk.phase : "none", np: l.npcPos["folk-farm"], f0: l.foeTrack["folk-farm-f0"], paused: l.paused, hs: l.hitStop, pose: l.foePose['folk-farm-f0'], story: l.story, sc: window.__gameTest.get().screen, cineK: l.cine && l.cine.kind, playT: +l.playT.toFixed(2), f1: l.foeTrack['folk-farm-f1'], pose1: l.foePose['folk-farm-f1'], lp: l.paused, dm: l.doorMath }; })));
}
await browser.close();

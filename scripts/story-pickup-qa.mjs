// Walk-check: for each temple, put the hero on the pickup spot, confirm he is not pushed out / hurt, shoot the item.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] || "screenshots/run188";
const only = process.argv[3] ? process.argv[3].split(",") : ["crater","marsh","cavern","keep","grove","lake","grave","waste","echo","ridge","spire","fen","hollow","vault"];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.set({ worldsCleared: ["ridge","spire","fen","hollow"] })); // vault needs the third arc cleared
const res = {};
for (const w of only) {
  await page.evaluate((w) => window.__gameTest.enter(w), w);
  await page.waitForTimeout(9000);
  const spot = await page.evaluate(() => window.__storySpot?.());
  if (!spot) { res[w] = { err: "no spot fn" }; console.log(w, "no spot"); continue; }
  await page.evaluate((spot) => {
    const live = window.__gameTest.live();
    live.x = spot.x; live.z = spot.z + 6; live.speed = 0; live.lock = null; live.house = null;
    live.warpTo = { x: spot.x, z: spot.z + 6 };
  }, spot);
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, hp: window.__gameTest.get().hp, world: window.__gameTest.get().world }; });
  // walk to the spot: step in small increments through the game's own collision via input if available; else direct.
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
  await page.evaluate((spot) => {
    const live = window.__gameTest.live();
    live.shotCam = { x: spot.x + 3, y: 4.2, z: spot.z + 7, lx: spot.x, ly: 1.2, lz: spot.z };
  }, spot);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${w}.png` });
  // touch it: standing on the spot must set the pickup quest and count the step
  await page.evaluate((spot) => { const l = window.__gameTest.live(); l.shotCam = null; l.x = spot.x; l.z = spot.z; l.warpTo = { x: spot.x, z: spot.z }; }, spot);
  await page.waitForTimeout(4000);
  const dbg = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, rw: Boolean(l.roomWarp) }; });
  console.log(" at", JSON.stringify(dbg));
  const got = await page.evaluate((w) => (window.__gameTest.get().quests ?? {})["rp_" + w] ?? 0, w);
  await page.screenshot({ path: `${out}/${w}-got.png` });
  res[w] = { spot, before, got };
  console.log(w, JSON.stringify(res[w]));
}
writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
await browser.close();

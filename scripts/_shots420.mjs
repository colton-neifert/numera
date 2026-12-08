// Run 420: early story cutscene shots (intro / firstSpark only: no late-story spoilers). Freezes the cutscene clock at chosen times.
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 650 } })).newPage();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
await page.goto("http://127.0.0.1:8080/?quality=low&nostory&noshot&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest.live().playT > 1.5, null, { timeout: 600000, polling: 1000 });
await page.waitForTimeout(8000);
const shots = [["intro", 29.3, "intro-wide"], ["firstSpark", 12.2, "spark-close"]];
for (const [id, t, name] of shots) {
  await page.evaluate((spot) => { const l = window.__gameTest.live(); if (l.cine) l.cine.skip = true; if (spot) { const [x, z] = spot.split(",").map(Number); l.warpTo = { x, z }; } }, process.env.SPOT ?? "");
  await page.waitForTimeout(process.env.SPOT ? 9000 : 1500);
  await page.evaluate((id) => window.__story.playStoryCine(id), id);
  await page.waitForFunction(() => window.__gameTest.live().cine?.kind === "story", null, { timeout: 60000, polling: 500 });
  await page.evaluate((t) => { const c = window.__gameTest.live().cine; c.t = t; c.hold = true; }, t);
  // let a few frames render at the frozen time
  await page.waitForFunction(() => window.__story.storyView()?.chars > 8, null, { timeout: 120000, polling: 500 }).catch(() => {});
  await page.waitForTimeout(6000);
  // hide stamina ring etc is not needed: HUD is hidden during story cutscenes
  await page.screenshot({ path: `screenshots/run420/${name}.png` });
  log("shot", name, JSON.stringify(await page.evaluate(() => { const v = window.__story.storyView(); return v && { id: v.id, shot: v.shot, chars: v.chars, text: v.text.slice(0, 40) }; })));
}
await browser.close();

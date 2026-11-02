// Run 173: an outfit on the LIVE site (or URL env), shots after 4 / 10 / 20 s, camera in front of the hero.
import { chromium } from "playwright";
const BASE = process.env.URL || "https://numera.hppth.com/";
const IDS = (process.env.IDS || "skull").split(",");
const OUT = process.env.OUT || "/tmp/live";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
const errs = []; page.on("pageerror", (e) => errs.push("PAGE " + e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); });
async function open() {
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(600);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest?.newGame), null, { timeout: 60000 });
}
await open();
await page.evaluate(() => { localStorage.clear(); localStorage.setItem("numera.kit", "1"); });
await open();
await page.evaluate(() => window.__gameTest.newGame("Payton", "boy"));
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 120000 });
await page.waitForTimeout(3000);
for (const id of IDS) {
  await page.evaluate((o) => window.__gameTest.store().setHeroOutfit(o), id);
  let last = 0;
  for (const t of (process.env.TIMES || "4000,10000,20000").split(",").map(Number)) {
    await page.waitForTimeout(t - last); last = t;
    await page.evaluate(() => { const l = window.__gameTest.live(); const a = l.yaw; l.shotCam = { x: l.x - Math.sin(a) * 3, y: l.y + 1.6, z: l.z - Math.cos(a) * 3, lx: l.x, ly: l.y + 1.1, lz: l.z }; });
    await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({ outfit: window.__gameTest.state().heroOutfit }));
    await page.screenshot({ path: `${OUT}-${id}-${t}.png`, clip: { x: 280, y: 80, width: 400, height: 560 } });
    console.log(id, t, JSON.stringify(st));
  }
}
console.log("errors", errs.length, errs.slice(0, 6).join("\n"));
await browser.close();

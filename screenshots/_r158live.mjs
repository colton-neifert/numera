// Run 158: live-site stills (production build). node screenshots/_r158live.mjs out.png [pad]
import { chromium } from "playwright";
const [out, pad] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const ctx = await browser.newContext(pad ? { viewport: { width: 1180, height: 820 }, hasTouch: true, userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" } : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
await page.goto("https://numera.hppth.com/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
const hasHook = await page.evaluate(() => Boolean(window.__gameTest));
if (hasHook) {
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
} else {
  // Production: start a new game through the menu.
  for (const t of ["New game", "New Game", "Start", "Play", "Begin"]) { const b = page.getByText(t, { exact: false }).first(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(3000); } }
}
await page.waitForTimeout(12000);
const cheats = await page.getByText("Cheats", { exact: true }).count();
console.log("hook", hasHook, "cheats buttons", cheats);
await page.screenshot({ path: out });
await browser.close();

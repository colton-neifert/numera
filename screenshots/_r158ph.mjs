// Placeholder-actor sweep: enter every realm, let PlaceholderCheck scan, record window.__placeholders + a shot.
import { chromium } from "playwright";
import fs from "fs";
const W = (process.argv[2] ?? "meadow,cavern,marsh,grove,crater,lake,grave,waste,keep,echo,ridge,spire,fen,hollow,vault,arena").split(",");
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
const out = {};
fs.mkdirSync("screenshots/run158/ph", { recursive: true });
for (const w of W) {
  try {
    if (w !== "meadow") await page.evaluate((w) => window.__gameTest.enter(w), w);
    await page.waitForTimeout(9000);
    out[w] = await page.evaluate(() => window.__placeholders ?? null);
    await page.screenshot({ path: `screenshots/run158/ph/${w}.png` });
  } catch (e) { out[w] = "ERR " + e.message.slice(0, 80); }
  console.log(w, JSON.stringify(out[w]));
  fs.writeFileSync("/tmp/ph.json", JSON.stringify(out, null, 1));
}
await browser.close();

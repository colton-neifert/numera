import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
await page.goto("http://127.0.0.1:8080/charlab?dad=1", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
await page.screenshot({ path: "screenshots/run152/dad-00-card.jpg", quality: 80 });
for (let i = 0; i < 3; i++) { await page.mouse.click(500, 350); await page.waitForTimeout(600); }
await page.waitForTimeout(5000);
const T = (process.env.TS || "1,5.5,7.5,9.5,12,14,16.2,17.5,18.9,20.5,23,24.3").split(",").map(Number);
for (const t of T) {
  await page.evaluate((t) => { window.__dadT = t; }, t);
  await page.waitForTimeout(t > 16 ? 2500 : 4000);
  await page.screenshot({ path: `screenshots/run152/dad-t${String(t).replace(".", "_")}.jpg`, quality: 80 });
}
console.log(errs.slice(0, 4));
await browser.close();

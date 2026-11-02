// Run 175: the dad battle at fixed scene times (window.__dadT). OUT env, TAG env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/battle"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 1024, height: 640 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?dad", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(5000);
for (let i = 0; i < 4; i++) { await p.mouse.click(512, 320); await p.waitForTimeout(700); }
await p.waitForSelector("canvas", { timeout: 60000 });
const T = (process.env.TS || "2,6,9.5,11,13,15.5").split(",").map(Number);
for (const t of T) {
  await p.evaluate((t) => { window.__dadT = t; }, t);
  await p.waitForTimeout(+(process.env.WAIT || 5000));
  await p.screenshot({ path: `${OUT}/${process.env.TAG || "x"}-t${t}.png` });
  console.log("shot", t);
}
console.log("errors", errs.length, errs.slice(0, 2).join(" | "));
await b.close();

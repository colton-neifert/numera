import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = process.argv[2] || "screenshots/run183/hero";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
page.on("console", (m) => { if (m.type()==="error") console.log("ERR", m.text().slice(0,200)); });
async function shot(tag, qs, wait=2500) {
  await page.goto(`http://127.0.0.1:8080/charlab?${qs}&t=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("canvas", { timeout: 90000 });
  await page.waitForTimeout(wait);
  const url = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/jpeg", 0.9));
  writeFileSync(`${OUT}/${tag}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  console.log(tag);
}
for (const anim of ["walk","run"]) for (const cam of ["three"])
  for (const w of [1800,2250]) await shot(`${anim}-${cam}-${w}`, `who=hero&cam=${cam}&hold=none&anim=${anim}`, w);
await browser.close();

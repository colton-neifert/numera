import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = process.argv[2];
const list = process.argv.slice(3); // anim:cam:wait
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 700, height: 700 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
for (const it of list) {
  const [anim, cam, wait = "2500"] = it.split(":");
  await page.goto(`http://127.0.0.1:8080/charlab?who=hero&cam=${cam}&hold=none&anim=${anim}${process.env.XQ||""}&t=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("canvas", { timeout: 90000 });
  await page.waitForTimeout(Number(wait));
  const url = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/jpeg", 0.9));
  writeFileSync(`${OUT}/${anim}-${cam}-${wait}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  console.log(it);
}
await browser.close();

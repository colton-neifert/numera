import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = process.argv[2]; mkdirSync(OUT,{recursive:true});
const jobs = process.argv.slice(3); // tag=qs
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH||"/opt/google/chrome/chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0,300)));
for (const j of jobs){ const i=j.indexOf("="); const tag=j.slice(0,i), qs=j.slice(i+1);
  await page.goto(`http://127.0.0.1:8080/charlab?${qs}&t=${Date.now()}`,{waitUntil:"domcontentloaded",timeout:90000});
  await page.waitForSelector("canvas",{timeout:90000}); await page.waitForTimeout(2250);
  const url = await page.evaluate(()=>document.querySelector("canvas").toDataURL("image/jpeg",0.9));
  writeFileSync(`${OUT}/${tag}.jpg`,Buffer.from(url.split(",")[1],"base64")); console.log(tag);}
await browser.close();

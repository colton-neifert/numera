import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT=process.argv[2]; mkdirSync(OUT,{recursive:true});
const browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
for (const anim of ["idle","walk","run"]) {
  await page.goto(`http://127.0.0.1:8080/charlab?who=hero&cam=side&hold=none&anim=${anim}&t=${Date.now()}`,{waitUntil:"domcontentloaded"});
  await page.waitForSelector("canvas"); await page.waitForTimeout(2500);
  for (let k=0;k<4;k++){ const u=await page.evaluate(()=>document.querySelector("canvas").toDataURL("image/jpeg",0.85));
    writeFileSync(`${OUT}/${anim}-${k}.jpg`,Buffer.from(u.split(",")[1],"base64")); await page.waitForTimeout(260);} }
await browser.close();

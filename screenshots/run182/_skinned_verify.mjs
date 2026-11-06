import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "screenshots/run182/skinned";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 400)));
page.on("console", (m) => { if (m.type()==="error") console.log("ERR", m.text().slice(0,200)); });

async function shot(tag, qs) {
  await page.goto(`http://127.0.0.1:8080/charlab?${qs}&t=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("canvas", { timeout: 60000 });
  await page.waitForTimeout(1500);
  const probe = await page.evaluate(() => {
    const S = window.__labScene;
    const skin = window.__heroSkin;
    if (!S) return { err: "no __labScene", skin };
    let skinned = 0, bones = 0;
    const names = [];
    S.traverse((o) => {
      if (o.isSkinnedMesh) { skinned++; names.push(o.name+":"+o.bindMode); }
      if (o.isBone) bones++;
    });
    return { skinned, bones, names, skin };
  });
  const url = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/jpeg", 0.92));
  writeFileSync(`${OUT}/${tag}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  writeFileSync(`${OUT}/${tag}.json`, JSON.stringify(probe, null, 2));
  console.log(tag, JSON.stringify(probe));
}
await shot("rest-three", "who=hero&cam=three&hold=none");
await shot("rest-face", "who=hero&cam=face&hold=none");
await shot("rest-wide", "who=hero&cam=wide&hold=none");
await shot("rest-back", "who=hero&cam=back&hold=none");
await browser.close();
console.log("done");

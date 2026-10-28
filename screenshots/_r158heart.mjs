// Run 158 b27: HUD heart pulse shots. URL OUT TAG env. Sets hp, captures the heart row at several beat phases.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/c24"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "x";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.waitForTimeout(3000);
const info = [];
for (const hp of [40, 26, 9]) {
  await p.evaluate((hp) => window.__gameTest.set({ hp, maxHp: 40 }), hp);
  await p.waitForTimeout(800);
  const box = await p.evaluate(() => { const r = document.querySelector(".heart-row").getBoundingClientRect(); return { x: r.x - 6, y: r.y - 6, width: r.width + 12, height: r.height + 12 }; });
  for (let k = 0; k < 4; k++) {
    await p.screenshot({ path: `${OUT}/hp${hp}-${k}-${TAG}.png`, clip: box });
    const sc = await p.evaluate(() => { const e = document.querySelector(".heart-beat"); return e ? getComputedStyle(e).transform : "none"; });
    info.push({ hp, k, sc });
    await p.waitForTimeout(130);
  }
}
console.log(JSON.stringify(info));
await b.close();

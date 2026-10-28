// Run 158 b22: frames right after a realm fade (market entry). OUT TAG URL env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/c20/fade"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "x";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(2500);
await p.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: 67.5 }; });
await p.waitForTimeout(4000);
await p.evaluate(() => { const l = window.__gameTest.live(); l.yaw = Math.PI; });
await p.keyboard.down("KeyW");
await p.waitForFunction(() => window.__gameTest.live().realm === "market", null, { timeout: 40000, polling: 16 }).catch(() => {});
await p.keyboard.up("KeyW");
for (let i = 0; i < 6; i++) {
  const f = await p.evaluate(() => { const l = window.__gameTest.live(); return [+(l.sleepFade ?? 0).toFixed(2), l.realmWarp?.phase ?? "-"]; });
  await p.screenshot({ path: `${OUT}/f${i}-${TAG}.png` });
  console.log(i, JSON.stringify(f));
}
await b.close();

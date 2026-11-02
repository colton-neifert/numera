// Run 175: the real Climbing Stones north of the start: hold forward from spawn, he hops, mantles and grabs up.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/steps"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(3000);
await p.evaluate(() => { const l = window.__gameTest.live(); l.x = -25.8; l.z = -150.5; l.yaw = Math.PI; l.shotCam = { x: -19.5, y: l.y + 3.2, z: -147.5, lx: -25.8, ly: l.y + 1.6, lz: -143.5 }; });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/stones.png` });
await p.evaluate(() => window.__controlsTest.setKeys(["KeyW"]));
const log = []; let n = 0; const t0 = Date.now(); let last = null;
while (Date.now() - t0 < 30000 && n < 3) {
  const st = await p.evaluate(() => { const l = window.__gameTest.live(); return { k: l.ledge?.kind ?? null, y: +l.y.toFixed(2), z: +l.z.toFixed(2), yaw: +l.yaw.toFixed(2) }; });
  if (st.k && st.k !== last) {
    last = st.k;
    await p.evaluate(() => { window.__gameTest.live().ledgeHold = 0.5; });
    await p.waitForTimeout(1800);
    await p.screenshot({ path: `${OUT}/${n}-${st.k}.png` });
    await p.evaluate(() => { window.__gameTest.live().ledgeHold = null; });
    log.push(st); n++;
  }
  if (!st.k) last = null;
  // keep him heading north (the camera-relative stick can drift)
  await p.evaluate(() => { const l = window.__gameTest.live(); if (!l.ledge) l.yaw = Math.PI; });
  await p.waitForTimeout(100);
}
await p.evaluate(() => window.__controlsTest.setKeys([]));
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/3-top.png` });
const end = await p.evaluate(() => { const l = window.__gameTest.live(); return { y: +l.y.toFixed(2), z: +l.z.toFixed(2), coins: window.__gameTest.get().coins }; });
console.log(JSON.stringify({ log, end }));
console.log("errors", errs.length, errs.slice(0, 2).join(" | "));
await b.close();

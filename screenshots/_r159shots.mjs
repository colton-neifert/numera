// Run 159: generic shots. SHOTS='[["name",wx,wz,yaw,{x,y,z,lx,ly,lz}|null], ...]' OUT=dir node _r159shots.mjs
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run159/tmp"; fs.mkdirSync(OUT, { recursive: true });
const SHOTS = JSON.parse(process.env.SHOTS || "[]");
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://127.0.0.1:8080/" + (process.env.Q || ""), { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(3000);
if (process.env.PRE) await p.evaluate(process.env.PRE);
for (const [name, x, z, yaw, cam, wait] of SHOTS) {
  await p.evaluate(([x, z, yaw]) => { window.__controlsTest.setShot(null); const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = yaw; l.camYaw = yaw; }, [x, z, yaw]);
  await p.waitForTimeout(wait || 5000);
  if (cam) {
    const y = await p.evaluate(() => window.__gameTest.live().y);
    await p.evaluate(([c, y]) => window.__controlsTest.setShot({ x: c.x, y: c.abs ? c.y : y + c.y, z: c.z, lx: c.lx, ly: c.abs ? c.ly : y + c.ly, lz: c.lz }), [cam, y]);
    await p.waitForTimeout(2500);
  }
  await p.screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name);
}
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

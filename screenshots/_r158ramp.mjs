// Run 158 b23: ride Sled Hill over the ramp, grab the flip mid-air and the landing. OUT env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/c20/ramp"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
await L(() => window.__gameTest.set({ hasShield: true, coins: 40 }));
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 134, z: 72 }; }); await p.waitForTimeout(1500); }
await L(() => { const l = window.__gameTest.live(); l.x = 138.6; l.z = 70; });
await p.waitForFunction(() => window.__gameTest.live().realm === "sled" && !window.__gameTest.live().realmWarp, null, { timeout: 30000 });
await p.waitForTimeout(800);
await L(() => { const l = window.__gameTest.live(); l.x = 4400; l.z = 4400 - 80 + 0.5; });
const log = [];
let shots = 0;
const s0 = (i) => 150;
// Slow the clock so a screenshot can land mid-air: poll fast and pause the sim by freezing dt is not available, so
// sample often and keep the frames where the flip is mid-way.
for (let i = 0; i < 400 && shots < 3; i++) {
  await p.waitForTimeout(s0(i));
  const s = await L(() => { const l = window.__gameTest.live(); return l.sled ? { z: +l.z.toFixed(1), y: +l.y.toFixed(2), hop: +l.sled.hop.toFixed(2), flip: +(l.sled.flip ?? 0).toFixed(2), vz: +l.sled.vz.toFixed(1) } : null; });
  if (i % 20 === 0) console.log(i, JSON.stringify(s), JSON.stringify(await L(() => { const l = window.__gameTest.live(); return [l.realm, +l.x.toFixed(1), +l.z.toFixed(1), l.grounded]; })));
  if (s && (s.flip > 0 || (log.length && log[log.length - 1].flip > 0))) log.push(s);
  if (s && s.flip > 0.15 && s.flip < 0.85 && shots < 2) {
    await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 7, y: l.y + 1.5, z: l.z + 1, lx: l.x, ly: l.y + 0.3, lz: l.z }; });
    await p.screenshot({ path: `${OUT}/air${shots}.png` });
    await L(() => { window.__gameTest.live().shotCam = null; });
    shots++;
  }
  if (s && shots >= 1 && s.flip === 0 && s.hop === 0 && shots < 3) {
    await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 6, y: l.y + 2, z: l.z - 4, lx: l.x, ly: l.y + 0.3, lz: l.z }; });
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${OUT}/land.png` });
    shots = 3;
  }
  if (s && s.z > 4400 - 90 + 125) break;
}
console.log(JSON.stringify(log.slice(0, 30)));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: 4409, y: 40, z: 4400 - 90 + 46, lx: 4400, ly: 30, lz: 4400 - 90 + 64 }; });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/ramp.png` });
await b.close();

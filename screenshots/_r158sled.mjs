// Run 158 b21: Sled Hill look shots. URL OUT TAG env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/c20"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "x";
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
await p.waitForTimeout(5000);
console.log("realm", await L(() => window.__gameTest.live().realm));
const shot = async (n, cam) => { await L((c) => { const l = window.__gameTest.live(); l.shotCam = c; }, cam); await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/sled-${n}-${TAG}.png` }); };
const T = 4400 - 90;
await L(() => { const l = window.__gameTest.live(); l.realm = "sled"; l.x = 4403.5; l.z = 4400 - 90 + 1; });
await p.waitForTimeout(2000);
if (process.env.ONLY === "igloo") {
  await shot("igloo", { x: 4404, y: 48.5, z: T + 6, lx: 4393, ly: 46, lz: T - 10 });
  await shot("igloo2", { x: 4386, y: 47, z: T - 1, lx: 4391, ly: 45.5, lz: T - 9 });
  await shot("iglootop", { x: 4400, y: 30, z: T + 60, lx: 4396, ly: 46, lz: T - 10 });
  await b.close();
  process.exit(0);
}
await shot("top", { x: 4400, y: 52, z: T - 6, lx: 4400, ly: 20, lz: T + 70 });
await shot("bank", { x: 4372, y: 34, z: T + 40, lx: 4410, ly: 18, lz: T + 70 });
await shot("up", { x: 4404, y: 12, z: T + 150, lx: 4400, ly: 22, lz: T + 70 });
await b.close();

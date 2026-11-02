// Run 174: Fire Temple (crater) wall torch close-up + wider room view. OUT env dir, TAG env file prefix.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run172"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "torch";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, quests: { leftTown: 1, wayMet: 2, heard_crater: 1 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
// find torch flames: list candidate torch groups by name
const torches = await L(() => { const out = []; window.__scene.traverse((o) => { if (o.name === "dungeonTorch") { const v = new o.position.constructor(); o.getWorldPosition(v); out.push([+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]); } }); return out; });
console.log("torches", torches.length, JSON.stringify(torches.slice(0, 6)));
const T = torches.find((t) => t[0] < 0 && t[2] < 20) || torches[0] || [ -45.8, 3.4, -1 ];
const W = await L(() => window.__gameTest.live()); 
for (let k = 0; k < 2; k++) { await L((T) => { window.__gameTest.live().warpTo = { x: T[0] + 4, z: T[2] + 3 }; }, T); await p.waitForTimeout(1500); }
const inward = T[0] > 0 ? -1 : 1;
const shots = [
  ["close", { x: T[0] + inward * 1.6, y: T[1] + 0.6, z: T[2] + 1.0, lx: T[0], ly: T[1] + 0.3, lz: T[2] }],
  ["side", { x: T[0] + inward * 0.9, y: T[1] + 0.4, z: T[2] + 1.8, lx: T[0], ly: T[1] + 0.25, lz: T[2] }],
  ["room", { x: T[0] + inward * 7, y: 3.2, z: T[2] + 6, lx: T[0], ly: T[1], lz: T[2] }],
];
for (const [n, s] of shots) {
  await L((s) => window.__controlsTest.setShot(s), s);
  await p.waitForTimeout(+(process.env.WAIT || 3500));
  await p.screenshot({ path: `${OUT}/${TAG}-${n}.png` });
}
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

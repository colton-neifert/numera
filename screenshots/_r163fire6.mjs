// Brief 20 phase 6 QA (Fire Temple pass): sealed in at room 0, lava contact (hurt + pop back), shield can't burn away.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run163"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
const res = {};
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2, heard_crater: 1 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
// 1) sealed in: walk out the old exit (+z)
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 0, z: 11.5 }; }); await p.waitForTimeout(1500); }
await L(() => { window.__gameTest.live().yaw = Math.PI; });
await p.keyboard.down("w"); await p.waitForTimeout(2500); await p.keyboard.up("w");
await p.waitForTimeout(800);
res.sealed = await L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, z: +l.z.toFixed(2), nearExit: l.nearDungeonExit, hint: l.hint }; });
await p.screenshot({ path: `${OUT}/p6-sealed.png` });
// 2) lava: walk into the big pool in room 0 (x -9.9, z 16, r 1.55)
await L(() => window.__gameTest.set({ hp: 40 }));
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: -6.0, z: 16 }; }); await p.waitForTimeout(1500); }
await L(() => { window.__gameTest.live().yaw = Math.PI / 2; }); // forward = (-sin, -cos) -> -x
const before = await L(() => window.__gameTest.get().hp);
await L(() => window.__controlsTest.setShot({ x: -4.5, y: 4.2, z: 21.5, lx: -8.5, ly: 0.5, lz: 16 }));
await p.keyboard.down("w");
let popped = null; const t0 = Date.now();
while (Date.now() - t0 < 6000) { await p.waitForTimeout(150); const h = await L(() => window.__gameTest.get().hp); if (h < before) { popped = await L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), hint: l.hint }; }); break; } }
await p.keyboard.up("w");
await p.screenshot({ path: `${OUT}/p6-lava-pop.png` });
res.lava = { before, after: await L(() => window.__gameTest.get().hp), popped };
// 3) hp 1: lava never takes the last heart
await L(() => window.__gameTest.set({ hp: 1 }));
await L(() => { window.__gameTest.live().warpTo = { x: -9.9, z: 16 }; }); await p.waitForTimeout(1500);
res.lastHeart = await L(() => window.__gameTest.get().hp);
// 4) shield can't burn away in the first temple
await L(() => { const l = window.__gameTest.live(); l.shieldFire = 0.5; l.shieldUp = true; });
await p.waitForTimeout(6000);
res.shield = await L(() => ({ has: window.__gameTest.store().hasShield, char: +window.__gameTest.live().shieldChar.toFixed(2) }));
await L(() => { const l = window.__gameTest.live(); l.shieldUp = false; });
await L(() => window.__controlsTest.setShot(null));
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

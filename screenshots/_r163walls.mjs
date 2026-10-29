// Brief 20 phase 6g QA: Cracked Walls number lock in the Cinder Pit (wrong order shrugs, 3 then 5 opens the lock chest).
import { chromium } from "playwright";
const OUT = process.env.OUT || "screenshots/run163";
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
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, hasBombs: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const C = await L(() => window.__crackWalls);
const W = Object.fromEntries(C.CRACK_WALLS.map((w) => [w.dots, w]));
const ch = C.LOCK_CHEST;
// stand beside the lock chest: locked?
for (let k = 0; k < 2; k++) { await L((c) => { window.__gameTest.live().warpTo = { x: c.x + 1.1, z: c.z }; }, ch); await p.waitForTimeout(1500); }
res.locked0 = await L(() => ({ near: window.__gameTest.live().nearChest, locked: window.__gameTest.live().nearChestLocked }));
await L((c) => window.__controlsTest.setShot({ x: c.x + 3.6, y: 2.4, z: c.z - 2.4, lx: c.x, ly: 0.5, lz: c.z }), ch);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p6-lockchest.png` });

// stand back for the shot
await L((w) => { window.__gameTest.live().warpTo = { x: w.x + 5, z: w.z + 7 }; }, W[2]);
await p.waitForTimeout(1500);
await L(([w, c]) => window.__controlsTest.setShot({ x: w.x + 7, y: 4.4, z: w.z + 11, lx: (w.x + c.x) / 2, ly: 1.2, lz: w.z }), [W[2], ch]);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p6-walls.png` });
const blast = async (w, j) => { await L(([w, j]) => { window.__gameTest.live().blast = { x: w.x + 0.3 + j * 0.01, z: w.z + 0.9, t: 0.45 }; }, [w, j]); await p.waitForTimeout(900); };
await blast(W[5], 1);
res.after5first = await L(() => ({ q: window.__gameTest.get().quests, s: { ...window.__crackWalls.crackStats } }));
await blast(W[2], 2);
await blast(W[3], 3);
res.after3 = await L(() => ({ ...window.__crackWalls.crackStats }));
await blast(W[5], 4);
await L(([w, c]) => window.__controlsTest.setShot({ x: w.x + 7, y: 4.4, z: w.z + 11, lx: (w.x + c.x) / 2, ly: 1.2, lz: w.z }), [W[2], ch]);
await p.waitForTimeout(2500);
res.after5 = await L(() => ({ q: window.__gameTest.get().quests, s: { ...window.__crackWalls.crackStats }, hint: window.__gameTest.live().hint }));
await p.screenshot({ path: `${OUT}/p6-walls-open.png` });
await L(() => window.__controlsTest.setShot(null));
for (let k = 0; k < 2; k++) { await L((c) => { window.__gameTest.live().warpTo = { x: c.x + 1.1, z: c.z }; }, ch); await p.waitForTimeout(1500); }
res.locked1 = await L(() => ({ near: window.__gameTest.live().nearChest, locked: window.__gameTest.live().nearChestLocked }));
await L((c) => window.__controlsTest.setShot({ x: c.x + 3.6, y: 2.4, z: c.z - 2.4, lx: c.x, ly: 0.5, lz: c.z }), ch);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p6-lockchest-open.png` });
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

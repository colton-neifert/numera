// Brief 20 phase 9e QA: the Hook Crossing (Reed Crypt room 8). Swimming across: the current carries you back to the
// near bank. The far rings are out of hook range from the bank. Ring to ring (real V presses): bank -> islet -> heart
// ledge (walk through the waterfall, open the heart chest with F + quiz) -> far bank, then walk on south.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run168"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(1500);
const L = (f, a) => p.evaluate(f, a);
const W = (ms) => p.waitForTimeout(ms);
const res = {};
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, near: l.nearChest }; });
const walk = async (tx, tz, ms) => { await L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]); await p.keyboard.down("w"); await W(ms); await p.keyboard.up("w"); await L(() => { window.__walkT = null; }); };
const face = (t) => L((t) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.x - l.x), -(t.z - l.z)); }, t);
const aim = () => L(() => { const a = window.__hookshot.hookAim(); return { x: +a.x.toFixed(2), z: +a.z.toFixed(2), wood: a.wood, d: +a.d.toFixed(1) }; });
// fire at t (the first press may only take the hookshot out); wait for the pull to finish
const hookTo = async (t) => { for (let k = 0; k < 4; k++) { await face(t); await p.keyboard.press("v"); await W(90); if (await L(() => Boolean(window.__gameTest.live().hook))) break; await W(450); } for (let i = 0; i < 40 && (await L(() => Boolean(window.__gameTest.live().hook))); i++) await W(200); await W(600); return st(); };
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, hook: 1 } }); g.enter("marsh"); });
await W(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.opened.add("foes"); });
const S = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); return { C: m.CROSS, K: m.CROSS_CURB, I: m.CROSS_ISLE, R: m.CROSS_RINGS, H: m.HEART_CHEST, F: m.HEART_FALL }; });
const C = S.C;
const nearZ = C.z + C.hz + 0.9;
await L((C) => { window.__gameTest.live().warpTo = { x: -8, z: C.z + C.hz + 14 }; }, C); await W(3000);
await shot({ x: -16, y: 10, z: C.z + C.hz + 16, lx: 6, ly: 0, lz: C.z - 3 }); await W(1500);
await p.screenshot({ path: `${OUT}/p9e-room.png` });
await shot(null);
// 1) swim it: the current carries you back (real input, swim south 7 s)
await L((C) => { window.__gameTest.live().warpTo = { x: -10, z: C.z + 2 }; }, C); await W(1200);
const s0 = await st();
let hint = "";
await L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [-10, C.z - C.hz - 5]);
await p.keyboard.down("w"); await p.keyboard.down("Shift");
for (let i = 0; i < 7; i++) { await W(1000); hint = hint || (await L(() => document.body.innerText.match(/current is too strong[^\n]*/)?.[0] || "")); }
await p.keyboard.up("Shift"); await p.keyboard.up("w"); await L(() => { window.__walkT = null; });
res.swim = { from: s0, to: await st(), hint };
await shot({ x: res.swim.to.x - 4, y: 3.5, z: res.swim.to.z + 5, lx: res.swim.to.x, ly: 0, lz: res.swim.to.z - 2 }); await W(900);
await p.screenshot({ path: `${OUT}/p9e-current.png` });
await shot(null);
// 2) from the bank the far rings are out of reach
await L(() => window.__gameTest.set({ holding: "hook" }));
await L(([C, nearZ]) => { window.__gameTest.live().warpTo = { x: 10, z: nearZ }; }, [C, nearZ]); await W(1500);
await face(S.R[3]); await W(200);
res.farFromBank = await aim();
// 3) bank -> islet
await L(([I, nearZ]) => { window.__gameTest.live().warpTo = { x: I.x, z: nearZ }; }, [S.I, nearZ]); await W(1500);
await face(S.R[0]); await W(150);
res.aimIsle = await aim();
await shot({ x: S.I.x + 6, y: 4, z: nearZ + 6, lx: S.I.x, ly: 0.8, lz: S.I.z }); await W(500);
await p.screenshot({ path: `${OUT}/p9e-aim-islet.png` });
res.onIsle = await hookTo(S.R[0]);
await shot({ x: res.onIsle.x - 5, y: 4, z: res.onIsle.z + 5, lx: res.onIsle.x, ly: 0.6, lz: res.onIsle.z - 2 }); await W(900);
await p.screenshot({ path: `${OUT}/p9e-islet.png` });
await shot(null);
// 4) islet -> heart ledge; through the fall to the chest; F + right answer
res.onLedge = await hookTo(S.R[1]);
await shot({ x: res.onLedge.x - 6, y: 3.5, z: res.onLedge.z + 6, lx: S.H.x, ly: 1.2, lz: S.H.z }); await W(1000);
await p.screenshot({ path: `${OUT}/p9e-ledge.png` });
await shot(null);
const hearts0 = await L(() => window.__gameTest.store().heartsExtra ?? 0);
await walk(S.H.x, S.H.z, 1500);
res.atChest = await st();
res.curtain = await L(async () => 0);
await p.keyboard.press("f"); await W(1200);
res.quiz = await L(() => window.__gameTest.get().doorKind);
await L(() => window.__gameTest.quiz(true)); await W(4500);
for (let i = 0; i < 8 && (await L(() => Boolean(window.__gameTest.live().getItem || window.__gameTest.live().chestOpen))); i++) { await p.keyboard.press("Space"); await W(700); }
await W(1200);
res.heart = { before: hearts0, after: await L(() => window.__gameTest.store().heartsExtra ?? 0), from: await L(() => (window.__gameTest.store().heartsFrom ?? []).filter((h) => h.includes("whp"))) };
await shot({ x: S.H.x - 4, y: 3, z: S.H.z + 4, lx: S.H.x, ly: 0.8, lz: S.H.z }); await W(900);
await p.screenshot({ path: `${OUT}/p9e-heart-open.png` });
await shot(null);
// 5) ledge -> far bank, then on south
await L(() => window.__gameTest.set({ holding: "hook" }));
await walk(S.R[1].x + 0.6, S.R[1].z, 1200);
res.onFar = await hookTo(S.R[3]);
await shot({ x: res.onFar.x + 5, y: 4, z: res.onFar.z - 6, lx: res.onFar.x, ly: 0.6, lz: res.onFar.z + 6 }); await W(900);
await p.screenshot({ path: `${OUT}/p9e-far-bank.png` });
await shot(null);
await walk(0, C.z - C.hz - 25, 3000);
res.onward = await st();
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

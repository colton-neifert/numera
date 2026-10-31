// Brief 20 phase 9f QA: the Water Gates (Reed Crypt room 10). Full channel: swim to the far curb, can't climb out.
// Real sword presses (V) at the wheels: 5 (wrong, says 5), 3 (says 3 + 5 = 8), 5 again (shut, says 3), 6 -> 3 + 6 = 9:
// the water drains; the causeway shows; walk across it (real input) to the far bank and the gold chest.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run169"; fs.mkdirSync(OUT, { recursive: true });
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
const res = { hints: [] };
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, near: l.nearChest }; });
const walk = async (tx, tz, ms) => { await L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]); await p.keyboard.down("w"); await W(ms); await p.keyboard.up("w"); await L(() => { window.__walkT = null; }); };
const hintNow = () => L(() => document.body.innerText.match(/(Open gates:[^\n]*|\d+ \+ \d+ = 9![^\n]*|All the gates[^\n]*|Hit a gate[^\n]*|The channel is dry[^\n]*)/)?.[0] || "");
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, hook: 1 } }); g.enter("marsh"); });
await W(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.opened.add("foes"); });
const S = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); return { S: m.SLUICE, G: m.SLUICE_GATES, CW: m.CAUSEWAY }; });
const Z = S.S.z;
await L(() => window.__gameTest.set({ holding: "sword" }));
await L((Z) => { window.__gameTest.live().warpTo = { x: 0, z: Z + 20 }; }, Z); await W(3000);
await shot({ x: -4, y: 7, z: Z + 22, lx: -2, ly: 1.5, lz: Z - 2 }); await W(1500);
await p.screenshot({ path: `${OUT}/p9f-room.png` });
await shot(null);
// 1) full: swim to the far curb (real input) - can't climb out
await L(([Z, S]) => { window.__gameTest.live().warpTo = { x: -10, z: Z + S.hz - 1 }; }, [Z, S.S]); await W(1500);
await walk(-10, Z - S.S.hz - 4, 6000);
res.full = await st();
// 2) the wheels (real V presses at each wheel)
const hit = async (i) => {
  const g = S.G[i];
  await L((g) => { window.__gameTest.live().warpTo = { x: g.wx, z: g.wz + 1.3 }; }, g); await W(1200);
  await L((g) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(g.wx - l.x), -(g.wz - l.z)); }, g);
  await p.keyboard.press("v"); await W(1100);
  const h = await hintNow(); res.hints.push(h); return h;
};
await hit(1); // 5
await hit(0); // 3 (3 + 5 = 8)
await shot({ x: -10, y: 3.5, z: S.G[0].wz + 6, lx: -10, ly: 1.8, lz: S.G[0].z }); await W(900);
await p.screenshot({ path: `${OUT}/p9f-gates.png` });
await shot(null);
await hit(1); // 5 shut -> 3
await hit(2); // 6 -> 3 + 6 = 9
await shot({ x: 6, y: 6, z: Z + 14, lx: 6, ly: 0, lz: Z }); await W(700);
await p.screenshot({ path: `${OUT}/p9f-draining.png` });
await W(4000);
res.hints.push(await hintNow());
res.drained = await L(async () => window.__gameTest.live().dungFlags.sluiceDone);
await shot({ x: S.CW.x - 9, y: 6, z: Z + 12, lx: S.CW.x, ly: -0.5, lz: Z - 2 }); await W(1200);
await p.screenshot({ path: `${OUT}/p9f-causeway.png` });
await shot(null);
// 3) cross on the causeway (real input) to the far bank, then over to the gold chest
await L(([Z, S, CW]) => { window.__gameTest.live().warpTo = { x: CW.x, z: Z + S.hz + 2 }; }, [Z, S.S, S.CW]); await W(1200);
await walk(S.CW.x, Z - S.S.hz - 3, 5000);
res.across = await st();
await shot({ x: res.across.x - 4, y: 3, z: res.across.z + 6, lx: res.across.x, ly: 0, lz: res.across.z }); await W(900);
await p.screenshot({ path: `${OUT}/p9f-across.png` });
await shot(null);
await walk(-16, Z - 10.4, 9000);
res.chest = await st();
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

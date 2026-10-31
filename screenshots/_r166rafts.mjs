// Brief 20 phase 9b QA: the Floating Path in the Reed Crypt's room 1. Before the switch: rafts lie sunk, the islet
// with the key can't be climbed from the water (swim at it: no key). Hit the switch (V, real input): the rafts rise
// and drift into a line; walk them (real input) onto the islet and take the key. Old-save check: re-entering with the
// switch already on shows the rafts in place at once.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run166"; fs.mkdirSync(OUT, { recursive: true });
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
const steer = (tx, tz) => L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]);
const unsteer = () => L(() => { window.__walkT = null; });
async function walkTo(tx, tz, tol = 0.8, ms = 12000, stop) {
  await steer(tx, tz); await p.keyboard.down("w");
  const t0 = Date.now(); let s = await st();
  while (Date.now() - t0 < ms) { await W(80); s = await st(); if (Math.hypot(s.x - tx, s.z - tz) < tol || (stop && stop(s))) break; }
  await p.keyboard.up("w"); await unsteer(); await W(250);
  return await st();
}
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); const rt = window.__controlsTest.puzzle(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, g: l.grounded, sw: rt.switchOn, key: rt.hasKey, keys: l.keys }; });
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1 } }); g.enter("marsh"); });
await W(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
const S = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); const z = await import("/src/game/world3d/puzzles.ts"); return { POOL: m.RAFT_POOL, ISLE: m.RAFT_ISLE, RAFTS: m.RAFTS, sw: z.PUZZLES.marsh.switches[0] }; });
const P = S.POOL, I = S.ISLE;
// open the first door the quick way (the colour stones are older, tested puzzles)
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; });
await L((P) => { window.__gameTest.live().warpTo = { x: P.x + P.hx + 3, z: P.z }; }, P);
await W(2500);
const wide = { x: P.x + 13, y: 11, z: P.z + 14, lx: P.x - 3, ly: -0.5, lz: P.z };
await shot(wide); await W(1500);
await p.screenshot({ path: `${OUT}/p9b-before.png` });
await shot(null);
// swim at the islet: drop in beside it and push straight at it - the lip is too high from the water, no key
await L((I) => { window.__gameTest.live().warpTo = { x: I.x + 4.6, z: I.z + 1 }; }, I);
await W(2000);
res.swimIn = await st();
res.swimAt = await walkTo(I.x, I.z, 0.5, 5000);
res.isleDist = +Math.hypot(res.swimAt.x - I.x, res.swimAt.z - I.z).toFixed(2);
await shot({ x: I.x + 5, y: 2.2, z: I.z - 5, lx: I.x, ly: 0, lz: I.z }); await W(1200);
await p.screenshot({ path: `${OUT}/p9b-islet.png` });
await shot(null);
// the switch: walk to it on the deck and spin (real input)
await L((s) => { window.__gameTest.live().warpTo = { x: s.x - 4, z: s.z + 2 }; }, S.sw);
await W(2000);
await walkTo(S.sw.x, S.sw.z, 0.9, 8000);
await p.keyboard.down("v"); await W(1300); await p.keyboard.up("v"); await W(800);
res.switched = await st();
// watch the rafts rise from the pool's side
await L((P) => { window.__gameTest.live().warpTo = { x: P.x + P.hx + 2.5, z: P.z - 3 }; }, P);
await W(300);
await shot(wide); await W(900);
await p.screenshot({ path: `${OUT}/p9b-rising.png` });
await W(3500);
await p.screenshot({ path: `${OUT}/p9b-line.png` });
await shot(null);
// walk the rafts (real input): from the deck west along the line onto the islet
await L((P) => { const l = window.__gameTest.live(); l.warpTo = { x: P.x + P.hx + 1.5, z: P.z }; }, P);
await W(2000);
res.track = [];
const t1 = Date.now();
await steer(I.x, I.z); await p.keyboard.down("w");
while (Date.now() - t1 < 12000) { await W(150); const s = await st(); res.track.push([s.x, s.y, s.swim ? 1 : 0]); if (s.key || Math.hypot(s.x - I.x, s.z - I.z) < 0.4) break; }
await p.keyboard.up("w"); await unsteer();
res.minY = Math.min(...res.track.map((t) => t[1]));
await W(600);
res.onRafts = await st();
await p.screenshot({ path: `${OUT}/p9b-walk.png` });
await shot({ x: I.x + 7, y: 3.4, z: I.z + 6, lx: I.x + 2, ly: 0, lz: I.z }); await W(1200);
await p.screenshot({ path: `${OUT}/p9b-isle-key.png` });
await shot(null);
// old save: the save already hit the switch -> a fresh visit has the rafts in line at once (no rise, no hint)
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: 16.2 }; });
await W(1200);
res.reenter = await L(async () => { const t = window.__gameTest; t.enter("meadow"); await new Promise((r) => setTimeout(r, 5000)); t.enter("marsh"); await new Promise((r) => setTimeout(r, 6000)); return { world: t.get().world, sw: window.__controlsTest.puzzle().switchOn, key: window.__controlsTest.puzzle().hasKey }; });
await L((P) => { window.__gameTest.live().warpTo = { x: P.x + P.hx + 3, z: P.z }; }, P);
await W(2000);
await shot(wide); await W(600);
await p.screenshot({ path: `${OUT}/p9b-reenter.png` });
await shot(null);
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

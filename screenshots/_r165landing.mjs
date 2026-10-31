// Brief 20 phase 9a QA: down the pond swirl -> drop into the Swirl Landing pool in the Reed Crypt, splash, swim,
// climb the steps, and the way back up the swirl is shut (sealed until the Crypt is cleared).
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run165"; fs.mkdirSync(OUT, { recursive: true });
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
const W = (ms) => p.waitForTimeout(ms);
const res = {};
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, g: l.grounded, hint: l.hint, banner: l.banner }; });
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_crater: 1, heard_marsh: 1 }, metNpcs: [...g.get().metNpcs, "garrow"] }); });
const way = await L(async () => { const ps = await import("/src/game/world3d/pondSwirl.tsx"); const sl = await import("/src/game/world3d/swirlLanding.tsx"); return { SW: ps.SWIRL, POOL: sl.SWIRL_POOL }; });
await L((w) => { window.__gameTest.live().warpTo = { x: w.SW.x + 4, z: w.SW.z }; }, way);
await W(3500);
await L((w) => { const o = window.__gameTest.live(); o.x = w.SW.x + 3.2; o.z = w.SW.z; o.yaw = Math.atan2(3.2, 0); }, way);
await W(1200);
await p.keyboard.down("w");
let t0 = Date.now();
while (Date.now() - t0 < 12000) { await W(100); if (await L(() => Boolean(window.__gameTest.live().swirl))) break; }
await p.keyboard.up("w");
await p.waitForFunction(() => window.__gameTest.get().world === "marsh", null, { timeout: 30000 });
const P = way.POOL;
// catch the fall
t0 = Date.now();
res.fall = [];
while (Date.now() - t0 < 8000) {
  const s = await st(); res.fall.push(s.y);
  if (s.y > 3 && s.y < 7.5 && !res.fallShot) { await shot({ x: P.x + 6, y: 3.2, z: P.z - 7, lx: P.x, ly: 3.4, lz: P.z }); await W(60); await p.screenshot({ path: `${OUT}/p9a-drop.png` }); res.fallShot = s; await shot(null); }
  if (s.g && s.y < 1) break;
  await W(80);
}
await W(250);
await p.screenshot({ path: `${OUT}/p9a-splash.png` });
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await W(1500);
res.landed = await st();
await p.screenshot({ path: `${OUT}/p9a-swimming.png` });
// the whole landing from the room's south side
await shot({ x: P.x - 5, y: 5.5, z: P.z - 10, lx: P.x, ly: 1.2, lz: P.z });
await W(1500);
await p.screenshot({ path: `${OUT}/p9a-landing.png` });
await shot({ x: P.x + 2, y: 1.2, z: P.z - 4.5, lx: P.x, ly: 8, lz: P.z + 0.6 });
await W(1200);
await p.screenshot({ path: `${OUT}/p9a-falls-up.png` });
await shot(null);
// swim south to the steps and climb out
await L(() => { window.__gameTest.live().yaw = Math.PI; });
await p.keyboard.down("w");
t0 = Date.now();
while (Date.now() - t0 < 8000) { await W(150); const s = await st(); if (!s.swim && s.z < P.z - P.r - 0.6) break; }
await p.keyboard.up("w");
await W(900);
res.out = await st();
await p.screenshot({ path: `${OUT}/p9a-steps.png` });
// try to leave by the south gate: sealed
await L(() => { const o = window.__gameTest.live(); o.warpTo = { x: 0, z: 15.4 }; });
await W(1500);
await L(() => { window.__gameTest.live().yaw = Math.PI; });
await p.keyboard.down("w");
await W(3500);
await p.keyboard.up("w");
await W(500);
res.sealed = await st();
await p.screenshot({ path: `${OUT}/p9a-sealed.png` });
console.log("RES", JSON.stringify(res, null, 1), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

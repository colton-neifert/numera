// Brief 20 phase 8 QA (a): take the Fire Jewel on Ashmaw's island -> the stone lifts you -> fade -> you come UP the
// Waystone shaft on the stone -> step off, Garrow's second talk (by itself) -> the far gap's boulders sink, the blue
// beam fires -> walk out through the far gap onto Oakstead Field -> walk back in.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run165"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => { try { localStorage.removeItem("numera.waystoneRiseSeen"); } catch {} window.__gameTest.boot(); });
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
const W = (ms) => p.waitForTimeout(ms);
const res = {};
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, hasBombs: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2, ashmaw: 1, heard_crater: 1 }, metNpcs: [...g.get().metNpcs, "garrow"] }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await W(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
const A = await L(() => window.__ashmaw.ARENA);
for (let k = 0; k < 2; k++) { await L((a) => { window.__gameTest.live().warpTo = { x: 0, z: a.z + 5 }; }, A); await W(1200); }
await L((a) => { const o = window.__gameTest.live(); o.x = a.x; o.z = a.z + 0.3; }, A);
await p.waitForFunction(() => window.__gameTest.get().gems.ruby, null, { timeout: 20000 });
await p.waitForFunction(() => Boolean(window.__gameTest.live().liftUp), null, { timeout: 20000 });
await L(() => { for (const b of document.querySelectorAll("button")) if (/^(OK|Got it|Continue)$/i.test(b.textContent.trim())) b.click(); });
await p.waitForFunction(() => window.__gameTest.get().world === "meadow", null, { timeout: 30000 });
await p.waitForFunction(() => window.__gameTest.live().cine?.kind === "rise", null, { timeout: 20000 });
res.riseStart = await L(() => ({ ...window.__gameTest.live().cine, y: window.__gameTest.live().y, realm: window.__gameTest.live().realm }));
const at = async (phase, tt) => { const s0 = Date.now(); while (Date.now() - s0 < 12000) { const c = await L(() => window.__gameTest.live().cine); if (!c || (c.phase === phase && c.t >= tt)) return c; await W(40); } return null; };
res.r1 = await at("rise", 1.3);
await p.screenshot({ path: `${OUT}/p8-rise.png` });
const t0 = Date.now();
while (Date.now() - t0 < 15000) { await W(300); if ((await L(() => window.__gameTest.live().cine?.phase)) === "talk" && (await L(() => window.__gameTest.live().talking))) break; }
await W(1500);
await p.screenshot({ path: `${OUT}/p8-talk.png` });
const lines = [];
for (let i = 0; i < 30; i++) {
  const ph = await L(() => window.__gameTest.live().cine?.phase);
  if (ph !== "talk") break;
  const t = await L(() => window.__gameTest.live().talkLine || "");
  if (t && lines[lines.length - 1] !== t.slice(0, 100)) lines.push(t.slice(0, 100));
  if (i === 2) await p.screenshot({ path: `${OUT}/p8-talk-pond.png` });
  await p.keyboard.press("f");
  await W(700);
}
res.lines = lines;
res.o1 = await at("open", 1.6);
await p.screenshot({ path: `${OUT}/p8-gap-opening.png` });
res.o2 = await at("open", 3.3);
await p.screenshot({ path: `${OUT}/p8-beam.png` });
await p.waitForFunction(() => !window.__gameTest.live().cine, null, { timeout: 15000 });
res.after = await L(() => { const l = window.__gameTest.live(); const q = window.__gameTest.get().quests; return { wayMet: q.wayMet, heard_marsh: q.heard_marsh, hint: l.hint, x: l.x, z: l.z, y: l.y }; });
await W(800);
// walk to the far gap (north, +z) and out
const way = await L(async () => { const s = await import("/src/game/world3d/waystoneShape.ts"); const w = await import("/src/game/world3d/waystone.tsx"); return { WAY: s.WAY, R: s.WAY_R, FAR: w.FAR_GAP, OUT: w.FAR_OUT }; });
await L((w) => { const o = window.__gameTest.live(); o.x = w.WAY.x; o.z = w.WAY.z + w.R - 4; o.yaw = Math.PI; }, way);
await W(600);
await p.screenshot({ path: `${OUT}/p8-far-gap.png` });
await p.keyboard.down("w");
let t1 = Date.now();
while (Date.now() - t1 < 12000) { await W(200); if ((await L(() => window.__gameTest.live().realm)) === "surface") break; }
await p.keyboard.up("w");
await W(2500);
res.field = await L(() => { const l = window.__gameTest.live(); return { realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1), region: l.region }; });
// (the field-side picture of the far gap is taken by _r165pond.mjs)
// walk back in
await L((w) => { const o = window.__gameTest.live(); o.yaw = Math.atan2(w.FAR.nx, w.FAR.nz); }, way);
await p.keyboard.down("w");
t1 = Date.now();
while (Date.now() - t1 < 12000) { await W(200); if ((await L(() => window.__gameTest.live().realm)) === "waystone") break; }
await p.keyboard.up("w");
await W(2000);
res.back = await L(() => { const l = window.__gameTest.live(); return { realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1) }; });
console.log("RES", JSON.stringify(res, null, 1), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

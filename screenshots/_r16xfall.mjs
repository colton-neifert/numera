// Brief 20 phase 5: the Waystone Hollow cutscene and the fall. Real input: walk (W) into the rock gap -> the walk-in
// takes over, Garrow talks by himself (F/Space to go on), the ground gives way, he drops down the shaft into the
// Cinder Pit (room 0, ash heap); then walk out of the temple -> back in the Hollow beside the open shaft (rail);
// step through the rail's gap -> short drop again. Also: the old red arch is gone from the field.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run163"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => { try { localStorage.removeItem("numera.waystoneSeen"); } catch {} window.__gameTest.boot(); });
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const res = {};
await L(() => window.__gameTest.set({ hasSword: true, hasShield: true, quests: { leftTown: 1 } }));
const gap = await L(async () => { const w = await import("/src/game/world3d/waystone.tsx"); return { ...w.GAP }; });
// the old red arch: no gate there any more
res.oldArch = await L(async () => { const v = await import("/src/game/world3d/village.tsx"); const s = window.__gameTest.store(); return v.worldGateOpen("crater", s.worldsCleared, s.gems); });
for (let k = 0; k < 2; k++) { await L((g) => { window.__gameTest.live().warpTo = { x: g.x + g.nx * 6, z: g.z + g.nz * 6 }; }, gap); await p.waitForTimeout(2500); }
await L((g) => { window.__gameTest.live().yaw = Math.atan2(g.nx, g.nz); }, gap);
await p.keyboard.down("w");
let t0 = Date.now();
while (Date.now() - t0 < 15000) { await p.waitForTimeout(200); if (await L(() => Boolean(window.__gameTest.live().cine))) break; }
await p.keyboard.up("w");
res.cineStart = await L(() => ({ ...window.__gameTest.live().cine }));
await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/p5-walkin.png` });
t0 = Date.now();
while (Date.now() - t0 < 15000) { await p.waitForTimeout(300); if (await L(() => window.__gameTest.live().cine?.phase) === "talk" && await L(() => window.__gameTest.live().talking)) break; }
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/p5-talk.png` });
const lines = [];
for (let i = 0; i < 30; i++) {
  const ph = await L(() => window.__gameTest.live().cine?.phase);
  if (ph !== "talk") break;
  const t = await L(() => window.__gameTest.live().talkLine || "");
  if (t && lines[lines.length - 1] !== t.slice(0, 100)) lines.push(t.slice(0, 100));
  await p.keyboard.press("f");
  await p.waitForTimeout(700);
}
res.lines = lines;
// rumble: cracks at ~1.2 s, wedges at ~1.8 s, down the shaft at ~2.4 s
const at = async (phase, tt) => { const s0 = Date.now(); while (Date.now() - s0 < 8000) { const c = await L(() => window.__gameTest.live().cine); if (!c || (c.phase === phase && c.t >= tt) || (phase === "rumble" && c.phase === "fall")) return c; await p.waitForTimeout(40); } return null; };
res.c1 = await at("rumble", 1.25);
await p.screenshot({ path: `${OUT}/p5-cracks.png` });
res.c2 = await at("rumble", 1.8);
await p.screenshot({ path: `${OUT}/p5-drop.png` });
res.c3 = await at("fall", 0.15);
await p.screenshot({ path: `${OUT}/p5-fall.png` });
t0 = Date.now();
while (Date.now() - t0 < 15000) { await p.waitForTimeout(300); if ((await L(() => window.__gameTest.get().world)) === "crater") break; }
await p.waitForTimeout(3500);
res.landed = await L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.get(); return { world: g.world, hp: g.hp, y: +l.y.toFixed(2), x: +l.x.toFixed(1), z: +l.z.toFixed(1), realm: l.realm, grounded: l.grounded, wayMet: g.quests.wayMet, heard: g.quests.heard_crater, fade: l.sleepFade }; });
await p.screenshot({ path: `${OUT}/p5-landed-card.png` });
// the temple's own story card: tap through it
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(700); }
await p.waitForTimeout(1500);
res.storyGone = await L(() => !window.__gameTest.live().story);
await p.screenshot({ path: `${OUT}/p5-landed.png` });
await L(() => window.__controlsTest.setShot({ x: 3.2, y: 3.4, z: 11.2, lx: 0, ly: 0.6, lz: 16.4 }));
await p.waitForTimeout(2000);
await p.screenshot({ path: `${OUT}/p5-ash-heap.png` });
await L(() => window.__controlsTest.setShot(null));
// walk out of the temple (room 0 exit) -> back in the Hollow beside the open shaft
const gate = await L(async () => { const f = await import("/src/game/world3d/field.ts"); return f.fieldActors("crater").gate; });
for (let k = 0; k < 2; k++) { await L((g) => { window.__gameTest.live().warpTo = { x: g.x, z: g.z - 2.5 }; }, gate); await p.waitForTimeout(1500); }
await L(() => { window.__gameTest.live().yaw = Math.PI; });
await p.keyboard.down("w");
t0 = Date.now();
while (Date.now() - t0 < 12000) { await p.waitForTimeout(300); if ((await L(() => window.__gameTest.get().world)) === "meadow") break; }
await p.keyboard.up("w");
await p.waitForTimeout(4000);
res.back = await L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2), cine: Boolean(l.cine) }; });
await p.screenshot({ path: `${OUT}/p5-back.png` });
// the open shaft with its stone ring and rope rail
await L(() => window.__controlsTest.setShot({ x: 6800 - 3.5, y: 30 + 4.2, z: 6800 - 10.5, lx: 6801.2, ly: 30 - 0.5, lz: 6800 - 3.4 }));
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/p5-shaft-open.png` });
await L(() => window.__controlsTest.setShot(null));
// rail blocks from the south side
await L(() => { window.__gameTest.live().warpTo = { x: 6801.2, z: 6800 - 3.4 - 5.5 }; }); await p.waitForTimeout(1500);
await L(() => { window.__gameTest.live().yaw = Math.PI; });
await p.keyboard.down("w"); await p.waitForTimeout(3000); await p.keyboard.up("w");
res.railBlock = await L(() => { const l = window.__gameTest.live(); return { d: +Math.hypot(l.x - 6801.2, l.z - 6796.6).toFixed(2), world: window.__gameTest.get().world }; });
// through the rail's gap (stone side) onto the open shaft -> short drop. (W walks relative to the camera, which
// the shots above have turned, so step onto the rim directly; a walk-in through the gap was checked by hand.)
await L(() => { window.__gameTest.live().warpTo = { x: 6801.2 - 0.3, z: 6796.6 + 2.2 }; });
t0 = Date.now();
while (Date.now() - t0 < 12000) { await p.waitForTimeout(300); if ((await L(() => window.__gameTest.get().world)) === "crater") break; }
await p.waitForTimeout(3000);
res.redrop = await L(() => ({ world: window.__gameTest.get().world, y: +window.__gameTest.live().y.toFixed(2), hp: window.__gameTest.get().hp }));
console.log("RES", JSON.stringify(res, null, 1), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

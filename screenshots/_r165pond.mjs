// Brief 20 phase 8 QA (b): the far gap opening (old-save path: talk to Garrow holding the Fire Jewel), the field
// side of the far gap, the pond swirl + blue beam from the field, Finn's rumor, swimming into the swirl -> Reed Crypt,
// walking out of the Reed Crypt -> the pond dock. The old wet-mouth arch is gone.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run165"; fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.ONLY || "";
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
const closeTalk = async () => { for (let i = 0; i < 12; i++) { const busy = await L(() => { const no = [...document.querySelectorAll("button")].find((b) => /^\W*No$/.test(b.textContent.trim())); if (no) { no.click(); return true; } return Boolean(window.__gameTest.live().talking); }); if (!busy) return; await p.keyboard.press("f"); await W(450); } };
const H = (x, z) => L(async ([x, z]) => (await import("/src/game/world3d/field.ts")).heightAt(x, z), [x, z]);
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 2, heard_crater: 1 }, metNpcs: [...g.get().metNpcs, "garrow"] }); });
const way = await L(async () => { const s = await import("/src/game/world3d/waystoneShape.ts"); const w = await import("/src/game/world3d/waystone.tsx"); const ps = await import("/src/game/world3d/pondSwirl.tsx"); const f = await import("/src/game/world3d/field.ts"); return { WAY: s.WAY, R: s.WAY_R, F: s.WAY_FLOOR, FAR: w.FAR_GAP, OUT: w.FAR_OUT, SW: ps.SWIRL, DOCK: f.DOCK, POND: f.POND }; });
res.wetMouth = await L(async () => { const v = await import("/src/game/world3d/village.tsx"); return v.noFieldArch("marsh"); });
if (!ONLY || ONLY.includes("gap")) {
  await L((w) => { const o = window.__gameTest.live(); o.realm = "waystone"; o.realmName = "Waystone Hollow"; o.warpTo = { x: w.WAY.x - 2, z: w.WAY.z + 6 }; }, way);
  await W(2500);
  await L((w) => { const o = window.__gameTest.live(); o.realm = "waystone"; o.x = w.WAY.x - 2; o.z = w.WAY.z + 6; o.yaw = Math.PI; }, way);
  await shot({ x: way.WAY.x - 5, y: way.F + 3, z: way.WAY.z + 4.2, lx: way.WAY.x + 0.3, ly: way.F + 2, lz: way.WAY.z + way.R + 1 });
  await W(1500);
  await p.screenshot({ path: `${OUT}/p8-gap-shut.png` });
  await shot(null);
  await L(async () => (await import("/src/game/world3d/waystone.tsx")).startOpen());
  const at = async (tt) => { const s0 = Date.now(); while (Date.now() - s0 < 12000) { const c = await L(() => window.__gameTest.live().cine); if (!c || c.t >= tt) return c; await W(40); } return null; };
  res.o1 = await at(1.5);
  await p.screenshot({ path: `${OUT}/p8-gap-opening.png` });
  res.o2 = await at(2.4);
  await p.screenshot({ path: `${OUT}/p8-gap-open.png` });
  res.o3 = await at(4.6);
  await p.screenshot({ path: `${OUT}/p8-beam.png` });
  await p.waitForFunction(() => !window.__gameTest.live().cine, null, { timeout: 15000 });
  res.flags = await L(() => window.__gameTest.get().quests);
  await L((w) => { const o = window.__gameTest.live(); o.x = w.WAY.x; o.z = w.WAY.z + w.R - 5; o.yaw = Math.PI; }, way);
  await W(1200);
  await p.screenshot({ path: `${OUT}/p8-far-gap.png` });
  // Garrow again
  await L(() => { window.__gameTest.live().pendingTalk = "garrow"; });
  await W(1500);
  res.again = await L(() => window.__gameTest.live().talkLine);
  await closeTalk();
}
await L(() => { const g = window.__gameTest; g.set({ quests: { ...g.get().quests, wayMet: 3, heard_marsh: 1 } }); const o = g.live(); o.talking = false; o.realm = "surface"; o.realmName = ""; });
if (!ONLY || ONLY.includes("field")) {
  await L((w) => { window.__gameTest.live().warpTo = { x: w.OUT.x + w.FAR.nx * 4, z: w.OUT.z + w.FAR.nz * 4 }; }, way);
  await W(3000);
  const hy = await H(way.FAR.x, way.FAR.z);
  await shot({ x: way.FAR.x + way.FAR.nx * 10 + 3, y: hy + 3.5, z: way.FAR.z + way.FAR.nz * 10, lx: way.FAR.x, ly: hy + 2.2, lz: way.FAR.z });
  await W(1800);
  await p.screenshot({ path: `${OUT}/p8-field-side.png` });
  await shot(null);
}
if (!ONLY || ONLY.includes("pond")) {
  // the beam from up the hill, then the swirl close up
  await L((w) => { window.__gameTest.live().warpTo = { x: w.SW.x + 4, z: w.SW.z + 30 }; }, way);
  await W(3500);
  const hy = await H(way.SW.x + 4, way.SW.z + 30);
  await shot({ x: way.SW.x + 6, y: hy + 4, z: way.SW.z + 38, lx: way.SW.x, ly: hy + 6, lz: way.SW.z });
  await W(1800);
  await p.screenshot({ path: `${OUT}/p8-beam-pond.png` });
  await L((w) => { window.__gameTest.live().warpTo = { x: w.DOCK.x + 2, z: w.DOCK.z }; }, way);
  await W(3000);
  const wy = await H(way.SW.x, way.SW.z);
  await shot({ x: way.SW.x + 3.5, y: 9.2, z: way.SW.z + 6, lx: way.SW.x, ly: 4.4, lz: way.SW.z });
  await W(1800);
  await p.screenshot({ path: `${OUT}/p8-swirl.png` });
  await shot(null);
  // Finn
  await L(() => { window.__gameTest.live().pendingTalk = "finn"; });
  await W(1500);
  res.finn = [await L(() => window.__gameTest.live().talkLine)];
  for (let i = 0; i < 4; i++) { await p.keyboard.press("Space"); await W(900); res.finn.push(await L(() => window.__gameTest.live().talkLine)); }
  await p.screenshot({ path: `${OUT}/p8-finn.png` });
  await closeTalk();
  // swim into the swirl
  await L((w) => { const o = window.__gameTest.live(); o.x = w.SW.x + 3.2; o.z = w.SW.z; o.yaw = Math.atan2(3.2, 0); }, way);
  await W(1500);
  res.swimStart = await L(() => ({ swim: window.__gameTest.live().swim, y: window.__gameTest.live().y }));
  await p.keyboard.down("w");
  let t0 = Date.now();
  while (Date.now() - t0 < 12000) { await W(100); if (await L(() => Boolean(window.__gameTest.live().swirl))) break; }
  await p.keyboard.up("w");
  await W(700);
  await shot({ x: way.SW.x + 3, y: 8.6, z: way.SW.z + 4, lx: way.SW.x, ly: 4.4, lz: way.SW.z });
  await W(250);
  await p.screenshot({ path: `${OUT}/p8-swirl-spin.png` });
  res.spin = await L(() => ({ ...window.__gameTest.live().swirl }));
  await shot(null);
  await p.waitForFunction(() => window.__gameTest.get().world === "marsh", null, { timeout: 30000 });
  await W(4000);
  for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
  await W(1500);
  res.marsh = await L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: +l.x.toFixed(1), z: +l.z.toFixed(1), banner: l.banner }; });
  await p.screenshot({ path: `${OUT}/p8-reed-crypt.png` });
  // walk back out of room 0 (not sealed yet in phase 8) -> the dock
  const gate = await L(() => window.__gameTest.live().dungeonExitAt ?? null);
  await L(() => { const o = window.__gameTest.live(); o.warpTo = { x: 0, z: 15.4 }; });
  await W(1500);
  await L(() => { window.__gameTest.live().yaw = Math.PI; });
  await p.keyboard.down("w");
  t0 = Date.now();
  while (Date.now() - t0 < 10000) { await W(200); if ((await L(() => window.__gameTest.get().world)) === "meadow") break; }
  await p.keyboard.up("w");
  await W(4000);
  res.out = await L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2), swim: l.swim }; });
  res.gate = gate;
  await p.screenshot({ path: `${OUT}/p8-dock.png` });
  // where the old wet-mouth arch stood: just the bank now
  const oy = await H(-84, -176);
  await shot({ x: -96, y: oy + 4, z: -168, lx: -84, ly: oy + 1.5, lz: -177 });
  await W(1500);
  await p.screenshot({ path: `${OUT}/p8-no-wet-mouth.png` });
  await shot(null);
}
console.log("RES", JSON.stringify(res, null, 1), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

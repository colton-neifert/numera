// Run 177 BRINECOIL rebuild: iteration shots (forced states + gameplay camera).
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run177/iter";
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || "http://127.0.0.1:8080/";
const VW = +(process.env.VW || 960), VH = +(process.env.VH || 600);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: VW, height: VH } });
p.setDefaultTimeout(180000);
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
await p.goto(URL + (URL.includes("?") ? "&" : "?") + "gfx=" + (process.env.GFX || "low"), { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 120000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(1200);
const L = (f, a) => p.evaluate(f, a);
const W = (ms) => p.waitForTimeout(ms);
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
await L(() => {
  const g = window.__gameTest;
  g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true, sapphire: false }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, hook: 1, brinecoil: 0 } });
  g.enter("marsh");
});
await W(4500);
for (let i = 0; i < 10 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(400); }
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.opened.add("foes"); rt.opened.add("sluice"); });
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 0, z: -636 }; }); await W(2200); }
const LAKE = await L(() => window.__brinecoil.LAKE);
const PL = await L(() => window.__brinecoil.PLATFORMS);
const want = (n) => !ONLY.length || ONLY.includes(n);
const hero = (x, z, yaw) => L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.y = 0.06; if (yaw != null) l.yaw = yaw; }, [x, z, yaw]);
const force = (st, t, extra) => L(([st, t, extra]) => { const b = window.__brinecoil.brain; Object.assign(b, { st, t, up: 1, hp: 6 }, extra || {}); }, [st, t, extra]);
// wake: put hero on north platform -> rise
await hero(PL[1].x, PL[1].z, 0);
for (let i = 0; i < 60 && (await L(() => window.__brinecoil.brain.st)) !== "idle"; i++) await W(200);
const res = { st: await L(() => window.__brinecoil.brain.st) };
const snap = async (name) => { await p.screenshot({ path: `${OUT}/${name}.png` }); };
// gameplay cam behind hero on north platform, facing serpent at home
if (want("play")) {
  await shot(null); await hero(PL[1].x, PL[1].z + 1.5, 0); await force("idle", 0, { dur: 99 });
  await W(2500); await snap("play");
}
if (want("concept")) {
  // concept-like framing: low behind hero on middle platform looking at serpent
  await hero(PL[0].x, PL[0].z + 1, 0); await force("idle", 0, { dur: 99, x: LAKE.x, z: LAKE.z - 9.5, yaw: 0 });
  await shot({ x: LAKE.x + 0.5, y: 2.4, z: LAKE.z + 9, lx: LAKE.x, ly: 5.5, lz: LAKE.z - 8 }); await W(1500); await snap("concept-frame");
}
if (want("side")) {
  await force("idle", 0, { dur: 99, x: LAKE.x, z: LAKE.z - 9.5, yaw: 0 });
  await shot({ x: LAKE.x + 8.5, y: 4.5, z: LAKE.z - 13.5, lx: LAKE.x, ly: 5, lz: LAKE.z - 9.5 }); await W(1200); await snap("side");
}
if (want("head")) {
  await force("idle", 0, { dur: 99, x: LAKE.x, z: LAKE.z - 9.5, yaw: 0 });
  await shot({ x: LAKE.x + 2.5, y: 7.5, z: LAKE.z - 1.5, lx: LAKE.x, ly: 7, lz: LAKE.z - 7.5 }); await W(1200); await snap("head");
}
if (want("roar")) {
  await shot(null); await hero(PL[0].x, PL[0].z + 1, Math.PI * 0); await force("roar", 0.6, { dur: 99, x: LAKE.x, z: LAKE.z - 9.5, popped: 0 });
  await W(1500); await snap("roar-play");
}
if (want("coil")) {
  await shot(null); await hero(PL[2].x, PL[2].z, null); await force("coil", 0.4, { coilPlat: 2, coilHit: true });
  await W(1400); await snap("coil-play");
  await shot({ x: PL[2].x + 7, y: 6, z: PL[2].z + 8, lx: PL[2].x, ly: 1, lz: PL[2].z }); await W(800); await snap("coil-wide");
}
if (want("sweep")) {
  await shot(null); await hero(PL[2].x, PL[2].z, null); await force("sweep", 0.5, { sweepRow: 0, sweepHit: true });
  await W(900); await snap("sweep-play");
}
if (want("lure")) {
  await shot(null); await hero(PL[3].x, PL[3].z + 3.5, null); await force("lureTell", 0.4, { lurePlat: 3, hp: 3 });
  await W(900); await snap("lure-play");
}
if (want("top")) {
  await force("idle", 0, { dur: 99, x: LAKE.x, z: LAKE.z - 9.5, yaw: 0 });
  await shot({ x: LAKE.x, y: 60, z: LAKE.z + 10, lx: LAKE.x, ly: 0, lz: LAKE.z }); await W(1200); await snap("top");
}
await shot(null);
res.errs = errs.slice(0, 8);
console.log("RES", JSON.stringify(res));
await b.close();

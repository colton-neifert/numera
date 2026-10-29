// Run 162 / Brief 20 phase 4: Waystone Hollow + Garrow (static). Real input: walk (W) into the dark gap in the road
// cliff west of the south road gate -> realm "waystone"; shots of the gap, the clearing, the Waystone and Garrow;
// talk to Garrow (F) and read his first lines; then hold a jewel and see its ring lit; walk back out (S) to the field.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run162"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "after";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const res = {};
await L(() => window.__gameTest.set({ hasSword: true, hasShield: true, quests: { leftTown: 1 } }));
const gap = TAG === "before"
  ? { x: -38.7, z: 31.3, nx: -0.22, nz: -0.97, out: { x: -39.5, z: 28 } }
  : await L(async () => { const w = await import("/src/game/world3d/waystone.tsx"); return { ...w.GAP, out: w.GAP_OUT }; });
res.gap = gap;
for (let k = 0; k < 2; k++) { await L((g) => { window.__gameTest.live().warpTo = { x: g.x + g.nx * 6, z: g.z + g.nz * 6 }; }, gap); await p.waitForTimeout(2500); }
await p.waitForTimeout(3000);
const y0 = await L(() => window.__gameTest.live().y);
await L(([g, y]) => window.__controlsTest.setShot({ x: g.x + g.nx * 13 + g.nz * 3, y: y + 3.2, z: g.z + g.nz * 13 - g.nx * 3, lx: g.x, ly: y + 2.2, lz: g.z }), [gap, y0]);
await p.waitForTimeout(3500);
await p.screenshot({ path: `${OUT}/p4-${TAG}-gap.png` });
await L(() => window.__controlsTest.setShot(null));
if (TAG === "before") { console.log("RES", JSON.stringify(res)); await b.close(); process.exit(0); }
// walk in: face the cliff (forward = (-sin yaw, -cos yaw)), hold W
await L((g) => { window.__gameTest.live().yaw = Math.atan2(g.nx, g.nz); }, gap);
await p.keyboard.down("w");
let t0 = Date.now();
while (Date.now() - t0 < 15000) { await p.waitForTimeout(400); if (await L(() => window.__gameTest.live().realm) === "waystone") break; }
await p.keyboard.up("w");
await p.waitForTimeout(3500);
res.realmIn = await L(() => window.__gameTest.live().realm);
await p.screenshot({ path: `${OUT}/p4-${TAG}-arrive.png` });
const W = await L(async () => await import("/src/game/world3d/waystoneShape.ts"));
// wide shot of the clearing from behind the spawn, high
await L(() => window.__controlsTest.setShot({ x: 6800, y: 30 + 9, z: 6800 - 14.2, lx: 6800, ly: 30 + 2.5, lz: 6800 + 4 }));
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p4-${TAG}-hollow-wide.png` });
// Garrow close-up by his fire
await L(() => window.__controlsTest.setShot({ x: 6800 + 2.2, y: 30 + 2.0, z: 6800 - 7.6, lx: 6800 + 5.0, ly: 30 + 1.3, lz: 6800 - 3.4 }));
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p4-${TAG}-garrow.png` });
await L(() => window.__controlsTest.setShot(null));
// walk up to Garrow and talk (F)
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 6800 + 4.2, z: 6800 - 5.2 }; }); await p.waitForTimeout(2000); }
await L(() => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(5.0 - 4.2), -(-3.30 + 5.2)); });
await p.waitForTimeout(800);
res.nearNpc = await L(() => window.__gameTest.live().nearNpc);
await p.keyboard.press("f");
await p.waitForTimeout(1800);
res.talking = await L(() => Boolean(window.__gameTest.live().talking));
await p.screenshot({ path: `${OUT}/p4-${TAG}-talk.png` });
const lines = [];
for (let i = 0; i < 24; i++) {
  if (!(await L(() => window.__gameTest.live().talking))) break;
  const t = await L(() => window.__gameTest.live().talkLine || (window.__gameTest.get().doorQuiz ? "[quiz]" : ""));
  if (t && lines[lines.length - 1] !== t.slice(0, 120)) lines.push(t.slice(0, 120));
  await p.keyboard.press("f");
  await p.waitForTimeout(900);
  if (lines.length && /Bring the Fire Jewel back here/.test(lines[lines.length - 1]) && !(await L(() => window.__gameTest.live().talkLine))) break;
}
res.lines = lines;
// the existing "Talk again?" prompt: pick No (S) then F
for (let i = 0; i < 4 && (await L(() => window.__gameTest.live().talking)); i++) { await p.keyboard.press("s"); await p.waitForTimeout(300); await p.keyboard.press("f"); await p.waitForTimeout(900); }
await p.waitForTimeout(1500);
res.afterTalk = await L(() => ({ talking: window.__gameTest.live().talking, met: window.__gameTest.get().metNpcs?.includes("garrow"), wayMet: window.__gameTest.get().quests?.wayMet, heard: window.__gameTest.get().quests?.heard_crater }));
// rings: hold the Fire Jewel, look at the stone
await L(() => window.__gameTest.set({ gems: { ruby: true, sapphire: false, emerald: false } }));
await L(() => window.__controlsTest.setShot({ x: 6800 + 0.6, y: 30 + 3.4, z: 6800 - 1.6, lx: 6800, ly: 30 + 3.2, lz: 6800 + 4.2 }));
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p4-${TAG}-ring-lit.png` });
await L(() => window.__controlsTest.setShot(null));
await L(() => window.__gameTest.set({ gems: { ruby: false, sapphire: false, emerald: false } }));
// walk out through the gap (face -z = yaw 0, hold W)
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 6800, z: 6800 - 12 }; }); await p.waitForTimeout(2000); }
await L(() => { window.__gameTest.live().yaw = 0; });
await p.keyboard.down("w");
t0 = Date.now();
while (Date.now() - t0 < 15000) { await p.waitForTimeout(400); if (await L(() => window.__gameTest.live().realm) === "surface") break; }
await p.keyboard.up("w");
await p.waitForTimeout(2500);
res.realmOut = await L(() => { const l = window.__gameTest.live(); return [l.realm, +l.x.toFixed(1), +l.z.toFixed(1)]; });
res.quests = await L(() => window.__gameTest.get().quests);
// walking out keeps walking: a few metres out from the gap, not stuck at its lip
res.outDist = await L((g) => { const l = window.__gameTest.live(); return +((l.x - g.x) * g.nx + (l.z - g.z) * g.nz).toFixed(2); }, gap);
// resume: a save written inside the Hollow comes back in the Hollow (realm restored), not on an empty plain
res.resume = await L(async () => {
  const s = await import("/src/game/saves.ts");
  const l = window.__gameTest.live();
  l.place = { world: "meadow", x: 6801, z: 6795, house: null, v: 2 };
  s.enterSavedPlace();
  await new Promise((r) => setTimeout(r, 2500));
  return [l.realm, l.realmName, +l.x.toFixed(1), +l.z.toFixed(1)];
});
await p.screenshot({ path: `${OUT}/p4-${TAG}-resume.png` });
console.log("RES", JSON.stringify(res, null, 1), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

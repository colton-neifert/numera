// Run 162 / Brief 20 phase 3: sword + shield to leave Oakstead. Real input (hold W) at the east edge of town:
// (1) no kit -> turned back with Ash's line; (2) sword only -> turned back; (3) sword + shield -> walks out;
// (4) old save (holds a jewel, no shield) -> walks out; (5) Ash's hall after the spin lesson gives the shield.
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
await p.waitForTimeout(3000);
const L = (f, a) => p.evaluate(f, a);
const res = {};
async function walkOut(name, patch) {
  await L((pt) => window.__gameTest.set(pt), patch);
  for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 93, z: -108 }; }); await p.waitForTimeout(2500); }
  await p.waitForTimeout(2500);
  await L(() => { const l = window.__gameTest.live(); l.yaw = -Math.PI / 2; l.hint = ""; });
  await p.keyboard.down("w");
  let maxD = 0, hint = "", shot = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 9000) {
    await p.waitForTimeout(250);
    const s = await L(() => { const l = window.__gameTest.live(); return { d: Math.hypot(l.x, l.z + 108), hint: l.hint || "", back: Boolean(l.townBack) }; });
    maxD = Math.max(maxD, s.d);
    if (s.hint) hint = s.hint;
    if (s.back && !shot) { shot = true; await p.keyboard.up("w"); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/p3-${TAG}-${name}.png` }); await p.keyboard.down("w"); }
  }
  await p.keyboard.up("w");
  await p.waitForTimeout(400);
  const end = await L(() => { const l = window.__gameTest.live(); return Math.hypot(l.x, l.z + 108); });
  if (!shot) await p.screenshot({ path: `${OUT}/p3-${TAG}-${name}.png` });
  res[name] = { maxD: +maxD.toFixed(1), end: +end.toFixed(1), out: end > 100, hint };
}
await walkOut("no-kit", { hasSword: false, hasShield: false, quests: {} });
if (process.env.URL) { console.log("RES", JSON.stringify(res)); await b.close(); process.exit(0); }
await walkOut("sword-only", { hasSword: true, hasShield: false, quests: {} });
await walkOut("sword-shield", { hasSword: true, hasShield: true, quests: {} });
res.leftTownSet = await L(() => window.__gameTest.get().worlds && (JSON.parse(localStorage.getItem("numera-game") || "{}")?.state?.quests?.leftTown ?? "n/a"));
await walkOut("old-save-jewel", { hasSword: true, hasShield: false, quests: {}, gems: { emerald: true, ruby: false, sapphire: false } });
// (5) Ash's hall: the sword lesson is done (ash 2) and no shield yet -> Ash hands it over.
await L(() => window.__gameTest.set({ hasSword: true, hasShield: false, quests: { ash: 2 }, gems: { emerald: false, ruby: false, sapphire: false } }));
const ash = await L(async () => { const h = await import("/src/game/world3d/house.tsx"); const a = h.HOUSES.find((x) => x.id === "ash"); return { x: a.x, z: a.z }; });
for (let k = 0; k < 2; k++) { await L((a) => { window.__gameTest.live().warpTo = { x: a.x, z: a.z + 6 }; }, ash); await p.waitForTimeout(2500); }
await L(() => { window.__gameTest.live().house = "ash"; });
await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/p3-${TAG}-ash-shield.png` });
await p.waitForTimeout(1500);
res.ashShield = await L(() => ({ hasShield: window.__gameTest.live().hasShield, hint: window.__gameTest.live().hint }));
console.log("RES", JSON.stringify(res, null, 1), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

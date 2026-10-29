// Run 162 / Brief 20 phase 2: temple order QA. Fresh save, then "Fire cleared", then "Fire+Water cleared".
// Shots of the three jewel entrances (Fire red arch, Water blue arch, Sun Hollow mouth) at each step, and (dev only)
// the game's own worldUnlocked + a real walk into the open Fire arch. URL env (default dev), OUT, TAG.
import { chromium } from "playwright";
import fs from "fs";
const URL = process.env.URL || "http://127.0.0.1:8080/";
const OUT = process.env.OUT || "screenshots/run162"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "after";
const DEV = !process.env.URL;
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto(URL + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const SPOTS = { fire: [172, -104, 172, -92], water: [-84, -176, -84, -164], sun: [22.6, 9.4, 22.6, -3] };
async function shot(name, [gx, gz, cx, cz]) {
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [cx, cz]); await p.waitForTimeout(2500); }
  await p.waitForTimeout(5000);
  const y = await L(() => window.__gameTest.live().y);
  await L(([gx, gz, cx, cz, y]) => window.__controlsTest.setShot({ x: cx, y: y + 4.5, z: cz, lx: gx, ly: y + 1.5, lz: gz }), [gx, gz, cx, cz, y]);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${OUT}/p2-${TAG}-${name}.png` });
  await L(() => window.__controlsTest.setShot(null)).catch(() => {});
}
const res = {};
const steps = [["fresh", []], ["fire-done", ["crater"]], ["fire-water-done", ["crater", "marsh"]]];
for (const [step, cleared] of steps) {
  await L((c) => window.__gameTest.set({ worldsCleared: c }), cleared);
  await p.waitForTimeout(800);
  if (DEV) {
    // (the app's own module instance can differ from a fresh import after HMR, so read the pure helper with the app's state)
    res[step] = await L(async () => {
      const o = await import("/src/game/order.ts");
      const st = window.__gameTest.get();
      return Object.fromEntries(o.JEWEL_ORDER.map((w) => [w, o.jewelOpen(w, st.worlds, {})]));
    });
  }
  for (const [n, spot] of Object.entries(SPOTS)) await shot(`${step}-${n}`, spot);
}
if (DEV) {
  // Real input: fresh save, stand in front of the red Fire arch and hold W: it should load the Cinder Pit.
  await L(() => window.__gameTest.set({ worldsCleared: [] }));
  for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 172, z: -98 }; }); await p.waitForTimeout(2500); }
  await p.waitForTimeout(4000);
  await L(() => { const l = window.__gameTest.live(); l.yaw = Math.PI; });
  await p.waitForTimeout(500);
  await p.keyboard.down("w");
  const t0 = Date.now(); let w = null;
  while (Date.now() - t0 < 25000) { await p.waitForTimeout(500); w = await L(() => window.__gameTest.get().world); if (w === "crater") break; }
  await p.keyboard.up("w");
  res.walkIntoFire = w;
  await p.waitForTimeout(6000);
  await p.screenshot({ path: `${OUT}/p2-${TAG}-inside-fire.png` });
}
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();

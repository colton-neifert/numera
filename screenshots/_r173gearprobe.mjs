// Run 173: after putting an outfit on (dev server), list the gear meshes under each hero joint and whether they (and
// every parent) are visible. Repeats N times (outfit off, on) to catch the "gear never mounted" case.
import { chromium } from "playwright";
import fs from "fs";
const IDS = (process.env.IDS || "skull,snow,iron").split(",");
const N = +(process.env.N || 3);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 720 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); });
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 120000 });
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 120000 });
await p.waitForTimeout(2500);
const probe = () => p.evaluate(() => {
  const out = {};
  for (const n of ["heroHead", "heroChest"]) {
    const root = window.__scene.getObjectByName(n); let all = 0, vis = 0;
    root?.traverse((o) => { if (!o.isMesh) return; all++; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) { v = false; break; } if (v) vis++; });
    out[n] = `${vis}/${all}`;
  }
  return out;
});
for (const id of IDS) for (let k = 0; k < N; k++) {
  await p.evaluate(() => window.__gameTest.set({ heroOutfit: "", wearSuit: "" })); await p.waitForTimeout(1500);
  const a = await probe();
  await p.evaluate((id) => window.__gameTest.set({ heroOutfit: id, wearSuit: "" }), id);
  await p.waitForTimeout(+(process.env.WAIT || 3500));
  const c = await probe();
  const det = process.env.DET ? await p.evaluate(`(${fs.readFileSync("/tmp/probe2.js","utf8")})()`) : null;
  console.log(id, k, "off", JSON.stringify(a), "on", JSON.stringify(c), det ? JSON.stringify(det) : "");
}
console.log("errors", errs.length, errs.slice(0, 6).join("\n"));
await b.close();

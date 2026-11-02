// Run 173: is the Skull Mask gear really on the hero (live or local)? URL env. Prints visible mesh counts per hero joint.
import { chromium } from "playwright";
const URL = process.env.URL || "https://numera.hppth.com/";
const IDS = (process.env.IDS || "skull,jungle,skull").split(",");
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 720 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errs.push(m.type() + ": " + m.text().slice(0, 300)); });
await p.goto(URL + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 120000 });
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 120000 });
await p.waitForTimeout(3000);
const count = () => p.evaluate(() => {
  const out = {};
  for (const n of ["heroHead", "heroChest", "heroLegL", "heroArmL"]) { let k = 0; window.__scene.getObjectByName(n)?.traverse((o) => { if (o.isMesh) k++; }); out[n] = k; }
  out.outfit = window.__gameTest.get().heroOutfit; out.suit = window.__gameTest.get().wearSuit;
  return out;
});
console.log("base", JSON.stringify(await count()));
for (const id of IDS) {
  await p.evaluate((id) => window.__gameTest.set({ heroOutfit: id, wearSuit: "" }), id);
  for (const t of [1000, 4000, 8000]) { await p.waitForTimeout(t === 1000 ? 1000 : t - (t === 4000 ? 1000 : 4000)); console.log(id, t, JSON.stringify(await count())); }
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}-${id}.png` });
}
console.log("errors", errs.length, errs.slice(0, 8).join("\n"));
await b.close();

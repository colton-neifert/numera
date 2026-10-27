// Run 158: nearest drawn trunks around given foe spots, and the clearest spot within 8 m. node screenshots/_r158trees.mjs
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 60000 });
await page.waitForTimeout(6000);
const R = await page.evaluate(async () => {
  const f = await import("/src/game/world3d/field.ts");
  const all = [...window.__treeSolids.values()].flat();
  // also any big scene meshes with "trunk"-like cylinders
  const spots = { e4: [33, 25.2], e5: [33, 14.8], e9: [42, 20] };
  const out = { n: all.length, VX: f.VX, VZ: f.VZ };
  const clear = (x, z) => Math.min(...all.map((t) => Math.hypot(t.x - x, t.z - z) - t.r));
  for (const [k, [x, z]] of Object.entries(spots)) {
    const near = all.map((t) => ({ ...t, d: +(Math.hypot(t.x - x, t.z - z) - t.r).toFixed(2) })).sort((a, b) => a.d - b.d).slice(0, 4);
    let best = null;
    for (let dx = -8; dx <= 8; dx += 0.5) for (let dz = -8; dz <= 8; dz += 0.5) {
      const c = clear(x + dx, z + dz); const pen = Math.hypot(dx, dz) * 0.15;
      if (c > 3.5 && (!best || Math.hypot(dx, dz) < best.m)) best = { x: x + dx, z: z + dz, c: +c.toFixed(2), m: Math.hypot(dx, dz) };
    }
    out[k] = { near, best, clearHere: +clear(x, z).toFixed(2) };
  }
  return out;
});
console.log(JSON.stringify(R, null, 1));
await browser.close();

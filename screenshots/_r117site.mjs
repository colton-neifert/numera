// Run 117: is the east field site free? Movers (colliders), tree solids, path/water, height range within r of candidates.
import { boot } from "./_r26lib.mjs";
const C = JSON.parse(process.env.C || "[[150,85],[140,40],[170,110],[100,110]]");
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
const out = await L(async (C) => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const imp = (f) => import(ent.filter((n) => n.includes("/src/game/world3d/" + f)).pop() || "/src/game/world3d/" + f);
  const F = await imp("field.ts"), W = await imp("lush/waterRuns.ts");
  return C.map(([cx, cz]) => { let hmin = 1e9, hmax = -1e9, path = 0, water = 0; const trees = [];
    for (const [k, arr] of window.__treeSolids) for (const t of arr) if (Math.hypot(t.x - cx, t.z - cz) < 16) trees.push(k);
    for (let a = 0; a < 24; a++) for (const r of [0, 5, 10, 15]) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const h = F.heightAt(x, z); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); path = Math.max(path, F.pathU(x, z)); water = Math.max(water, W.waterU ? W.waterU(x, z) : 0); }
    return { c: [cx, cz], h: [+hmin.toFixed(1), +hmax.toFixed(1)], path: +path.toFixed(2), water: +water.toFixed(2), trees: trees.length, kinds: [...new Set(trees)] }; }); }, C);
console.log(JSON.stringify(out));
await browser.close();

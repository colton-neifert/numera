// Run 118: pick spots on the north-west hill and north field: highest free ground (NW lookout) and a flat path-free
// spot near the north road (hollow oak). Free = no path, water, tree solids within 6 m, and 12 m inside the ring.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
await page.evaluate((c) => { window.__C = c; }, process.env.C || "[]");
const out = await L(async () => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const imp = (f) => import(ent.filter((n) => n.includes("/src/game/world3d/" + f)).pop() || "/src/game/world3d/" + f);
  const F = await imp("field.ts"), W = await imp("lush/waterRuns.ts"), R = await imp("ridgeData.ts");
  const trees = []; for (const arr of window.__treeSolids.values()) for (const t of arr) trees.push(t);
  const inner = (x, z) => { const a = Math.atan2(z - R.RIDGE_C.z, x - R.RIDGE_C.x); return R.ellipseR(a, R.RIDGE_RX, R.RIDGE_RZ) - R.RIDGE_THICK - Math.hypot(x - R.RIDGE_C.x, z - R.RIDGE_C.z); };
  const free = (x, z) => inner(x, z) > 14 && F.pathU(x, z) < 0.01 && W.waterU(x, z, 3) === 0 && trees.every((t) => Math.hypot(t.x - x, t.z - z) > 6) && Math.hypot(x, z - 96) > 50;
  const best = (x0, x1, z0, z1, score) => { const c = []; for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) if (free(x, z)) c.push([x, z, +score(x, z).toFixed(2), +F.heightAt(x, z).toFixed(1)]); return c.sort((a, b) => b[2] - a[2]).slice(0, 5); };
  const slope = (x, z) => Math.max(...[[2, 0], [0, 2], [-2, 0], [0, -2]].map(([dx, dz]) => Math.abs(F.heightAt(x + dx, z + dz) - F.heightAt(x, z))));
  return { nwTop: best(-120, -30, 100, 175, (x, z) => F.heightAt(x, z) - slope(x, z) * 2),
    northFlat: best(30, 100, 105, 165, (x, z) => -slope(x, z) * 10 - Math.hypot(x - 60, z - 130) * 0.05),
    n: trees.length, check: (JSON.parse(window.__C || "[]")).map(([x, z]) => [x, z, free(x, z), +inner(x, z).toFixed(0), +F.pathU(x, z).toFixed(2), +F.heightAt(x, z).toFixed(1), +slope(x, z).toFixed(2), trees.filter((t) => Math.hypot(t.x - x, t.z - z) < 8).map((t) => [Math.round(t.x), Math.round(t.z)])]) };
});
console.log(JSON.stringify(out));
await browser.close();

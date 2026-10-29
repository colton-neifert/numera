// Run 162 / Brief 20 phase 3: Oakstead exits survey. Lists key spots' distance from the town centre and every arc of
// walkable ground where a ring of radius R around Oakstead is crossed (roads, grass gaps, river banks).
import { chromium } from "playwright";
const R = Number(process.env.R || 76);
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage();
p.setDefaultTimeout(180000);
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
const out = await p.evaluate(async (R) => {
  const f = await import("/src/game/world3d/field.ts");
  const h = await import("/src/game/world3d/house.tsx");
  const d = await import("/src/game/dialogue.ts");
  const c = (x, z) => Math.round(Math.hypot(x - f.VX, z - f.VZ));
  const spots = {
    treeHome: c(f.TREE_HOME.x, f.TREE_HOME.z),
    swordCamp: (() => { const s = f.vPull(18.6, -26.4); return c(s.x, s.z); })(),
    caveMouth: c(h.CAVE_MOUTH.x, h.CAVE_MOUTH.z),
    pond: c(f.POND.x, f.POND.z),
  };
  const houses = h.HOUSES.filter((x) => x.world === "meadow").map((x) => [x.id, c(x.x, x.z)]).sort((a, b) => b[1] - a[1]);
  const npcs = (d.NPCS ?? d.npcs ?? []).filter?.((n) => n.world === "meadow").map((n) => [n.id, c(n.x, n.z)]).sort((a, b) => b[1] - a[1]).filter((n) => n[1] > 55 && n[1] < 140);
  const arcs = []; let cur = null;
  for (let i = 0; i <= 720; i++) {
    const a = (i / 720) * Math.PI * 2;
    const x = f.VX + Math.cos(a) * R, z = f.VZ + Math.sin(a) * R;
    const y0 = f.heightAt(x, z), y1 = f.heightAt(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5);
    const walk = Math.abs(y1 - y0) < 1.2 && y0 > -2;
    if (walk && !cur) cur = { a0: a, x, z, y: y0 };
    if ((!walk || i === 720) && cur) { arcs.push({ from: +(cur.a0 * 57.3).toFixed(0), to: +(a * 57.3).toFixed(0), at: [Math.round(cur.x), Math.round(cur.z)] }); cur = null; }
  }
  return { R, spots, houses, npcs, arcs };
}, R);
console.log(JSON.stringify(out, null, 1));
await b.close();

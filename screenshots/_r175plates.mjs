// Run 175 BIG_BLOCKS: which plates sit close enough to a wall that a bigger block's lead test could stop short.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage(); await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(4000);
const r = await p.evaluate(async () => {
  const D = await import("/src/game/world3d/dungeon.tsx"), Z = await import("/src/game/world3d/puzzles.ts");
  const out = [];
  for (const [w, spec] of Object.entries(Z.PUZZLES)) {
    for (const pl of [...(spec.plates ?? []), ...(spec.blocks ?? []).map((q) => ({ ...q, id: "B:" + q.id }))]) {
      const dist = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ux, uz]) => {
        for (let s = 0; s <= 2; s += 0.02) { const x = pl.x + ux * s, z = pl.z + uz * s; const c = D.clampDungeon(x, z, w); if (Math.abs(c.x - x) + Math.abs(c.z - z) > 1e-4) return +s.toFixed(2); }
        return 9;
      });
      out.push({ w, id: pl.id, min: Math.min(...dist), dist });
    }
  }
  return out;
});
for (const x of r) if (x.min < 2.1 && x.w !== "meadow") console.log(JSON.stringify(x));
console.log("plates", r.length);
await b.close();

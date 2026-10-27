// Run 158: where the two home swings sit relative to houses. node screenshots/_r158sw.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage();
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
const r = await p.evaluate(async () => {
  const f = await import("/src/game/world3d/field.ts");
  const v = await import("/src/game/world3d/house.tsx");
  const T = f.TREE_TRUNK;
  const pts = { oak: { x: T.x + 3.4, z: T.z + 2.6 }, empty: { x: T.x + 4.8, z: T.z - 7.6 } };
  const out = [JSON.stringify({ T, home: f.TREE_HOME, ...pts })];
  for (const [k, s] of Object.entries(pts)) for (const h of v.HOUSES) { const sz = v.houseSize(h); const dx = Math.max(0, Math.abs(s.x - h.x) - sz.w / 2), dz = Math.max(0, Math.abs(s.z - h.z) - sz.d / 2); const d = Math.hypot(dx, dz); if (d < 6 && h.world === "meadow") out.push(`${k}: ${h.id} c(${h.x.toFixed(1)},${h.z.toFixed(1)}) ${sz.w}x${sz.d} gap ${d.toFixed(2)}`); }
  return out.join("\n");
});
console.log(r);
await b.close();

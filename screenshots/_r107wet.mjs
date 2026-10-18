// Run 107: trees and rocks standing in water (meadow). Lists solid tree trunks whose centre or a point 0.6 m out is wet.
import { boot } from "./_r26lib.mjs";
import { appModule } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const { browser, page, L } = await boot("high", { width: 640, height: 400 });
await page.waitForTimeout(8000);
const r = await L(async (u) => {
  const F = await import(u);
  const wet = (x, z) => !F.onStreamBridge(x, z) && (F.moatRing(x, z) > 0.42 || F.standingInWater(x, z));
  const near = (x, z, d) => wet(x, z) || [0, 1, 2, 3].some((k) => wet(x + Math.cos(k * 1.57) * d, z + Math.sin(k * 1.57) * d));
  const out = {};
  for (const [k, list] of F.treeSolids) out[k] = { n: list.length, wet: list.filter((t) => near(t.x, t.z, 0.6)).map((t) => [+t.x.toFixed(1), +t.z.toFixed(1)]) };
  return out;
}, await appModule(L, "/src/game/world3d/field.ts"));
for (const k in r) console.log(k, r[k].n, "wet", r[k].wet.length, JSON.stringify(r[k].wet.slice(0, 12)));
fs.writeFileSync(`screenshots/run107/${TAG}-trees-wet.json`, JSON.stringify(r, null, 1));
await browser.close();

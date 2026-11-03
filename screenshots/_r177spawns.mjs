// Run 177 COMPENDIUM: spawn-spot check. Warp the hero onto each candidate spot; flag water (swim) and solids (pushed off).
import { boot } from "./_r23lib.mjs";
import fs from "fs";
const pts = JSON.parse(process.argv[2]);
const { browser, page, L } = await boot("low", { width: 320, height: 240 });
await L(() => { const l = window.__gameTest.live(); l.god = true; });
await page.waitForTimeout(3000);
const out = [];
for (const [id, x, z] of pts) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; }, [x, z]);
  await page.waitForTimeout(2500);
  const r = await L(([x, z]) => { const l = window.__gameTest.live(); return { swim: Boolean(l.swim), drift: +Math.hypot(l.x - x, l.z - z).toFixed(2), y: +l.y.toFixed(2), area: l.area, house: l.house, dungeon: Boolean(l.dungeon) }; }, [x, z]);
  out.push({ id, x, z, ...r, ok: !r.swim && r.drift < 0.6 && !r.house && !r.dungeon });
  console.log(JSON.stringify(out[out.length - 1]));
}
fs.writeFileSync("screenshots/run177/enemies/spawns-check.json", JSON.stringify(out, null, 1));
await browser.close();

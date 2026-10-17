import { boot } from "../run55/_lib.mjs";
// Listen-check by logs: ambient layer targets (window.__amb) and one-shot sounds (window.__ambShots) per spot.
const { browser, page, errors, L } = await boot("low", { width: 1024, height: 700 }, false);
await L(() => { window.__gameTest.live().god = true; });
await page.keyboard.press("Shift"); await page.mouse.click(40, 400); await page.waitForTimeout(800);
console.log("audio", await L(() => (window.__ambShots = [], typeof AudioContext)));
const spots = [["oak-day", { x: 0, z: -100 }, 0.4], ["oak-night", { x: 0, z: -100 }, 0.95], ["field-night", { x: 60, z: -30 }, 0.95], ["field-day", { x: 60, z: -30 }, 0.4], ["marsh-day", "marsh", 0.4], ["marsh-night", "marsh", 0.95], ["cavern", "cavern", 0.4]];
for (const [name, where, day] of spots) {
  if (typeof where === "string") { if (await L(() => window.__gameTest.get().currentWorld) !== where) { await L((w) => window.__gameTest.enter(w), where); await page.waitForTimeout(15000); } }
  else { if (!["meadow", null, undefined].includes(await L(() => window.__gameTest.get().currentWorld))) { await L(() => window.__gameTest.enter("meadow")); await page.waitForTimeout(15000); } await L((p) => { window.__gameTest.live().warpTo = p; }, where); await page.waitForTimeout(9000); }
  await L((d) => { window.__gameTest.live().day = d; }, day);
  // Let the scene settle (setScene tick + the 1.6 s bed dwell) before counting, so a shot from the last spot isn't counted here.
  await page.waitForTimeout(7000);
  await L(() => { window.__ambShots = []; });
  await page.waitForTimeout(24000);
  const r = await L(() => ({ amb: window.__amb, shots: window.__ambShots.slice(), dusk: +window.__gameTest.live().dusk.toFixed(2), house: window.__gameTest.live().house, area: window.__gameTest.live().area, world: window.__gameTest.get().currentWorld, ctx: window.__three ? "" : "" }));
  const counts = {}; for (const s of r.shots) counts[s] = (counts[s] || 0) + 1;
  console.log(name, JSON.stringify({ world: r.world, area: r.area, dusk: r.dusk, ...r.amb, shots: counts }));
  await page.screenshot({ path: `screenshots/run79/amb-${name}.png` });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();

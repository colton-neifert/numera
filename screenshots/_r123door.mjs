// Run 123: Sun Shrine entrance still works with the dressing. Opens the shrine (live.shrineOpen), places the hero
// on the steps at Z, walks KEY toward the door, presses F; reads live.house / nearHouse and the dressing's visibility.
import { boot } from "./_r26lib.mjs";
const Z = +(process.env.Z || 31.2);
const { browser, page, L, errors } = await boot("low", { width: 640, height: 480 });
await L(async () => { const ent = performance.getEntriesByType("resource").map((e) => e.name); const pz = await import(ent.filter((n) => n.includes("/src/game/world3d/puzzles.ts")).pop()); pz.openShrine(); });
await L((z) => { const l = window.__gameTest.live(); l.shrineOpen = true; l.warpTo = { x: -82, z }; }, Z);
await page.waitForTimeout(9000);
const st = () => L(() => { const l = window.__gameTest.live(); let dress = null; window.__scene.traverse((o) => { if (o.isMesh && o.geometry?.parameters?.depth > 38 && o.geometry.parameters.width === 0.5) { let v = true; for (let p = o; p; p = p.parent) v = v && p.visible; dress = v; } });
  return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), house: l.house, near: l.nearHouse, door: !!l.doorUse, open: l.shrineOpen, dress }; });
console.log("start", JSON.stringify(await st()));
await page.keyboard.down(process.env.KEY || "s"); await page.waitForTimeout(1500); await page.keyboard.up(process.env.KEY || "s");
console.log("after walk", JSON.stringify(await st()));
for (let i = 0; i < 3; i++) { const btn = page.locator(".talk-prompt").first(); if (i === 0) console.log("prompt", await btn.count() ? await btn.textContent() : "none"); if (i < 2) await page.keyboard.press("f"); else if (await btn.count()) await btn.click({ force: true }); await page.waitForTimeout(3000); console.log("after F", JSON.stringify(await st())); }
await L(() => { window.__gameTest.live().house = "sum-shrine"; });
await page.waitForTimeout(2500);
console.log("inside", JSON.stringify(await st()));
await L(() => { window.__gameTest.live().house = null; });
await page.waitForTimeout(2500);
console.log("out again", JSON.stringify(await st()));
console.log("errors", errors.length, errors.slice(0, 2));
await browser.close();

import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(14000);
await L(() => { const V = window.__scene.position.constructor; let best = null, bd = 1e9; window.__scene.traverse((o) => { if (/^npc-/.test(o.name) && o.visible) { const p = o.getWorldPosition(new V()); const d = Math.hypot(p.x, p.z + 104); if (d < bd) { bd = d; best = o; } } }); window.__npcPick = best; });
for (const [n, a] of [["a0", 0], ["a90", Math.PI / 2], ["a180", Math.PI], ["a270", Math.PI * 1.5]]) {
  for (const on of [false, true]) {
    await L((on) => window.__staticMerge(on), on);
    await L((a) => { const o = window.__npcPick; const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); window.__gameTest.live().shotCam = { x: p.x + Math.sin(a) * 1.9, y: p.y + 1.25, z: p.z + Math.cos(a) * 1.9, lx: p.x, ly: p.y + 0.9, lz: p.z }; }, a);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/run70/villager-${n}-${on ? "merged" : "unmerged"}.png`, clip: { x: 212, y: 60, width: 600, height: 700 } });
  }
}
console.log("npc", await L(() => window.__npcPick.name), "ERR", errors.slice(0, 3));
await browser.close();

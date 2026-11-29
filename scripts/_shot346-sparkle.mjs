// Run 346: ripe pantry plants twinkle. Warps next to the first flower clump and grabs frames until a sparkle is up.
import { boot, warp, grab, cam } from "./_qa340.mjs";
const { browser, page } = await boot("low");
await page.evaluate(() => { window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }); window.__gameTest.live().cine = null; });
const spots = await page.evaluate(() => window.__sparkSpots());
console.log("spots", spots.length, JSON.stringify(spots[3]));
const f = spots[Number(process.env.SPOT ?? 3)];
await warp(page, f.x + 3, f.z + 3);
await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; });
const n = await page.evaluate(() => window.__sparkSpots().filter((s) => s.ready).length);
console.log("ripe", n);
await cam(page, { x: f.x + (Number(process.env.DX ?? 2.2)), y: f.y + 1.2, z: f.z + (Number(process.env.DZ ?? 2.2)), lx: f.x, ly: f.y, lz: f.z });
for (let i = 0; i < 6; i++) { await page.waitForTimeout(1300); await grab(page, `screenshots/run346/sparkle/flower-${i}.png`); }
await browser.close();

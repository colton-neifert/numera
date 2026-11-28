// Run 340 real-play checks (dev server): low open, bar drain, kite closes when empty, fall damage, lava burn, updraft.
import { boot, hold, release } from "./_qa340.mjs";
const V = { x: -900, z: 870 };
const { browser, page } = await boot("low");
const S = () => page.evaluate(() => { const L = window.__gameTest.live(); const g = window.__gameTest.get(); return { x: +L.x.toFixed(1), y: +L.y.toFixed(2), vy: +(L.airVy ?? 0).toFixed(2), gl: L.gliding, gr: L.grounded, mp: +(L.mp ?? 0).toFixed(3), meter: L.slowmoMeter, hp: g.hp, up: +(L.updraft ?? 0).toFixed(1), hint: L.hint }; });
const put = (x, z, dy, extra = {}) => page.evaluate(({ x, z, dy, extra }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.warpTo = null; L.mounted = false; L.swim = false; L.climbing = null; L.hop = null;
  L.x = x; L.z = z; L.y = window.__controlsTest.getHeight(x, z) + dy; L.grounded = false; L.speed = 0; L.yaw = 0; L.ledgeDropT = 0; L.hint = "";
  Object.assign(L, extra);
}, { x, z, dy, extra });
await page.evaluate(() => { window.__gameTest.store().grantGlider(); window.__gameTest.set({ hp: 44 }); });
// meadow
await page.evaluate(() => { const L = window.__gameTest.live(); L.warpTo = { x: 80, z: 70 }; });
await page.waitForTimeout(5000);
console.log("A low open (1.8 m): before", JSON.stringify(await S()));
await put(80, 70, 1.8);
await page.waitForTimeout(900);
console.log("  after 0.9 s", JSON.stringify(await S()));
// drain
await page.evaluate(() => { const L = window.__gameTest.live(); L.mp = 0.03; });
for (let i = 0; i < 12; i++) { await page.waitForTimeout(1200); const s = await S(); if (i % 3 === 0 || !s.gl) console.log("  drain", JSON.stringify(s)); if (!s.gl && s.mp === 0) break; }
// fall damage: take away glider so he free-falls from 14 m
await page.evaluate(() => { window.__gameTest.set({ hasGlider: false, hp: 44 }); });
await put(80, 70, 14);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(500); const s = await S(); if (s.gr) { console.log("B 14 m fall landed", JSON.stringify(s)); break; } }
await page.waitForTimeout(800);
console.log("  hp after", (await S()).hp);
await page.evaluate(() => { window.__gameTest.set({ hp: 44 }); });
await put(80, 70, 3);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(400); const s = await S(); if (s.gr) { console.log("C 3 m fall landed", JSON.stringify(s)); break; } }
// lava burn on a river
const a = -0.55, d = 150;
const rx = V.x + Math.cos(a) * d, rz = V.z + Math.sin(a) * d;
await hold(page, { x: rx, z: rz + 0, heroY: "g+0", cam: { x: rx + 6, y: 120, z: rz + 6, lx: rx, ly: 70, lz: rz } });
await page.waitForTimeout(6000);
await release(page);
await page.evaluate(() => { window.__gameTest.set({ hp: 44, hasGlider: true }); });
await put(rx, rz, 0.4);
const hp0 = (await S()).hp;
await page.waitForTimeout(4000);
console.log("D river burn", hp0, "->", JSON.stringify(await S()));
// updraft
await put(V.x + Math.cos(-0.55) * 270, V.z + Math.sin(-0.55) * 270, 8);
await page.evaluate(() => { const L = window.__gameTest.live(); L.mp = 1; });
for (let i = 0; i < 14; i++) { await page.waitForTimeout(2500); const s = await S(); console.log("E updraft", JSON.stringify(s)); }
await browser.close();

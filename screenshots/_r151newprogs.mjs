// Run 151: which shader programs get compiled while walking the route (after load), and which were compiled,
// freed and compiled again (= a material disposed and re-created on mount/unmount). Teleports along ROUTE.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const ROUTE = JSON.parse(process.env.ROUTE || "[[14,-58],[0,-100],[0,-130],[30,-122],[60,-80],[100,-40],[60,0],[0,40],[0,56],[14,-58]]");
const TAG = process.env.TAG || "v";
const { browser, page, L } = await boot(process.env.GFX || "low", { width: 1024, height: 768 });
await L((r) => { const l = window.__gameTest.live(); l.x = r[0][0]; l.z = r[0][1]; }, ROUTE);
await page.waitForTimeout(12000);
await L(() => {
  const { gl } = window.__three;
  window.__pk = { seen: new Map(), log: [] };
  for (const p of gl.info.programs) window.__pk.seen.set(p.cacheKey, 1);
  window.__pkTick = (where) => {
    const now = new Set(gl.info.programs.map((p) => p.cacheKey));
    for (const p of gl.info.programs) if (!window.__pk.cur?.has(p.cacheKey)) {
      const again = window.__pk.seen.has(p.cacheKey);
      window.__pk.log.push({ where, name: p.name, again, key: p.cacheKey.slice(0, 160) });
      window.__pk.seen.set(p.cacheKey, 1);
    }
    window.__pk.cur = now;
  };
  window.__pk.cur = new Set(gl.info.programs.map((p) => p.cacheKey));
});
for (let i = 1; i < ROUTE.length; i++) {
  const [a, b] = [ROUTE[i - 1], ROUTE[i]];
  for (let k = 1; k <= 6; k++) {
    const u = k / 6;
    await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; }, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    await page.waitForTimeout(1500);
    await L((w) => window.__pkTick(w), `${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)}`);
  }
}
const log = await L(() => window.__pk.log);
const by = {};
for (const e of log) { const k = e.name + (e.again ? " (again)" : ""); by[k] = (by[k] || 0) + 1; }
console.log(JSON.stringify({ total: log.length, again: log.filter((e) => e.again).length, by }, null, 1));
fs.writeFileSync(`run151/newprogs_${TAG}.json`, JSON.stringify(log, null, 1));
await browser.close();

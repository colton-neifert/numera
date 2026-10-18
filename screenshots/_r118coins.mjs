// Run 118: where do the extra coins at the Sun Ring come from? Logs every coins change with its stack while the hero is
// held at the ring (day, then night on the centre stone).
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
await L(async () => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const S = await import(ent.filter((n) => n.includes("/src/game/store.ts")).pop()); window.__S = S.useGame; window.__clog = [];
  S.useGame.subscribe((s, p) => { if (s.coins !== p.coins) { const l = window.__gameTest.live(); window.__clog.push({ d: s.coins - p.coins, at: [+l.x.toFixed(1), +l.z.toFixed(1)], t: +l.playT.toFixed(2), stack: (new Error().stack || "").split("\n").slice(2, 9).map((x) => x.replace(/https?:\/\/[^/]+/, "").replace(/\?[^:]*/, "").trim()) }); } }); });
const hold = (x, z, day) => L(([x, z, day]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z, day];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.day = h[2]; l.speed = 0; requestAnimationFrame(f); }; f(); } }, [x, z, day]);
await hold(-20, -100, 0.42); await page.waitForTimeout(8000);
await L(() => { window.__clog.push({ mark: "spawn settled", coins: window.__S.getState().coins }); });
await hold(150, 93, 0.42); await page.waitForTimeout(8000);
await L(() => { window.__clog.push({ mark: "at ring, day", coins: window.__S.getState().coins }); });
await hold(150, 85.4, 0.7);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); if (await L(() => window.__S.getState().quests?.sunRing ?? 0)) break; }
await page.waitForTimeout(4000);
await L(() => { window.__clog.push({ mark: "after", coins: window.__S.getState().coins }); });
console.log(JSON.stringify(await L(() => window.__clog), null, 1));
await browser.close();

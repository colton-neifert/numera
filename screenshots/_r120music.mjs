// Run 120: region music. Hero held in the village, field, castle yard, hush wood, then a dungeon (lake) and back.
// Samples music.musicDebug() every 250 ms: bed, theme, tracks alive, live sources. Reports per region the theme(s)
// heard, switch times, max tracks (double-play), and silent stretches (0 live sources while a theme is set).
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
await page.mouse.click(240, 180);
await L(async () => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  window.__M = await import(ent.filter((n) => n.includes("/src/game/music.ts")).pop());
  window.__gameTest.set({ muted: false }); window.__M.unlockMusic(); });
const hold = (x, z) => L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z];
  if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.speed = 0; l.day = 0.36; } requestAnimationFrame(f); }; f(); } }, [x, z]);
const log = [];
const t0 = Date.now();
// In-page sampler every 100 ms (page clock), tagged with the current region; survives slow evaluate round trips.
await L(() => { window.__tag = "pre"; window.__mlog = []; const t0 = performance.now(); setInterval(() => { const m = window.__M.musicDebug(); window.__mlog.push([window.__tag, +((performance.now() - t0) / 1000).toFixed(2), m.bed, m.theme, m.tracks, m.sources, m.ctx]); }, 100); });
const sample = async (tag, ms) => { await L((t) => { window.__tag = t; }, tag); await page.waitForTimeout(ms); };
const route = JSON.parse(process.env.ROUTE || '[["village",0,-108],["field",60,-30],["castle",0,86],["field2",30,40],["hush",-196,-232]]');
await hold(route[0][1], route[0][2]); await page.waitForTimeout(6000);
for (const [tag, x, z] of route) { await hold(x, z); await sample(tag, 12000); }
await L(() => { window.__hold = null; window.__gameTest.enter("lake"); }); await sample("dungeon:lake", 14000);
await L(() => { window.__gameTest.enter("meadow"); }); await sample("back:meadow", 10000);
log.push(...(await L(() => window.__mlog)).filter((r) => r[0] !== "pre"));
// Sampler holes (page stalls) over 0.5 s
const holes = []; for (let i = 1; i < log.length; i++) if (log[i][1] - log[i - 1][1] > 0.5) holes.push([log[i][0], log[i - 1][1], +(log[i][1] - log[i - 1][1]).toFixed(2)]);
console.log("sampler holes", JSON.stringify(holes));
// Summaries
const regions = [...new Set(log.map((r) => r[0]))];
const sum = regions.map((g) => { const rs = log.filter((r) => r[0] === g); const themes = [...new Set(rs.map((r) => r[3]))]; const maxTracks = Math.max(...rs.map((r) => r[4]));
  let gap = 0, worst = 0, prevT = null; for (const r of rs) { if (r[3] && r[5] === 0) { if (prevT !== null) gap += r[1] - prevT; worst = Math.max(worst, gap); } else gap = 0; prevT = r[1]; }
  const two = +(rs.filter((r) => r[4] > 1).length * 0.1).toFixed(1);
  return { region: g, beds: [...new Set(rs.map((r) => r[2]))], themes, maxTracks, twoTrackSec: two, worstSilentSec: +worst.toFixed(2), ctx: rs[rs.length - 1][6] }; });
console.log(JSON.stringify(sum, null, 0).replace(/\},\{/g, "},\n{"));
const sw = []; for (let i = 1; i < log.length; i++) if (log[i][3] !== log[i - 1][3]) sw.push([log[i][0], log[i][1], log[i - 1][3], "->", log[i][3]]);
if (process.env.DUMP) console.log(JSON.stringify(log.filter((r) => r[1] > +process.env.DUMP.split(",")[0] && r[1] < +process.env.DUMP.split(",")[1])));
console.log("switches", JSON.stringify(sw));
await browser.close();

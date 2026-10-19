// Run 150: villager jumps/stuck at Oakstead. Hero stands at the plaza and then walks; npcPos sampled every 200 ms for
// 24 s. Per villager: path length, biggest single 200 ms jump (a walk is ~0.4 m, a run 1 m), and moving vs standing.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "now";
const { browser, page, L } = await boot("low", { width: 1024, height: 768 });
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: 2, z: -112 }; });
await page.waitForTimeout(2500);
const tr = {};
for (let i = 0; i < 120; i++) {
  if (i === 40) await page.keyboard.down("w"); if (i === 80) await page.keyboard.up("w"); if (i === 60) await page.keyboard.press("d");
  const s = await L(() => { const l = window.__gameTest.live(); return Object.fromEntries(Object.entries(l.npcPos).map(([k, p]) => [k, [p.x, p.z, l.x, l.z, l.playT]])); });
  for (const [k, v] of Object.entries(s)) (tr[k] ||= []).push(v);
  await page.waitForTimeout(200);
}
const rows = []; const big = [];
for (const [k, pts] of Object.entries(tr)) { let len = 0, jump = 0; for (let i = 1; i < pts.length; i++) { const d0 = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const gdt = Math.max(0.016, pts[i][4] - pts[i - 1][4]); const d = i > 3 && d0 > 2.5 && d0 / gdt > 12 ? d0 : 0; len += d0; if (d > 0) big.push(`${k} #${i} (${pts[i-1][0].toFixed(1)},${pts[i-1][1].toFixed(1)}) -> (${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}) hero (${pts[i][2].toFixed(1)},${pts[i][3].toFixed(1)})`); jump = Math.max(jump, d); } if (len > 0.01) rows.push({ k, len: +len.toFixed(1), jump: +jump.toFixed(2) }); }
rows.sort((a, b) => b.jump - a.jump);
const out = `${TAG}: villagers moving ${rows.length}, teleports (> 2.5 m between samples at > 12 m/s game time, after settling): ${rows.filter((r) => r.jump > 0).length}\n` + rows.slice(0, 15).map((r) => `${r.k} path ${r.len} m, max step ${r.jump} m`).join("\n") + "\n" + big.slice(0, 30).join("\n");
console.log(out); fs.writeFileSync(`screenshots/run150/${TAG}-jitter.txt`, out + "\n");
await browser.close();

// Run 151: frame-time probe. Walks the hero at running speed along ROUTE with the real follow camera and records
// every rAF delta, long tasks, shader programs compiled and JS heap. GFX=high|low (low = iPad build), VP 1024x768.
// Prints p50/p95/p99/max, spikes > 50/100 ms, and the 12 worst frames with where they happened and what changed.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const ROUTE = JSON.parse(process.env.ROUTE || "[[14,-58],[0,-100],[0,-130],[30,-122],[60,-80],[100,-40],[60,0],[0,40],[0,56]]");
const SPEED = +(process.env.SPEED || 7), TAG = process.env.TAG || "v";
const { browser, page, L } = await boot(process.env.GFX || "low", { width: 1024, height: 768 });
await L((r) => { const l = window.__gameTest.live(); l.x = r[0][0]; l.z = r[0][1]; }, ROUTE);
await page.waitForTimeout(12000);
// GOV=n forces the iPad quality ladder (lush/post.tsx LOW_STEPS) to step n for the walk.
if (process.env.GOV) { await L((n) => window.__gov?.set(n), +process.env.GOV); await page.waitForTimeout(5000); }
const res = await L(async ([R, SPEED]) => {
  const { gl } = window.__three;
  const long = [];
  try { new PerformanceObserver((li) => { for (const e of li.getEntries()) long.push([+(e.startTime).toFixed(0), +e.duration.toFixed(0)]); }).observe({ type: "longtask", buffered: false }); } catch {}
  const seg = []; let tot = 0;
  for (let i = 1; i < R.length; i++) { const d = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); seg.push(d); tot += d; }
  const frames = [];
  return await new Promise((done) => {
    let t0 = performance.now(), last = t0, s = 0;
    const step = (now) => {
      const dt = now - last; last = now;
      s = Math.min(tot, s + SPEED * Math.min(dt, 100) / 1000);
      let k = 0, a = s; while (k < seg.length - 1 && a > seg[k]) { a -= seg[k]; k++; }
      const u = Math.min(1, a / seg[k]); const A = R[k], B = R[k + 1];
      const l = window.__gameTest.live();
      l.x = A[0] + (B[0] - A[0]) * u; l.z = A[1] + (B[1] - A[1]) * u; l.yaw = Math.atan2(A[0] - B[0], A[1] - B[1]); l.day = 0.42;
      frames.push([+dt.toFixed(1), +l.x.toFixed(0), +l.z.toFixed(0), gl.info.programs?.length ?? 0, performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0, gl.info.render.calls]);
      if (s >= tot) { done({ frames: frames.slice(3), long, ms: now - t0 }); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}, [ROUTE, SPEED]);
const f = res.frames, d = f.map((x) => x[0]).sort((a, b) => a - b);
const q = (p) => d[Math.min(d.length - 1, Math.floor(p * d.length))];
const worst = f.map((x, i) => [x, i]).sort((a, b) => b[0][0] - a[0][0]).slice(0, 12).map(([x, i]) => ({ ms: x[0], at: [x[1], x[2]], progs: x[3], progDelta: x[3] - (f[i - 1]?.[3] ?? x[3]), heapDelta: x[4] - (f[i - 1]?.[4] ?? x[4]), calls: x[5] }));
let gcDrops = 0; for (let i = 1; i < f.length; i++) if (f[i][4] < f[i - 1][4] - 4) gcDrops++;
const sum = { tag: TAG, gfx: process.env.GFX || "low", frames: f.length, seconds: +(res.ms / 1000).toFixed(1), fps: +(f.length / (res.ms / 1000)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: d[d.length - 1], over50: d.filter((x) => x > 50).length, over100: d.filter((x) => x > 100).length, programsStart: f[0][3], programsEnd: f[f.length - 1][3], heapStartMB: f[0][4], heapEndMB: f[f.length - 1][4], gcDrops, longTasks: res.long.length, longTaskMs: res.long.reduce((a, b) => a + b[1], 0), worst };
console.log(JSON.stringify(sum, null, 1));
fs.mkdirSync("screenshots/run151", { recursive: true });
fs.writeFileSync(`screenshots/run151/walk_${TAG}.json`, JSON.stringify({ sum, frames: f }));
await browser.close();

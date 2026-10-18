// Run 116: why does a hero placed in the hush wood end up near (-150,-186)? Place once at (-200,-222) and log the
// position every frame for ~40 frames with any warp/respawn-looking fields.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
await page.waitForTimeout(2000);
const url = (f) => page.evaluate((f) => { const e = performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)); return e.length ? e[e.length - 1] : f; }, f);
const U = [await url("/src/game/world3d/hidden.ts"), await url("/src/game/world3d/house.tsx"), await url("/src/game/world3d/village.tsx")];
console.log("colliders at (-200,-222):", JSON.stringify(await L(async (U) => { const h = await import(U[0]); const ho = await import(U[1]); const v = await import(U[2]);
  return { hidden: h.collideHidden(-200, -222), houses: ho.collideHouses(-200, -222, "meadow"), village: v.collideVillage(-200, -222) }; }, U)));
// Trap the first big jump of live.x after placing, with its stack.
await L(() => { const l = window.__gameTest.live(); let v = l.x; window.__jump = null; Object.defineProperty(l, "x", { configurable: true, get: () => v, set: (n) => { if (window.__arm && Math.abs(n - v) > 5 && !window.__jump) window.__jump = { from: v, to: n, stack: new Error().stack.split("\n").slice(1, 7).map((s) => s.trim().replace(/https?:\/\/[^/]+/, "").replace(/\?[^:]*/, "")) }; v = n; } }); });
const tr = await L(async () => { const l = window.__gameTest.live(); l.god = true; l.x = -200; l.z = -222; l.speed = 0; window.__arm = true; const out = [];
  for (let i = 0; i < 40; i++) { await new Promise((r) => requestAnimationFrame(r)); out.push([l.x.toFixed(1), l.z.toFixed(1), l.y.toFixed(1), l.grounded ? 1 : 0, l.roomWarp ? 1 : 0, l.hint ? String(l.hint).slice(0, 30) : ""].join(" ")); }
  return out; });
console.log(tr.slice(0, 3).join("\n"));
console.log("first jump", JSON.stringify(await L(() => window.__jump), null, 1));
await browser.close();

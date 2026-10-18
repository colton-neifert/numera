// Run 111: which geometries leak. At each stop record every geometry in the scene (uuid -> type, parent chain);
// geometries seen once, now gone from the scene and never disposed are the leak. Grouped by type + chain.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(async () => {
  window.__gameTest.live().god = true;
  const mod = await import("/node_modules/.vite/deps/three.js");
  window.__seen = new Map(); window.__disp = new Set();
  // creation site: the first setAttribute runs inside the constructor; keep the first two /src/ frames
  const sa = mod.BufferGeometry.prototype.setAttribute; mod.BufferGeometry.prototype.setAttribute = function (...a) { if (!this.__site) { const st = (new Error().stack || "").split("\n").filter((l) => l.includes("/src/")).slice(0, 2).map((l) => l.replace(/.*\/src\//, "").replace(/\?[^:]*/, "").replace(/\)$/, "")); this.__site = st.join(" > ") || "?"; } return sa.apply(this, a); };
  const d = mod.BufferGeometry.prototype.dispose; mod.BufferGeometry.prototype.dispose = function () { window.__disp.add(this.uuid); return d.call(this); };
});
const snap = () => L(() => { const cur = new Set(); window.__scene.traverse((o) => { const g = o.geometry; if (!g) return; cur.add(g.uuid); if (!window.__seen.has(g.uuid)) { const ch = []; for (let p = o; p && ch.length < 4; p = p.parent) ch.push(p.name || p.type); { const e = o.matrixWorld.elements; window.__seen.set(g.uuid, `${Math.round(e[12] / 10) * 10},${Math.round(e[14] / 10) * 10}|${o.parent?.children.length}`); } } }); window.__cur = cur; return cur.size; });
const spots = [[2, -126], [-60, -20]];
for (let lap = 0; lap < 2; lap++) for (const [x, z] of spots) {
  await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]);
  for (let k = 0; k < 4; k++) { await page.waitForTimeout(1200); await snap(); }
  console.log(lap, x, z, "scene", await snap(), "gl", await L(() => window.__three.gl.info.memory.geometries));
}
const r = await L(() => { const by = {}; let n = 0; for (const [u, k] of window.__seen) if (!window.__cur.has(u) && !window.__disp.has(u)) { by[k] = (by[k] || 0) + 1; n++; } return { n, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 30) }; });
console.log("gone-not-disposed", r.n, "disposed total", await L(() => window.__disp.size), "seen", await L(() => window.__seen.size)); for (const [k, v] of r.top) console.log(v, k);
fs.writeFileSync("screenshots/run111/geo-leak-who.json", JSON.stringify(r, null, 1));
await browser.close();

// Run 111: what gets removed from the scene without disposing its geometry. Hooks Object3D.remove and logs
// each removed subtree's signature (mesh count, geometry types, colours, names) and how many of its geometries
// are disposed 3 s later. Two laps Oakstead square <-> (-60,-20).
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
page.on("console", (m) => { if (m.text().startsWith("BIG")) console.log(m.text().slice(0, 400)); });
await L(async () => {
  window.__gameTest.live().god = true;
  const mod = await import("/node_modules/.vite/deps/three.js");
  window.__disp = new Set(); window.__rm = [];
  const d = mod.BufferGeometry.prototype.dispose; mod.BufferGeometry.prototype.dispose = function () { window.__disp.add(this.uuid); return d.call(this); };
  const rm = mod.Object3D.prototype.remove;
  mod.Object3D.prototype.remove = function (...objs) {
    for (const o of objs) { if (!o || !o.traverse) continue; const geos = []; const cols = new Set(); const names = new Set(); o.traverse((q) => { if (q.geometry) geos.push(q.geometry); if (q.material?.color) cols.add(q.material.color.getHexString()); if (q.name) names.add(q.name); });
      if (geos.length > 100) { const l = window.__gameTest.live(); console.log('BIG', geos.length, 'from', this.name || this.type, 'obj', o.name || o.type, 'kids', o.children.length, (o.children || []).slice(0, 8).map((c) => (c.name || c.type) + ':' + c.children.length).join(' '), 'props', Object.keys(o.__r3f?.memoizedProps || {}).join('/'), 'at', l.x.toFixed(0), l.z.toFixed(0), 'region', l.region, 'house', l.house, 'warp', JSON.stringify(l.warpTo)); }
      if (geos.length >= 3) window.__rm.push({ t: performance.now(), n: geos.length, uu: geos.map((g) => g.uuid), jsx: geos.map((g) => !!g.__r3f), geoRef: geos, types: [...new Set(geos.map((g) => g.type.replace("Geometry", "")))].join(","), cols: [...cols].slice(0, 6).join(","), names: [...names].slice(0, 4).join(","), par: this.name || this.type, parName: this.parent?.name || this.parent?.type }); }
    return rm.apply(this, objs);
  };
});
for (let lap = 0; lap < 2; lap++) for (const [x, z] of [[2, -126], [-60, -20]]) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]); await page.waitForTimeout(5000); }
await page.waitForTimeout(15000);
console.log('split', JSON.stringify(await L(() => { let jsxN = 0, jsxD = 0, manN = 0, manD = 0, shared = 0; const live = new Set(); window.__scene.traverse((o) => { if (o.geometry) live.add(o.geometry.uuid); }); for (const e of window.__rm) e.uu.forEach((u, i) => { if (live.has(u)) { shared++; return; } if (e.jsx[i]) { jsxN++; if (window.__disp.has(u)) jsxD++; } else { manN++; if (window.__disp.has(u)) manD++; } }); return { jsxN, jsxD, manN, manD, stillInSceneShared: shared }; })));
const r = await L(() => { const by = {}; for (const e of window.__rm) { const k = `${e.n}m [${e.types}] {${e.cols}} ${e.names} @${e.par}<${e.parName}`; const nd = e.uu.filter((u) => !window.__disp.has(u)).length; by[k] = by[k] || { c: 0, notDisp: 0 }; by[k].c++; by[k].notDisp += nd; } return Object.entries(by).sort((a, b) => b[1].notDisp - a[1].notDisp).slice(0, 20); });
for (const [k, v] of r) console.log(v.c, "x", "notDisposed", v.notDisp, k);
await browser.close();

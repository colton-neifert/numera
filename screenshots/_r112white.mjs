// Run 112: trace the ~660 white Lambert meshes near the drawbridge. Group by geometry type/params, material
// flags and a position cluster so the source component can be found.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.x = 0; l.z = 63; l.yaw = Math.PI; });
await page.waitForTimeout(6000);
const out = await L(() => {
  const g = {}; let n = 0; const v = { x: 0, y: 0, z: 0 };
  window.__scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m?.color || m.color.getHex() !== 0xffffff || m.map || m.vertexColors) return;
    o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; v.x = e[12]; v.y = e[13]; v.z = e[14]; n++;
    const p = o.geometry.parameters ? JSON.stringify(o.geometry.parameters).slice(0, 60) : "";
    const k = `${m.type} tr=${m.transparent} op=${m.opacity.toFixed(2)} ${o.geometry.type} ${p} cell=${Math.round(v.x/20)*20},${Math.round(v.z/20)*20} vis=${o.visible} anc=${(() => { let a = o, s = 0; while (a.parent && s < 30) { if (!a.parent.visible) return "hidden"; a = a.parent; s++; } return "shown"; })()}`;
    g[k] = g[k] || { c: 0, at: [] }; g[k].c++; if (g[k].at.length < 3) g[k].at.push([v.x.toFixed(1), v.y.toFixed(1), v.z.toFixed(1), o.name || o.parent?.name || ""]);
  });
  return { n, groups: Object.entries(g).sort((a, b) => b[1].c - a[1].c).slice(0, 25) };
});
console.log("white in scene:", out.n); for (const [k, x] of out.groups) console.log(x.c, k, JSON.stringify(x.at));
await browser.close();

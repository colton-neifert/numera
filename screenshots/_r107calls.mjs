// Run 107: what makes the draw calls. Stands at a spot, then groups the meshes three.js would draw this frame
// (visible chain, in the frustum) by geometry type + material colour, with an example world position.
import { boot } from "./_r26lib.mjs";
import { place } from "./_r94lib.mjs";
import fs from "fs";
const [X, Z, YAW] = (process.env.AT || "0,14,0").split(",").map(Number);
const TAG = process.env.TAG || "calls";
const { browser, page, L } = await boot("high", { width: 960, height: 600 });
await place(L, X, Z, YAW);
await page.waitForTimeout(15000);
// three's classes come from the page bundle: pull Frustum/Matrix4 from an existing object.
const count = async () => L(async () => {
  const T = window.__three; const cam = T.camera;
  const mod = await import("/node_modules/.vite/deps/three.js").catch(() => null);
  if (!mod) return { err: "no three module" };
  const fr = new mod.Frustum().setFromProjectionMatrix(new mod.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const g = {}; let n = 0, tris = 0;
  const v = new mod.Vector3();
  T.scene.traverse((o) => {
    if (!o.isMesh && !o.isLine && !o.isPoints) return;
    if (!vis(o)) return;
    if (o.frustumCulled !== false) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (!fr.intersectsSphere(s)) return; }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const col = mats.map((mm) => mm.color ? "#" + mm.color.getHexString() : mm.type).join("+");
    const key = `${o.isInstancedMesh ? "I:" : ""}${o.geometry.type}|${col}`;
    const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1);
    o.getWorldPosition(v);
    const e = (g[key] ||= { n: 0, tris: 0, at: [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)], name: o.name || o.parent?.name || "" });
    e.n += mats.length; e.tris += t; n += mats.length; tris += t;
  });
  const top = Object.entries(g).sort((a, b) => b[1].n - a[1].n).slice(0, 30).map(([k, e]) => ({ k, ...e, tris: Math.round(e.tris) }));
  return { meshes: n, tris: Math.round(tris), kinds: Object.keys(g).length, top, info: { calls: T.gl.info.render.calls, tris: T.gl.info.render.triangles } };
});
const both = {};
for (const on of (process.env.TOGGLE ? [false, true] : [true])) {
  if (process.env.TOGGLE) { await L((on) => window.__staticMerge(on), on); await page.waitForTimeout(3000); }
  both[on ? "baked" : "unbaked"] = await count();
}
const groups = both.baked;
for (const k in both) console.log(k, JSON.stringify({ ...both[k], top: undefined }));
for (const t of groups.top || []) console.log(String(t.n).padStart(5), String(t.tris).padStart(8), t.k, JSON.stringify(t.at), t.name);
fs.writeFileSync(`screenshots/run107/${TAG}.json`, JSON.stringify(both, null, 1));
await browser.close();

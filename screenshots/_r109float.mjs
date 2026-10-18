// Run 109: floating props. Every visible, non-instanced mesh in the meadow scene (r < 3 m): its world bounding
// box bottom vs the terrain under the box's 4 bottom corners + centre. "Floating" = bottom 0.12..1.2 m above the
// HIGHEST ground sample (so it touches nothing). Moving things (foes, birds, hero, Fang) skipped by name/userData.live.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(async () => { const f = await import("/src/game/world3d/field.ts"); window.__H = f.heightAt; const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(6000);
const r = await L(async () => {
  const mod = await import("/node_modules/.vite/deps/three.js");
  const s = window.__scene, hero = window.__hero.current || window.__hero, H = window.__H;
  s.updateMatrixWorld(true);
  const out = []; let n = 0; const b = new mod.Box3();
  s.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    for (let p = o; p; p = p.parent) { if (!p.visible || p === hero || p.userData.live) return; }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const r = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
    if (r > 3 || r < 0.08) return;
    n++;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    const pts = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.max.z], [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2]];
    const gs = pts.map(([x, z]) => H(x, z)); const gmax = Math.max(...gs);
    const up = b.min.y - gmax;
    if (up > 0.12 && up < 1.2) {
      // is something under it (another mesh)? ray down from the bottom centre
      const rc = new mod.Raycaster(new mod.Vector3(pts[4][0], b.min.y + 0.01, pts[4][1]), new mod.Vector3(0, -1, 0), 0, up + 0.05); rc.camera = window.__cam;
      const hit = rc.intersectObjects(s.children, true).find((h) => h.object !== o && h.object.isMesh && !(h.object.geometry.boundingSphere && h.object.geometry.boundingSphere.radius * h.object.matrixWorld.getMaxScaleOnAxis() > 400));
      if (hit) return;
      const chain = []; for (let p = o.parent; p && chain.length < 3; p = p.parent) chain.push(p.name || p.type);
      out.push({ x: +pts[4][0].toFixed(1), z: +pts[4][1].toFixed(1), up: +up.toFixed(2), r: +r.toFixed(2), geo: o.geometry.type, col: o.material?.color ? o.material.color.getHexString() : "", name: o.name, chain: chain.join("<") });
    }
  });
  return { n, out };
});
r.out.sort((a, b) => b.up - a.up);
console.log("meshes", r.n, "floating", r.out.length);
for (const f of r.out.slice(0, 40)) console.log(JSON.stringify(f));
fs.writeFileSync(`screenshots/run109/float-${TAG}.json`, JSON.stringify(r, null, 1));
await browser.close();

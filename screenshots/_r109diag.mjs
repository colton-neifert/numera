// Run 109: what sits on the spawn camera's low sight lines (hero chest/knee -> camera), with the filter fields.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(4000);
const p0 = await L(() => window.__gameTest.live().playT);
for (let w = 0; w < 90; w++) { await page.waitForTimeout(1000); if ((await L(() => window.__gameTest.live().playT)) - p0 > 2.5) break; }
await L(() => { window.__gameTest.live().paused = true; });
await page.waitForTimeout(1500);
const r = await L(async () => {
  const mod = await import("/node_modules/.vite/deps/three.js");
  const cam = window.__cam, scene = window.__scene, l = window.__gameTest.live();
  const out = [];
  for (const h of [[0, -0.75], [-0.6, -0.6], [0.6, -0.6], [-0.75, 0], [0.75, 0], [0, -0.3]]) {
    const rc = new mod.Raycaster(); rc.setFromCamera(new mod.Vector2(h[0], h[1]), cam); rc.near = 0.05; rc.far = 5; rc.camera = cam; const len = 5;
    for (const x of rc.intersectObjects(scene.children, true).slice(0, 4)) {
      const o = x.object; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const ch = []; for (let p = o; p; p = p.parent) ch.push((p.name || p.type) + (p.visible ? "" : "(hid)") + (Object.keys(p.userData || {}).length ? JSON.stringify(Object.keys(p.userData)) : ""));
      out.push({ h, at: +x.distance.toFixed(2), len: +len.toFixed(2), inst: !!o.isInstancedMesh, rad: +(o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis()).toFixed(1), tr: o.material?.transparent, dw: o.material?.depthWrite, arr: Array.isArray(o.material), chain: ch.slice(0, 5).join(" < ") });
    }
  }
  return out;
});
for (const x of r) console.log(JSON.stringify(x));
await browser.close();

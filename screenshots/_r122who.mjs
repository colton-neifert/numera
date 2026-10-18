// Run 122: which meshes cover given points (x,z)? PTS=[[x,z]] -> geometry, size, colour, ancestors' names/keys.
import { boot } from "./_r26lib.mjs";
const P = JSON.parse(process.env.PTS);
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
for (const [x, z] of P) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.x = x + 6; l.z = z + 6; }, [x, z]);
  await page.waitForTimeout(9000);
  const r = await L(async ([x, z]) => {
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const s = window.__scene; s.updateMatrixWorld(true); const b = new THREE.Box3(); const out = [];
    s.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); const sz = b.getSize(new THREE.Vector3());
      if (sz.x > 300 || sz.z > 300) return;
      if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) return;
      const ch = []; for (let p = o.parent; p && ch.length < 6; p = p.parent) ch.push(p.name || p.type);
      out.push({ geo: o.geometry.type, params: o.geometry.parameters, size: [sz.x, sz.y, sz.z].map((v) => +v.toFixed(1)), min: [b.min.x, b.min.y, b.min.z].map((v) => +v.toFixed(1)), col: o.material?.color?.getHexString?.(), mat: o.material?.type, chain: ch.join("<") }); });
    return out;
  }, [x, z]);
  console.log("POINT", x, z); for (const o of r) console.log(" ", JSON.stringify(o));
}
await browser.close();

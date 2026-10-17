import { boot } from "../run55/_lib.mjs";
// CharLab: is the Run 95 inner-ear mesh outside or inside the ear? For each inner mesh, take merged ear vertices
// within 1.2 cm sideways of its centre and report how far they sit along the inner ear's outward normal.
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.waitForTimeout(1500);
console.log(JSON.stringify(await L(() => {
  const sc = window.__viewScene; const head = sc.getObjectByName("heroHead"); const V = head.position.constructor; const out = [];
  let merged = null; head.traverse((o) => { if (o.name === "staticMerge" && o.geometry.attributes.color && !merged) merged = o; });
  const P = merged.geometry.attributes.position; const pts = []; for (let i = 0; i < P.count; i += 1) pts.push(new V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(merged.matrixWorld));
  head.traverse((o) => { if (!(o.isMesh && o.geometry.type === "ShapeGeometry" && o.material && o.material.side === 2)) return;
    o.geometry.computeBoundingBox(); const c = o.localToWorld(o.geometry.boundingBox.getCenter(new V()));
    const n = new V(0, 0, -1).transformDirection(o.matrixWorld);
    const al = []; for (const q of pts) { const d = q.clone().sub(c); const a = d.dot(n); const lat = d.addScaledVector(n, -a).length(); if (lat < 0.012 && Math.abs(a) < 0.06) al.push(+a.toFixed(4)); }
    al.sort((a, b) => a - b);
    const hf = new V(0, 0, -1).transformDirection(head.matrixWorld);
    out.push({ dotWithFaceForward: +n.dot(hf).toFixed(2), normalWorld: n.toArray().map((v) => +v.toFixed(2)), nNear: al.length, min: al[0], max: al[al.length - 1], aboveCount: al.filter((a) => a > 0).length });
  });
  return out;
})));
await browser.close();

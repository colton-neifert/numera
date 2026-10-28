// Run 158: photograph the nearest tree of a kind from a gameplay-height camera. node _r158tree.mjs out.png kind wx wz [dist]
import { chromium } from "playwright";
const [out, kind, wx, wz, dist = "11"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
await p.goto(`http://127.0.0.1:${process.env.PORT || 8080}/`, { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.waitForTimeout(4000);
for (let k = 0; k < 6; k++) {
  await p.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [Number(wx), Number(wz)]);
  await p.waitForTimeout(2000);
  if (await p.evaluate(([x, z]) => { const l = window.__gameTest.live(); return Math.hypot(l.x - x, l.z - z) < 3; }, [Number(wx), Number(wz)])) break;
}
await p.waitForTimeout(3000);
const info = await p.evaluate(([kind, dist]) => {
  const l = window.__gameTest.live();
  let best = null;
  const M = window.__cam.matrix.constructor; const V = window.__cam.position.constructor;
  window.__scene.traverse((o) => {
    if (!o.isInstancedMesh || o.name !== `tree:${kind}`) return;
    const m = new M(); const v = new V();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); v.setFromMatrixPosition(m);
      const d = Math.hypot(v.x - l.x, v.z - l.z);
      if (d > 4 && (!best || d < best.d)) best = { d, x: v.x, y: v.y, z: v.z, s: new V().setFromMatrixScale(m).y };
    }
  });
  if (!best) return null;
  const a = Math.atan2(l.x - best.x, l.z - best.z);
  const D = Number(dist) * Math.max(0.7, best.s);
  const c = { x: best.x + Math.sin(a) * D, y: best.y + 2.2, z: best.z + Math.cos(a) * D, lx: best.x, ly: best.y + 3.2 * best.s, lz: best.z };
  setInterval(() => { l.shotCam = c; l.day = (((11 - 6) % 24) + 24) % 24 / 24; }, 16);
  return best;
}, [kind, dist]);
console.log(JSON.stringify(info));
await p.waitForTimeout(6000);
await p.screenshot({ path: out });
const pts = JSON.parse(process.env.PTS || "[[0,0]]");
const r = await p.evaluate(async (pts) => {
  const THREE = await import("/node_modules/.vite/deps/three.js");
  const rc = new THREE.Raycaster(); const out = [];
  for (const [x, y] of pts) {
    rc.setFromCamera(new THREE.Vector2(x, y), window.__cam);
    const h = rc.intersectObjects(window.__scene.children, true).filter((h) => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; }).slice(0, 3);
    out.push(`@${x},${y} ` + h.map((q) => { const o = q.object; const m = Array.isArray(o.material) ? o.material[0] : o.material; const ch = []; for (let k = o; k && ch.length < 5; k = k.parent) ch.push(k.name || k.type); return `d=${q.distance.toFixed(1)} pt=${q.point.x.toFixed(1)},${q.point.y.toFixed(1)},${q.point.z.toFixed(1)} ${o.geometry.type} ${JSON.stringify(o.geometry.parameters || {}).slice(0, 90)} ${m.type} #${m.color?.getHexString()} op=${m.opacity} ${ch.join("<")}`; }).join(" | "));
  }
  return out;
}, pts);
console.log(r.join("\n"));
await b.close();

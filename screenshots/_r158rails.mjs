// Run 158: thin long boxes (fence rails/beams) whose span crosses a path (pathU > 0.55) anywhere in the overworld.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 640, height: 480 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene);
await p.waitForTimeout(9000);
const r = await p.evaluate(async () => {
  const f = await import("/src/game/world3d/field.ts");
  const THREE = await import("/node_modules/.vite/deps/three.js");
  const out = [];
  window.__scene.updateMatrixWorld(true);
  window.__scene.traverse((o) => {
    if (!o.isMesh || o.geometry?.type !== "BoxGeometry") return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    const P = o.geometry.parameters; const dims = [P.width, P.height, P.depth];
    const s = new THREE.Vector3(); o.getWorldScale(s); const D = [dims[0] * s.x, dims[1] * s.y, dims[2] * s.z];
    const L = Math.max(...D); const ax = D.indexOf(L); const others = D.filter((_, i) => i !== ax);
    if (L < 1.0 || Math.max(...others) > 0.35) return;
    const a = new THREE.Vector3(); const e = new THREE.Vector3();
    const loc = [0, 0, 0]; loc[ax] = dims[ax] / 2; a.set(...loc).applyMatrix4(o.matrixWorld); loc[ax] = -dims[ax] / 2; e.set(...loc).applyMatrix4(o.matrixWorld);
    if (Math.abs(a.y - e.y) > Math.hypot(a.x - e.x, a.z - e.z)) return; // vertical post
    let worst = 0;
    for (let k = 0; k <= 8; k++) { const t = k / 8; const x = a.x + (e.x - a.x) * t, z = a.z + (e.z - a.z) * t; const u = f.pathU(x, z); const g = f.heightAt(x, z); const y = a.y + (e.y - a.y) * t; if (y - g < 2.2 && y - g > 0.1) worst = Math.max(worst, u); }
    window.__railN = (window.__railN || 0) + 1; if (worst < 0.55) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const ch = []; for (let q = o.parent; q && ch.length < 3; q = q.parent) ch.push(q.name || q.type);
    out.push(`u=${worst.toFixed(2)} L=${L.toFixed(1)} (${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)})->(${e.x.toFixed(1)},${e.z.toFixed(1)}) #${m.color?.getHexString()} ${ch.join("<")}`);
  });
  return out;
});
console.log(await p.evaluate(() => window.__railN) + " rails; " + r.length + "\n" + r.join("\n"));
await b.close();

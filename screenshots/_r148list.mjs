// Run 148: list overworld trees: every InstancedMesh named tree:<kind> (instances, positions) and single LushTree meshes -> stdout JSON.
import { boot } from "./_r26lib.mjs";
const { browser, L } = await boot(process.env.GFX || "high", { width: 640, height: 480 });
await L(() => window.__gameTest.enter && window.__gameTest.enter("meadow"));
await new Promise((r) => setTimeout(r, 6000));
const out = await L(() => {
  const { scene } = window.__three; const res = {}; const m = new (scene.matrixWorld.constructor)();
  scene.traverse((o) => {
    if (!o.isInstancedMesh || !/^tree:/.test(o.name)) return;
    const k = o.name.slice(5); const r = (res[k] ||= { meshes: 0, n: 0, pts: [] }); r.meshes++; r.n += o.count;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const e = m.elements; if (r.pts.length < 400) r.pts.push([Math.round(e[12]), Math.round(e[14]), +Math.hypot(e[0], e[1], e[2]).toFixed(2)]); }
  });
  return res;
});
console.log(JSON.stringify(out));
await browser.close();

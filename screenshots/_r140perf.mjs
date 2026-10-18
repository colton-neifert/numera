// Run 140: overworld draw-call / triangle hotspots. SPOTS=[[name,x,z]...]; one fresh page per spot (spawnAt + enter meadow),
// one frame of gl.info (all passes incl. shadows) after settling, plus visible meshes grouped by geometry+material.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const SPOTS = JSON.parse(process.env.SPOTS || '[["village",0,-130],["keep",0,60],["bridge",0,-250],["giantTree",270,20],["wildPond",268,-420]]');
const VP = { width: 1024, height: 768 };
const out = [];
for (const [name, x, z] of SPOTS) {
  const { browser, page, L } = await boot(process.env.GFX || "high", VP);
  await page.waitForFunction(() => window.__gameTest && window.__three, null, { timeout: 90000 });
  await L(([x, z]) => { const l = window.__gameTest.live(); l.spawnAt = { world: "meadow", x, z }; window.__gameTest.enter("meadow"); }, [x, z]);
  await page.waitForTimeout(14000);
  await L((t) => { window.__r140top = t; }, +(process.env.TOP || 12));
  const r = await L(async () => {
    const { gl, scene, camera } = window.__three;
    const frame = () => new Promise((res) => requestAnimationFrame(() => res()));
    let calls = 0, tris = 0;
    for (let k = 0; k < 3; k++) { gl.info.autoReset = false; gl.info.reset(); await frame(); calls += gl.info.render.calls; tris += gl.info.render.triangles; }
    gl.info.autoReset = true;
    const l = window.__gameTest.live();
    const groups = new Map(); let meshes = 0;
    camera.updateMatrixWorld(); scene.updateMatrixWorld(true);
    scene.traverseVisible((o) => {
      if (!o.isMesh) return; meshes++;
      const g = o.geometry; const idx = g.index ? g.index.count : g.attributes.position?.count || 0;
      const t = (idx / 3) * (o.isInstancedMesh ? o.count : 1);
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const key = (o.isInstancedMesh ? "I:" : "") + g.type + ":" + (g.uuid.slice(0, 6)) + ":" + (m?.color ? "#" + m.color.getHexString() : m?.type);
      const e = groups.get(key) || { key, n: 0, tris: 0, x: 0, z: 0, sh: 0 }; e.n++; e.tris += t; if (o.castShadow) e.sh++; if (e.n === 1) { const p = o.getWorldPosition(o.position.clone()); e.x = Math.round(p.x); e.z = Math.round(p.z); } groups.set(key, e);
    });
    const byN = [...groups.values()].sort((a, b) => b.n + b.sh - a.n - a.sh).slice(0, +(window.__r140top || 12));
    const byT = [...groups.values()].sort((a, b) => b.tris - a.tris).slice(0, 8);
    return { at: [Math.round(l.x), Math.round(l.z)], calls: Math.round(calls / 3), tris: Math.round(tris / 3), meshes, byN, byT };
  });
  const s = [`== ${name} hero ${r.at} drawCalls/frame ${r.calls} triangles/frame ${r.tris} visibleMeshes ${r.meshes}`,
    "  most repeated (non-instanced meshes sharing one geometry+material):", ...r.byN.map((e) => `    ${e.n}x (+${e.sh} shadow) ${e.key} tris ${e.tris} first at ${e.x},${e.z}`),
    "  most triangles:", ...r.byT.map((e) => `    ${e.tris} ${e.key} n ${e.n} first at ${e.x},${e.z}`)].join("\n");
  console.log(s); out.push(s);
  await browser.close();
}
fs.writeFileSync(process.env.OUT || "/workspace/r140/perf-before.txt", out.join("\n\n") + "\n");

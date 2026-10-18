// Run 140: who owns the draw calls? Main-pass draws from eye-height views at SPOTS, attributed to the ancestor DEPTH levels under
// the scene (≈ one component), with its child count and centre, so heavy static subtrees can be found and StaticMerge'd.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const SPOTS = JSON.parse(process.env.SPOTS || '[["bazaar",0,40],["keep",0,60],["village",0,-130],["g0,-800",0,-800]]');
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await page.waitForFunction(() => window.__gameTest && window.__three, null, { timeout: 90000 });
await L(() => window.__gameTest.enter("meadow"));
await page.waitForTimeout(14000);
const r = await L(async ([spots, depth]) => {
  const ent = performance.getEntriesByType("resource").map((e) => e.name);
  const f = await import(ent.filter((n) => n.includes("/src/game/world3d/field.ts")).pop());
  const { gl, scene, camera } = window.__three;
  const cam = camera.clone(); cam.aspect = 1024 / 768; cam.updateProjectionMatrix();
  const owner = (o) => { const chain = []; let p = o; while (p && p !== scene) { chain.push(p); p = p.parent; } chain.reverse(); return chain[Math.min(depth, chain.length) - 1]; };
  const cnt = new Map(); let counting = false; let total = 0;
  scene.traverse((o) => { if (!o.isMesh) return; const prev = o.onBeforeRender; const w = owner(o);
    o.onBeforeRender = function (...a) { if (counting) { total++; const e = cnt.get(w) || { n: 0 }; e.n++; cnt.set(w, e); } return prev.apply(this, a); }; });
  for (const [, x, z] of spots) for (const yaw of [0, 90, 180, 270]) {
    const a = (yaw * Math.PI) / 180; const y = f.fieldHeight(x, z) + 1.7;
    cam.position.set(x, y, z); cam.lookAt(x + Math.sin(a) * 10, y - 0.6, z + Math.cos(a) * 10); cam.updateMatrixWorld();
    counting = true; gl.render(scene, cam); counting = false;
  }
  const views = spots.length * 4;
  return { perView: Math.round(total / views), rows: [...cnt.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 30).map(([w, e]) => {
    let meshes = 0, inst = 0; const bb = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; const v = w.position.clone();
    const kinds = new Map(); w.traverse((o) => { if (o.isMesh) { const m = Array.isArray(o.material) ? o.material[0] : o.material; const k = o.geometry.type.replace('Geometry', '') + (m?.color ? '#' + m.color.getHexString() : ''); kinds.set(k, (kinds.get(k) || 0) + 1); } });
    w.traverse((o) => { if (o.isMesh) { meshes++; if (o.isInstancedMesh) inst++; v.setFromMatrixPosition(o.matrixWorld); bb.x0 = Math.min(bb.x0, v.x); bb.x1 = Math.max(bb.x1, v.x); bb.z0 = Math.min(bb.z0, v.z); bb.z1 = Math.max(bb.z1, v.z); } });
    return `${String((e.n / views).toFixed(1)).padStart(6)} draws/view  ${w.type}${w.name ? " " + w.name : ""} meshes ${meshes} (inst ${inst}) x ${Math.round(bb.x0)}..${Math.round(bb.x1)} z ${Math.round(bb.z0)}..${Math.round(bb.z1)}\n          ` + [...kinds.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => `${n}x ${k}`).join(' '); }) };
}, [SPOTS, +(process.env.DEPTH || 2)]);
const s = `main-pass draws/view ${r.perView}\n` + r.rows.join("\n");
fs.writeFileSync(process.env.OUT || "/workspace/r140/owners.txt", s + "\n"); console.log(s);
await browser.close();

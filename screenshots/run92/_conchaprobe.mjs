import { boot } from "../run55/_lib.mjs";
// CharLab: find the darker inner-ear (concha) vertices in the hero's baked ear mesh and report where they sit and
// which way their normals face, in head space (front = -z).
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.waitForTimeout(1500);
console.log(JSON.stringify(await L(() => {
  const sc = window.__viewScene; const head = sc.getObjectByName("heroHead"); head.updateWorldMatrix(true, true);
  const inv = head.matrixWorld.clone().invert(); const out = [];
  head.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.color) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    const m = inv.clone().multiply(o.matrixWorld); const nm = new (m.constructor)().extractRotation(m);
    const V = head.position.constructor; const lum = [];
    for (let i = 0; i < C.count; i++) lum.push(C.getX(i) + C.getY(i) + C.getZ(i));
    const hist = {}; for (let i = 0; i < C.count; i++) { const k = [C.getX(i), C.getY(i), C.getZ(i)].map((v) => v.toFixed(2)).join(","); hist[k] = (hist[k] || 0) + 1; }
    out.push({ colors: hist });
    const minL = Math.min(...lum); const dark = minL + 0.02;
    const groups = { L: { n: 0, p: new V(), nr: new V() }, R: { n: 0, p: new V(), nr: new V() } };
    for (let i = 0; i < C.count; i++) { if (lum[i] > dark) continue; const p = new V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(m); const n = new V(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix4(nm); const gg = groups[p.x < 0 ? "L" : "R"]; gg.n++; gg.p.add(p); gg.nr.add(n); }
    // Buried or on top? For dark verts, look at skin verts within 1.5 cm and see if they sit in front along the normal.
    let front = 0, behind = 0;
    for (let i = 0; i < C.count; i += 1) { if (lum[i] > dark) continue; const p = new V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(m); const n = new V(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix4(nm).normalize();
      for (let j = 0; j < C.count; j += 3) { if (lum[j] <= dark + 0.1) continue; const q = new V(P.getX(j), P.getY(j), P.getZ(j)).applyMatrix4(m); const d = q.clone().sub(p); const along = d.dot(n); const lat = d.clone().addScaledVector(n, -along).length(); if (lat < 0.015 && Math.abs(along) < 0.03) { if (along > 0.001) front++; else if (along < -0.001) behind++; } } }
    out.push({ skinInFrontOfConcha: front, skinBehindConcha: behind });
    // Against the ear body itself (its own mesh, not baked): ear vertices within 1.5 cm sideways, in front or behind.
    let ef = 0, eb = 0, earMeshes = 0;
    head.traverse((e) => { if (!e.isMesh || e === o || e.geometry.type !== "ExtrudeGeometry") return; earMeshes++; const em = inv.clone().multiply(e.matrixWorld); const EP = e.geometry.attributes.position;
      for (let i = 0; i < C.count; i++) { if (lum[i] > dark) continue; const p = new V(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(m); const n = new V(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix4(nm).normalize();
        for (let j = 0; j < EP.count; j += 2) { const q = new V(EP.getX(j), EP.getY(j), EP.getZ(j)).applyMatrix4(em); const d = q.clone().sub(p); const along = d.dot(n); const lat = d.clone().addScaledVector(n, -along).length(); if (lat < 0.01 && Math.abs(along) < 0.04) { if (along > 0.0005) ef++; else if (along < -0.0005) eb++; } } } });
    out.push({ earMeshes, earInFrontOfConcha: ef, earBehindConcha: eb });
    for (const k of ["L", "R"]) { const gg = groups[k]; if (gg.n) out.push({ mesh: o.name || o.uuid.slice(0, 6), verts: C.count, side: k, n: gg.n, pos: gg.p.divideScalar(gg.n).toArray().map((v) => +v.toFixed(3)), normal: gg.nr.normalize().toArray().map((v) => +v.toFixed(2)), darkLum: +dark.toFixed(2) }); }
  });
  return out;
})));
await browser.close();

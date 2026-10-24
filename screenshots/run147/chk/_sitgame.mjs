import { boot } from "../../run55/_lib.mjs";
// In game: walk up to a fire log seat at Oakstead, press E to sit, then check which way the hero faces (fire or away)
// and where the hands and feet go. Shots from the side and from the fire.
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
const a = 2.55, cx = Math.sin(a) * 2.45, cz = -100 + Math.cos(a) * 2.45;
await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x, z }; }, [cx * 0.85, -100 + (cz + 100) * 0.85]);
await page.waitForTimeout(15000);
// (No E press: near the fire it can open a sign quiz over the view.)
await page.waitForTimeout(1000);
// Do what the E handler does (WorldCanvas: sit on the seat).
await L(() => { const l = window.__gameTest.live(); if (!l.sit && l.sitAt) { l.sit = true; l.x = l.sitAt.x; l.z = l.sitAt.z; l.yaw = l.sitAt.yaw; } });
await page.waitForTimeout(2500);
const r = await L(() => {
  const l = window.__gameTest.live(); const sc = window.__scene; const torso = sc.getObjectByName("heroTorso"); const head = sc.getObjectByName("heroHead");
  let root = torso; while (root.parent && !root.parent.isScene) root = root.parent;
  root.updateWorldMatrix(true, true); const V = torso.position.constructor;
  const W = (o, v = new V()) => o.localToWorld(v.clone());
  const hc = W(head), hf = W(head, new V(0, 0, -0.3)); const face = [hf.x - hc.x, hf.z - hc.z];
  const toFire = [0 - l.x, -100 - l.z]; const n = Math.hypot(...toFire);
  const dot = (face[0] * toFire[0] + face[1] * toFire[1]) / (Math.hypot(...face) * n);
  const rel = (p) => { const d = [p.x - l.x, p.z - l.z]; return +((d[0] * face[0] + d[1] * face[1]) / Math.hypot(...face)).toFixed(2); };
  const hand = (fn, x) => rel(W(sc.getObjectByName(fn), new V(x, -0.262, 0.035)));
  let toe = -9; for (const nm of ["heroLegL", "heroLegR"]) sc.getObjectByName(nm).traverse((o) => { if (o.isMesh && o.visible) toe = Math.max(toe, rel(W(o))); });
  const lowest = (nm) => { let y = 9, at = 0; sc.getObjectByName(nm).traverse((o) => { if (o.isMesh && o.visible) { const p = W(o); if (p.y < y) { y = p.y; at = rel(p); } } }); return at; };
  return { footFwdL: lowest("heroLegL"), footFwdR: lowest("heroLegR"), sit: l.sit, sitAt: l.sitAt, yaw: +l.yaw.toFixed(2), faceDotFire: +dot.toFixed(2), handFwdL: hand("heroForeL", 0.006), handFwdR: hand("heroForeR", -0.006), farthestLegMeshFwd: toe };
});
console.log(JSON.stringify(r));
for (const [n, off] of [["side", Math.PI / 2], ["fromfire", 0], ["back", Math.PI]]) {
  await L((off) => { const l = window.__gameTest.live(); const ang = l.yaw + off; l.shotCam = { x: l.x - Math.sin(ang) * 2.6, y: l.y + 1.3, z: l.z - Math.cos(ang) * 2.6, lx: l.x, ly: l.y + 0.6, lz: l.z }; }, off);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `screenshots/run147/chk/facing/${tag}-sit-${n}.png`, clip: { x: 212, y: 84, width: 600, height: 600 }, timeout: 120000 });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();

import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 700 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.getByRole("button", { name: /Spin 360/ }).first().click().catch(() => {});
const measure = () => L(() => {
  const s = window.__viewScene; const sh = s.getObjectByName("heroShieldUp");
  const N = (n) => s.getObjectByName(n);
  const chest = N("heroChest"), lArm = N("heroArmL"), rArm = N("heroArmR"), head = N("heroHead"), lFore = N("heroForeL"), rFore = N("heroForeR"), blade = N("heroBlade"), lLeg = N("heroLegL"), rLeg = N("heroLegR"), hairG = N("heroHair");
  const meshes = (g, skip = []) => { const out = []; g?.traverse((o) => { if (o.isMesh && o.visible) { let p = o, hid = false; while (p && p !== g) { if (!p.visible || skip.includes(p)) { hid = true; break; } p = p.parent; } if (!hid && !skip.includes(o)) out.push(o); } }); return out; };
  const isVis = (o) => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; };
  const torsoCore = chest.children.filter((c) => c.isMesh && c.visible && (c.geometry.computeBoundingBox(), (c.geometry.boundingBox.max.x - c.geometry.boundingBox.min.x) * c.scale.x > 0.3));
  const legs = [...meshes(lLeg), ...meshes(rLeg)];
  const V = s.position.constructor; const v = new V();
  const inside = (intr, core, shrink = 0.8) => {
    let n = 0, tot = 0; const hits = new Set();
    for (const c of core) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); }
    for (const m of intr) {
      if (!isVis(m)) continue;
      const pos = m.geometry?.attributes?.position; if (!pos) continue; const step = Math.max(1, Math.floor(pos.count / 150));
      for (let i = 0; i < pos.count; i += step) {
        tot++;
        v.fromBufferAttribute(pos, i); m.localToWorld(v); const w = v.clone();
        for (const c of core) {
          const bb = c.geometry.boundingBox; const l = c.worldToLocal(w.clone());
          const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
          if (Math.abs(l.x - cx) < (bb.max.x - bb.min.x) / 2 * shrink && Math.abs(l.y - cy) < (bb.max.y - bb.min.y) / 2 * shrink && Math.abs(l.z - cz) < (bb.max.z - bb.min.z) / 2 * shrink && (bb.max.x - bb.min.x) > 0.05) { n++; hits.add(c.uuid.slice(0, 4)); break; }
        }
      }
    }
    return [n, tot];
  };
  const shieldBack = []; chest.traverse((o) => { if (o.isMesh && /shield/i.test(o.parent?.name || "")) shieldBack.push(o); });
  const hands = [...meshes(lFore, [sh]), ...meshes(rFore, blade ? [blade] : [])].filter((m) => { const b = new V(); m.getWorldPosition(b); return true; });
  const hair = meshes(hairG); const shoulders = [...lArm.children, ...rArm.children].filter((c) => c.isMesh);
  return {
    bladeVis: blade ? isVis(blade) : null, shieldVis: isVis(sh),
    "blade>torso": blade ? inside(meshes(blade), torsoCore) : null,
    "blade>legs": blade ? inside(meshes(blade), legs) : null,
    "shield>torso": inside(meshes(sh), torsoCore),
    "shield>legs": inside(meshes(sh), legs),
    "hands>torso": inside(hands, torsoCore, 0.75),
    "hands>legs": inside(hands, legs, 0.75),
    "hair>shoulders": inside(hair, shoulders, 0.8),
    "hair>torso": inside(hair, torsoCore, 0.8),
    counts: { torsoCore: torsoCore.length, legs: legs.length, hands: hands.length, hair: hair.length, shoulders: shoulders.length },
  };
});
const res = {};
for (const a of ["idle", "walk", "run", "swing", "block", "ride"]) {
  await L((a) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerYaw = 0; l.viewerPitch = 0.1; l.viewerDist = 4.0; l.viewerLookY = 1.05; }, a);
  await page.waitForTimeout(2500);
  const samples = [];
  for (let k = 0; k < 4; k++) { samples.push(await measure()); await page.waitForTimeout(700); }
  res[a] = samples;
  for (const [vn, yaw] of [["front", 0], ["side", Math.PI / 2], ["back", Math.PI], ["q34", Math.PI * 0.25]]) {
    await L((yaw) => { window.__gameTest.live().viewerYaw = yaw; }, yaw);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `screenshots/run61/${process.argv[2] || "before"}-${a}-${vn}.png` });
  }
}
for (const [a, ss] of Object.entries(res)) console.log(a, JSON.stringify(ss.map((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k.includes(">")).map(([k, v]) => [k, v && v[0]])))), JSON.stringify(ss[0].counts), ss[0].bladeVis, ss[0].shieldVis);
console.log("ERR", errors.slice(0, 3));
await browser.close();

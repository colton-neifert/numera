import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 700 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.getByRole("button", { name: /Spin 360/ }).first().click().catch(() => {});
const measure = (ov) => L((ov) => {
  const s0 = window.__viewScene; const N0 = (n) => s0.getObjectByName(n);
  const keep = [];
  for (const [n, k, v] of ov || []) { const o = N0(n); keep.push([o, k, o[k].clone()]); if (v === 'same') o[k].copy(o[k].clone()); else { const a0 = [o[k].x, o[k].y, o[k].z]; o[k].set(...v.map((x, i) => (x === null ? a0[i] : typeof x === 'string' ? a0[i] + Number(x) : x))); } }
  const cur = ['heroArmL','heroArmR','heroForeL','heroForeR','heroChest','heroTorso'].map((n) => n + ':' + ['x','y','z'].map((a) => N0(n).rotation[a].toFixed(2)).join(','));
  s0.updateMatrixWorld(true);
  const r = (() => {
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
  })();
  for (const [o, k, v] of keep) o[k].copy(v);
  r.cur = cur; return r;
}, ov);
const pick = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => k.includes(">")).map(([k, v]) => [k, v && v[0]]).filter(([, v]) => v));

await L(() => { let p = window.__viewScene.getObjectByName("heroHead"); while (p) { if (p.type === "Group" && !p.name && p.rotation.y) p.rotation.y = 0; p = p.parent; } });
for (const a of ["walk", "run"]) {
  await L((a) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerYaw = 0; l.viewerPitch = 0.1; l.viewerDist = 3.6; l.viewerLookY = 1.0; }, a);
  await page.waitForTimeout(2500);
  let sum = 0, hit = 0; for (let k = 0; k < 10; k++) { const r = pick(await measure([])); sum += r["blade>legs"] || 0; hit += r["blade>legs"] ? 1 : 0; if (Object.keys(r).some((x) => x !== "blade>legs")) console.log("other", a, JSON.stringify(r)); await page.waitForTimeout(300); }
  console.log(a, "blade>legs", sum, hit, "/10");
  for (const [n, yaw] of [["front", 0], ["side", Math.PI / 2]]) {
    await L((y) => { window.__gameTest.live().viewerYaw = y; }, yaw);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `screenshots/run63/${a}-${n}.png`, clip: { x: 212, y: 52, width: 600, height: 398 } });
  }
}
await L(() => { const l = window.__gameTest.live(); l.viewerAnim = "ride"; l.viewerLookY = 1.75; l.viewerDist = 4.6; l.viewerPitch = 0.1; l.viewerYaw = Math.PI * 0.3; });
await page.waitForTimeout(2500);
console.log("ride", JSON.stringify(pick(await measure([]))));
await page.screenshot({ path: "screenshots/run63/ride-whole-rider.png", clip: { x: 112, y: 52, width: 800, height: 398 } });
console.log("ERR", errors.slice(0, 3));
await browser.close();

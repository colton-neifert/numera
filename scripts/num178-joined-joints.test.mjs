
// Gap probe: builds the hero rig hierarchy in three.js (mirroring HeroProposalRig), poses joints, measures joints.
import { createServer } from 'vite';
const s = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const hp = await s.ssrLoadModule('/src/game/world3d/people/heroProposal.tsx');
const ts = await s.ssrLoadModule('/src/game/timeSkip.ts');
const THREE = await import('/workspace/numera/node_modules/three/build/three.module.js');
await s.close();
const G = hp.heroGeos();
const B = G.bodyRig;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RIG_K = 1.2 / 1.1;

function tris(geo, m) {
  const p = geo.getAttribute('position'); const ix = geo.index; const n = ix ? ix.count : p.count; const out = [];
  const get = (a) => new THREE.Vector3().fromBufferAttribute(p, a).applyMatrix4(m);
  for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map(o => ix ? ix.getX(t + o) : t + o); out.push(new THREE.Triangle(get(a), get(b), get(c))); }
  return out;
}
function verts(geo, m) { const p = geo.getAttribute('position'); const out = []; for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m)); return out; }

// BVH-less closest distance from points to triangle soup, with bbox pruning per triangle list
function prep(T) { const box = new THREE.Box3(); for (const t of T) { box.expandByPoint(t.a); box.expandByPoint(t.b); box.expandByPoint(t.c); } return { T, box }; }
const _c = new THREE.Vector3();
function ptDist(p, S) {
  let best = Math.max(0, S.box.distanceToPoint(p));
  if (best === 0) best = Infinity;
  let bd = Infinity;
  for (const t of S.T) { t.closestPointToPoint(p, _c); const d = _c.distanceTo(p); if (d < bd) bd = d; }
  return bd;
}
// inside test by ray parity
const ray = new THREE.Ray();
function inside(p, S) {
  if (!S.box.containsPoint(p)) return false;
  const dir = new THREE.Vector3(0.371, 0.529, 0.762).normalize();
  ray.set(p, dir); let hits = 0; const h = new THREE.Vector3();
  for (const t of S.T) if (ray.intersectTriangle(t.a, t.b, t.c, false, h)) hits++;
  return hits % 2 === 1;
}
// gap between A and B: 0 if surfaces intersect or one contains the other; else min distance
function gap(A, Bv, As, Bs) {
  // intersection check via segment-triangle
  const segHits = (TA, TB) => { const l = new THREE.Line3(); const h = new THREE.Vector3(); for (const t of TA) { for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { l.set(u, v); for (const q of TB) if (l.intersectTriangle ? false : false) {} } } return false; };
  let best = Infinity;
  for (const p of As) { if (inside(p, Bv)) return 0; const d = ptDist(p, Bv); if (d < best) best = d; }
  for (const p of Bs) { if (inside(p, A)) return 0; const d = ptDist(p, A); if (d < best) best = d; }
  // edge crossings: check edges of A against triangles of B
  const cross = (TA, TB) => { const h = new THREE.Vector3(); const d = new THREE.Vector3(); for (const t of TA) { for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { d.subVectors(v, u); const len = d.length(); if (len < 1e-9) continue; ray.set(u, d.clone().divideScalar(len)); for (const q of TB) { if (ray.intersectTriangle(q.a, q.b, q.c, false, h) && h.distanceTo(u) <= len) return true; } } } return false; };
  if (cross(A.T, Bv.T) || cross(Bv.T, A.T)) return 0;
  return best;
}

function buildRig(opt) {
  const { age = 'young', legH = 1, pose = {} } = opt;
  const AB = ts.buildFor(age);
  const root = new THREE.Group(); root.scale.setScalar(RIG_K * AB.tall);
  const waist = V(0, hp.HIP_Y * hp.LEG_K + 0.04, 0);
  const legLift = (legH - 1) * hp.legPt(B.legs[0].hip).y;
  const torso = new THREE.Group(); torso.position.copy(waist); torso.position.y += legLift + (pose.torsoDy ?? 0) / RIG_K;
  if (pose.torsoRot) torso.rotation.set(...pose.torsoRot);
  root.add(torso);
  const parts = {};
  const add = (name, parent, geo, chain) => { const g = new THREE.Group(); parent.add(g); for (const c of chain) g.add(c); const leaf = chain.length ? chain[chain.length - 1] : g; leaf.userData.geo = geo; parts[name] = leaf; return g; };
  const torsoSpace = () => { const a = new THREE.Group(); a.position.set(0, hp.HIP_Y * hp.LEG_K, 0); a.scale.set(1, hp.TORSO_K, 1); const b = new THREE.Group(); b.position.set(0, -hp.HIP_Y, 0); a.add(b); return [a, b]; };
  const legSpace = () => { const a = new THREE.Group(); a.scale.set(1, hp.LEG_K, 1); return [a]; };
  // torso
  const chest = new THREE.Group(); chest.scale.set(AB.chest, 1, AB.chestDepth); torso.add(chest);
  const tb = new THREE.Group(); tb.position.copy(waist).negate(); chest.add(tb);
  for (const [n, g] of [['torso', B.torso], ['bib', B.bib], ['waistband', B.waistband], ['belt', B.belt], ['strap', B.strap], ['ovStrap0', B.ovStrap[0]], ['ovStrap1', B.ovStrap[1]], ...(B.pelvis && process.env.NOFIX ? [] : B.pelvis ? [['pelvis', B.pelvis]] : [])]) { const [a, b] = torsoSpace(); tb.add(a); b.userData.geo = g; parts[n] = b; }
  const arms = B.arms.map((a) => { const dx = hp.torsoPt(a.sh).x * (AB.shoulder - 1); const m = (q) => hp.torsoPt(q).add(V(dx, 0, 0)); return { sh: m(a.sh), el: m(a.el), wr: m(a.wr) }; });
  const legs = B.legs.map((l) => { const dx = hp.legPt(l.hip).x * (AB.hip - 1); const m = (q) => hp.legPt(q).add(V(dx, 0, 0)); return { hip: m(l.hip), knee: m(l.knee), ank: m(l.ank) }; });
  for (let i = 0; i < 2; i++) {
    const A = arms[i];
    const arm = new THREE.Group(); arm.position.copy(A.sh).sub(waist); if (pose.arm?.[i]) arm.rotation.set(...pose.arm[i]); torso.add(arm);
    const as = new THREE.Group(); as.scale.set(AB.arm, 1, AB.arm); arm.add(as);
    const ab = new THREE.Group(); ab.position.copy(A.sh).negate(); as.add(ab);
    { const [a, b] = torsoSpace(); ab.add(a); b.userData.geo = B.arms[i].upper; parts['upper' + i] = b; }
    if (B.arms[i].shoulder && !process.env.NOFIX) { const sj = new THREE.Group(); torso.add(sj); sj.position.copy(arms[i].sh).sub(waist); sj.scale.set(AB.arm, 1, AB.arm); sj.userData.geo = B.arms[i].shoulder; parts['shoulder' + i] = sj; }
    const fore = new THREE.Group(); fore.position.copy(A.el).sub(A.sh); if (pose.fore?.[i]) fore.rotation.set(...pose.fore[i]); arm.add(fore);
    const fs = new THREE.Group(); fs.scale.set(AB.arm, 1, AB.arm); fore.add(fs);
    const fb = new THREE.Group(); fb.position.copy(A.el).negate(); fs.add(fb);
    { const [a, b] = torsoSpace(); fb.add(a); b.userData.geo = B.arms[i].fore; parts['fore' + i] = b; }
    { const [a, b] = torsoSpace(); fb.add(a); b.userData.geo = B.arms[i].bracer; parts['bracer' + i] = b; }
    const hand = new THREE.Group(); hand.position.copy(A.wr).sub(A.el); fore.add(hand);
    const hb = new THREE.Group(); hb.position.copy(A.wr).negate(); hand.add(hb);
    const w = hp.torsoPt(B.arms[i].wr);
    const hg = new THREE.Group(); hg.position.set(w.x, w.y + 0.03, w.z); hb.add(hg);
    hg.userData.geo = G.hand[i]; parts['hand' + i] = hg;
    const cg = new THREE.Group(); cg.position.set(w.x, w.y + 0.03, w.z); hb.add(cg); cg.userData.geo = G.cuff; parts['cuff' + i] = cg;
    // legs
    const L = legs[i];
    const leg = new THREE.Group(); leg.position.copy(L.hip); leg.position.y += legLift; leg.scale.set(1, legH, 1); if (pose.leg?.[i]) leg.rotation.set(...pose.leg[i]); root.add(leg);
    const ls = new THREE.Group(); ls.scale.set(AB.leg, 1, AB.leg); leg.add(ls);
    const lb = new THREE.Group(); lb.position.copy(L.hip).negate(); ls.add(lb);
    { const [a] = legSpace(); lb.add(a); a.userData.geo = B.legs[i].trousers; parts['thigh' + i] = a; }
    const shin = new THREE.Group(); shin.position.copy(L.knee).sub(L.hip); if (pose.shin?.[i]) shin.rotation.set(...pose.shin[i]); leg.add(shin);
  }
  const crotchParent = (B.pelvis && !process.env.NOFIX) ? tb : root;
  { const [a] = legSpace(); crotchParent.add(a); a.userData.geo = B.crotchF; parts.crotchF = a; }
  { const [a] = legSpace(); crotchParent.add(a); a.userData.geo = B.crotchB; parts.crotchB = a; }
  root.updateMatrixWorld(true);
  const out = {};
  for (const [k, o] of Object.entries(parts)) { const m = o.matrixWorld; out[k] = { S: prep(tris(o.userData.geo, m)), v: verts(o.userData.geo, m) }; }
  return out;
}

import { test } from "node:test";
import assert from "node:assert/strict";

const gmin = (P, a, bs) => Math.min(...bs.filter((b) => P[b]).map((b) => gap(P[a].S, P[b].S, P[a].v, P[b].v)));
const poses = {
  rest: {},
  walk: { leg: [[0.6, 0, 0], [-0.6, 0, 0]], shin: [[-0.3, 0, 0], [-0.5, 0, 0]], arm: [[-0.5, 0, 0.1], [0.5, 0, -0.1]], fore: [[-0.3, 0, 0], [-0.3, 0, 0]], torsoDy: 0.05 },
  run: { leg: [[1.0, 0, 0], [-0.9, 0, 0]], shin: [[-1.2, 0, 0], [-0.4, 0, 0]], arm: [[-0.9, 0, 0.2], [0.9, 0, -0.2]], fore: [[-1.2, 0, 0], [-1.2, 0, 0]], torsoDy: 0.05, torsoRot: [0.15, 0, 0] },
  reach: { arm: [[-1.6, 0, 0.3], [-1.6, 0, -0.3]], fore: [[-0.2, 0, 0], [-0.2, 0, 0]] },
  sword: { arm: [[-1.2, 0.4, -0.6], [-2.2, -0.3, 0.5]], fore: [[-0.8, 0, 0], [-0.5, 0, 0]], torsoRot: [0, 0.8, 0] },
  jump: { arm: [[0.35, 0.1, 1.05], [0.35, -0.1, -1.05]], fore: [[0.45, 0, 0], [0.45, 0, 0]], leg: [[0.8, 0, 0.05], [0.6, 0, -0.05]], shin: [[-1.8, 0, 0], [-1.6, 0, 0]] },
  armsOut: { arm: [[-1, 0, -3], [-1, 0, 3]] },
  armsSide: { arm: [[0, 0, -2.6], [0, 0, 2.6]] },
  climb: { leg: [[0.42, 0, 0.1], [0.42, 0, -0.1]], arm: [[-2.4, 0, 0.3], [-2.4, 0, -0.3]], torsoDy: 0.05, torsoRot: [0.22, 0, 0] },
};

test("NUM-178: hips, crotch, shoulders, elbows, wrists and strap stay joined for every age and leg length", () => {
  const bad = [];
  for (const age of ["young", "teen"]) for (const legH of [0.9, 0.95, 1, 1.05, 1.1]) for (const [pn, pose] of Object.entries(poses)) {
    const P = buildRig({ age, legH, pose });
    assert.ok(P.pelvis && P.shoulder0 && P.shoulder1, "seat and shoulder joins exist");
    const top = ["torso", "bib", "waistband", "belt", "pelvis"];
    const checks = {
      seatToShirt: gmin(P, "pelvis", ["torso", "bib", "waistband", "belt"]),
      seatToThigh0: gap(P.pelvis.S, P.thigh0.S, P.pelvis.v, P.thigh0.v),
      seatToThigh1: gap(P.pelvis.S, P.thigh1.S, P.pelvis.v, P.thigh1.v),
      crotchFTop: gmin(P, "crotchF", top),
      crotchBTop: gmin(P, "crotchB", top),
      crotchFThighs: Math.max(gmin(P, "crotchF", ["thigh0", "pelvis"]), gmin(P, "crotchF", ["thigh1", "pelvis"])),
      shoulderBall0: gmin(P, "shoulder0", ["torso", "bib", "ovStrap0"]),
      shoulderBall1: gmin(P, "shoulder1", ["torso", "bib", "ovStrap1"]),
      sleeve0: gmin(P, "upper0", ["torso", "bib", "ovStrap0", "shoulder0"]),
      sleeve1: gmin(P, "upper1", ["torso", "bib", "ovStrap1", "shoulder1"]),
      elbow0: gap(P.fore0.S, P.upper0.S, P.fore0.v, P.upper0.v),
      elbow1: gap(P.fore1.S, P.upper1.S, P.fore1.v, P.upper1.v),
      wrist0: gmin(P, "cuff0", ["fore0", "bracer0"]),
      wrist1: gmin(P, "cuff1", ["fore1", "bracer1"]),
      bracer0: gmin(P, "bracer0", ["fore0"]),
      bracer1: gmin(P, "bracer1", ["fore1"]),
      strap: gmin(P, "strap", ["torso", "bib", "belt", "waistband", "pelvis"]),
      ovStrap0: gmin(P, "ovStrap0", ["torso", "bib", "waistband"]),
      ovStrap1: gmin(P, "ovStrap1", ["torso", "bib", "waistband"]),
    };
    for (const [k, v] of Object.entries(checks)) if (!(v <= 1e-6)) bad.push(`${age} legH ${legH} ${pn} ${k} gap ${v.toFixed(4)}`);
  }
  assert.deepEqual(bad, []);
});

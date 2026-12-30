// NUM-178 / NUM-171: verifies the hero's continuous SDF-baked skinned shirt and trousers
// (closed manifold meshes, single component, budgets, skinning normalization, posed joint thickness,
// and team-shirt material reachability).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "vite";

const s = await createServer({
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "error",
});
const hg = await s.ssrLoadModule("/src/game/world3d/people/heroGarments.ts");
const hp = await s.ssrLoadModule("/src/game/world3d/people/heroProposal.tsx");
const THREE = await import("/workspace/numera/node_modules/three/build/three.module.js");
await s.close();

function checkTopology(geo) {
  const pos = geo.getAttribute("position");
  const idx = geo.index;
  assert.ok(pos && idx, "garment geometry must be indexed");
  const nVerts = pos.count;
  const nTris = idx.count / 3;
  const edgeCounts = new Map();
  const adj = Array.from({ length: nVerts }, () => []);
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const lo = Math.min(u, v), hi = Math.max(u, v);
      const k = lo * 100000 + hi;
      edgeCounts.set(k, (edgeCounts.get(k) || 0) + 1);
      adj[u].push(v);
      adj[v].push(u);
    }
  }
  let boundary = 0, nonManifold = 0;
  for (const c of edgeCounts.values()) {
    if (c === 1) boundary++;
    else if (c > 2) nonManifold++;
  }
  const seen = new Uint8Array(nVerts);
  let comps = 0;
  for (let i = 0; i < nVerts; i++) {
    if (seen[i]) continue;
    comps++;
    const q = [i];
    seen[i] = 1;
    while (q.length) {
      const u = q.pop();
      for (const v of adj[u]) if (!seen[v]) { seen[v] = 1; q.push(v); }
    }
  }
  return { nVerts, nTris, boundary, nonManifold, comps };
}

test("NUM-178: baked hero garments are closed, manifold, single-component meshes within budgets", () => {
  const dataFile = path.join(process.cwd(), "src/game/world3d/people/heroGarmentsData.ts");
  const bytes = fs.statSync(dataFile).size;
  assert.ok(bytes < 400_000, `heroGarmentsData.ts must be < 400 KB, got ${bytes}`);

  for (const age of ["young", "teen"]) {
    const { shirt, trousers } = hg.heroGarmentGeos(age);
    for (const [name, geo] of [["shirt", shirt], ["trousers", trousers]]) {
      const topo = checkTopology(geo);
      assert.equal(topo.boundary, 0, `${age} ${name} has ${topo.boundary} boundary edges`);
      assert.equal(topo.nonManifold, 0, `${age} ${name} has ${topo.nonManifold} non-manifold edges`);
      assert.equal(topo.comps, 1, `${age} ${name} has ${topo.comps} connected components`);
      assert.ok(topo.nTris < 14_000, `${age} ${name} has ${topo.nTris} triangles (>= 14k)`);

      const sw = geo.getAttribute("skinWeight");
      const si = geo.getAttribute("skinIndex");
      assert.ok(sw && si, `${age} ${name} missing skinWeight/skinIndex`);
      assert.equal(sw.itemSize, 4, "max 4 weights per vertex");
      for (let i = 0; i < sw.count; i++) {
        const sum = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
        assert.ok(Math.abs(sum - 1) < 0.02, `${age} ${name} vert ${i} weight sum ${sum}`);
      }
    }
  }
});

// Build the exact bone hierarchy used by HeroProposalRig and deform a SkinnedMesh via LBS
function buildHeroSkeleton(age) {
  const K0 = { HIP_Y: 0.84, LEG_K: 1.2 / 1.1, TORSO_K: 1.0 };
  const B = hp.heroGeos().bodyRig;
  const ageBody = age === "young"
    ? { leg: 0.94, torso: 0.90, chestX: 0.92, chestZ: 0.92, hips: 0.90, arm: 0.90 }
    : { leg: 1.0, torso: 1.0, chestX: 1.0, chestZ: 1.0, hips: 1.0, arm: 1.0 };
  const hipY = K0.HIP_Y * K0.LEG_K * ageBody.leg;
  const tY = (y) => hipY + (y - K0.HIP_Y) * K0.TORSO_K * ageBody.torso;

  const root = new THREE.Group();
  const torso = new THREE.Bone(); torso.position.set(0, hipY, 0); root.add(torso);
  const arm = [0, 1].map((i) => {
    const b = new THREE.Bone();
    b.position.set(B.arms[i].sh.x * ageBody.chestX, tY(B.arms[i].sh.y) - hipY, B.arms[i].sh.z * ageBody.chestZ);
    torso.add(b);
    return b;
  });
  const fore = [0, 1].map((i) => {
    const b = new THREE.Bone();
    b.position.set((B.arms[i].el.x - B.arms[i].sh.x) * ageBody.chestX, tY(B.arms[i].el.y) - tY(B.arms[i].sh.y), (B.arms[i].el.z - B.arms[i].sh.z) * ageBody.chestZ);
    arm[i].add(b);
    return b;
  });
  const leg = [0, 1].map((i) => {
    const b = new THREE.Bone();
    b.position.set(B.legs[i].hip.x * ageBody.hips, hipY, 0);
    root.add(b);
    return b;
  });
  const shin = [0, 1].map((i) => {
    const b = new THREE.Bone();
    b.position.set(0, (B.legs[i].knee.y - B.legs[i].hip.y) * K0.LEG_K * ageBody.leg, 0);
    leg[i].add(b);
    return b;
  });

  const { shirt, trousers } = hg.heroGarmentGeos(age);
  const mat = new THREE.MeshBasicMaterial();
  const shirtMesh = new THREE.SkinnedMesh(shirt, mat);
  const trousersMesh = new THREE.SkinnedMesh(trousers, mat);
  root.add(shirtMesh);
  root.add(trousersMesh);

  const help = [0, 1].map((i) => [0, 1, 2].map(() => {
    const b = new THREE.Bone();
    b.position.copy(arm[i].position);
    torso.add(b);
    return b;
  }));
  hg.bindHeroGarments({
    shirtMesh,
    trousersMesh,
    root,
    torso,
    waistRestY: hipY,
    hipRestY: hipY,
    arm: [arm[0], arm[1]],
    fore: [fore[0], fore[1]],
    help: [help[0], help[1]],
    leg: [leg[0], leg[1]],
    shin: [shin[0], shin[1]],
  });

  return { root, torso, arm, fore, leg, shin, shirtMesh, trousersMesh };
}

function skinPositions(mesh) {
  mesh.skeleton.update();
  const geo = mesh.geometry;
  const pos = geo.getAttribute("position");
  const out = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    mesh.applyBoneTransform(i, v);
    out.push(v.clone());
  }
  return out;
}

function avgSpread(pts) {
  const c = new THREE.Vector3();
  for (const p of pts) c.add(p);
  c.divideScalar(pts.length);
  let sum = 0;
  for (const p of pts) sum += p.distanceTo(c);
  return sum / pts.length;
}

const POSES = {
  stand: {},
  raised: { arm: [[0, 0, -2.65], [0, 0, 2.65]], fore: [[0, 0, 0], [0, 0, 0]] },
  climb: { arm: [[-2.2, 0, -0.35], [-1.3, 0, 0.3]], fore: [[-0.5, 0, 0], [-0.9, 0, 0]], leg: [[-0.7, 0, 0], [0.25, 0, 0]], shin: [[0.9, 0, 0], [0.4, 0, 0]] },
  run: { torso: [0.16, 0, 0], arm: [[0.9, 0, 0.12], [-0.9, 0, -0.12]], fore: [[-1.1, 0, 0], [-0.95, 0, 0]], leg: [[-0.85, 0, 0], [0.75, 0, 0]], shin: [[0.65, 0, 0], [0.75, 0, 0]] },
  crouch: { torso: [0.22, 0, 0], leg: [[-1.3, 0, 0], [-1.3, 0, 0]], shin: [[1.45, 0, 0], [1.45, 0, 0]] },
};

test("NUM-178: shoulder/armpit and crotch/knee zones keep volume across posed stances without collapsing", () => {
  for (const age of ["young", "teen"]) {
    const rig = buildHeroSkeleton(age);
    const restShirt = skinPositions(rig.shirtMesh);
    const restTrousers = skinPositions(rig.trousersMesh);

    // Select vertex neighborhoods around left/right shoulders and crotch in rest pose
    const sPos = rig.shirtMesh.geometry.getAttribute("position");
    const tPos = rig.trousersMesh.geometry.getAttribute("position");
    const shL = [], shR = [], crotch = [];
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i), y = sPos.getY(i);
      if (y > 1.04 && y < 1.24 && x < -0.11 && x > -0.24) shL.push(i);
      if (y > 1.04 && y < 1.24 && x > 0.11 && x < 0.24) shR.push(i);
    }
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i), y = tPos.getY(i);
      if (y > 0.66 && y < 0.80 && Math.abs(x) < 0.10) crotch.push(i);
    }
    assert.ok(shL.length > 20 && shR.length > 20 && crotch.length > 20, "expected vertices in shoulder & crotch zones");

    const restSpreadL = avgSpread(shL.map((i) => restShirt[i]));
    const restSpreadR = avgSpread(shR.map((i) => restShirt[i]));
    const restSpreadC = avgSpread(crotch.map((i) => restTrousers[i]));

    for (const [name, p] of Object.entries(POSES)) {
      rig.torso.rotation.set(...(p.torso || [0, 0, 0]));
      for (const i of [0, 1]) {
        rig.arm[i].rotation.set(...(p.arm?.[i] || [0, 0, 0]));
        rig.fore[i].rotation.set(...(p.fore?.[i] || [0, 0, 0]));
        rig.leg[i].rotation.set(...(p.leg?.[i] || [0, 0, 0]));
        rig.shin[i].rotation.set(...(p.shin?.[i] || [0, 0, 0]));
      }
      rig.root.updateMatrixWorld(true);

      const curShirt = skinPositions(rig.shirtMesh);
      const curTrousers = skinPositions(rig.trousersMesh);
      const rL = avgSpread(shL.map((i) => curShirt[i])) / restSpreadL;
      const rR = avgSpread(shR.map((i) => curShirt[i])) / restSpreadR;
      const rC = avgSpread(crotch.map((i) => curTrousers[i])) / restSpreadC;
      assert.ok(rL >= 0.72, `${age} ${name} left shoulder collapsed: ${rL.toFixed(3)}`);
      assert.ok(rR >= 0.72, `${age} ${name} right shoulder collapsed: ${rR.toFixed(3)}`);
      assert.ok(rC >= 0.72, `${age} ${name} crotch collapsed: ${rC.toFixed(3)}`);
    }
  }
});

test("NUM-178: hero shirt garment carries kneeTeamShirt tag for team-shirt colour swapping", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/game/world3d/people/heroProposal.tsx"), "utf8");
  assert.ok(src.includes("HERO_SHIRT_TAG = { kneeShirt: true }"), "HERO_SHIRT_TAG must set kneeShirt: true");
  assert.ok(src.includes('name="heroShirtGarment"'), "shirt SkinnedMesh must be named heroShirtGarment");
  assert.ok(src.includes('name="heroTrousersGarment"'), "trousers SkinnedMesh must be named heroTrousersGarment");
});

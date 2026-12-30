// NUM-178: garments bind to the declared rest pose whenever, and on whichever hero body, they first render.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "vite";

const s = await createServer({
  root: process.cwd(),
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "error",
});
const hg = await s.ssrLoadModule("/src/game/world3d/people/heroGarments.ts");
const hp = await s.ssrLoadModule("/src/game/world3d/people/heroProposal.tsx");
const ts = await s.ssrLoadModule("/src/game/timeSkip.ts");
const THREE = await import(pathToFileURL(path.join(process.cwd(), "node_modules/three/build/three.module.js")).href);
await s.close();

function dimensions(age) {
  const B = hp.heroGeos().bodyRig;
  const AB = ts.buildFor(age);
  const waist = new THREE.Vector3(0, hp.HIP_Y * hp.LEG_K + 0.04, 0);
  const arm = B.arms.map((a) => {
    const dx = hp.torsoPt(a.sh).x * (AB.shoulder - 1);
    const m = (q) => hp.torsoPt(q).add(new THREE.Vector3(dx, 0, 0));
    return { sh: m(a.sh), el: m(a.el) };
  });
  const leg = B.legs.map((l) => {
    const dx = hp.legPt(l.hip).x * (AB.hip - 1);
    const m = (q) => hp.legPt(q).add(new THREE.Vector3(dx, 0, 0));
    return { hip: m(l.hip), knee: m(l.knee) };
  });
  const t = (v, p = new THREE.Vector3()) => [v.x - p.x, v.y - p.y, v.z - p.z];
  return {
    AB,
    rest: {
      waist: t(waist),
      arm: arm.map((a) => t(a.sh, waist)),
      fore: arm.map((a) => t(a.el, a.sh)),
      leg: leg.map((l) => t(l.hip)),
      shin: leg.map((l) => t(l.knee, l.hip)),
    },
  };
}

function body(age = "young") {
  const scene = new THREE.Scene();
  const outer = new THREE.Group();
  const root = new THREE.Group();
  const torso = new THREE.Group();
  scene.add(outer); outer.add(root); root.add(torso);
  const group = (parent) => { const g = new THREE.Group(); parent.add(g); return g; };
  const arm = [group(torso), group(torso)];
  const fore = [group(arm[0]), group(arm[1])];
  const leg = [group(root), group(root)];
  const shin = [group(leg[0]), group(leg[1])];
  const help = [0, 1].map(() => [0, 1, 2].map(() => group(torso)));
  const shirtMesh = new THREE.SkinnedMesh(hg.heroGarmentGeos(age).shirt, new THREE.MeshBasicMaterial());
  const trousersMesh = new THREE.SkinnedMesh(hg.heroGarmentGeos(age).trousers, new THREE.MeshBasicMaterial());
  root.add(shirtMesh, trousersMesh);
  const opts = { shirtMesh, trousersMesh, root, torso, arm, fore, help, leg, shin, waistRestY: 0, hipRestY: 0 };
  const rig = { scene, outer, root, opts };
  setAge(rig, age);
  return rig;
}

function setAge(rig, age) {
  const { AB, rest } = dimensions(age);
  const o = rig.opts;
  o.rest = rest;
  o.bindKey = rest;
  o.waistRestY = rest.waist[1];
  o.hipRestY = rest.leg[0][1];
  o.root.scale.setScalar((1.2 / 1.1) * AB.tall);
  o.torso.position.set(...rest.waist);
  for (let i = 0; i < 2; i++) {
    o.arm[i].position.set(...rest.arm[i]);
    o.fore[i].position.set(...rest.fore[i]);
    o.leg[i].position.set(...rest.leg[i]);
    o.shin[i].position.set(...rest.shin[i]);
    o.leg[i].scale.set(1, 1, 1);
    for (const h of o.help[i]) h.position.copy(o.arm[i].position);
  }
  o.shirtMesh.geometry = hg.heroGarmentGeos(age).shirt;
  o.trousersMesh.geometry = hg.heroGarmentGeos(age).trousers;
}

function runPose(rig) {
  const o = rig.opts;
  o.torso.rotation.set(0.16, 0.08, -0.04);
  o.torso.position.x += 0.03;
  o.torso.position.y += 0.06;
  o.torso.position.z -= 0.02;
  o.root.position.y -= 0.04;
  for (let i = 0; i < 2; i++) {
    const d = i === 0 ? 1 : -1;
    o.arm[i].rotation.set(0.9 * d, 0.1, 0.12);
    o.arm[i].position.y -= 0.01;
    o.arm[i].position.z -= 0.07;
    o.fore[i].rotation.set(-1.1, 0, 0.1 * d);
    o.leg[i].rotation.set(-0.85 * d, 0, 0.05);
    o.leg[i].position.y += 0.05;
    o.leg[i].scale.set(1, 1.06, 1);
    o.shin[i].rotation.set(0.7, 0, 0);
    for (let k = 0; k < 3; k++) {
      o.help[i][k].position.copy(o.arm[i].position);
      o.help[i][k].quaternion.identity().slerp(o.arm[i].quaternion, (k + 1) / 4);
    }
  }
  rig.scene.updateMatrixWorld(true);
}

function snapshot(rig) {
  const out = [];
  rig.root.traverse((o) => out.push([o.position.toArray(), o.quaternion.toArray(), o.scale.toArray()]));
  return out;
}

function close(a, b, label, eps = 1e-5) {
  assert.equal(a.length, b.length, label);
  for (let i = 0; i < a.length; i++) {
    assert.ok(Math.abs(a[i] - b[i]) <= eps, `${label}: element ${i}: ${a[i]} != ${b[i]}`);
  }
}

function sameBinding(a, b, label) {
  for (const name of ["shirtMesh", "trousersMesh"]) {
    const m = a.opts[name], n = b.opts[name];
    assert.ok(m.skeleton && n.skeleton, `${label}: ${name} is bound`);
    close(m.bindMatrix.toArray(), n.bindMatrix.toArray(), `${label} ${name} bind matrix`);
    assert.equal(m.skeleton.boneInverses.length, n.skeleton.boneInverses.length);
    m.skeleton.boneInverses.forEach((inv, i) =>
      close(inv.toArray(), n.skeleton.boneInverses[i].toArray(), `${label} ${name} bone ${i}`));
  }
}

function checkOwnBinding(rig, label) {
  const o = rig.opts;
  assert.deepEqual(o.shirtMesh.skeleton.bones, [o.torso, ...o.help[0], o.arm[0], o.fore[0], ...o.help[1], o.arm[1], o.fore[1]], label);
  assert.deepEqual(o.trousersMesh.skeleton.bones, [o.torso, o.leg[0], o.leg[1], o.shin[0], o.shin[1]], label);
}

function resetExact(rig, age) {
  setAge(rig, age);
  rig.root.traverse((o) => { if (o !== rig.root) o.quaternion.identity(); });
  rig.root.position.y = 0;
  rig.scene.updateMatrixWorld(true);
}

// Apply the same uniform placement to compare the resulting skinned vertices.
function worldVertices(rig, name) {
  rig.scene.updateMatrixWorld(true);
  const mesh = rig.opts[name];
  mesh.skeleton.update();
  const out = [];
  const pos = mesh.geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i += 97) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    mesh.applyBoneTransform(i, v);
    mesh.localToWorld(v);
    rootLocal(rig, v);
    out.push(...v.toArray());
  }
  return out;
}
function rootLocal(rig, v) { rig.root.worldToLocal(v); }

test("NUM-178: binding late in the middle of a run gives the same matrices as binding at rest", () => {
  for (const age of ["young", "teen"]) {
    const rest = body(age), late = body(age);
    hg.bindHeroGarments(rest.opts);
    late.outer.position.set(410, 3, -250);
    late.outer.rotation.y = 1.2;
    runPose(late);
    const before = snapshot(late);
    assert.equal(hg.ensureHeroGarmentsBound(late.opts), true);
    assert.deepEqual(snapshot(late), before, "binding must preserve the active run pose");
    sameBinding(rest, late, age);
    runPose(rest);
    for (const name of ["shirtMesh", "trousersMesh"]) {
      close(worldVertices(rest, name), worldVertices(late, name), `${age} ${name} deformed vertices`, 1e-4);
    }
  }
});

test("NUM-178: a second hero body binds independently when its own joints mount late", () => {
  const main = body("young"), preview = body("teen");
  assert.equal(hg.ensureHeroGarmentsBound(main.opts), true);
  const mainShirt = main.opts.shirtMesh.skeleton;
  const mainTrousers = main.opts.trousersMesh.skeleton;

  const pv = preview.opts;
  pv.root.remove(pv.torso);
  runPose(preview);
  assert.equal(hg.ensureHeroGarmentsBound(pv), false, "wait until the second body's joints are attached");
  assert.ok(!pv.shirtMesh.skeleton && !pv.trousersMesh.skeleton);

  pv.root.add(pv.torso);
  assert.equal(hg.ensureHeroGarmentsBound(pv), true);
  checkOwnBinding(main, "main");
  checkOwnBinding(preview, "preview");
  assert.notEqual(pv.shirtMesh.skeleton, mainShirt);
  assert.equal(main.opts.shirtMesh.skeleton, mainShirt);
  assert.equal(main.opts.trousersMesh.skeleton, mainTrousers);
  sameBindingFresh(preview, "teen");

  // Removing the first body must not affect the second.
  main.root.removeFromParent();
  const second = pv.shirtMesh.skeleton;
  assert.equal(hg.ensureHeroGarmentsBound(pv), true);
  assert.equal(pv.shirtMesh.skeleton, second);

  const src = fs.readFileSync(path.join(process.cwd(), "src/game/world3d/people/heroProposal.tsx"), "utf8");
  assert.match(src, /rest=\{P\.rest\}/);
  assert.equal((src.match(/onBeforeRender=\{ensureBound\}/g) || []).length, 2);
  assert.equal((src.match(/onBeforeShadow=\{ensureBound\}/g) || []).length, 2);
});

function sameBindingFresh(rig, age) {
  const fresh = body(age);
  hg.bindHeroGarments(fresh.opts);
  sameBinding(fresh, rig, age);
}

test("NUM-178: changing from kid to teenager and back rebinds that body's clothes", () => {
  const hero = body("young"), other = body("young");
  hg.ensureHeroGarmentsBound(hero.opts);
  hg.ensureHeroGarmentsBound(other.opts);
  const otherSkeleton = other.opts.shirtMesh.skeleton;

  for (const age of ["teen", "young", "teen"]) {
    resetExact(hero, age);
    runPose(hero);
    const before = snapshot(hero);
    assert.equal(hg.ensureHeroGarmentsBound(hero.opts), true);
    assert.deepEqual(snapshot(hero), before);
    checkOwnBinding(hero, age);
    sameBindingFresh(hero, age);
    const boundNow = hero.opts.shirtMesh.skeleton;
    hg.ensureHeroGarmentsBound(hero.opts);
    assert.equal(hero.opts.shirtMesh.skeleton, boundNow, "an unchanged body is not rebound every frame");
    assert.equal(other.opts.shirtMesh.skeleton, otherSkeleton, "the other body keeps its binding");
  }
});

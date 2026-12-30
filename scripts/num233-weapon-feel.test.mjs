import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import * as THREE from "three";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "num233-"));
const threeUrl = pathToFileURL(join(root, "node_modules/three/build/three.module.js")).href;
const built = new Set();

function build(file) {
  file = resolve(file);
  if (!existsSync(file)) file += ".ts";
  const name = basename(file, ".ts") + ".mjs";
  if (built.has(name)) return "./" + name;
  built.add(name);
  let js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/from\s+["']([^"']+)["']/g, (whole, spec) => {
    if (spec === "three") return 'from "' + threeUrl + '"';
    if (spec.startsWith(".")) return 'from "' + build(resolve(dirname(file), spec)) + '"';
    return whole;
  });
  writeFileSync(join(dir, name), js);
  return "./" + name;
}
const load = (name) => import(pathToFileURL(join(dir, build(join(root, "src/game/world3d", name)))).href);
const M = await load("meleeFeel.ts");
const H = await load("heavySword.ts");
const T = await load("weaponTrail.ts");
const S = await load("spearPose.ts");
after(() => rmSync(dir, { recursive: true, force: true }));

function simulate(spear, kind = 0, heavy = true, fps = 60, chained = false) {
  const dt = 1 / fps;
  const rate = M.meleeRate(spear, kind, heavy, 1, H.HEAVY_RATE);
  let u = 0, t = 0, hit = false;
  while (t < 3) {
    t += dt;
    u += dt * rate;
    if (!hit && u >= 0.82) u = 0.6;
    if (u > (spear ? 0.2 : 0.44) && u < 0.82) hit = true;
    if (u >= 1 || M.canChainSwing(chained, u, hit, !spear, false)) break;
  }
  return { t, hit };
}

test("spear stabs are quick and faster than every swung attack", () => {
  const stab = 1 / M.meleeRate(true, 0, true, 1, H.HEAVY_RATE);
  assert.ok(Math.abs(stab - 0.125) < 1e-9);
  for (let k = 0; k < 4; k++) {
    assert.ok(stab < 1 / M.meleeRate(false, k, true, 1, H.HEAVY_RATE));
    assert.ok(stab < 1 / M.meleeRate(false, k, false, 1, H.HEAVY_RATE));
  }
  assert.ok(stab < 1 / M.meleeRate(false, 1, false, 1, H.HEAVY_RATE));
  assert.ok(M.meleeRate(true, 0, true, 0.62, H.HEAVY_RATE) === M.STAB_RATE);
});

test("swords and other swung weapons are faster while stabs stay ahead", () => {
  const old = [3.45, 3.7, 2.85];
  H.HEAVY_RATE.forEach((r, k) => assert.ok(r > old[k] * 1.3));
  assert.ok(M.LIGHT_SWING_RATE > 4.8);
  assert.equal(M.meleeRate(false, 3, true, 1, H.HEAVY_RATE), 3.2);
  assert.ok(M.meleeRate(false, 0, true, 0.62, H.HEAVY_RATE) < M.meleeRate(false, 0, true, 1, H.HEAVY_RATE));
});

test("every attack has an active hit frame at 20, 30 and 60 fps", () => {
  for (const fps of [20, 30, 60]) {
    for (const spear of [false, true]) {
      for (let k = 0; k < 3; k++) {
        const r = simulate(spear, k, true, fps);
        assert.ok(r.hit, "spear=" + spear + " k=" + k + " fps=" + fps);
        assert.ok(r.t <= 1 / M.meleeRate(spear, k, true, 1, H.HEAVY_RATE) + 2 / fps);
      }
    }
  }
});

test("buffered swings chain sooner only after the hit", () => {
  assert.ok(M.COMBO_WINDOW_S > 0.75);
  for (const k of [0, 1, 2]) {
    assert.ok(M.canBufferSwing("sword", k));
    assert.ok(M.canBufferSwing("axe", k));
    for (const fps of [20, 30, 60]) {
      const full = simulate(false, k, true, fps, false);
      const chain = simulate(false, k, true, fps, true);
      assert.ok(chain.hit);
      assert.ok(chain.t <= full.t);
    }
    assert.ok(simulate(false, k, true, 60, true).t < simulate(false, k, true, 60, false).t);
  }
  assert.equal(M.canBufferSwing("bow", 0), false);
  assert.equal(M.canBufferSwing("sword", 3), false);
  assert.equal(M.canChainSwing(true, 0.9, false, true, false), false);
  assert.equal(M.canChainSwing(true, 0.5, true, true, false), false);
  assert.equal(M.canChainSwing(true, 0.9, true, true, true), false);
  assert.equal(M.canChainSwing(true, 0.9, true, false, false), false);
});

test("each separate attack hits a target once", () => {
  const target = {};
  M.beginMelee(true);
  const first = M.currentMeleeId();
  M.markMeleeHit(target, first);
  M.markWorldMelee("foe", first, 1);
  assert.equal(M.sameMeleeHit(target, first), true);
  assert.equal(M.worldMeleeBlocked("foe", first, 1.01, 1), true);
  M.beginMelee(true);
  const second = M.currentMeleeId();
  assert.equal(M.sameMeleeHit(target, second), false);
  assert.equal(M.newMeleeHit(target, second), true);
  assert.equal(M.worldMeleeBlocked("foe", second, 1.1, 1), false);
});

test("stab draws back, extends straight forward and returns", () => {
  assert.ok(M.stabCurve(0.16).thrust < -0.99);
  assert.equal(M.stabCurve(0.45).thrust, 1);
  assert.equal(M.stabCurve(1).thrust, 0);
});

function blade(type, id = type) {
  const b = new THREE.Group();
  if (type) {
    const gear = new THREE.Group();
    gear.name = "gear";
    const w = new THREE.Group();
    w.userData.heldWeapon = { id, type, tip: 1.05 };
    gear.add(w);
    b.add(gear);
  }
  b.updateMatrixWorld(true);
  return b;
}

for (const type of [null, "sword", "club", "hammer", "spear"]) {
  test("trail is created, reused and fades for " + (type ?? "hero sword"), () => {
    const tr = T.createWeaponTrail();
    const b = blade(type);
    const geometry = tr.mesh.geometry;
    const attr = geometry.getAttribute("position");
    tr.update(b, 1 / 60, false, 0);
    assert.equal(tr.mesh.visible, false);
    for (let i = 0; i < 40; i++) {
      b.rotation.z = i * 0.08;
      if (type === "spear") b.position.y = -i * 0.03;
      tr.update(b, 1 / 120, true, 1);
    }
    assert.equal(tr.mesh.visible, true);
    assert.ok(geometry.drawRange.count > 0);
    assert.ok(tr.samples.length <= T.TRAIL_MAX);
    const count = geometry.drawRange.count;
    assert.ok(count <= geometry.index.count);
    for (let i = 0; i < count; i++) assert.ok(geometry.index.getX(i) < attr.count);
    assert.ok(Array.from(attr.array).every(Number.isFinite));
    assert.ok(Array.from(geometry.getAttribute("color").array).some((v) => v > 0));
    for (let i = 0; i < 20; i++) tr.update(b, 1 / 60, false, 1);
    assert.equal(tr.mesh.visible, false);
    assert.equal(tr.samples.length, 0);
    tr.update(b, 1 / 60, true, 2);
    b.position.x += 0.2;
    tr.update(b, 1 / 60, true, 2);
    assert.equal(tr.mesh.visible, true);
    assert.equal(tr.mesh.geometry, geometry);
    assert.equal(tr.mesh.geometry.getAttribute("position"), attr);
    tr.dispose();
  });
}

function spearRig() {
  const facing = new THREE.Group(), torso = new THREE.Group();
  facing.add(torso);
  torso.position.y = 0.58;
  const add = (p, x, y, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
  };
  const arms = [-1, 1].map((s) => {
    const arm = add(torso, s * 0.228, 0.415, 0.01);
    const fore = add(arm, 0, -0.295, 0.01);
    const hand = add(fore, 0, -0.262, 0.025);
    return { arm, fore, hand, grip: hand, center: new THREE.Vector3(0, -0.055, -0.02) };
  });
  const b = blade("spear");
  arms[1].hand.add(b);
  b.position.set(-0.006, -0.055, -0.02);
  arms[1].grip = b;
  delete arms[1].center;
  return { facing, torso, left: arms[0], right: arms[1], blade: b };
}

test("both hands hold the spear, left hand ahead, and a stab moves straight forward", () => {
  const rig = spearRig();
  const positions = [];
  for (const thrust of [-1, 0, 1]) {
    S.applySpearPose(rig, thrust, 1);
    rig.facing.updateMatrixWorld(true);
    const r = rig.blade.getWorldPosition(new THREE.Vector3());
    const l = rig.left.grip.localToWorld(rig.left.grip && rig.left.center.clone());
    const d = rig.blade.localToWorld(new THREE.Vector3(0, -1, 0)).sub(r).normalize();
    const rel = l.clone().sub(r);
    assert.ok(rel.dot(d) > 0.1);
    assert.ok(rel.addScaledVector(d, -rel.dot(d)).length() < 0.02);
    assert.ok(d.z < -0.9);
    positions.push(r);
  }
  assert.ok(positions[0].z > positions[1].z);
  assert.ok(positions[1].z > positions[2].z);
});

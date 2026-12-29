import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import {
  forwardOf, rightOf, yawToward,
  forwardOfPlus, rightOfPlus, yawTowardPlus,
  minusToPlusYaw, plusToMinusYaw, forgeKingYaw, wrapAngle,
} from "../src/game/world3d/facing.ts";
import { ladderClimbPose } from "../src/game/world3d/climbPose.ts";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const deg = (r) => (r * 180) / Math.PI;

describe("NUM-168 shared facing rule", () => {
  it("-z helpers match where Three.js sends a -z model's face and right side", () => {
    for (const yaw of [0, 0.7, -1.9, Math.PI / 2, Math.PI, 2.8]) {
      const m = new THREE.Matrix4().makeRotationY(yaw);
      const f = new THREE.Vector3(0, 0, -1).applyMatrix4(m);
      const r = new THREE.Vector3(1, 0, 0).applyMatrix4(m);
      const fo = forwardOf(yaw), ro = rightOf(yaw);
      close(fo.x, f.x); close(fo.z, f.z); close(ro.x, r.x); close(ro.z, r.z);
      close(wrapAngle(yawToward(fo.x, fo.z) - yaw), 0);
    }
  });

  it("-z forward matches the hero's real movement rule (WorldCanvas: fx = -sin yaw, fz = -cos yaw)", () => {
    for (const yaw of [0, 1.1, -2.2, 3]) {
      const fo = forwardOf(yaw);
      close(fo.x, -Math.sin(yaw)); close(fo.z, -Math.cos(yaw));
    }
    // yaw 0 walks toward world -z
    close(forwardOf(0).z, -1);
  });

  it("+z helpers match soldiers / Player 2 and convert both ways", () => {
    for (const yaw of [0, 0.4, -2.5, 2.1]) {
      const m = new THREE.Matrix4().makeRotationY(yaw);
      const f = new THREE.Vector3(0, 0, 1).applyMatrix4(m);
      const fp = forwardOfPlus(yaw), rp = rightOfPlus(yaw);
      close(fp.x, f.x); close(fp.z, f.z);
      close(wrapAngle(yawTowardPlus(fp.x, fp.z) - yaw), 0);
      // right is forward turned... check right is perpendicular and on the character's right: forward x up? use cross
      close(fp.x * rp.x + fp.z * rp.z, 0);
      const conv = minusToPlusYaw(yaw);
      const a = forwardOf(yaw), b = forwardOfPlus(conv);
      close(a.x, b.x); close(a.z, b.z);
      const back = plusToMinusYaw(conv);
      close(wrapAngle(back - yaw), 0);
      const rr = rightOf(yaw), rp2 = rightOfPlus(conv);
      close(rr.x, rp2.x); close(rr.z, rp2.z);
    }
  });
});

// ---- Forge intro king, same path math as ForgeCinema.tsx ----
const sm = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const slotPos = (i) => ({ x: 0.32 + i * 0.82 + (i % 2) * 0.12, z: 3.12 + i * 1.18 });
const cage = { x: 0.12, z: -10.55 }, asideR = { x: 6.85, z: -8.15 }, asideL = { x: -6.85, z: -8.15 };
function carry(from, t0, aside, t) {
  const reach = sm(t, t0, t0 + 1.22), lift = sm(t, t0 + 1.05, t0 + 2.0), haul = sm(t, t0 + 1.9, t0 + 3.7), toss = sm(t, t0 + 3.62, t0 + 4.38);
  const gone = t > t0 + 4.45;
  const hanging = !gone && lift > 0.16 && toss < 0.9;
  const grabX = from.x, grabZ = from.z - 0.12;
  const kx = 2.4 + (grabX - 2.4) * reach + (aside.x - grabX) * haul;
  const kz = -6.05 + (grabZ - -6.05) * reach + (aside.z - grabZ) * haul;
  return { kx, kz, moving: reach > 0.04 && haul < 0.98, holding: hanging };
}
const shiftAt = (t) => (t >= 16.15 ? sm(t, 16.15, 17.65) : 0) + (t >= 28.85 ? sm(t, 28.85, 30.4) : 0);
function kingAt(t) {
  const v1 = slotPos(0);
  const v2 = slotPos(Math.max(0, 1 - Math.min(1, shiftAt(t))));
  let k = { kx: 2.45, kz: -7.4, moving: false, holding: false };
  if (t >= 16.15) k = carry(v1, 16.15, asideR, t);
  if (t >= 28.85) { const r = carry(v2, 28.85, asideL, t); k = { ...r, moving: k.moving || r.moving }; }
  return k;
}
function scripted(t) {
  return t > 28.85 && t < 33.8 ? 0.72 : t > 16.2 && t < 21.2 ? -0.72 : t > 24.2 && t < 28.8 ? -1.15 : t > 36.2 ? 1.15 : -0.35;
}

describe("NUM-168 forge king walks toward his victims", () => {
  it("faces within 30 degrees of his motion while approaching, then turns to the cage", () => {
    const dt = 1 / 60;
    let yaw = -0.35;
    let prev = { x: 2.45, z: -7.4 };
    let checked = 0;
    let worst = 0;
    const samples = [];
    for (let t = 8.2; t < 42; t += dt) {
      const k = kingAt(t);
      const approaching = !k.holding && ((t >= 16.15 && t < 17.6) || (t >= 28.85 && t < 30.3));
      const dx = k.kx - prev.x, dz = k.kz - prev.z;
      yaw = forgeKingYaw({ prevYaw: yaw, scriptedYaw: scripted(t), cageYaw: Math.atan2(-(cage.x - k.kx), -(cage.z - k.kz)), holding: k.holding, approaching, dx, dz, dt });
      prev = { x: k.kx, z: k.kz };
      if (approaching && Math.hypot(dx, dz) > 0.002) {
        const f = forwardOf(yaw);
        const ml = Math.hypot(dx, dz);
        const c = Math.max(-1, Math.min(1, (f.x * dx + f.z * dz) / ml));
        const a = deg(Math.acos(c));
        worst = Math.max(worst, a);
        checked++;
      }
      samples.push({ t, yaw, holding: k.holding, kx: k.kx, kz: k.kz });
    }
    assert.ok(checked > 60, "approach frames checked: " + checked);
    assert.ok(worst < 30, "worst angle between facing and motion: " + worst.toFixed(1));
    // once holding for a while, he faces the cage
    for (const t of [18.3, 20.2, 31.0, 33.0]) {
      const s = samples.find((q) => q.t >= t);
      assert.ok(s.holding, "holding at " + t);
      const cageYaw = Math.atan2(-(cage.x - s.kx), -(cage.z - s.kz));
      assert.ok(Math.abs(deg(wrapAngle(s.yaw - cageYaw))) < 3, `cage facing at ${t}: ${deg(wrapAngle(s.yaw - cageYaw)).toFixed(1)}`);
    }
  });
});

// ---- climb pose end points on the authored hero rig (forward = -z) ----
const LEG_K = 0.932;
const hip = new THREE.Vector3(0.095, 0.84 * LEG_K, 0), knee = new THREE.Vector3(0.092, 0.45 * LEG_K, -0.012), ank = new THREE.Vector3(0.094, 0.11 * LEG_K, 0.004);
const sh = new THREE.Vector3(0.2, 1.19, 0), el = new THREE.Vector3(0.2, 0.92, 0.004), wr = new THREE.Vector3(0.192, 0.68, -0.004);
function climbPoints(reach) {
  const p = ladderClimbPose(reach, true, reach);
  const root = new THREE.Group(); root.rotation.x = p.rootX;
  const torso = new THREE.Group(); torso.position.y = 0.58; torso.rotation.x = p.torsoX; root.add(torso);
  const arm = (side, ax, fx) => {
    const A = new THREE.Group(); A.position.set(side * sh.x, sh.y - 0.58, 0); A.rotation.set(ax, side * 0.18, side * 0.28); torso.add(A);
    const F = new THREE.Group(); F.position.copy(el).sub(sh); F.rotation.x = fx; A.add(F);
    const H = new THREE.Object3D(); H.position.copy(wr).sub(el); F.add(H); return H;
  };
  const leg = (side, lx, sx) => {
    const L = new THREE.Group(); L.position.set(side * 0.12, 0.5, 0.08); L.rotation.set(lx, side * 0.1, side * 0.1); root.add(L);
    const S = new THREE.Group(); S.position.copy(knee).sub(hip); S.rotation.x = sx; L.add(S);
    const B = new THREE.Object3D(); B.position.copy(ank).sub(knee); S.add(B);
    const toe = new THREE.Object3D(); toe.position.set(side * 0.095, 0.03, ank.z - 0.13); B.add(toe);
    return { B, S, toe };
  };
  const lh = arm(-1, p.lArm, p.lFore), rh = arm(1, p.rArm, p.rFore);
  const ll = leg(-1, p.lLeg, p.lShin), rl = leg(1, p.rLeg, p.rShin);
  const chest = new THREE.Object3D(); chest.position.set(0, 1.1 - 0.58, 0); torso.add(chest);
  const head = new THREE.Object3D(); head.position.set(0, 1.45 - 0.58, 0); torso.add(head);
  root.updateMatrixWorld(true);
  const g = (o) => o.getWorldPosition(new THREE.Vector3());
  return { p, lh: g(lh), rh: g(rh), la: g(ll.B), ra: g(rl.B), lk: g(ll.S), rk: g(rl.S), lt: g(ll.toe), rt: g(rl.toe), chest: g(chest), head: g(head) };
}

describe("NUM-168 ladder / wall / vine climb faces the ladder", () => {
  it("leans toward the ladder with both hands in front of the torso and feet toward it", () => {
    for (const reach of [-1, -0.5, 0, 0.35, 0.5, 1]) {
      const r = climbPoints(reach);
      assert.ok(r.p.rootX < 0, "root leans forward");
      assert.ok(r.chest.z < -0.1, `chest toward ladder, z=${r.chest.z.toFixed(2)}`);
      assert.ok(r.head.z < -0.1, `head toward ladder, z=${r.head.z.toFixed(2)}`);
      for (const [n, h] of [["left", r.lh], ["right", r.rh]]) {
        assert.ok(h.z < r.chest.z - 0.05, `${n} hand in front of chest at reach ${reach}: hand ${h.z.toFixed(2)} chest ${r.chest.z.toFixed(2)}`);
        assert.ok(h.z < -0.2, `${n} hand on the ladder side`);
      }
      for (const [n, a, toe] of [["left", r.la, r.lt], ["right", r.ra, r.rt]]) {
        assert.ok(a.z < -0.1, `${n} foot toward ladder at reach ${reach}: ${a.z.toFixed(2)}`);
        assert.ok(toe.z < a.z + 0.02, `${n} toes point toward ladder`);
      }
      assert.ok(r.p.lShin < 0 && r.p.rShin < 0, "knees bend the right way");
    }
  });

  it("hands and feet alternate", () => {
    const a = climbPoints(1), b = climbPoints(-1);
    assert.ok(a.lh.y > a.rh.y + 0.1, "reach 1: left hand higher");
    assert.ok(b.rh.y > b.lh.y + 0.1, "reach -1: right hand higher");
    assert.ok(a.ra.y > a.la.y + 0.1, "reach 1: right foot higher (opposite the high hand)");
    assert.ok(b.la.y > b.ra.y + 0.1, "reach -1: left foot higher");
  });
});

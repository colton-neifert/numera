import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import {
  forwardOf, rightOf, yawToward,
  forwardOfPlus, rightOfPlus, yawTowardPlus,
  minusToPlusYaw, plusToMinusYaw, forgeKingYaw, wrapAngle,
} from "../src/game/world3d/facing.ts";
import { ladderClimbPose } from "../src/game/world3d/climbPose.ts";
import { zipPose } from "../src/game/world3d/zipPose.ts";
import { readFileSync } from "node:fs";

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

// ---- climb pose end points on the authored hero rig, in world metres (forward = -z) ----
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const K=.932, HIP=.84, TK=.9757333333333335;
const tp=p=>V(p.x,HIP*K+(p.y-HIP)*TK,p.z);
const lp=p=>V(p.x,p.y*K,p.z);
function real(o,back=0){
 const outer=new THREE.Group();outer.position.z=back;
 const root=new THREE.Group();root.scale.setScalar(1.1);root.rotation.x=o.rx??0;outer.add(root);
 const body=new THREE.Group();body.position.y=-.165/1.1;body.scale.setScalar(1.2/1.1);root.add(body);
 const node=(parent,pos,rot=[0,0,0])=>{const n=new THREE.Object3D();n.position.copy(pos);n.rotation.set(...rot);parent.add(n);return n;};
 const waist=V(0,HIP*K+.04,0);
 const torso=node(body,waist,[o.tx??0,o.ty??0,0]);
 const sh=tp(V(-.188,1.19,0)), el=tp(V(-.2,.92,.004)), wr=tp(V(-.192,.68,-.004));
 const arm=node(torso,sh.clone().sub(waist),[o.a??0,.18,.28]);
 const fore=node(arm,el.clone().sub(sh),[o.f??0,.08,.18]);
 const fist=node(fore,wr.clone().sub(el).add(V(0,-.07,0)));
 const hip=lp(V(-.095,.84,0)),knee=lp(V(-.092,.45,-.012)),ank=lp(V(-.094,.11,.004));
 const leg=node(body,hip,[o.l??0,.1,.1]);
 const shin=node(leg,knee.clone().sub(hip),[o.s??0,0,0]);
 const boot=node(shin,ank.clone().sub(knee));
 const toe=node(boot,V(0,-.06,-.13));
 const sole=node(boot,V(0,-.09,-.04));
 const head=node(torso,V(0,1.43,0).sub(waist));
 const chest=node(torso,V(0,1.05,-.14).sub(waist));
 outer.updateMatrixWorld(true);
 const g=n=>n.getWorldPosition(V(0,0,0));
 return {fist:g(fist),elbow:g(fore),shoulder:g(arm),ankle:g(boot),toe:g(toe),sole:g(sole),knee:g(shin),hip:g(leg),head:g(head),chest:g(chest),waist:g(torso)};
}
const fmt=v=>v.toArray().map(n=>n.toFixed(2)).join(",");

function climbPoints(reach) {
  const p = ladderClimbPose(reach, true, reach);
  // Lookout rung centre: 0.32 m ahead of the old standing spot, now 10 cm further away.
  const l = real({ rx: p.rootX, tx: p.torsoX, a: p.lArm, f: p.lFore, l: p.lLeg, s: p.lShin }, 0.1);
  // The mirrored right side is computed on the same left-side joints; forward and up are identical.
  const r = real({ rx: p.rootX, tx: p.torsoX, a: p.rArm, f: p.rFore, l: p.rLeg, s: p.rShin }, 0.1);
  return { p, lh: l.fist, rh: r.fist, la: l.ankle, ra: r.ankle, lk: l.knee, rk: r.knee, lt: l.toe, rt: r.toe, chest: l.chest, head: l.head, waist: l.waist, shoulder: l.shoulder };
}

describe("NUM-168 ladder / wall / vine climb faces the ladder", () => {
  it("stays nearly upright with both hands in front of the torso and feet toward the ladder", () => {
    const ladder = -0.42;
    for (const reach of [-1, -0.75, -0.5, -0.25, 0, 0.35, 0.5, 0.75, 1]) {
      const r = climbPoints(reach);
      assert.ok(r.p.rootX < 0 && r.p.torsoX <= 0, "leans slightly forward");
      assert.ok(r.p.rootX >= -0.08 && r.p.torsoX >= -0.08, "nearly upright");
      assert.ok(r.chest.z < r.waist.z, "chest leans toward ladder");
      assert.ok(r.chest.z > ladder + 0.1, `chest clear of ladder, z=${r.chest.z.toFixed(2)}`);
      for (const [n, h] of [["left", r.lh], ["right", r.rh]]) {
        assert.ok(h.z < r.chest.z - 0.05, `${n} hand in front of chest at reach ${reach}: hand ${h.z.toFixed(2)} chest ${r.chest.z.toFixed(2)}`);
        assert.ok(h.z > ladder - 0.04 && h.z < ladder + 0.12, `${n} hand at the ladder, reach ${reach}: ${h.z.toFixed(2)}`);
      }
      for (const [n, a, toe] of [["left", r.la, r.lt], ["right", r.ra, r.rt]]) {
        assert.ok(a.z < r.waist.z - 0.1, `${n} foot toward ladder at reach ${reach}: ${a.z.toFixed(2)}`);
        assert.ok(toe.z < a.z + 0.02, `${n} toes point toward ladder`);
        assert.ok(toe.z > ladder - 0.05, `${n} foot does not pass through ladder, reach ${reach}: ${toe.z.toFixed(2)}`);
      }
      for (const [sh, th] of [[r.p.lShin, r.p.lLeg], [r.p.rShin, r.p.rLeg]]) {
        assert.ok(sh < 0 && sh >= -1.3, "knees bend moderately the right way");
        assert.ok(th > 0 && th <= 1.2, "no chair-like thigh lift");
      }
    }
    const end = climbPoints(1);
    assert.ok(Math.abs(end.lh.y - end.head.y) < 0.2, "high hand near head height");
    assert.ok(Math.abs(end.rh.y - end.chest.y) < 0.2, "low hand near chest height");
    assert.ok(end.p.lShin > -0.4, "lower leg almost straight");
  });

  it("hands and feet alternate", () => {
    const a = climbPoints(1), b = climbPoints(-1);
    assert.ok(a.lh.y > a.rh.y + 0.1, "reach 1: left hand higher");
    assert.ok(b.rh.y > b.lh.y + 0.1, "reach -1: right hand higher");
    assert.ok(a.ra.y > a.la.y + 0.1, "reach 1: right foot higher (opposite the high hand)");
    assert.ok(b.la.y > b.ra.y + 0.1, "reach -1: left foot higher");
  });
});


describe("NUM-168 zipline faces the direction of travel", () => {
  it("travels from the tree house toward the landing with the -z facing rule", async () => {
    const zip = readFileSync(new URL("../src/game/world3d/zipPlay.tsx", import.meta.url), "utf8");
    assert.ok(zip.includes("return Math.atan2(-(e.x - s.x), -(e.z - s.z));"));
    assert.ok(zip.includes("live.yaw = zipYaw();"));
    const field = await import("../src/game/world3d/field.ts");
    const start = { x: field.TREE_HOME.x + field.TREE_HW - 0.72, z: field.TREE_HOME.z + field.TREE_HD + field.TREE_DECK_D * 0.62 };
    const dx = field.ZIP_LAND.x - start.x, dz = field.ZIP_LAND.z - start.z;
    const yaw = yawToward(dx, dz), f = forwardOf(yaw), len = Math.hypot(dx, dz);
    close(f.x, dx / len);
    close(f.z, dz / len);
    const chest = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    assert.ok((chest.x * dx + chest.z * dz) / len > 0.999, "chest faces travel");
  });

  it("hangs with hands overhead and in front, and legs trailing behind", () => {
    const actors = readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
    const block = actors.slice(actors.indexOf("if (hero && live.zipping && !act) {")).slice(0, 300);
    assert.ok(block.includes("zipPose("));
    for (const e of [-1, -0.5, 0, 0.5, 1]) {
      const p = zipPose(e);
      assert.ok(p.rootX < 0 && p.torsoX <= 0, "negative pitch leans forward");
      for (const leg of [p.lLegX, p.rLegX]) {
        const r = real({ rx: p.rootX, tx: p.torsoX, a: p.armX, f: p.foreX, l: leg, s: p.shinX }, p.rootZ * 1.1);
        assert.ok(r.fist.y > r.head.y + 0.1, "hands above head");
        assert.ok(r.fist.z < r.head.z && r.head.z - r.fist.z < 0.3, "hands slightly in front of head");
        assert.ok(r.ankle.z > r.hip.z + 0.1, "legs trail behind hips");
        assert.ok(p.shinX < 0, "knees bend naturally");
        assert.ok(Math.abs(r.fist.z) < 0.15, "hands near the zipline's horizontal position: " + r.fist.z);
      }
    }
  });
});

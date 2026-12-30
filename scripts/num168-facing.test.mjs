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
    await import("./_tsregister.mjs");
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


// ---- swimming: run the hero's actual baseline and swimming branches from actors.tsx ----
import ts from "typescript";
import { divePose, readSwimBody, surfaceSwimPose, swimBlend, swimBreath } from "../src/game/world3d/swimPose.ts";

function swimRig(yaw = 0) {
  const actors = readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
  const marker = actors.indexOf("// Neutral baseline every frame:");
  const a = actors.lastIndexOf("    if (hero) {", marker);
  const b = actors.indexOf("    if (hero && live.bigDaddy && !act) {", marker);
  const c = actors.indexOf("    if (hero && live.swim && !act) {");
  const d = actors.indexOf("    if (hero && live.climbing && !act) {", c);
  assert.ok(marker >= 0 && a >= 0 && b > a && c > b && d > c, "swimming sections found in actors.tsx");
  assert.ok(actors.indexOf("if (hero && root.current) blendPose(dt);") > d, "pose blending runs after the pose frame");
  const code = ts.transpileModule("function frame(dt) {\n" + actors.slice(a, b) + actors.slice(c, d) + "\n}", {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;

  const outer = new THREE.Group();
  outer.rotation.y = yaw;
  const n = { root: new THREE.Group() };
  const add = (name, parent, pos = V(0, 0, 0)) => {
    const o = new THREE.Object3D();
    o.position.copy(pos);
    parent.add(o);
    n[name] = o;
    return o;
  };
  outer.add(n.root);
  n.root.scale.setScalar(1.1);
  const body = add("body", n.root, V(0, -0.165 / 1.1, 0));
  body.scale.setScalar(1.2 / 1.1);
  const waist = V(0, HIP * K + 0.04, 0);
  add("torso", body, waist);
  add("head", n.torso, V(0, 1.3 + HIP * (K - 1.013), 0).sub(waist));
  add("face", n.head, V(0, 0.092 * 1.2, -0.094 * 1.2));
  add("mouth", n.head, V(0, (0.092 - 0.6 * 0.099) * 1.2, -0.08 * 1.2));
  add("back", n.torso, V(0, 0.2, 0.2));
  for (const [L, sd] of [["l", -1], ["r", 1]]) {
    const sh = tp(V(sd * 0.188, 1.19, 0)), el = tp(V(sd * 0.2, 0.92, 0.004)), wr = tp(V(sd * 0.192, 0.68, -0.004));
    add(L + "Arm", n.torso, sh.clone().sub(waist));
    add(L + "Fore", n[L + "Arm"], el.clone().sub(sh));
    add(L + "Hand", n[L + "Fore"], wr.clone().sub(el));
    add(L + "Fist", n[L + "Hand"], V(0, -0.07, 0));
    const hip = lp(V(sd * 0.095, 0.84, 0)), knee = lp(V(sd * 0.092, 0.45, -0.012)), ank = lp(V(sd * 0.094, 0.11, 0.004));
    add(L + "Leg", body, hip);
    add(L + "Shin", n[L + "Leg"], knee.clone().sub(hip));
    add(L + "Boot", n[L + "Shin"], ank.clone().sub(knee));
  }
  const live = { swim: true, speed: 0, swimPhase: 0, swimBreath: 0, diveU: 0, pulling: false, grounded: false, mounted: false };
  const phase = { current: 0 };
  const env = {
    hero: true, live, act: null, phase, hopY: { current: 0 }, pullZ: { current: 0 }, PULL_REACH: 0,
    bodyLift: { current: n.body }, divePose, readSwimBody, surfaceSwimPose, swimBlend, swimBreath, bootTilt: { current: false },
    setArms: (lx, ly, lz, rx, ry, rz) => { n.lArm.rotation.set(lx, ly, lz); n.rArm.rotation.set(rx, ry, rz); },
  };
  for (const k of ["root", "torso", "head", "lArm", "rArm", "lFore", "rFore", "lHand", "rHand", "lLeg", "rLeg", "lShin", "rShin", "lBoot", "rBoot"]) {
    env[k] = { current: n[k] };
  }
  const frame = new Function(...Object.keys(env), code + "\nreturn frame;")(...Object.values(env));
  const pos = (k) => n[k].getWorldPosition(V(0, 0, 0));
  const f = forwardOf(yaw);
  const forward = new THREE.Vector3(f.x, 0, f.z);
  const along = (k) => pos(k).dot(forward);
  const dir = (k, x, y, z) => V(x, y, z).applyQuaternion(n[k].getWorldQuaternion(new THREE.Quaternion())).normalize();
  const set = (state, stroke = 0, t = 0) => {
    Object.assign(live, { swim: true, diveU: 0 }, state);
    const spd = Math.abs(live.speed);
    const dt = 1 / 60;
    live.swimPhase = stroke - dt * (1.1 + 3.1 * Math.min(1, spd / 6));
    if (!live.swim) live.swimPhase = stroke;
    phase.current = t;
    frame(dt);
    outer.updateMatrixWorld(true);
  };
  return { n, live, set, pos, along, dir, forward };
}

// The animation writes anchor coordinates; heroProposal.tsx maps them onto the visible body.
// Use the visible body's mouth and back when measuring against the water surface.
function visiblePoint(r, point) {
  const torso = r.n.torso;
  const anchorY = torso.position.y;
  torso.position.y = HIP * K + 0.04 + (anchorY - 0.58) / (1.2 / 1.1);
  torso.updateMatrixWorld(true);
  let result;
  if (point === "mouth") {
    const y = (1.392 - 0.6 * 0.099 - 1.3) * 1.2;
    result = r.n.head.localToWorld(V(0, y, -0.075 * 1.2));
  } else if (point === "back") {
    result = torso.localToWorld(V(0, tp(V(0, 1.08, 0)).y - (HIP * K + 0.04), 0.162 * 0.68));
  } else {
    result = r.n[point].getWorldPosition(V(0, 0, 0));
  }
  torso.position.y = anchorY;
  torso.updateMatrixWorld(true);
  return result;
}

function assertCrawlOnSurface(r, water, label = "") {
  const back = visiblePoint(r, "back").y - water;
  const waist = visiblePoint(r, "torso").y - water;
  assert.ok(back > -0.04 && back < 0.05, label + (label ? " " : "") + " back is at the water surface: " + back.toFixed(3));
  assert.ok(waist < -0.1 && waist > -0.3, label + (label ? " " : "") + " waist stays under the water: " + waist.toFixed(3));
}

describe("NUM-168 hero swims the right way up", () => {
  const water = 1; // the hero's position is MAIN_SWIM_SINK (1 m) under the surface
  const samples = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 4);

  it("crawls chest down, head first along his travel, breathing above water with hands reaching forward", () => {
    for (const yaw of [0, 1.1, -2.2, Math.PI]) {
      const r = swimRig(yaw);
      for (const s of samples) {
        r.set({ speed: 4 }, s, s);
        assert.ok(r.dir("torso", 0, 0, -1).y < -0.9, "chest points down");
        assert.ok(r.pos("back").y > r.pos("torso").y, "back and stowed equipment are above the torso");
        for (const foot of ["lBoot", "rBoot"]) {
          assert.ok(r.along("head") > r.along(foot) + 1, "head is ahead of feet along travel");
        }
        assertCrawlOnSurface(r, water);
        for (const hand of ["lFist", "rFist"]) {
          assert.ok(r.along(hand) > r.along("torso") + 0.3, hand + " reaches forward of the waist: " + fmt(r.pos(hand)));
        }
      }
      // Check every other stroke's breath. Between breaths the face may drop into the water.
      for (const cycle of [0, 1]) {
        for (const f of [0.64, 0.67, 0.7, 0.73, 0.76]) {
          r.set({ speed: 4 }, (cycle + f) * Math.PI * 4, 0);
          assert.ok(r.live.swimBreath > 0.8, "breath phase at " + f);
          const mouth = visiblePoint(r, "mouth").y - water;
          assert.ok(mouth > 0.03 && mouth < 0.12, "mouth clears the water to breathe: " + mouth.toFixed(3));
        }
        r.set({ speed: 4 }, (cycle + 0.7) * Math.PI * 4);
        const breathing = visiblePoint(r, "mouth").y;
        r.set({ speed: 4 }, (cycle + 0.2) * Math.PI * 4);
        assert.equal(r.live.swimBreath, 0, "not breathing between breaths");
        assert.ok(visiblePoint(r, "mouth").y < breathing - 0.03, "head lowers between breaths");
      }
      r.set({ speed: 4 }, Math.PI / 2);
      assert.ok(r.along("lFist") > r.along("head"), "left hand reaches past the head");
      r.set({ speed: 4 }, Math.PI * 1.5);
      assert.ok(r.along("rFist") > r.along("head"), "right hand reaches past the head");
    }
  });

  it("lies flat at normal swimming speed with his head above the water and feet submerged", () => {
    for (const speed of [1.5, 1.56, -1.56]) assert.equal(swimBlend(speed), 1);
    assert.equal(swimBlend(0), 0);
    close(swimBlend(0.75), 0.5, 1e-9);
    const r = swimRig();
    for (const speed of [1.5, 1.56]) {
      for (const s of samples) {
        r.set({ speed }, s, s);
        // The head joint is at the neck; measure the visible face.
        const head = visiblePoint(r, "face").y - water;
        assert.ok(head > 0, "head above water: " + head.toFixed(3));
        for (const foot of ["lBoot", "rBoot"]) {
          const y = r.pos(foot).y - water;
          assert.ok(y <= 1e-6, foot + " at or below water: " + y.toFixed(3));
        }
      }
    }
  });

  it("treads water upright with both hands in front", () => {
    const r = swimRig(0.7);
    for (const s of samples) {
      r.set({ speed: 0 }, s, s);
      assert.ok(r.pos("head").y > r.pos("torso").y + 0.4, "upright");
      assert.ok(r.dir("torso", 0, 0, -1).dot(r.forward) > 0.95, "chest faces forward");
      for (const hand of ["lFist", "rFist"]) {
        assert.ok(r.along(hand) > r.along("torso") + 0.2, hand + " in front while treading");
      }
      assert.equal(r.n.root.position.z, 0);
    }
  });

  it("keeps stroke timing, speed blending, breathing and water-entry splashes", () => {
    const r = swimRig();
    r.set({ speed: 0.75 }, 1.2, 0.4);
    close(r.live.swimPhase, 1.2, 1e-9);
    const half = surfaceSwimPose(0.5, 1.2, 0.4);
    assert.deepEqual(r.n.lArm.rotation.toArray().slice(0, 3), half.lArm);

    const breath = 0.7 * Math.PI * 4;
    r.set({ speed: 4 }, breath);
    assert.ok(r.live.swimBreath > 0.99, "breathes every other stroke");
    const turned = r.n.head.rotation.y;
    r.set({ speed: 4 }, 0.2 * Math.PI * 4);
    assert.equal(r.live.swimBreath, 0);
    assert.ok(Math.abs(turned - r.n.head.rotation.y) > 0.25, "head turns to breathe");

    for (const [entry, hand] of [[Math.PI, "lFist"], [Math.PI * 2, "rFist"]]) {
      r.set({ speed: 4 }, entry - 0.8);
      const before = r.pos(hand).y;
      r.set({ speed: 4 }, entry);
      const at = r.pos(hand).y;
      r.set({ speed: 4 }, entry + 0.2);
      const after = r.pos(hand).y;
      assert.ok(before > water, hand + " recovers above water before the splash");
      assert.ok(at <= water && before > at && at > after, hand + " enters the water at the splash phase");
    }
    const fx = readFileSync(new URL("../src/game/world3d/waterFx.tsx", import.meta.url), "utf8");
    assert.ok(fx.includes("const stroke = Math.floor(sw / Math.PI);"));
  });

  it("dives face down and resets the root offset on leaving the water", () => {
    const r = swimRig();
    for (const s of samples) {
      r.set({ speed: 4, diveU: 1 }, s, s);
      assert.ok(r.dir("torso", 0, 0, -1).y < -0.9, "diving chest down");
      assert.ok(r.along("head") > r.along("lBoot") + 0.8, "diving head first");
    }
    r.set({ speed: 4 }, 0);
    assert.ok(r.n.root.position.z > 0.5);
    r.set({ swim: false, speed: 0 }, 0);
    assert.equal(r.n.root.position.z, 0, "leaving the water clears the swimming offset");
    assert.equal(r.n.root.rotation.x, 0);
  });

  it("stretches out flat with extended, alternating legs on the surface and underwater", () => {
    const r = swimRig();
    for (const under of [false, true]) {
      for (const speed of under ? [0, 4] : [1.5, 1.56, 2.6, 4]) {
        for (const s of samples) {
          r.set({ speed, diveU: under ? 1 : 0 }, s, s);
          if (under) {
            assert.ok(Math.abs(r.pos("head").y - r.pos("torso").y) < 0.06, "diving torso lies flat");
            assert.ok(Math.abs(r.n.torso.rotation.x) < 1e-9, "diving torso is not hunched");
          } else {
            assertCrawlOnSurface(r, water);
            const f = ((r.live.swimPhase / (Math.PI * 4)) % 1 + 1) % 1;
            const breathing = f > 0.55 && f < 0.85;
            const spine = r.pos("head").sub(r.pos("torso"));
            const tilt = Math.abs(deg(Math.asin(spine.y / spine.length())));
            // A slight upward slope raises the head; breathing raises the chest a little more.
            assert.ok(tilt <= (breathing ? 20 : 13), "torso stays close to level: " + tilt.toFixed(2) + " degrees");
            const bend = r.n.torso.rotation.x;
            if (breathing) assert.ok(bend >= -1e-9 && bend <= 0.13, "torso only lifts slightly to breathe: " + bend);
            else assert.ok(Math.abs(bend) < 1e-9, "torso is not hunched");
          }
          for (const L of ["l", "r"]) {
            const hip = r.pos(L + "Leg"), knee = r.pos(L + "Shin"), boot = r.pos(L + "Boot");
            assert.ok(r.along(L + "Boot") < r.along(L + "Shin") && r.along(L + "Shin") < r.along(L + "Leg"), "legs trail behind");
            assert.ok(hip.distanceTo(boot) > 0.97 * (hip.distanceTo(knee) + knee.distanceTo(boot)), "legs extended");
            assert.ok(Math.abs(boot.y - hip.y) < 0.25, "legs stay close to the body's horizontal line");
          }
        }
        r.set({ speed, diveU: under ? 1 : 0 }, Math.PI / 6, Math.PI / 10.8);
        const left = r.pos("lBoot").y, right = r.pos("rBoot").y;
        assert.ok(Math.abs(left - right) > 0.04, "legs kick alternately");
      }
    }
  });

  it("keeps the shield on his back while swimming", () => {
    const actors = readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
    const start = actors.indexOf("    const onArm = ");
    const end = actors.indexOf("    // Run 148 SONG_LESSON: the teacher plays", start);
    assert.ok(start >= 0 && end > start);
    const code = ts.transpileModule(actors.slice(start, end), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    for (const swim of [false, true]) {
      for (const shieldUp of [false, true]) {
        const live = { hasShield: true, shieldUp, gliding: false, ocarina: false };
        const shield = { current: new THREE.Group() }, shieldUpG = { current: new THREE.Group() };
        new Function("hero", "swim", "riding", "tumbling", "live", "armCarry", "shield", "shieldUpG", "blockCount", "blockSeen", "blockKick", "dt", code)(
          true, swim, false, false, live, { current: 1 }, shield, shieldUpG, () => 0, { current: 0 }, { current: 0 }, 1 / 60);
        if (swim) {
          assert.equal(shield.current.visible, true, "back shield visible");
          assert.equal(shieldUpG.current.visible, false, "forearm shield hidden");
        } else {
          assert.equal(shieldUpG.current.visible, true, "on land the carried shield returns to the arm");
        }
      }
    }
  });
});

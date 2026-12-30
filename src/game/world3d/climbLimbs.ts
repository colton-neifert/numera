import * as THREE from "three";
import { live } from "./live";
import { sampleH } from "./lush/grid";
import { gradeAt } from "./cliffClimb";
import { roofMantleNow } from "./cliffPlay";

/**
 * Run 423 CLIMB_SPIDER (Payton 12/8: "he should hold the same spot, his hands stay in the same spot even while he's
 * moving, like he's pulling from that spot ... kind of like a spider"). While the hero climbs a rock face (live.climbing
 * === "cliff") each hand and foot is PLANTED on a hold on the wall, fixed in world space. The body slides between the
 * holds; a limb only moves when it is stretched too far, then it reaches to a new hold. The four limbs move in diagonal
 * pairs (right hand + left foot, then left hand + right foot), one pair at a time, so one pair is always planted.
 *
 * The arms and legs are solved with a plain 2-bone IK on the hero's own joints (arm/fore, leg/shin groups) AFTER the
 * normal pose has been written and eased, so nothing lags or slips. The same code is cheap (a few matrix updates and
 * a dozen vector ops a frame; the wall is only raycast when a limb steps).
 */
type Obj = THREE.Object3D;
export type ClimbParts = {
  torso: Obj | null;
  root: Obj | null;
  lArm: Obj | null;
  rArm: Obj | null;
  lFore: Obj | null;
  rFore: Obj | null;
  lHand: Obj | null;
  rHand: Obj | null;
  lLeg: Obj | null;
  rLeg: Obj | null;
  lShin: Obj | null;
  rShin: Obj | null;
  lBoot: Obj | null;
  rBoot: Obj | null;
};

// Limb indices: 0 left hand, 1 right hand, 2 left foot, 3 right foot.
const LH = 0, RH = 1, LF = 2, RF = 3;
const PAIRS: [number, number][] = [
  [RH, LF],
  [LH, RF],
];
const STEP_S = 0.2; // seconds a limb takes to reach its new hold
const FOOT_DELAY = 0.05;
const SOLID_PLANE_D = 0.42;
/** Run 447 SOLID_POSE: on a house wall / trunk / rock the hands reach well above the shoulders (lead hand +0.46 m, other
 *  +0.22 m) and re-reach once a hand has sunk to shoulder height, so he climbs arms-up instead of pushing down. */
const SOLID_HAND_HI = 0.58;
const SOLID_HAND_LO = 0.34;
const SOLID_REGRAB = 0.04;
/** QA log (dev only): every plant and step with the shoulder/hip height and the hold height. */
type ClimbLog = { t: number; ev: string; i: number; jy: number; hy: number; d: number; bx: number; by: number; bz: number };
const climbLog: ClimbLog[] = [];
if (typeof window !== "undefined" && import.meta.env?.DEV) (window as unknown as { __climbLog?: ClimbLog[] }).__climbLog = climbLog;
function logHold(ev: string, i: number, hold: THREE.Vector3) {
  if (!import.meta.env?.DEV) return;
  const u = live.solidWall;
  const d = u ? (hold.x - J[i].x) * u.ux + (hold.z - J[i].z) * u.uz : 0;
  climbLog.push({ t: +live.playT.toFixed(2), ev, i, jy: +J[i].y.toFixed(3), hy: +hold.y.toFixed(3), d: +d.toFixed(3), bx: +live.x.toFixed(3), by: +live.y.toFixed(3), bz: +live.z.toFixed(3) });
  if (climbLog.length > 200) climbLog.splice(0, climbLog.length - 200);
}
const HAND_OFF = 0.1; // wrist off the rock face (the fist hangs below it, against the rock)
const FOOT_OFF = 0.19; // ankle off the face (toe box touches)

export const climbState = {
  active: false,
  planted: false,
  w: 0,
  steps: 0,
  holds: [0, 1, 2, 3].map(() => new THREE.Vector3()),
  from: [0, 1, 2, 3].map(() => new THREE.Vector3()),
  to: [0, 1, 2, 3].map(() => new THREE.Vector3()),
  t: [-1, -1, -1, -1] as number[], // < 0 planted; otherwise seconds into the step (negative start delay via `wait`)
  wait: [0, 0, 0, 0] as number[],
  pos: [0, 1, 2, 3].map(() => new THREE.Vector3()), // where each end effector is drawn this frame
  stretch: [0, 0, 0, 0] as number[],
  prev: new THREE.Vector3(),
  hadPrev: false,
  stale: false,
  vUp: 0,
  vLat: 0,
};
if (typeof window !== "undefined") (window as unknown as { __climbIK?: unknown }).__climbIK = climbState;
const S = climbState;

const _u = new THREE.Vector3();
const _l = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const J = [0, 1, 2, 3].map(() => new THREE.Vector3()); // shoulder / hip world
const M = [0, 1, 2, 3].map(() => new THREE.Vector3()); // elbow / knee
const W = [0, 1, 2, 3].map(() => new THREE.Vector3()); // wrist / ankle (solved)
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _n = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _rq = new THREE.Quaternion();
const _body = new THREE.Vector3();
let heroGroup: Obj | null = null;
const LEN = [0, 0, 0, 0].map(() => [0, 0]);
/**
 * NUM-89 Run 552 CLEAN_CLIMB_RIG (Kal: arms and legs twist / splay while climbing): each limb's elbow / knee pole is
 * smoothed over time (it used to flip the frame the body crossed a hold, twisting the shoulder and wrist), and the
 * reach target is kept just short of a locked-straight limb so the joints stay connected.
 */
export const POLE_SMOOTH = 10;
export const REACH_K = 0.96;
const POLE = [0, 1, 2, 3].map(() => new THREE.Vector3());
const poleSet = [false, false, false, false];
/** Ease a limb's pole toward its target this frame (exponential, frame-rate independent); returns the smoothed unit pole. */
export function smoothPole(cur: THREE.Vector3, want: THREE.Vector3, dt: number, fresh: boolean) {
  if (fresh || cur.lengthSq() < 1e-8) cur.copy(want);
  else cur.lerp(want, 1 - Math.exp(-dt * POLE_SMOOTH));
  if (cur.lengthSq() < 1e-8) cur.copy(want);
  return cur.normalize();
}

/** Wall point at height y reached by marching along (ux, uz) from (x, z). Writes P (surface) and N (outward normal). */
function wallPoint(x: number, y: number, z: number, ux: number, uz: number, P: THREE.Vector3, N: THREE.Vector3) {
  let d0 = -0.6;
  let found = false;
  let lo = d0;
  let hi = d0;
  for (let d = d0; d <= 1.8; d += 0.06) {
    if (sampleH(x + ux * d, z + uz * d) >= y) {
      hi = d;
      found = true;
      break;
    }
    lo = d;
  }
  let d = 0.5;
  if (live.solidWall) {
    // Run 437 CLIMB_SOLIDS: a house wall, rock or trunk is not in the heightfield, so the march above finds no face and the
    // holds fell to the ground (arms hanging, standing pose). Use a vertical plane SOLID_PLANE_D ahead of him instead.
    const sw = live.solidWall;
    // Run 447: the real face point (fx, fz) when known; the old fixed plane otherwise.
    d = sw.fx != null ? (sw.fx - x) * sw.ux + (sw.fz - z) * sw.uz : SOLID_PLANE_D;
    N.set(-sw.ux, 0, -sw.uz);
    P.set(x + sw.ux * d, y, z + sw.uz * d);
    return;
  }
  if (found) {
    if (hi === d0) d = d0;
    else {
      for (let i = 0; i < 5; i++) {
        const m = (lo + hi) / 2;
        if (sampleH(x + ux * m, z + uz * m) >= y) hi = m;
        else lo = m;
      }
      d = hi;
    }
  }
  const px = x + ux * d;
  const pz = z + uz * d;
  const g = gradeAt(sampleH, px, pz);
  // Heightfield normal (-hx, 1, -hz), normalised. Where the face is not steep enough to trust, fall back to "straight out".
  N.set(-g.gx, 1, -g.gz).normalize();
  if (N.y > 0.8) N.set(-ux, 0.35, -uz).normalize();
  P.set(px, found ? y : sampleH(px, pz), pz);
}

function isHand(i: number) {
  return i < 2;
}

/** The point on the wall a limb should reach for: `high` is the lead position ahead of the body, otherwise the lower one. */
function slot(i: number, high: boolean, out: THREE.Vector3) {
  const hand = isHand(i);
  const side = Math.sign(_a.copy(J[i]).sub(_body).dot(_l)) || (i % 2 ? 1 : -1);
  const lead = 0.2;
  const solidOn = Boolean(live.solidWall);
  // Run 447: on a wall the feet stand lower under the hips (-0.5 / -0.76) so the knees bend, not fold into a squat.
  const dUp = hand ? (solidOn ? (high ? SOLID_HAND_HI : SOLID_HAND_LO) : high ? 0.24 : -0.1) : solidOn ? (high ? -0.5 : -0.76) : high ? -0.26 : -0.5;
  const latOff = hand ? side * 0.03 : side * 0.05; // hands a touch wider than the shoulders, feet near the hips
  const ahead = Math.min(1, Math.hypot(S.vUp, S.vLat) / 0.25);
  const upLead = (S.vUp / (Math.hypot(S.vUp, S.vLat) || 1)) * lead * ahead * (high ? 1 : 0.3);
  const latLead = (S.vLat / (Math.hypot(S.vUp, S.vLat) || 1)) * lead * ahead * 0.8;
  const x = J[i].x + _l.x * (latOff + latLead);
  const z = J[i].z + _l.z * (latOff + latLead);
  const y = J[i].y + dUp + upLead;
  wallPoint(x, y, z, _u.x, _u.z, out, _n);
  out.addScaledVector(_n, hand ? HAND_OFF : FOOT_OFF);
}

/** Aim `bone` so its child (local offset `child`) points along world direction `dir`, with `parent` already up to date. */
function aim(bone: Obj, parent: Obj, child: THREE.Vector3, dir: THREE.Vector3, w: number) {
  parent.getWorldQuaternion(_pq);
  _pq.invert();
  _b.copy(dir).applyQuaternion(_pq).normalize();
  _c.copy(child).normalize();
  _q.setFromUnitVectors(_c, _b);
  if (w < 1) {
    _q2.copy(bone.quaternion).slerp(_q, w);
    _q.copy(_q2);
  }
  bone.quaternion.copy(_q);
  bone.updateWorldMatrix(false, false);
}

/** 2-bone solve: shoulder `s`, target `t`, bone lengths a / b, pole direction; writes the elbow into `e` and the reachable wrist into `w`. */
function solve(s: THREE.Vector3, t: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, e: THREE.Vector3, w: THREE.Vector3) {
  _d.copy(t).sub(s);
  let dist = _d.length() || 1e-4;
  _d.multiplyScalar(1 / dist);
  const maxD = a + b - 1e-3;
  const minD = Math.abs(a - b) + 0.02;
  dist = Math.max(minD, Math.min(maxD, dist));
  w.copy(s).addScaledVector(_d, dist);
  const x = (a * a - b * b + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  // Pole component perpendicular to the limb axis.
  _pole.copy(pole);
  _pole.addScaledVector(_d, -_pole.dot(_d));
  if (_pole.lengthSq() < 1e-6) _pole.set(-_d.z, 0, _d.x);
  _pole.normalize();
  e.copy(s).addScaledVector(_d, x).addScaledVector(_pole, h);
}

function ease(u: number) {
  return u * u * (3 - 2 * u);
}

/**
 * Run after the hero's normal pose is final for the frame. Returns true when it drove the arms and legs.
 * `dt` is the frame time in seconds.
 */
export function climbLimbs(P: ClimbParts, dtIn: number): boolean {
  const on = live.climbing === "cliff" && P.torso && P.root && P.lArm && P.rArm && P.lFore && P.rFore && P.lHand && P.rHand && P.lLeg && P.rLeg && P.lShin && P.rShin && P.lBoot && P.rBoot;
  if (!on) {
    if (S.active) {
      S.active = false;
      S.planted = false;
      S.hadPrev = false;
      S.w = 0;
      poleSet.fill(false);
    }
    return false;
  }
  const dt = Math.min(Math.max(dtIn, 0), 0.05);
  S.active = true;
  // NUM-206: during the roof pull-up the ledge pull-up pose (actors) drives the limbs; no spider holds on the wall.
  if (roofMantleNow()) {
    S.planted = false;
    S.w = 0;
    S.hadPrev = false;
    return false;
  }
  const leaping = live.cliffLeap > 0 && live.cliffLeap < 1;
  if (leaping) {
    // The lunge uses its own free-limb pose; afterwards he plants fresh holds.
    S.planted = false;
    S.w = 0;
    S.hadPrev = false;
    return false;
  }
  const torso = P.torso!;
  const arms = [P.lArm!, P.rArm!];
  const fores = [P.lFore!, P.rFore!];
  const hands = [P.lHand!, P.rHand!];
  const legs = [P.lLeg!, P.rLeg!];
  const shins = [P.lShin!, P.rShin!];
  const boots = [P.lBoot!, P.rBoot!];

  // The hero controller moves the group AFTER this frame's pose code, so place it where it WILL be when drawn: if `live`
  // is already this frame's, use it; if the group still sits on last frame's `live`, step on by the last displacement.
  if (!heroGroup || !heroGroup.parent) {
    let o: Obj | null = torso;
    while (o && !o.userData?.heroRoot) o = o.parent;
    heroGroup = o;
  }
  _u.set(-Math.sin(live.yaw), 0, -Math.cos(live.yaw));
  _l.set(_u.z, 0, -_u.x);
  const stepX = S.hadPrev ? live.x - S.prev.x : 0;
  const stepY = S.hadPrev ? live.y - S.prev.y : 0;
  const stepZ = S.hadPrev ? live.z - S.prev.z : 0;
  if (heroGroup) {
    const gp = heroGroup.position;
    const stale = Math.abs(gp.x - live.x) + Math.abs(gp.y - live.y) + Math.abs(gp.z - live.z) < 1e-6;
    S.stale = stale;
    if (stale) gp.set(live.x + stepX, live.y + stepY, live.z + stepZ);
    else gp.set(live.x, live.y, live.z);
  }

  torso.updateWorldMatrix(true, false);
  for (let s = 0; s < 2; s++) {
    arms[s].updateWorldMatrix(false, false);
    fores[s].updateWorldMatrix(false, false);
    hands[s].updateWorldMatrix(false, false);
    legs[s].updateWorldMatrix(false, false);
    shins[s].updateWorldMatrix(false, false);
    boots[s].updateWorldMatrix(false, false);
    // Joint positions and bone lengths (the lengths do not change with pose).
    J[s].setFromMatrixPosition(arms[s].matrixWorld);
    _a.setFromMatrixPosition(fores[s].matrixWorld);
    _b.setFromMatrixPosition(hands[s].matrixWorld);
    LEN[s][0] = J[s].distanceTo(_a);
    LEN[s][1] = _a.distanceTo(_b);
    J[2 + s].setFromMatrixPosition(legs[s].matrixWorld);
    _a.setFromMatrixPosition(shins[s].matrixWorld);
    _b.setFromMatrixPosition(boots[s].matrixWorld);
    LEN[2 + s][0] = J[2 + s].distanceTo(_a);
    LEN[2 + s][1] = _a.distanceTo(_b);
  }
  _body.setFromMatrixPosition(torso.matrixWorld);

  // Body velocity on the face (m/s up, m/s to his left), smoothed: it leads where the next hold goes.
  if (S.hadPrev && dt > 1e-4) {
    const up = stepY / dt;
    const lat = (stepX * _l.x + stepZ * _l.z) / dt;
    const k = 1 - Math.exp(-dt * 8);
    S.vUp += (up - S.vUp) * k;
    S.vLat += (lat - S.vLat) * k;
  } else {
    S.vUp = 0;
    S.vLat = 0;
  }
  S.prev.set(live.x, live.y, live.z);
  S.hadPrev = true;

  // NUM-135 PINE_CLIMB (Kal t1888u): at the top of a pine he holds the top with his hand and leans out; his left foot
  // still touches the trunk and his right foot hangs free. Fixed holds, no stepping, while live.pineTop is set.
  const pineTop = live.pineTop;
  if (pineTop && live.solidWall) {
    const sw = live.solidWall;
    const dFace = sw.fx != null ? (sw.fx - live.x) * sw.ux + (sw.fz - live.z) * sw.uz : SOLID_PLANE_D;
    const put = (i: number, lat: number, y: number, out: number) => {
      const side = Math.sign(_a.copy(J[i]).sub(_body).dot(_l)) || (i % 2 ? 1 : -1);
      S.holds[i].set(J[i].x + sw.ux * (dFace + out) + _l.x * side * lat, y, J[i].z + sw.uz * (dFace + out) + _l.z * side * lat);
      S.t[i] = -1;
      S.wait[i] = 0;
    };
    // Right hand up on the top of the trunk (just under the tip), left hand lower on the trunk in front of the chest.
    put(RH, 0.02, Math.max(J[RH].y + 0.3, Math.min(pineTop.topY - 0.25, J[RH].y + 0.62)), HAND_OFF);
    put(LH, 0.04, J[LH].y + 0.12, HAND_OFF);
    // Left foot pressed on the trunk below the hips; right foot hangs down and a little back, off the trunk.
    put(LF, 0.02, J[LF].y - 0.62, FOOT_OFF);
    const sideR = Math.sign(_a.copy(J[RF]).sub(_body).dot(_l)) || 1;
    S.holds[RF].set(J[RF].x - sw.ux * 0.12 + _l.x * sideR * 0.06, J[RF].y - 0.8, J[RF].z - sw.uz * 0.12 + _l.z * sideR * 0.06);
    S.t[RF] = -1;
    S.planted = true;
    S.w = Math.min(1, S.w + dt / 0.25);
    for (let i = 0; i < 4; i++) S.pos[i].copy(S.holds[i]);
  } else {
  if (!S.planted) {
    // First frame on the face (or after a leap): both pairs plant. Right hand + left foot high, left hand + right foot low.
    for (let i = 0; i < 4; i++) {
      slot(i, i === RH || i === LF, S.holds[i]);
      S.t[i] = -1;
      logHold("plant", i, S.holds[i]);
    }
    S.planted = true;
    S.w = 0;
  }
  S.w = Math.min(1, S.w + dt / 0.2);

  // Which limbs are stretched? A pair steps when one of its limbs is near full reach and the other pair is planted.
  let stepping = false;
  for (let i = 0; i < 4; i++) if (S.t[i] >= 0 || S.wait[i] > 0) stepping = true;
  for (let i = 0; i < 4; i++) {
    const reach = LEN[i][0] + LEN[i][1];
    S.stretch[i] = J[i].distanceTo(S.holds[i]) / reach;
  }
  if (!stepping) {
    let best = -1;
    let bestNeed = 0;
    for (let p = 0; p < 2; p++) {
      let need = Math.max(S.stretch[PAIRS[p][0]] / 0.9, S.stretch[PAIRS[p][1]] / 0.93);
      // Run 447: on a solid the hand of this pair re-reaches once it has sunk to shoulder height (arms-up climbing).
      if (live.solidWall) {
        const h = PAIRS[p][0];
        if (S.holds[h].y < J[h].y + SOLID_REGRAB) need = Math.max(need, 1.2 + (J[h].y - S.holds[h].y));
      }
      if (need > 1 && need > bestNeed) {
        best = p;
        bestNeed = need;
      }
    }
    if (best >= 0) {
      for (const i of PAIRS[best]) {
        // A limb already comfortable stays put; only the stretched one(s) and its partner if it is also a bit long.
        const thr = isHand(i) ? 0.9 : 0.93;
        if (S.stretch[i] < thr * 0.72 && bestNeed < 1.12) continue;
        S.from[i].copy(S.holds[i]);
        slot(i, true, S.to[i]);
        S.t[i] = 0;
        logHold("step", i, S.to[i]);
        S.wait[i] = isHand(i) ? 0 : FOOT_DELAY;
      }
      S.steps++;
    }
  }
  // Advance steps.
  for (let i = 0; i < 4; i++) {
    if (S.wait[i] > 0) {
      S.wait[i] = Math.max(0, S.wait[i] - dt);
      S.pos[i].copy(S.holds[i]);
      continue;
    }
    if (S.t[i] >= 0) {
      S.t[i] += dt;
      const u = Math.min(1, S.t[i] / STEP_S);
      const e = ease(u);
      S.pos[i].lerpVectors(S.from[i], S.to[i], e);
      // Lift off the wall a little mid-step (toward the camera side of the face).
      S.pos[i].addScaledVector(_u, -Math.sin(u * Math.PI) * 0.12);
      if (u >= 1) {
        S.holds[i].copy(S.to[i]);
        S.pos[i].copy(S.holds[i]);
        S.t[i] = -1;
      }
    } else S.pos[i].copy(S.holds[i]);
  }
  }

  // ---- IK ----
  const w = ease(S.w);
  for (let s = 0; s < 2; s++) {
    for (const i of [s, 2 + s]) {
      const hand = isHand(i);
      const out = Math.sign(_a.copy(J[i]).sub(_body).dot(_l)) || (s ? 1 : -1);
      // Run 447: on a house wall the elbows point out to the side and a little down (a climber's reach), not straight down.
      if (hand && live.solidWall) _pole.set(0, -0.45, 0).addScaledVector(_l, out * 1.0).addScaledVector(_u, -0.25);
      else if (hand) _pole.set(0, -1, 0).addScaledVector(_l, out * 0.4).addScaledVector(_u, -0.15);
      else if (live.solidWall) _pole.copy(_u).multiplyScalar(0.6).addScaledVector(_l, out * 0.75).addScaledVector(_up, 0.1);
      else _pole.copy(_u).addScaledVector(_l, out * 0.45).addScaledVector(_up, 0.15);
      smoothPole(POLE[i], _pole.normalize(), dt, !poleSet[i]);
      poleSet[i] = true;
      // Keep the target inside REACH_K of full reach (no locked, popping limb).
      _c.copy(S.pos[i]).sub(J[i]);
      const lim = (LEN[i][0] + LEN[i][1]) * REACH_K;
      if (_c.length() > lim) _c.setLength(lim);
      _c.add(J[i]);
      solve(J[i], _c, LEN[i][0], LEN[i][1], POLE[i], M[i], W[i]);
      const top = hand ? arms[s] : legs[s];
      const mid = hand ? fores[s] : shins[s];
      const end = hand ? hands[s] : boots[s];
      const topParent = hand ? torso : (top.parent as Obj);
      _d.copy(M[i]).sub(J[i]);
      aim(top, topParent, mid.position, _d, w);
      _d.copy(W[i]).sub(M[i]);
      aim(mid, top, end.position, _d, w);
      if (!hand) {
        // Foot: keep the sole level with the body (toes into the wall) whatever the shin's angle.
        _rq.identity();
        P.root!.getWorldQuaternion(_rq);
        mid.getWorldQuaternion(_pq).invert();
        _q.copy(_pq).multiply(_rq);
        if (w < 1) {
          _q2.copy(end.quaternion).slerp(_q, w);
          _q.copy(_q2);
        }
        end.quaternion.copy(_q);
        end.updateWorldMatrix(false, false);
      }
    }
  }
  return true;
}

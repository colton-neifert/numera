import * as THREE from "three";

/**
 * NUM-183 ARM_GUARD: no villager ever stands with both arms stuck straight out sideways (a T).
 * Runs in FolkRig after every pose layer has written the bones, so it works whatever set the arms.
 * If both upper arms sit more than ~60 degrees from hanging, point nearly straight out to their own side,
 * nearly level, mirror each other and the elbows are straight, for longer than 0.35 s, both arms ease down
 * to a relaxed hang with a slight elbow bend. Intended poses are left alone: arms up (cheer), arms forward
 * (hug, carrying, sweeping, picking), bent elbows, one-armed poses (waving), and riding / mounting.
 * A pose can opt out explicitly with setArmGuardOptOut(id, true).
 */

export const ARM_GUARD = {
  /** Seconds a T must hold before the arms are eased down. */
  hold: 0.35,
  /** Seconds to ease from the T down to the relaxed hang. */
  ease: 0.25,
  /** Upper arm must be at least this far from hanging (degrees). */
  fromHangDeg: 60,
  /** Upper arm must be within this many degrees of pointing straight out to its own side. */
  sideDeg: 30,
  /** Elbow is straight when the forearm is within this many degrees of the upper arm. */
  straightDeg: 30,
  /** Mirror symmetry: largest allowed difference between the mirrored arm directions. */
  mirror: 0.3,
  /** Relaxed hang: upper arm a little out from the body and a little forward (radians). */
  hangOut: 0.12,
  hangFwd: 0.06,
  /** Relaxed hang: elbow bend (radians). */
  elbow: 0.32,
} as const;

export type ArmGuardState = {
  /** Seconds the T has held so far. */
  t: number;
  /** 0..1 how far the arms are eased toward the relaxed hang. */
  k: number;
  /** True while the guard is holding the arms down. */
  active: boolean;
};

export function makeArmGuardState(): ArmGuardState {
  return { t: 0, k: 0, active: false };
}

const optOut = new Set<string>();
/** Let a villager (by moodId) hold both arms out on purpose. */
export function setArmGuardOptOut(id: string, out = true) {
  if (out) optOut.add(id);
  else optOut.delete(id);
}
export function armGuardOptedOut(id?: string) {
  return Boolean(id && (optOut.has(id) || /scarecrow/i.test(id)));
}

export type ArmJoints = { torso: number; armL: number; armR: number; foreL: number; foreR: number; handL: number; handR: number };

const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
const _u = new THREE.Vector3(), _f = new THREE.Vector3();
const _tq = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _pq = new THREE.Quaternion(), _lq = new THREE.Quaternion(), _want = new THREE.Quaternion();
const _e = new THREE.Euler();
const DOWN = new THREE.Vector3(0, -1, 0);

type ArmRead = { ux: number; uy: number; uz: number; elbow: number; ok: boolean };

/** Direction of the upper arm and forearm in torso space. */
function readArm(b: THREE.Bone[], sh: number, el: number, ha: number, out: ArmRead) {
  b[sh]!.getWorldPosition(_p0);
  b[el]!.getWorldPosition(_p1);
  b[ha]!.getWorldPosition(_p2);
  _u.subVectors(_p1, _p0);
  _f.subVectors(_p2, _p1);
  const lu = _u.length(), lf = _f.length();
  if (!(lu > 1e-6) || !(lf > 1e-6) || !Number.isFinite(lu) || !Number.isFinite(lf)) {
    out.ok = false;
    return out;
  }
  _u.divideScalar(lu).applyQuaternion(_qi);
  _f.divideScalar(lf).applyQuaternion(_qi);
  out.ux = _u.x; out.uy = _u.y; out.uz = _u.z;
  out.elbow = _u.dot(_f);
  out.ok = Number.isFinite(out.ux + out.uy + out.uz + out.elbow);
  return out;
}

const _L: ArmRead = { ux: 0, uy: 0, uz: 0, elbow: 0, ok: false };
const _R: ArmRead = { ux: 0, uy: 0, uz: 0, elbow: 0, ok: false };

/** True when the bones currently show both arms stuck straight out sideways (a T). */
export function isStuckSideArms(b: THREE.Bone[], J: ArmJoints): boolean {
  const torso = b[J.torso];
  if (!torso || !b[J.armL] || !b[J.armR] || !b[J.foreL] || !b[J.foreR] || !b[J.handL] || !b[J.handR]) return false;
  torso.updateWorldMatrix(true, true);
  torso.getWorldQuaternion(_tq);
  _qi.copy(_tq).invert();
  const L = readArm(b, J.armL, J.foreL, J.handL, _L);
  const R = readArm(b, J.armR, J.foreR, J.handR, _R);
  if (!L.ok || !R.ok) return false;
  const G = ARM_GUARD;
  const hangCos = Math.cos((G.fromHangDeg * Math.PI) / 180);
  const sideCos = Math.cos((G.sideDeg * Math.PI) / 180);
  const straightCos = Math.cos((G.straightDeg * Math.PI) / 180);
  // Angle from hanging: dot(dir, down) = -dir.y.
  if (-L.uy > hangCos || -R.uy > hangCos) return false;
  // Straight out to its own side: left arm toward -X, right arm toward +X.
  if (-L.ux < sideCos || R.ux < sideCos) return false;
  if (L.elbow < straightCos || R.elbow < straightCos) return false;
  // Mirror symmetry across the body's middle.
  if (Math.abs(L.ux + R.ux) > G.mirror || Math.abs(L.uy - R.uy) > G.mirror || Math.abs(L.uz - R.uz) > G.mirror) return false;
  return true;
}

function easeArm(b: THREE.Bone[], sh: number, el: number, side: -1 | 1, k: number) {
  const G = ARM_GUARD;
  const upper = b[sh]!, fore = b[el]!;
  // Relaxed hang in the arm's parent (torso) space: identity is straight down on this rig.
  _e.set(G.hangFwd, 0, -side * G.hangOut, "XYZ");
  _want.setFromEuler(_e);
  upper.quaternion.slerp(_want, k);
  _e.set(G.elbow, 0, 0, "XYZ");
  _want.setFromEuler(_e);
  fore.quaternion.slerp(_want, k);
}

/**
 * Call once per frame after all pose layers. Returns true when the guard moved the arms this frame.
 * skip: an intended pose that may hold the arms out (riding, mounting, dismounting).
 */
export function guardFolkArms(b: THREE.Bone[], J: ArmJoints, dt: number, st: ArmGuardState, moodId?: string, skip = false): boolean {
  const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
  if (skip || armGuardOptedOut(moodId)) {
    st.t = 0; st.k = 0; st.active = false;
    return false;
  }
  const stuck = isStuckSideArms(b, J);
  if (stuck) st.t += step;
  else st.t = 0;
  if (st.t > ARM_GUARD.hold) st.active = true;
  if (!stuck) st.active = false;
  if (!st.active) {
    st.k = 0;
    return false;
  }
  st.k = Math.min(1, st.k + step / ARM_GUARD.ease + (st.k === 0 ? 0.15 : 0));
  const k = st.k * st.k * (3 - 2 * st.k);
  easeArm(b, J.armL, J.foreL, -1, k);
  easeArm(b, J.armR, J.foreR, 1, k);
  return true;
}
void _pq; void _lq; void DOWN;

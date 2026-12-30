/** Two-handed spear: the right hand drives the rear of the shaft, the left hand guides the front. */
import * as THREE from "three";
import { solveTwoBone } from "./heavySword";

export type SpearArm = {
  arm: THREE.Object3D;
  fore: THREE.Object3D;
  hand: THREE.Object3D;
  /** Object and local point whose position must sit on the shaft. */
  grip: THREE.Object3D;
  center?: THREE.Vector3;
};

export type SpearRig = {
  facing: THREE.Object3D;
  torso: THREE.Object3D;
  left: SpearArm;
  right: SpearArm;
  blade: THREE.Object3D;
};

export type HeldWeaponInfo = { id: string; type: string; tip: number };

/** Metadata stored by HeldGear on the weapon this particular hero actually carries. */
export function heldGearInfo(blade: THREE.Object3D | null | undefined): HeldWeaponInfo | null {
  if (!blade) return null;
  for (const c of blade.children) {
    if (c.name !== "gear") continue;
    if (!c.visible) return null;
    for (const w of c.children) {
      const info = w.userData.heldWeapon as HeldWeaponInfo | undefined;
      if (info) return info;
    }
  }
  return null;
}

export function isHeldSpear(blade: THREE.Object3D | null | undefined): boolean {
  return heldGearInfo(blade)?.type === "spear";
}

const V = () => new THREE.Vector3();
const mid = V(), dir = V(), worldDir = V(), target = V(), aim = V(), actual = V();
const pL = V(), pR = V(), pole = V(), xAxis = V(), yAxis = V(), zAxis = V();
const tmpA = V(), tmpB = V(), right = V();
const qWorld = new THREE.Quaternion(), qParent = new THREE.Quaternion();
const mat = new THREE.Matrix4();
const zero = new THREE.Vector3();

function gripPoint(a: SpearArm, torso: THREE.Object3D, out: THREE.Vector3) {
  out.copy(a.center ?? zero);
  a.grip.localToWorld(out);
  return torso.worldToLocal(out);
}
function originIn(o: THREE.Object3D, torso: THREE.Object3D, out: THREE.Vector3) {
  out.setFromMatrixPosition(o.matrixWorld);
  return torso.worldToLocal(out);
}

function solveArm(a: SpearArm, torso: THREE.Object3D, to: THREE.Vector3, lenA: number, lenB: number, side: number) {
  pole.set(side * 0.85, -0.65, 0.2).normalize();
  // Express the outward elbow direction in the torso's frame.
  pole.applyQuaternion(aPose.facingQ);
  pole.applyQuaternion(aPose.torsoInvQ);
  aim.copy(to);
  for (let i = 0; i < 5; i++) {
    solveTwoBone(a.arm, a.fore, aim, lenA, lenB, pole);
    torso.updateMatrixWorld(true);
    gripPoint(a, torso, actual);
    tmpA.copy(to).sub(actual);
    if (tmpA.lengthSq() < 1e-10) break;
    aim.add(tmpA);
  }
}

const aPose = { facingQ: new THREE.Quaternion(), torsoInvQ: new THREE.Quaternion() };

const lenA = new THREE.Vector3(), lenB = new THREE.Vector3(), lenC = new THREE.Vector3();
const leftLen: [number, number] = [0, 0], rightLen: [number, number] = [0, 0];

/** Upper arm and forearm -> grip lengths in torso units. */
function lengths(a: SpearArm, torso: THREE.Object3D, out: [number, number]) {
  originIn(a.arm, torso, lenA);
  originIn(a.fore, torso, lenB);
  gripPoint(a, torso, lenC);
  out[0] = lenA.distanceTo(lenB);
  out[1] = lenB.distanceTo(lenC);
}

/**
 * Pose both arms. `thrust` is -1 (drawn back) .. 0 (ready) .. +1 (fully extended).
 * `level` lowers the spear from its ready angle to the forward stabbing line.
 */
export function applySpearPose(rig: SpearRig, thrust = 0, level = 0) {
  const { facing, torso, left, right: r, blade } = rig;
  for (const a of [left, r]) a.hand.quaternion.identity();
  torso.updateWorldMatrix(true, true);

  facing.getWorldQuaternion(aPose.facingQ);
  torso.getWorldQuaternion(qParent);
  aPose.torsoInvQ.copy(qParent).invert();

  originIn(left.arm, torso, pL);
  originIn(r.arm, torso, pR);
  mid.copy(pL).add(pR).multiplyScalar(0.5);

  lengths(left, torso, leftLen);
  lengths(r, torso, rightLen);
  const [la, lb] = leftLen;
  const [ra, rb] = rightLen;
  const L = (la + lb + ra + rb) / 2;

  const toTorso = (v: THREE.Vector3) => v.applyQuaternion(aPose.facingQ).applyQuaternion(aPose.torsoInvQ);
  // Idle ready angle: forward and up. Stabbing line: nearly level, straight ahead.
  dir.set(-0.34, 0.32 + (0.02 - 0.32) * level, -1).normalize();
  toTorso(dir);

  // Ready position of the right hand, beside the right hip / lower chest.
  target.set(0.30, -0.27 - 0.02 * level, -0.10);
  toTorso(target);
  target.multiplyScalar(L).add(mid);
  if (level > 0) {
    // Shift the ready stab position forward and up a little before moving along the shaft.
    tmpB.set(-0.03, 0.07, -0.04).multiplyScalar(L * level);
    toTorso(tmpB);
    target.add(tmpB);
  }
  target.addScaledVector(dir, L * (thrust < 0 ? 0.10 * thrust : 0.27 * thrust));
  solveArm(r, torso, target, ra, rb, 1);

  // Point the blade's -Y axis along the spear.
  worldDir.copy(dir);
  // Convert torso direction to world using the torso matrix (orientation only).
  yAxis.copy(worldDir).applyQuaternion(torso.getWorldQuaternion(qParent)).negate().normalize();
  right.set(1, 0, 0).applyQuaternion(aPose.facingQ);
  zAxis.crossVectors(right, yAxis).normalize();
  xAxis.crossVectors(yAxis, zAxis).normalize();
  mat.makeBasis(xAxis, yAxis, zAxis);
  qWorld.setFromRotationMatrix(mat);
  if (blade.parent) {
    blade.parent.getWorldQuaternion(qParent);
    blade.quaternion.copy(qParent.invert().multiply(qWorld));
  } else blade.quaternion.copy(qWorld);
  torso.updateMatrixWorld(true);

  // Left hand goes further up the actual shaft toward the spearhead.
  const info = heldGearInfo(blade);
  let spacing = L * 0.46;
  originIn(blade, torso, target);
  if (info) {
    tmpB.set(0, -info.tip, 0);
    blade.localToWorld(tmpB);
    torso.worldToLocal(tmpB);
    spacing = Math.min(spacing, tmpB.distanceTo(target) * 0.48);
  }
  target.addScaledVector(dir, spacing);
  solveArm(left, torso, target, la, lb, -1);
}

/** Catching his breath: both hands rest on the knees while the right hand still carries the spear. */
export function applyTiredPose(rig: SpearRig, leftKnee: THREE.Object3D, rightKnee: THREE.Object3D) {
  const { facing, torso, left, right: r, blade } = rig;
  left.hand.quaternion.identity();
  r.hand.quaternion.identity();
  torso.updateWorldMatrix(true, true);
  // The legs are siblings of the torso: refresh their current animated positions too.
  leftKnee.updateWorldMatrix(true, false);
  rightKnee.updateWorldMatrix(true, false);
  facing.getWorldQuaternion(aPose.facingQ);
  torso.getWorldQuaternion(qParent);
  aPose.torsoInvQ.copy(qParent).invert();
  lengths(left, torso, leftLen);
  lengths(r, torso, rightLen);
  tmpB.set(0, 0.045, 0).applyQuaternion(aPose.facingQ).applyQuaternion(aPose.torsoInvQ);
  originIn(leftKnee, torso, target);
  target.add(tmpB);
  solveArm(left, torso, target, leftLen[0], leftLen[1], -1);
  originIn(rightKnee, torso, target);
  tmpB.set(0, 0.045, 0).applyQuaternion(aPose.facingQ).applyQuaternion(aPose.torsoInvQ);
  target.add(tmpB);
  solveArm(r, torso, target, rightLen[0], rightLen[1], 1);

  dir.set(0.22, -0.3, -1).normalize();
  yAxis.copy(dir).applyQuaternion(aPose.facingQ).negate();
  right.set(1, 0, 0).applyQuaternion(aPose.facingQ);
  right.addScaledVector(yAxis, -right.dot(yAxis)).normalize();
  zAxis.crossVectors(right, yAxis).normalize();
  xAxis.crossVectors(yAxis, zAxis).normalize();
  mat.makeBasis(xAxis, yAxis, zAxis);
  qWorld.setFromRotationMatrix(mat);
  if (blade.parent) {
    blade.parent.getWorldQuaternion(qParent);
    blade.quaternion.copy(qParent.invert().multiply(qWorld));
  } else blade.quaternion.copy(qWorld);
  torso.updateMatrixWorld(true);
}

/** Keep a reusable rig description so posing doesn't allocate every frame. */
export function createSpearRig(): SpearRig {
  const arm = (): SpearArm => {
    const o = new THREE.Object3D();
    return { arm: o, fore: o, hand: o, grip: o };
  };
  const o = new THREE.Object3D();
  return { facing: o, torso: o, left: arm(), right: arm(), blade: o };
}

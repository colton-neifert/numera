/** NUM-186: reversible overlay. The normal animation gets its own transforms back before every frame. */
import * as THREE from "three";

type Saved = {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  appliedPosition?: THREE.Vector3;
  appliedQuaternion?: THREE.Quaternion;
};
type SavedVisible = { before: boolean; applied: boolean };

export class KneeOverlay {
  private saved = new Map<THREE.Object3D, Saved>();
  private hidden = new Map<THREE.Object3D, SavedVisible>();

  get active() {
    return this.saved.size > 0 || this.hidden.size > 0;
  }

  save(o: THREE.Object3D | null | undefined) {
    if (!o || this.saved.has(o)) return;
    this.saved.set(o, { position: o.position.clone(), quaternion: o.quaternion.clone() });
  }

  setVisible(o: THREE.Object3D | null | undefined, visible: boolean) {
    if (!o) return;
    const old = this.hidden.get(o);
    if (old) {
      if (o.visible !== old.applied) old.before = o.visible;
      old.applied = visible;
    } else this.hidden.set(o, { before: o.visible, applied: visible });
    o.visible = visible;
  }

  hide(o: THREE.Object3D | null | undefined) {
    this.setVisible(o, false);
  }

  /** Remember what was written, so a later change by React (a new age or size) is kept. */
  seal() {
    for (const [o, s] of this.saved) {
      s.appliedPosition = o.position.clone();
      s.appliedQuaternion = o.quaternion.clone();
    }
  }

  savedQuaternion(o: THREE.Object3D | null | undefined) {
    return o ? this.saved.get(o)?.quaternion : undefined;
  }

  /** Ease between normal posing (0) and kneeling (1). */
  blend(w: number, skipPosition: THREE.Object3D[] = [], from?: Map<THREE.Object3D, THREE.Quaternion>) {
    for (const [o, s] of this.saved) {
      if (!skipPosition.includes(o)) o.position.lerpVectors(s.position, o.position, w);
      const base = from?.get(o) ?? s.quaternion;
      _blendQ.copy(o.quaternion);
      o.quaternion.copy(base).slerp(_blendQ, w);
    }
  }

  restore() {
    for (const [o, s] of this.saved) {
      if (!s.appliedPosition || o.position.equals(s.appliedPosition)) o.position.copy(s.position);
      if (!s.appliedQuaternion || o.quaternion.equals(s.appliedQuaternion)) o.quaternion.copy(s.quaternion);
      o.updateMatrix();
    }
    for (const [o, v] of this.hidden) if (o.visible === v.applied) o.visible = v.before;
    this.saved.clear();
    this.hidden.clear();
  }
}

const _blendQ = new THREE.Quaternion();

export function shiftWorldY(o: THREE.Object3D, dy: number) {
  if (!dy) return;
  const parent = o.parent;
  if (!parent) o.position.y += dy;
  else {
    o.updateWorldMatrix(true, false);
    const p = o.getWorldPosition(new THREE.Vector3());
    const a = parent.worldToLocal(p.clone());
    p.y += dy;
    const b = parent.worldToLocal(p);
    o.position.add(b.sub(a));
  }
  o.updateWorldMatrix(false, true);
}

/** Lower or raise the body until the lowest point of the kneeling shins and boots is on the pitch. */
export function groundKneeling(
  move: THREE.Object3D,
  shins: THREE.Object3D[],
  level: number,
  kneeRadius: number,
  useMeshes = true,
) {
  move.updateWorldMatrix(true, true);
  let low = Infinity;
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (const shin of shins) {
    let meshLow = Infinity;
    if (useMeshes) {
      shin.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        const pos = m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh ? m.geometry?.attributes.position : undefined;
        if (!pos) return;
        const e = m.matrixWorld.elements;
        for (let i = 0; i < pos.count; i++) {
          const y = e[1]! * pos.getX(i) + e[5]! * pos.getY(i) + e[9]! * pos.getZ(i) + e[13]!;
          if (y < meshLow) meshLow = y;
        }
      });
    }
    if (!Number.isFinite(meshLow)) {
      shin.getWorldPosition(v);
      shin.getWorldScale(s);
      meshLow = v.y - kneeRadius * Math.abs(s.x || 1);
    }
    low = Math.min(low, meshLow);
  }
  if (!Number.isFinite(low)) return 0;
  const dy = level - low;
  shiftWorldY(move, dy);
  return dy;
}

/** Point the palm at a target in the upper arm's parent space. */
export function reachArm(
  arm: THREE.Object3D,
  fore: THREE.Object3D,
  hand: THREE.Object3D,
  palm: THREE.Vector3,
  target: THREE.Vector3,
  pole: THREE.Vector3,
) {
  hand.quaternion.identity();
  const upperRest = fore.position.clone();
  const lowerRest = palm.clone().multiply(hand.scale).add(hand.position);
  const a = upperRest.length();
  const b = lowerRest.length();
  const n = target.clone().sub(arm.position);
  let d = n.length();
  if (a < 1e-6 || b < 1e-6 || d < 1e-6) return;
  n.divideScalar(d);
  d = Math.max(Math.abs(a - b) + 1e-4, Math.min(a + b - 1e-4, d));
  const cos = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const p = pole.clone().addScaledVector(n, -pole.dot(n));
  if (p.lengthSq() < 1e-8) p.set(0, -1, 0).addScaledVector(n, n.y);
  p.normalize();
  const upper = n.clone().multiplyScalar(cos).addScaledVector(p, Math.sqrt(1 - cos * cos)).normalize();
  const lower = n.clone().multiplyScalar(d).addScaledVector(upper, -a).normalize();

  const y = upper.clone().negate();
  const bend = lower.clone().addScaledVector(upper, -lower.dot(upper));
  if (bend.lengthSq() < 1e-8) bend.copy(p).negate();
  bend.normalize();
  const z = bend.clone().negate();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  z.crossVectors(x, y).normalize();
  arm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  arm.quaternion.multiply(new THREE.Quaternion().setFromUnitVectors(upperRest.normalize(), new THREE.Vector3(0, -1, 0)));
  const localLower = lower.applyQuaternion(arm.quaternion.clone().invert());
  fore.quaternion.setFromUnitVectors(lowerRest.normalize(), localLower);
}

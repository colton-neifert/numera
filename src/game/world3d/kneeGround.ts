/** NUM-186: measure each body's legs once; subsequent kneeling frames use only the cached contact points. */
import * as THREE from "three";

export type GroundLeg = { hip: THREE.Object3D; shin: THREE.Object3D; boot: THREE.Object3D };
type P3 = THREE.Vector3;
type Side = {
  joint: GroundLeg;
  hip: P3;
  knee: P3;
  ankle: P3;
  thigh: P3[];
  shinAngle: number;
  footAngle: number;
  shinLow: number;
  footLow: number;
  contact: { joint: THREE.Object3D; points: P3[] }[];
};
export type KneeGround = {
  body: THREE.Object3D;
  signature: string;
  scale: number;
  sides: Side[];
};

/** Shared between a knee ball villager and its visible rig. */
export type FolkKneel = {
  phase: number;
  weight: number;
  level: number;
  drop: number;
  sash: THREE.Object3D | null;
  /** NUM-216: 0 = normal knee blend, 1 = keep the caller's standing, walking or sitting pose (the cheater). */
  release?: number;
};

const cache = new WeakMap<THREE.Object3D, KneeGround>();

export const KNEE_BLEND_S = 0.35;
export function stepKneeBlend(w: number, target: number, dt: number) {
  const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1)) / KNEE_BLEND_S;
  return target > w ? Math.min(target, w + step) : Math.max(target, w - step);
}
export function easeKnee(w: number) {
  const x = Math.max(0, Math.min(1, w));
  return x * x * (3 - 2 * x);
}

/** Convex outline in the sagittal plane, plus side extremes for the small outward roll of the thighs. */
function outline(points: P3[]): P3[] {
  if (points.length < 4) return points;
  const sorted = [...points].sort((a, b) => a.z - b.z || a.y - b.y);
  const cross = (o: P3, a: P3, b: P3) => (a.z - o.z) * (b.y - o.y) - (a.y - o.y) * (b.z - o.z);
  const lower: P3[] = [], upper: P3[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

const ry = (p: P3, a: number) => p.y * Math.cos(a) - p.z * Math.sin(a);
const rz = (p: P3, a: number) => p.y * Math.sin(a) + p.z * Math.cos(a);
function low(points: P3[], a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  let m = Infinity;
  for (const p of points) {
    const y = p.y * c - p.z * s;
    if (y < m) m = y;
  }
  return m;
}

function signature(body: THREE.Object3D, legs: GroundLeg[]) {
  const out: number[] = [...body.scale.toArray()];
  for (const l of legs) {
    out.push(...l.hip.position.toArray(), ...l.hip.scale.toArray(), ...l.shin.position.toArray(), ...l.shin.scale.toArray(), ...l.boot.position.toArray(), ...l.boot.scale.toArray());
  }
  return out.join(",");
}

export function calibrateKnees(body: THREE.Object3D, legs: GroundLeg[]): KneeGround | null {
  if (legs.length !== 2) return null;
  const sig = signature(body, legs);
  const old = cache.get(body);
  if (old && old.sides.every((s, i) => s.joint.hip === legs[i]!.hip && s.joint.shin === legs[i]!.shin && s.joint.boot === legs[i]!.boot) && old.signature === sig) return old;

  const saved = legs.flatMap((l) => [l.hip, l.shin, l.boot]).map((o) => ({ o, q: o.quaternion.clone() }));
  for (const s of saved) s.o.quaternion.identity();
  try {
    body.updateWorldMatrix(true, true);
    const inv = body.matrixWorld.clone().invert();
    const local = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const ws = body.getWorldScale(new THREE.Vector3());
    const scale = Math.abs(ws.y) || 1;
    const parts: P3[][][] = legs.map(() => [[], [], []]);
    const v = new THREE.Vector3();

    const addMesh = (m: THREE.Mesh, part: number, side: number, origin: P3, bone = -1) => {
      const pos = m.geometry?.attributes.position;
      if (!pos) return;
      const sk = m as THREE.SkinnedMesh;
      const toBody = inv.clone().multiply(m.matrixWorld);
      if (sk.isSkinnedMesh) sk.skeleton.update();
      for (let i = 0; i < pos.count; i++) {
        if (sk.isSkinnedMesh && bone >= 0) {
          const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
          if (!si || !sw) continue;
          let bj = -1, bw = -1;
          for (let k = 0; k < 4; k++) {
            const w = sw.getComponent(i, k);
            if (w > bw) { bw = w; bj = si.getComponent(i, k); }
          }
          if (bj !== bone) continue;
          v.fromBufferAttribute(pos, i);
          sk.applyBoneTransform(i, v);
        } else v.fromBufferAttribute(pos, i);
        v.applyMatrix4(toBody).sub(origin);
        parts[side]![part]!.push(v.clone());
      }
    };

    const skinned: THREE.SkinnedMesh[] = [];
    body.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh); });

    const sides: Side[] = [];
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i]!;
      const hip = local(l.hip), knee = local(l.shin), ankle = local(l.boot);
      const joints = [l.hip, l.shin, l.boot], origins = [hip, knee, ankle];
      for (let part = 0; part < 3; part++) {
        const joint = joints[part]!;
        if ((joint as THREE.Bone).isBone) {
          for (const m of skinned) {
            const index = m.skeleton.bones.indexOf(joint as THREE.Bone);
            if (index >= 0) addMesh(m, part, i, origins[part]!, index);
          }
        } else {
          const walk = (o: THREE.Object3D) => {
            for (const c of o.children) {
              if (part < 2 && c === joints[part + 1]) continue;
              if (!c.visible || c.userData.folkSkip) continue;
              const m = c as THREE.Mesh;
              if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) addMesh(m, part, i, origins[part]!);
              walk(c);
            }
          };
          walk(joint);
        }
      }
      const [thigh, shin, foot] = parts[i] as [P3[], P3[], P3[]];
      if (!shin.length || !foot.length) return null;
      const sh = outline(shin), ft = outline(foot), th = outline(thigh);
      const kneeRel = knee.clone().sub(hip);
      const ankleRel = ankle.clone().sub(knee);

      // Turn the line from knee to ankle straight backward, then settle on the flattest underside nearby.
      const horizontal = -Math.PI / 2 - Math.atan2(-ankleRel.z, -ankleRel.y);
      let shinAngle = horizontal;
      let bestShin = Infinity;
      for (let n = -12; n <= 12; n++) {
        const a = horizontal + n * 0.01;
        // Calibrated for actual legs below; favor a horizontal knee-to-ankle line.
        const ankleY = ry(ankleRel, a);
        const score = Math.abs(ankleY) * scale * 2 + Math.abs(a - horizontal) * 0.02;
        if (score < bestShin) { bestShin = score; shinAngle = a; }
      }

      // Find shin and ankle angles together: the ankle should rest near the knee's height, the shin flat,
      // and the toes behind, with the top of the boot on the same ground as the knee.
      let best = Infinity;
      let footAngle = -Math.PI;
      let chosenShin = shinAngle;
      for (let n = -10; n <= 14; n++) {
        const a = horizontal + n * 0.01;
        const sl = low(sh, a);
        const ankleY = ry(ankleRel, a);
        for (let k = 0; k <= 150; k++) {
          const b = -3.4 + k * 0.01;
          const fl = ankleY + low(ft, b);
          const diff = Math.abs(fl - sl) * scale;
          // Flatness of the sole: the underside of a standing boot should face upward.
          const sole = -Math.cos(b); // vertical component of the original upward axis
          let high = -Infinity;
          // Use cached extremes to estimate how much of the foot rises.
          for (const p of ft) high = Math.max(high, ry(p, b));
          const height = (high - low(ft, b)) * scale;
          const score =
            diff * 12 +
            Math.max(0, diff - 0.008) * 30 +
            Math.abs(ankleY) * scale * 0.7 +
            height * 0.55 +
            (1 + sole) * 0.015 +
            Math.abs(a - horizontal) * 0.015;
          if (score < best) {
            best = score;
            chosenShin = a;
            footAngle = b;
          }
        }
      }
      const shinLow = low(sh, chosenShin);
      const footLow = ry(ankleRel, chosenShin) + low(ft, footAngle);
      const contact = [th, sh, ft].map((points, part) => {
        const joint = joints[part]!;
        return {
          joint,
          points: points.map((p) => joint.worldToLocal(body.localToWorld(p.clone().add(origins[part]!)))),
        };
      });
      sides.push({ joint: l, hip, knee: kneeRel, ankle: ankleRel, thigh: th, shinAngle: chosenShin, footAngle, shinLow, footLow, contact });
    }
    const result = { body, signature: sig, scale, sides };
    cache.set(body, result);
    return result;
  } finally {
    for (const s of saved) s.o.quaternion.copy(s.q);
    body.updateWorldMatrix(false, true);
  }
}

const _a = new THREE.Quaternion(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);

/** Set the folded legs and return the world-space vertical correction that puts them on the pitch. */
export function applyKneeGround(g: KneeGround, level: number): number {
  let lowest = Infinity;
  for (const s of g.sides) {
    const { hip, shin, boot } = s.joint;
    shin.quaternion.copy(hip.quaternion).invert().multiply(_a.setFromAxisAngle(X, s.shinAngle));
    boot.quaternion.setFromAxisAngle(X, s.footAngle - s.shinAngle);
    _b.copy(s.knee).applyQuaternion(hip.quaternion).add(s.hip);
    lowest = Math.min(lowest, _b.y + Math.min(s.shinLow, s.footLow));
    for (const p of s.thigh) {
      _c.copy(p).applyQuaternion(hip.quaternion).add(s.hip);
      // Only the part of the trousers near the knee can reach the pitch.
      if (_c.y < lowest) lowest = _c.y;
    }
  }
  g.body.updateWorldMatrix(true, false);
  const ws = g.body.getWorldScale(new THREE.Vector3());
  _b.set(0, lowest, 0);
  g.body.localToWorld(_b);
  void ws;
  // A tiny clearance keeps the cloth from flickering against the grass.
  return level + 0.003 - _b.y;
}

/** Keep cached leg outlines above the grass while blending between standing and kneeling. */
export function kneeTransitionLift(g: KneeGround, level: number): number {
  g.body.updateWorldMatrix(true, true);
  let lowest = Infinity;
  for (const s of g.sides) {
    for (const c of s.contact) {
      const e = c.joint.matrixWorld.elements;
      for (const p of c.points) {
        const y = e[1]! * p.x + e[5]! * p.y + e[9]! * p.z + e[13]!;
        if (y < lowest) lowest = y;
      }
    }
  }
  return Number.isFinite(lowest) ? Math.max(0, level - lowest) : 0;
}

const _identity = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _blend = new THREE.Quaternion();
const FOLK_BLEND_BONES = [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14];
const folkLegs = new WeakMap<THREE.Object3D, GroundLeg[]>();

const _releasedPose = FOLK_BLEND_BONES.map(() => new THREE.Quaternion());

/** Ground the visible villagers' own layer; the caller resets that layer to standing height first. */
function applyNormalFolkKneel(state: FolkKneel, body: THREE.Object3D, bones: THREE.Bone[], layer: THREE.Object3D) {
  let legs = folkLegs.get(body);
  if (!legs) {
    legs = [
      { hip: bones[9]!, shin: bones[11]!, boot: bones[13]! },
      { hip: bones[10]!, shin: bones[12]!, boot: bones[14]! },
    ];
    folkLegs.set(body, legs);
  }
  const g = calibrateKnees(body, legs);
  if (!g) return;
  const w = state.weight;
  const dy = applyKneeGround(g, state.level);
  if (w < 1) {
    for (const i of FOLK_BLEND_BONES) {
      const b = bones[i]!;
      b.quaternion.slerpQuaternions(_identity, _blend.copy(b.quaternion), w);
    }
  }
  const parentScale = layer.parent ? layer.parent.getWorldScale(_tmpScale).y || 1 : 1;
  state.drop = (dy * w) / parentScale;
  layer.position.y += state.drop;
  layer.updateWorldMatrix(false, true);
  let lift = 0;
  if (w > 0 && w < 1) {
    lift = kneeTransitionLift(g, state.level);
    state.drop += lift / parentScale;
    layer.position.y += lift / parentScale;
    if (lift) layer.updateWorldMatrix(false, true);
  }
  if (state.sash) {
    state.sash.position.y = dy * w + lift;
  }
}

/** NUM-216: release only the cheater from kneeling, keeping the pose the cheater scene gave him. */
export function applyFolkKneel(state: FolkKneel, body: THREE.Object3D, bones: THREE.Bone[], layer: THREE.Object3D) {
  const release = Math.max(0, Math.min(1, state.release ?? 0));
  if (release <= 0) {
    applyNormalFolkKneel(state, body, bones, layer);
    return;
  }
  const legs = folkLegs.get(body);
  const baseY = layer.position.y;
  for (let n = 0; n < FOLK_BLEND_BONES.length; n++) _releasedPose[n]!.copy(bones[FOLK_BLEND_BONES[n]!]!.quaternion);
  applyNormalFolkKneel(state, body, bones, layer);
  for (let n = 0; n < FOLK_BLEND_BONES.length; n++) {
    const b = bones[FOLK_BLEND_BONES[n]!]!;
    if (release >= 1) b.quaternion.copy(_releasedPose[n]!);
    else b.quaternion.slerp(_releasedPose[n]!, release);
  }
  layer.position.y = baseY + (layer.position.y - baseY) * (1 - release);
  const parentScale = layer.parent ? layer.parent.getWorldScale(_tmpScale).y || 1 : 1;
  const knownLegs = legs ?? folkLegs.get(body);
  const g = knownLegs ? calibrateKnees(body, knownLegs) : null;
  const lift = g ? kneeTransitionLift(g, state.level) : 0;
  layer.position.y += lift / parentScale;
  layer.updateWorldMatrix(false, true);
  state.drop = (layer.position.y - baseY) / parentScale;
  if (state.sash) state.sash.position.y = layer.position.y - baseY;
}

/** Follow the cheater as he gets up, and blend him back onto his knees when he returns to play. */
export function releaseCheaterKneel(state: FolkKneel, up: number, dt: number) {
  state.release = up > 0 ? Math.min(1, up) : stepKneeBlend(state.release ?? 0, 0, dt);
}

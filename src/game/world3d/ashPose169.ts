import * as THREE from "three";

/** Shared villager rig faces -z. +x swings a hanging limb forward; -x leans the torso forward. */
export type Vec3 = [number, number, number];
export const ASH_SHIELD_OFFSET = 0.085;
export const ASH_SWORD_TIP = 0.98;
/** Indices published by FolkRig as bones folk0, folk1, ... */
export const ASH_BONE = {
  root: 0, torso: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6,
  handL: 7, handR: 8, legL: 9, legR: 10, shinL: 11, shinR: 12,
  footL: 13, footR: 14, openL: 17, openR: 18, fistL: 19, fistR: 20,
} as const;

export type AshArmDims = {
  /** Root-space metres at rest. */
  shoulder: THREE.Vector3;
  /** Elbow relative to shoulder, and grip relative to elbow, at rest. */
  upper: THREE.Vector3;
  lower: THREE.Vector3;
};
export type AshDims = { left: AshArmDims; right: AshArmDims };

type ArmKey = { hand: Vec3; pole: Vec3 };
type Key = {
  torso: Vec3;
  right: ArmKey;
  left: ArmKey;
  /** 0 = blade straight up, PI/2 = straight forward, larger = downward. */
  blade: number;
  bladeX: number;
};

// Hand targets are offsets from each shoulder, in fractions of that arm's full reach.
const shieldGuard: ArmKey = { hand: [0.15, -0.40, -0.62], pole: [-1, -0.85, 0.15] };

const ready: Key = {
  torso: [-0.04, -0.06, 0],
  right: { hand: [0.17, -0.57, -0.57], pole: [1, -0.8, 0.25] },
  left: shieldGuard,
  blade: 0.88,
  bladeX: 0.04,
};
const windup: Key = {
  torso: [-0.02, -0.25, 0],
  right: { hand: [0.25, 0.48, -0.13], pole: [1, -0.15, 0.15] },
  left: { hand: [0.16, -0.39, -0.63], pole: [-1, -0.85, 0.15] },
  blade: -0.48,
  bladeX: 0.12,
};
const contact: Key = {
  torso: [-0.12, 0.16, 0],
  right: { hand: [0.04, -0.28, -0.64], pole: [1, -0.65, 0.2] },
  left: { hand: [0.08, -0.40, -0.62], pole: [-1, -0.85, 0.15] },
  blade: 1.72,
  bladeX: -0.18,
};
const follow: Key = {
  torso: [-0.15, 0.22, 0],
  right: { hand: [-0.02, -0.43, -0.62], pole: [1, -0.65, 0.2] },
  left: { hand: [0.08, -0.40, -0.62], pole: [-1, -0.85, 0.15] },
  blade: 2.02,
  bladeX: -0.22,
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (t: number) => t * t * (3 - 2 * t);
function arm(a: ArmKey, b: ArmKey, t: number): ArmKey {
  const va = new THREE.Vector3(...a.hand), vb = new THREE.Vector3(...b.hand);
  const la = va.length(), lb = vb.length();
  va.normalize(); vb.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(va, vb);
  const v = va.applyQuaternion(new THREE.Quaternion().slerp(q, t)).multiplyScalar(mix(la, lb, t));
  return { hand: [v.x, v.y, v.z], pole: mix3(a.pole, b.pole, t) };
}
function blend(a: Key, b: Key, t: number): Key {
  return {
    torso: mix3(a.torso, b.torso, t),
    right: arm(a.right, b.right, t),
    left: arm(a.left, b.left, t),
    blade: mix(a.blade, b.blade, t),
    bladeX: mix(a.bladeX, b.bladeX, t),
  };
}

const euler = (q: THREE.Quaternion): Vec3 => {
  const e = new THREE.Euler().setFromQuaternion(q, "XYZ");
  return [e.x, e.y, e.z];
};
const basis = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) =>
  new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

function frame(dir: THREE.Vector3, hinge: THREE.Vector3) {
  const y = dir.clone().normalize().negate();
  const x = hinge.clone().addScaledVector(y, -hinge.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  return basis(x, y, z);
}

function solve(dim: AshArmDims, k: ArmKey) {
  const L1 = dim.upper.length(), L2 = dim.lower.length();
  const dir = new THREE.Vector3(...k.hand).multiplyScalar(L1 + L2);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.005);
  dir.normalize();
  const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const height = Math.sqrt(Math.max(0, L1 * L1 - along * along));
  const pole = new THREE.Vector3(...k.pole);
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = dir.clone().multiplyScalar(along).addScaledVector(pole, height);
  const upper = elbow.clone().normalize();
  const fore = dir.clone().multiplyScalar(d).sub(elbow).normalize();
  const hinge = new THREE.Vector3().crossVectors(upper, fore).normalize();
  const restHinge = new THREE.Vector3(1, 0, 0);
  const q = frame(upper, hinge).multiply(frame(dim.upper, restHinge).invert());
  const fq = frame(fore, hinge).multiply(frame(dim.lower, restHinge).invert());
  const localFore = q.clone().invert().multiply(fq);
  return { upper: euler(q), fore: euler(localFore), fq };
}

export type AshPoseInput = {
  walking: boolean;
  walk: number;
  time: number;
  /** Existing normalized strike cycle; null outside a strike cycle. Contact is at 0.5. */
  cycle: number | null;
};

export function ashPose169({ walking, walk, time, cycle }: AshPoseInput, dims: AshDims) {
  let k = ready;
  let strike = 0;
  const step = walking ? Math.sin(walk) : 0;
  if (walking) {
    // Each arm swings opposite the leg on its own side. Weapons stay clear of the legs.
    const carried = (side: -1 | 1): ArmKey => {
      const a = 0.48 + side * step * 0.27;
      return {
        hand: [side * 0.25, -Math.cos(a) * 0.76, -Math.sin(a) * 0.76],
        pole: [side * 0.8, -0.3, 0.65],
      };
    };
    k = {
      torso: [-0.04, 0, 0],
      right: carried(1),
      left: carried(-1),
      blade: 0.72,
      bladeX: 0.12,
    };
  } else if (cycle !== null) {
    const u = cycle;
    if (u < 0.35) {
      k = blend(ready, windup, smooth(u / 0.35));
    } else if (u < 0.5) {
      const t = (u - 0.35) / 0.15;
      // Reach the dummy at the existing contact time.
      strike = t * (0.65 + 0.35 * t);
      k = blend(windup, contact, strike);
    } else if (u < 0.55) {
      strike = 1;
      k = blend(contact, follow, smooth((u - 0.5) / 0.05));
    } else if (u < 0.85) {
      strike = 1 - smooth((u - 0.55) / 0.3);
      k = blend(ready, follow, strike);
    }
  }

  const r = solve(dims.right, k.right);
  const l = solve(dims.left, k.left);
  const torsoQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(...k.torso, "XYZ"));

  const blade = new THREE.Vector3(k.bladeX, Math.cos(k.blade), -Math.sin(k.blade)).normalize();
  const guard = new THREE.Vector3(1, 0, 0).addScaledVector(blade, -blade.x).normalize();
  const swordQ = basis(guard, blade, new THREE.Vector3().crossVectors(guard, blade).normalize());

  // Same shield coordinates as the hero: +z is the decorated front, +y is upright.
  const z = new THREE.Vector3(walking ? -0.4 : 0, 0, -1).normalize();
  const y = new THREE.Vector3(0, 1, 0);
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  const shieldQ = basis(x, y, z);
  const local = (fore: THREE.Quaternion, q: THREE.Quaternion) =>
    euler(torsoQ.clone().multiply(fore).invert().multiply(q));

  const stride = walking ? Math.sin(walk) : 0;
  // Knees bend backward during the forward recovery of each step.
  const lKnee = walking ? -0.08 - 0.48 * Math.max(0, Math.cos(walk)) : -0.16;
  const rKnee = walking ? -0.08 - 0.48 * Math.max(0, -Math.cos(walk)) : -0.16;
  const lHip = walking ? stride * 0.42 : 0.20;
  const rHip = walking ? -stride * 0.42 : 0.02;

  return {
    torso: k.torso,
    head: [-k.torso[0] * 0.65, -k.torso[1] * 0.75, 0] as Vec3,
    rArm: r.upper,
    rFore: r.fore,
    lArm: l.upper,
    lFore: l.fore,
    sword: local(r.fq, swordQ),
    shield: local(l.fq, shieldQ),
    lLeg: [lHip, 0, -0.055] as Vec3,
    rLeg: [rHip, 0, 0.055] as Vec3,
    lShin: [lKnee, 0, 0] as Vec3,
    rShin: [rKnee, 0, 0] as Vec3,
    lFoot: [-(lHip + lKnee), 0, 0.055] as Vec3,
    rFoot: [-(rHip + rKnee), 0, -0.055] as Vec3,
    cape: -0.10 - Math.sin(time * 3.1) * 0.025 - strike * 0.12 - (walking ? 0.08 : 0),
    tails: -(0.24 + Math.sin(time * 4.3) * 0.055 + strike * 0.16 + (walking ? 0.12 : 0)),
    tailSway: Math.sin(time * 3.2) * 0.045,
  };
}

import * as THREE from "three";

/**
 * Run 294 HEAVY_SWORD (Payton: "His sword should feel a little heavy, like he should use two hands. And swing,
 * swing, swing."): a three-cut two-handed combo.
 *
 *   1. a big diagonal cut from high over the right shoulder down across to the left hip (step in on the left foot)
 *   2. a rising backhand from low left up and out to the right (weight rolls back onto the right foot)
 *   3. the finisher: both hands lift the blade high behind the head, a step in, and a heavy chop to the ground
 *
 * Each cut has a slow, loaded wind-up (the weight of the blade), a cut that accelerates through the middle, and a
 * follow-through that drags the shoulders and hips past the line before he recovers to guard. The right arm is
 * posed here; the left hand is solved onto the hilt below the right one (two-bone IK), so both hands stay on the
 * grip through the whole arc.
 *
 * Variation (Payton: "shouldn't be the same exact same every time"): every swing gets a seed that nudges timing,
 * reach, twist, stance and head by a few percent, so no two cuts are identical.
 *
 * Rig notes (actors.tsx Humanoid): the hero faces local -Z; +X is his right. arm.rotation.x > 0 raises the arm
 * forward (≈1.57 level, ≈3 overhead); arm.rotation.z > 0 swings the RIGHT arm out to the side; fore.rotation.x > 0
 * bends the elbow forward. torso/root rotation.y > 0 turns the chest to his left; root/torso rotation.x < 0 leans
 * forward. Thigh x > 0 steps that leg forward; shin x < 0 bends the knee.
 */

export type HeavyPose = {
  rArm: [number, number, number];
  rFore: number;
  torso: [number, number, number];
  rootY: number;
  rootX: number;
  drop: number;
  lLeg: [number, number];
  rLeg: [number, number];
  lShin: number;
  rShin: number;
  head: [number, number];
};

type Key = { t: number; p: HeavyPose };

const P = (
  rArm: [number, number, number],
  rFore: number,
  torso: [number, number, number],
  rootY: number,
  rootX: number,
  drop: number,
  lLeg: [number, number],
  rLeg: [number, number],
  lShin: number,
  rShin: number,
  head: [number, number] = [0, 0],
): HeavyPose => ({ rArm, rFore, torso, rootY, rootX, drop, lLeg, rLeg, lShin, rShin, head });

/** Guard: both hands at the belly, blade angled up and forward. */
export const GUARD: HeavyPose = P([0.62, 0.0, -0.18], 1.05, [-0.04, 0.12, 0], 0.08, 0, 0.02, [0.22, 0.06], [-0.12, -0.06], -0.22, -0.18);

// Cut 1: high right -> low left.
const CUT1: Key[] = [
  { t: 0, p: GUARD },
  // NUM-144: the wind-up holds the blade UP over the right shoulder (it used to fold back behind him, tip down).
  { t: 0.3, p: P([2.0, 0.3, 0.3], 0.05, [0.1, -0.62, -0.08], -0.32, 0.05, 0.0, [0.12, 0.05], [0.05, -0.08], -0.16, -0.2, [0.08, 0.35]) },
  { t: 0.44, p: P([1.55, 0.25, 0.2], 0.75, [-0.12, 0.05, 0.05], 0.05, -0.04, 0.05, [0.42, 0.08], [-0.2, -0.08], -0.35, -0.22, [0.02, 0.0]) },
  // NUM-144: the follow-through finishes low on the left IN FRONT of him, blade forward and down.
  { t: 0.58, p: P([0.95, -0.95, -0.05], 0.2, [-0.3, 0.72, 0.12], 0.4, -0.1, 0.1, [0.55, 0.1], [-0.32, -0.1], -0.5, -0.3, [-0.1, -0.35]) },
  { t: 0.76, p: P([0.95, -0.95, -0.05], 0.22, [-0.32, 0.8, 0.14], 0.46, -0.11, 0.1, [0.55, 0.1], [-0.32, -0.1], -0.52, -0.32, [-0.08, -0.4]) },
  { t: 1, p: GUARD },
];

// Cut 2: rising backhand, low left -> high right.
const CUT2: Key[] = [
  { t: 0, p: P([0.95, -0.95, -0.05], 0.22, [-0.3, 0.78, 0.12], 0.44, -0.1, 0.1, [0.5, 0.1], [-0.3, -0.1], -0.5, -0.3, [-0.08, -0.4]) },
  { t: 0.3, p: P([0.85, -1.0, -0.1], 0.25, [-0.36, 0.95, 0.16], 0.52, -0.14, 0.13, [0.5, 0.12], [-0.3, -0.1], -0.58, -0.36, [-0.1, -0.45]) },
  { t: 0.44, p: P([1.3, 0.1, -0.05], 0.9, [-0.1, 0.1, 0.0], 0.05, -0.04, 0.06, [0.3, 0.08], [-0.05, -0.08], -0.3, -0.3, [0.0, 0.0]) },
  // NUM-144: the rising backhand finishes high on the right in front of him, blade up (it used to end behind him).
  { t: 0.58, p: P([2.0, 0.4, -0.2], 0.05, [0.08, -0.62, -0.1], -0.35, 0.04, 0.02, [0.1, 0.06], [0.18, -0.1], -0.18, -0.36, [0.1, 0.38]) },
  { t: 0.76, p: P([2.0, 0.4, -0.2], 0.05, [0.1, -0.7, -0.1], -0.4, 0.05, 0.02, [0.08, 0.06], [0.2, -0.1], -0.16, -0.36, [0.1, 0.42]) },
  { t: 1, p: GUARD },
];

// Cut 3: overhead finisher.
const CUT3: Key[] = [
  { t: 0, p: P([2.0, 0.4, -0.2], 0.05, [0.08, -0.6, -0.1], -0.34, 0.04, 0.02, [0.1, 0.06], [0.18, -0.1], -0.18, -0.34, [0.1, 0.38]) },
  // NUM-144: overhead load with both hands above the head and the blade pointing UP (and a little back), not folded
  // straight down behind his head. The jump slam holds this pose while airborne.
  { t: 0.34, p: P([2.3, -0.5, -0.35], 0.0, [0.26, -0.05, 0], -0.04, 0.12, -0.03, [0.05, 0.08], [0.0, -0.08], -0.1, -0.12, [0.25, 0]) },
  { t: 0.48, p: P([2.0, 0.0, 0.05], 0.7, [-0.2, 0.02, 0], 0.0, -0.08, 0.08, [0.48, 0.1], [-0.25, -0.1], -0.4, -0.3, [0.05, 0]) },
  { t: 0.6, p: P([0.78, 0.05, -0.12], 0.32, [-0.5, 0.06, 0], 0.04, -0.15, 0.17, [0.66, 0.12], [-0.36, -0.12], -0.78, -0.5, [-0.18, 0]) },
  { t: 0.8, p: P([0.76, 0.05, -0.12], 0.34, [-0.48, 0.06, 0], 0.04, -0.15, 0.17, [0.66, 0.12], [-0.36, -0.12], -0.78, -0.5, [-0.18, 0]) },
  { t: 1, p: GUARD },
];

export const HEAVY_CUTS = [CUT1, CUT2, CUT3];

/** Speed of each cut (swingU per second): the finisher is the slowest and heaviest. */
// Run 557 (Kal ~t1627 "snappier fights"): cuts about 15% quicker (was [3.0, 3.25, 2.45]).
export const HEAVY_RATE = [3.45, 3.7, 2.85];

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (u: number) => u * u * (3 - 2 * u);

function mixPose(a: HeavyPose, b: HeavyPose, u: number): HeavyPose {
  const m3 = (x: [number, number, number], y: [number, number, number]): [number, number, number] => [lerp(x[0], y[0], u), lerp(x[1], y[1], u), lerp(x[2], y[2], u)];
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [lerp(x[0], y[0], u), lerp(x[1], y[1], u)];
  return {
    rArm: m3(a.rArm, b.rArm),
    rFore: lerp(a.rFore, b.rFore, u),
    torso: m3(a.torso, b.torso),
    rootY: lerp(a.rootY, b.rootY, u),
    rootX: lerp(a.rootX, b.rootX, u),
    drop: lerp(a.drop, b.drop, u),
    lLeg: m2(a.lLeg, b.lLeg),
    rLeg: m2(a.rLeg, b.rLeg),
    lShin: lerp(a.lShin, b.lShin, u),
    rShin: lerp(a.rShin, b.rShin, u),
    head: m2(a.head, b.head),
  };
}

/** Small deterministic random from a seed (0..1). */
export function seeded(seed: number, k: number): number {
  const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * The pose of cut `step` (0..2) at progress t (0..1). `seed` varies it: a few percent in timing (the wind-up holds
 * a touch longer or shorter), reach and twist, stance width and the head.
 */
export function heavyPose(step: number, t: number, seed = 0): HeavyPose {
  const keys = HEAVY_CUTS[step === 3 ? 2 : ((step % 3) + 3) % 3]!; // step 3 = the jump slam: the overhead finisher
  // Timing variation: shift where the wind-up peaks (±0.03) by warping t.
  const wv = (seeded(seed, 1) - 0.5) * 0.06;
  const tt = Math.max(0, Math.min(1, t < 0.3 ? t * (0.3 + wv) / 0.3 : 0.3 + wv + (t - 0.3) * (0.7 - wv) / 0.7));
  let i = 0;
  while (i < keys.length - 2 && tt > keys[i + 1]!.t) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  let u = (tt - a.t) / Math.max(1e-6, b.t - a.t);
  u = Math.max(0, Math.min(1, u));
  // The wind-up eases out slowly (lifting weight), the cut accelerates (gravity + hips), the follow-through and
  // recovery settle.
  const inCut = a.t >= 0.29 && b.t <= 0.61;
  u = inCut ? u * u * (1.6 - 0.6 * u) : smooth(u);
  const p = mixPose(a.p, b.p, u);
  // Amplitude / offset variation.
  const amp = 1 + (seeded(seed, 2) - 0.5) * 0.12;
  const twist = (seeded(seed, 3) - 0.5) * 0.12;
  const lean = (seeded(seed, 4) - 0.5) * 0.06;
  const stance = (seeded(seed, 5) - 0.5) * 0.1;
  p.rArm = [GUARD.rArm[0] + (p.rArm[0] - GUARD.rArm[0]) * amp, p.rArm[1], p.rArm[2] + twist * 0.5];
  p.torso = [p.torso[0] + lean, p.torso[1] * amp + twist, p.torso[2]];
  p.rootY += twist * 0.5;
  p.lLeg = [p.lLeg[0] + stance, p.lLeg[1]];
  p.rLeg = [p.rLeg[0] - stance * 0.5, p.rLeg[1]];
  p.head = [p.head[0] + (seeded(seed, 6) - 0.5) * 0.08, p.head[1] * (0.8 + seeded(seed, 7) * 0.4)];
  return p;
}

const _s = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m = new THREE.Vector3();
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _x = new THREE.Vector3();
const _e = new THREE.Vector3();
const _mat = new THREE.Matrix4();

/**
 * Two-bone IK in the arm's parent space. The upper arm hangs along its local -Y (length `a`), the forearm along its
 * local -Y (length `b`, wrist at the hand) and bends about its local +X (positive = forward). `pole` is the
 * direction the elbow should point. Writes arm.quaternion and fore.rotation. Returns false if out of reach (then it
 * reaches straight at the target).
 */
export function solveTwoBone(
  arm: THREE.Object3D,
  fore: THREE.Object3D,
  target: THREE.Vector3,
  a: number,
  b: number,
  pole: THREE.Vector3,
): boolean {
  _s.copy(arm.position);
  _n.copy(target).sub(_s);
  let d = _n.length();
  if (d < 1e-5) return false;
  _n.divideScalar(d);
  const reach = d <= a + b - 1e-4;
  d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-4, d));
  const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const alpha = Math.acos(cosA);
  // pole component perpendicular to the reach line
  _m.copy(pole).addScaledVector(_n, -pole.dot(_n));
  if (_m.lengthSq() < 1e-8) _m.set(0, -1, 0).addScaledVector(_n, _n.y);
  _m.normalize();
  _u.copy(_n).multiplyScalar(Math.cos(alpha)).addScaledVector(_m, Math.sin(alpha)); // upper arm direction
  _e.copy(_s).addScaledVector(_u, a); // elbow
  _w.copy(_s).addScaledVector(_n, d).sub(_e).normalize(); // forearm direction
  const cosB = Math.max(-1, Math.min(1, _u.dot(_w)));
  const bend = Math.acos(cosB);
  // forearm bends toward local -Z of the upper arm: local -Z = component of w perpendicular to u
  _m.copy(_w).addScaledVector(_u, -_w.dot(_u));
  if (_m.lengthSq() < 1e-8) _m.copy(pole).addScaledVector(_u, -pole.dot(_u));
  _m.normalize();
  // basis: X = Y x Z with Y = -u, Z = -m
  const Y = _n.copy(_u).negate();
  const Z = _w.copy(_m).negate();
  _x.crossVectors(Y, Z).normalize();
  _mat.makeBasis(_x, Y, Z);
  arm.quaternion.setFromRotationMatrix(_mat);
  fore.rotation.set(bend, 0, 0);
  return reach;
}

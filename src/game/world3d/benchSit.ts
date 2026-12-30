/** NUM-227: shared bench sitting pose, measured from each visible villager and the actual bench. */
import * as THREE from "three";
import { calibrateKnees, type GroundLeg } from "./kneeGround";

export type FolkBenchSit = {
  /** 0 = existing pose, 1 = fully seated. */
  weight: number;
  /** World heights of the bench top and the ground under the feet. */
  seat: number;
  ground: number;
  /** Keep the spectator's cheering or disappointed arm gesture. */
  keepArms?: boolean;
};

type Fit = {
  legs: GroundLeg[];
  sides: {
    thigh: number; shin: number; thighRest: number; shinRest: number; footLow: number;
  }[];
  thickness: number;
  hipY: number;
  hipZ: number;
};
const fits = new WeakMap<THREE.Object3D, Fit>();
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const q = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const v = new THREE.Vector3();
const scale = new THREE.Vector3();

const direction = (p: THREE.Vector3) => Math.atan2(-p.z, -p.y);

function fit(body: THREE.Object3D, b: THREE.Bone[], rest: THREE.Vector3[], soleY: number): Fit {
  let f = fits.get(body);
  if (f) return f;
  const legs = [0, 1].map((i) => ({ hip: b[9 + i]!, shin: b[11 + i]!, boot: b[13 + i]! }));
  const g = calibrateKnees(body, legs);
  const sides = legs.map((l, i) => {
    const knee = l.shin.position, ankle = l.boot.position;
    const foot = g?.sides[i]?.contact[2]?.points ?? [];
    const footLow = soleY - rest[13 + i]!.y;
    return {
      thigh: Math.hypot(knee.y, knee.z),
      shin: Math.hypot(ankle.y, ankle.z),
      thighRest: direction(knee),
      shinRest: direction(ankle),
      footLow,
    };
  });
  const hipY = (rest[9]!.y + rest[10]!.y) / 2;
  const hipZ = (rest[9]!.z + rest[10]!.z) / 2;
  // Seated, the back of the upper thighs becomes their underside.
  let thickness = 0;
  for (const side of g?.sides ?? []) {
    for (const p of side.contact[0]?.points ?? []) {
      if (p.y > -0.12 && p.y < 0.08) thickness = Math.max(thickness, p.z);
    }
  }
  if (thickness <= 0) thickness = 0.07;
  f = { legs, sides, thickness, hipY, hipZ };
  fits.set(body, f);
  return f;
}

function blend(b: THREE.Bone, w: number) {
  if (w >= 1) b.quaternion.copy(q);
  else b.quaternion.slerp(q, w);
}

function set(b: THREE.Bone, x: number, z: number, w: number) {
  q.setFromAxisAngle(Z, z);
  q.multiply(q2.setFromAxisAngle(X, x));
  blend(b, w);
}

export function applyFolkBenchSit(
  s: FolkBenchSit,
  body: THREE.Object3D,
  b: THREE.Bone[],
  layer: THREE.Object3D,
  rest: THREE.Vector3[],
  soleY: number,
) {
  const w = Math.max(0, Math.min(1, s.weight));
  if (w <= 0) return;
  const f = fit(body, b, rest, soleY);
  layer.updateWorldMatrix(true, true);
  const k = Math.abs(body.getWorldScale(scale).y) || 1;
  const parentScale = layer.parent ? layer.parent.getWorldScale(scale).y || 1 : 1;
  const hipY = s.seat + f.thickness * k;

  for (let i = 0; i < 2; i++) {
    const side = f.sides[i]!;
    const T = side.thigh * k, S = side.shin * k;
    const ankleY = s.ground - side.footLow * k + 0.003;
    const drop = hipY - ankleY;
    let thigh: number, shin: number;
    if (drop <= S) {
      // High bench: thighs level, shins angled forward to the ground.
      thigh = Math.PI / 2;
      shin = Math.acos(Math.max(-1, Math.min(1, drop / S)));
    } else {
      // Lower bench: thighs slope down a little and the shins hang straight.
      const down = Math.min(1, (drop - S) / T);
      thigh = Math.PI / 2 - Math.asin(down);
      shin = 0;
      if (drop > T + S) { thigh = 0.3; shin = 0; }
    }
    const outward = i === 0 ? -0.08 : 0.08;
    set(b[9 + i]!, thigh - side.thighRest, outward, w);
    set(b[11 + i]!, shin - side.shinRest - (thigh - side.thighRest), 0, w);
    set(b[13 + i]!, -shin + side.shinRest, 0, w);
  }

  if (!s.keepArms) {
    for (let i = 0; i < 2; i++) {
      set(b[3 + i]!, 0.42, i === 0 ? -0.22 : 0.22, w);
      set(b[5 + i]!, 0.95, 0, w);
      set(b[7 + i]!, 0.25, 0, w);
    }
  }

  layer.updateWorldMatrix(false, true);
  v.set(0, f.hipY, f.hipZ);
  body.localToWorld(v);
  layer.position.y += ((hipY - v.y) * w) / parentScale;
  layer.updateWorldMatrix(false, true);
  if (b[21]) {
    q.setFromAxisAngle(X, 0.85);
    blend(b[21], w);
  }
}

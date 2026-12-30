import * as THREE from "three";

export type GroundSoldier = {
  root: THREE.Object3D | null;
  s: { kind: string; st: string; age: number; x: number; z: number; fallSide: number };
  p: {
    inner?: THREE.Object3D;
    body?: THREE.Object3D;
    head?: THREE.Object3D;
    armL?: THREE.Object3D;
    armR?: THREE.Object3D;
    legL?: THREE.Object3D;
    legR?: THREE.Object3D;
  };
};

const PARTS = ["body", "legL", "legR", "head", "armL", "armR"] as const;
const samples = new WeakMap<THREE.BufferGeometry, Float32Array>();
const point = new THREE.Vector3();
const rollQ = new THREE.Quaternion();
const baseQ = new THREE.Quaternion();
const axisY = new THREE.Vector3(0, 1, 0);

/** Reduce a vertex cloud to support points, retaining the surface extremes used for ground contact. */
function sample(g: THREE.BufferGeometry): Float32Array {
  const hit = samples.get(g);
  if (hit) return hit;
  const p = g.attributes.position!;
  const chosen = new Set<number>();
  // Keep extremes in a coarse spatial grid; this preserves tails, cloaks and boots.
  const cells = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = Math.floor(x / 0.18) + "," + Math.floor(y / 0.18) + "," + Math.floor(z / 0.18);
    let c = cells.get(key);
    if (!c) {
      c = [i, i, i, i, i, i];
      cells.set(key, c);
      continue;
    }
    if (x < p.getX(c[0]!)) c[0] = i;
    if (x > p.getX(c[1]!)) c[1] = i;
    if (y < p.getY(c[2]!)) c[2] = i;
    if (y > p.getY(c[3]!)) c[3] = i;
    if (z < p.getZ(c[4]!)) c[4] = i;
    if (z > p.getZ(c[5]!)) c[5] = i;
  }
  for (const c of cells.values()) for (const i of c) chosen.add(i);
  const out = new Float32Array(chosen.size * 3);
  let k = 0;
  for (const i of chosen) {
    out[k++] = p.getX(i);
    out[k++] = p.getY(i);
    out[k++] = p.getZ(i);
  }
  samples.set(g, out);
  return out;
}

function partLowest(part: THREE.Object3D, ground: (x: number, z: number) => number): number {
  let low = Infinity;
  for (const child of part.children) {
    const mesh = child as THREE.Mesh;
    // Weapon, shield and eyes live in separate groups or are visual effects.
    if (!mesh.isMesh || mesh.userData.num155Fx || mesh.userData.num155Eye) continue;
    const data = sample(mesh.geometry);
    const e = mesh.matrixWorld.elements;
    for (let i = 0; i < data.length; i += 3) {
      const x = data[i]!, y = data[i + 1]!, z = data[i + 2]!;
      const wx = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!;
      const wy = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
      const wz = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
      const d = wy - ground(wx, wz);
      if (d < low) low = d;
    }
  }
  return low;
}

function raise(o: THREE.Object3D, amount: number) {
  if (amount <= 0 || !o.parent) return;
  o.getWorldPosition(point);
  point.y += amount;
  o.parent.worldToLocal(point);
  o.position.copy(point);
  o.updateMatrixWorld(true);
}

type Saved = { roll: number; key: string };
const saved = new WeakMap<object, Saved>();

/** Keep defeated and seated soldiers from sinking into the terrain. */
export function groundRestingSoldier(
  u: GroundSoldier,
  root: THREE.Object3D,
  ground: (x: number, z: number) => number,
) {
  const { s, p } = u;
  if (!p.inner || !p.body) return;
  const defeated = s.st === "fall" || s.st === "char";
  const seated = s.st === "sit" || s.st === "sleep";
  if (!defeated && !seated) return;
  root.updateMatrixWorld(true);
  const inner = p.inner;

  const lowest = () => {
    let low = Infinity;
    for (const name of PARTS) {
      const part = p[name];
      if (part) low = Math.min(low, partLowest(part, ground));
    }
    return low;
  };

  if (s.kind === "hollowknight" && defeated) {
    for (const name of PARTS) {
      const part = p[name];
      if (!part) continue;
      const low = partLowest(part, ground);
      if (low < 0) raise(part, -low);
    }
    return;
  }

  // Long tails would hold a fallen soldier high above the ground if it stayed on its back.
  if (defeated && (s.kind === "cinderjaw" || s.kind === "dunejackal")) {
    baseQ.copy(inner.quaternion);
    const progress = Math.min(1, Math.abs(inner.rotation.x) / 1.45);
    const side = s.fallSide || 1;
    const key = [root.position.x, root.position.y, root.position.z, root.rotation.y, s.st, progress.toFixed(3)].join(",");
    let state = saved.get(u);
    if (!state || state.key !== key || s.st === "fall") {
      let best = Infinity, bestRoll = 0;
      for (const candidate of [0, side * Math.PI / 2, -side * Math.PI / 2, Math.PI]) {
        rollQ.setFromAxisAngle(axisY, candidate * progress);
        inner.quaternion.copy(baseQ).multiply(rollQ);
        inner.updateMatrixWorld(true);
        const all = lowest();
        const body = partLowest(p.body, ground);
        const score = body - all + Math.abs(candidate) * 0.002;
        if (score < best) { best = score; bestRoll = candidate; }
      }
      state = { roll: bestRoll, key };
      saved.set(u, state);
    }
    rollQ.setFromAxisAngle(axisY, state.roll * progress);
    inner.quaternion.copy(baseQ).multiply(rollQ);
    inner.updateMatrixWorld(true);
  }

  const low = lowest();
  if (Number.isFinite(low) && low < 0) raise(inner, -low);
}

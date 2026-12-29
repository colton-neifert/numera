import * as THREE from "three";

/** The three people carved beside the first road. Their original centres stay unchanged. */
export const ANCIENT_STATUE_SPOTS = [
  { x: -1.5, z: 0, height: 1.08, turn: 0.12, lean: 0 },
  { x: 1.6, z: 0.4, height: 0.91, turn: -0.18, lean: 0 },
  { x: 0, z: -1, height: 1.2, turn: 0.04, lean: -0.09 },
] as const;

type V = [number, number, number];
type Ring = { y: number; x?: number; z?: number; rx: number; rz: number; fold?: number };
const STONE = "#786887";
const LIGHT = "#8b7b99";
const DARK = "#493b59";
const DEEP = "#30263c";
const BASE = "#756b78";
const MOSS = "#627344";

class Builder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  matrix = new THREE.Matrix4();

  /** Add a closed part, correcting its winding as a whole if the enclosed volume is negative. */
  add(g: THREE.BufferGeometry, color: string | ((p: THREE.Vector3) => THREE.Color), local = new THREE.Matrix4(), moss = true) {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    const m = this.matrix.clone().multiply(local);
    geo.applyMatrix4(m);
    const p = geo.getAttribute("position") as THREE.BufferAttribute;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    let volume = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      volume += a.dot(b.clone().cross(c)) / 6;
    }
    const flip = volume < 0;
    if (flip) {
      for (let i = 0; i < p.count; i += 3) {
        const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
        p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
        p.setXYZ(i + 2, x, y, z);
      }
    }
    // Weld vertices for smooth stone shading while retaining outward winding.
    const normals = new Map<string, THREE.Vector3>();
    const key = (v: THREE.Vector3) => `${Math.round(v.x * 10000)},${Math.round(v.y * 10000)},${Math.round(v.z * 10000)}`;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      for (const v of [a, b, c]) {
        const k = key(v);
        const old = normals.get(k);
        if (old) old.add(n); else normals.set(k, n.clone());
      }
    }
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i);
      const n = normals.get(key(a))!.clone().normalize();
      this.pos.push(a.x, a.y, a.z);
      this.nor.push(n.x, n.y, n.z);
      const colorValue = typeof color === "string" ? new THREE.Color(color) : color(a);
      const weather = Math.sin(a.x * 13.7 + a.y * 8.1 + a.z * 5.3) * Math.sin(a.y * 17.3 - a.x * 6.7 + a.z * 11.1);
      if (moss) {
        colorValue.multiplyScalar(1 + weather * 0.07);
        const patch = Math.sin(a.x * 8.3 + a.z * 6.1 + 1.3) + Math.sin(a.y * 9.7 + a.z * 10.9) + Math.cos(a.x * 11.1 - a.y * 5.2);
        if (patch > 1.85 && n.y > -0.2) colorValue.lerp(new THREE.Color(MOSS), Math.min(0.85, (patch - 1.85) * 1.8));
      }
      this.col.push(colorValue.r, colorValue.g, colorValue.b);
    }
    if (geo !== g) geo.dispose();
    g.dispose();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const T = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Closed elliptical loft, with both end caps. */
function loft(rings: Ring[], segments = 24, phase = 0): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (const r of rings) {
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const f = 1 + (r.fold ?? 0) * Math.cos(a * 8 + phase);
      pos.push((r.x ?? 0) + Math.sin(a) * r.rx * f, r.y, (r.z ?? 0) + Math.cos(a) * r.rz * f);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const j2 = (j + 1) % segments;
      const a = i * segments + j, b = i * segments + j2;
      const c = (i + 1) * segments + j, d = (i + 1) * segments + j2;
      idx.push(a, b, c, b, d, c);
    }
  }
  const bottom = pos.length / 3, first = rings[0]!, last = rings[rings.length - 1]!;
  pos.push(first.x ?? 0, first.y, first.z ?? 0);
  const top = pos.length / 3;
  pos.push(last.x ?? 0, last.y, last.z ?? 0);
  for (let j = 0; j < segments; j++) {
    const j2 = (j + 1) % segments, o = (rings.length - 1) * segments;
    idx.push(bottom, j2, j, top, o + j, o + j2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Closed tapered tube through a smooth curve. */
function limb(points: V[], radii: number[], segments = 10): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const steps = Math.max(6, (points.length - 1) * 4);
  const frames = curve.computeFrenetFrames(steps, false);
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, c = curve.getPointAt(t);
    const f = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(f));
    const r = THREE.MathUtils.lerp(radii[k]!, radii[k + 1]!, f - k);
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const p = c.clone().addScaledVector(frames.normals[i]!, Math.cos(a) * r).addScaledVector(frames.binormals[i]!, Math.sin(a) * r);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < segments; j++) {
    const j2 = (j + 1) % segments;
    const a = i * segments + j, b = i * segments + j2;
    const c = (i + 1) * segments + j, d = (i + 1) * segments + j2;
    idx.push(a, b, c, b, d, c);
  }
  const start = pos.length / 3; pos.push(...curve.getPointAt(0).toArray());
  const end = pos.length / 3; pos.push(...curve.getPointAt(1).toArray());
  for (let j = 0; j < segments; j++) {
    const j2 = (j + 1) % segments, o = steps * segments;
    idx.push(start, j2, j, end, o + j, o + j2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function ball(b: Builder, p: V, s: V, color: string, rot: V = [0, 0, 0], moss = true) {
  b.add(new THREE.SphereGeometry(1, 16, 12), color, T(p[0], p[1], p[2], s[0], s[1], s[2], rot[0], rot[1], rot[2]), moss);
}

/** Compute a base that reaches below the lowest ground under its whole footprint. */
export function ancientStatueSeat(sx: number, sy: number, sz: number, index: number, height: (x: number, z: number) => number) {
  const spot = ANCIENT_STATUE_SPOTS[index]!;
  let low = Infinity, high = -Infinity;
  for (const r of [0, 0.3, 0.64]) {
    for (let j = 0; j < (r === 0 ? 1 : 16); j++) {
      const a = (j / 16) * Math.PI * 2;
      const h = height(sx + spot.x + Math.sin(a) * r, sz + spot.z + Math.cos(a) * r);
      low = Math.min(low, h); high = Math.max(high, h);
    }
  }
  return { top: high - sy + 0.28, bottom: low - sy - 0.65 };
}

export function ancientStatueGeometry(index: number, seat: { top: number; bottom: number }): THREE.BufferGeometry {
  const b = new Builder();
  // One continuous, rounded foundation from below the terrain up to the worn upper step.
  b.add(loft([
    { y: seat.bottom, rx: 0.62, rz: 0.53 },
    { y: seat.top - 0.4, rx: 0.62, rz: 0.53 },
    { y: seat.top - 0.25, rx: 0.62, rz: 0.53 },
    { y: seat.top - 0.19, rx: 0.58, rz: 0.5 },
    { y: seat.top - 0.16, rx: 0.5, rz: 0.43 },
    { y: seat.top - 0.06, rx: 0.48, rz: 0.41 },
    { y: seat.top, rx: 0.43, rz: 0.37 },
  ].sort((a, c) => a.y - c.y).filter((r, i, arr) => i === 0 || r.y > arr[i - 1]!.y), 20), BASE);

  const spot = ANCIENT_STATUE_SPOTS[index]!;
  b.matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(0, seat.top - 0.015, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot.turn, spot.lean)),
    new THREE.Vector3(spot.height, spot.height, spot.height),
  );
  // Fill the small underside gap when the third statue leans.
  if (spot.lean !== 0) {
    b.add(loft([
      { y: -0.28, rx: 0.3, rz: 0.23 },
      { y: 0.04, rx: 0.36, rz: 0.27 },
    ]), DARK);
  }

  const localBase = b.matrix.clone().invert();
  const robeColor = (world: THREE.Vector3) => {
    const p = world.clone().applyMatrix4(localBase);
    const a = Math.atan2(p.x, p.z);
    const crease = (1 - Math.cos(a * 8 + 0.25)) / 2;
    return new THREE.Color(STONE).lerp(new THREE.Color(DARK), Math.pow(crease, 1.5) * 0.72);
  };
  b.add(loft([
    { y: 0, rx: 0.39, rz: 0.29, fold: 0.08 },
    { y: 0.07, rx: 0.4, rz: 0.3, fold: 0.1 },
    { y: 0.25, rx: 0.36, rz: 0.27, fold: 0.1 },
    { y: 0.52, rx: 0.3, rz: 0.22, fold: 0.09 },
    { y: 0.8, rx: 0.24, rz: 0.17, fold: 0.06 },
    { y: 1.02, rx: 0.23, rz: 0.16, fold: 0.02 },
    { y: 1.23, rx: 0.29, rz: 0.18 },
    { y: 1.38, rx: 0.31, rz: 0.16 },
    { y: 1.47, rx: 0.19, rz: 0.12 },
    { y: 1.52, rx: 0.11, rz: 0.1 },
  ], 32, 0.25), robeColor);

  // Shoulder mantle, lapping over the robe and neck.
  b.add(loft([
    { y: 1.19, rx: 0.35, rz: 0.22, fold: 0.04 },
    { y: 1.25, rx: 0.37, rz: 0.23, fold: 0.04 },
    { y: 1.37, rx: 0.34, rz: 0.2 },
    { y: 1.46, rx: 0.22, rz: 0.16 },
    { y: 1.53, rx: 0.13, rz: 0.12 },
  ]), LIGHT);

  // Rope belt.
  b.add(loft([
    { y: 0.96, rx: 0.245, rz: 0.177 },
    { y: 1.02, rx: 0.248, rz: 0.18 },
  ]), DARK);

  // Hood with a soft swept point.
  const turnHead = index === 1 ? -0.16 : index === 2 ? 0.13 : 0;
  b.matrix = localBase.clone().invert().multiply(T(0, 1.46, 0, 1, 1, 1, index === 1 ? 0.12 : index === 2 ? -0.06 : 0.05, turnHead, index === 1 ? 0.09 : 0));
  b.add(loft([
    { y: -0.09, rx: 0.16, rz: 0.15 },
    { y: 0.01, rx: 0.22, rz: 0.2 },
    { y: 0.16, rx: 0.26, rz: 0.23, z: -0.015 },
    { y: 0.31, rx: 0.25, rz: 0.23, z: -0.025 },
    { y: 0.42, rx: 0.18, rz: 0.17, z: -0.06 },
    { y: 0.49, rx: 0.08, rz: 0.09, z: -0.11 },
    { y: 0.51, rx: 0.015, rz: 0.02, z: -0.15 },
  ], 24), LIGHT);
  ball(b, [0, 0.18, 0.19], [0.165, 0.215, 0.065], DEEP, [0, 0, 0], false);
  // Faint worn face inside the hood.
  ball(b, [0, 0.165, 0.235], [0.105, 0.145, 0.035], "#594a65", [0, 0, 0], false);
  b.add(new THREE.SphereGeometry(1, 8, 6), "#6c5b77", T(0, 0.16, 0.27, 0.032, 0.055, 0.035), false);
  const hoodRim: V[] = [];
  for (let j = 0; j <= 12; j++) {
    const a = (j / 12) * Math.PI * 2;
    hoodRim.push([Math.sin(a) * 0.18, 0.18 + Math.cos(a) * 0.23, 0.205 ]);
  }
  b.add(limb(hoodRim.slice(0, 7), [0.045, 0.05, 0.055, 0.06, 0.055, 0.05, 0.045]), STONE);
  b.add(limb(hoodRim.slice(6), [0.045, 0.045, 0.045, 0.045, 0.045, 0.045, 0.045]), STONE);

  b.matrix = localBase.clone().invert();
  if (index === 0) {
    // Folded hands at the chest.
    for (const s of [-1, 1]) {
      b.add(limb([[s * 0.28, 1.35, 0], [s * 0.37, 1.12, 0.04], [s * 0.27, 1.03, 0.2], [s * 0.07, 1.12, 0.28]], [0.13, 0.125, 0.13, 0.085]), s < 0 ? STONE : LIGHT);
      ball(b, [s * 0.045, 1.14 + (s > 0 ? 0.025 : 0), 0.3], [0.09, 0.065, 0.065], "#9a8ba5", [0, 0, s * 0.4]);
    }
    // Hanging sleeve fold.
    b.add(limb([[-0.3, 1.08, 0.13], [-0.25, 0.91, 0.22], [-0.05, 0.96, 0.27], [0.25, 1.04, 0.19]], [0.1, 0.12, 0.11, 0.08]), DARK);
    b.add(limb([[-0.08, 1.1, 0.31], [0.08, 1.1, 0.31]], [0.055, 0.05]), LIGHT);
  } else if (index === 1) {
    // Holding a rounded scroll, with shorter, fuller sleeves.
    b.add(limb([[-0.28, 1.35, 0], [-0.38, 1.1, 0.02], [-0.24, 0.91, 0.23], [-0.08, 0.98, 0.29]], [0.13, 0.14, 0.14, 0.08]), LIGHT);
    b.add(limb([[0.28, 1.35, 0], [0.36, 1.13, 0.03], [0.23, 1.04, 0.24], [0.1, 1.08, 0.29]], [0.13, 0.12, 0.13, 0.08]), STONE);
    b.add(limb([[-0.2, 0.96, 0.32], [0.2, 1.14, 0.32]], [0.075, 0.075]), "#998b9e");
    for (const s of [-1, 1]) ball(b, [s * 0.12, 1.05 + s * 0.054, 0.37], [0.065, 0.08, 0.055], LIGHT);
    b.add(limb([[-0.02, 0.98, 0.25], [0.015, 1.12, 0.4]], [0.025, 0.025]), DARK);
  } else {
    // Tall keeper leaning slightly, with a curled stone staff.
    b.add(limb([[0.28, 1.35, 0], [0.39, 1.12, 0.03], [0.43, 1.1, 0.16], [0.45, 1.2, 0.22]], [0.13, 0.12, 0.13, 0.08]), LIGHT);
    b.add(limb([[0.45, -0.02, 0.22], [0.45, 0.8, 0.22], [0.45, 1.65, 0.22], [0.43, 1.82, 0.22], [0.33, 1.9, 0.22], [0.23, 1.81, 0.22], [0.25, 1.71, 0.22]], [0.045, 0.04, 0.04, 0.045, 0.05, 0.045, 0.035]), "#89798f");
    ball(b, [0.45, 1.2, 0.24], [0.085, 0.1, 0.08], "#9a8ba5");
    b.add(limb([[-0.28, 1.35, 0], [-0.37, 1.08, 0.02], [-0.28, 0.91, 0.16], [-0.13, 0.94, 0.23]], [0.13, 0.12, 0.12, 0.07]), STONE);
    ball(b, [-0.12, 0.94, 0.24], [0.07, 0.08, 0.06], LIGHT);
  }

  // A few carved moss patches and, on the leaning statue, a dark crack.
  ball(b, [-0.25, 1.4, 0.06], [0.12, 0.035, 0.11], MOSS, [0, 0, 0.3], false);
  ball(b, [0.23, 0.08, 0.22], [0.13, 0.045, 0.1], MOSS, [0, 0, -0.2], false);
  if (index === 2) {
    b.add(limb([
      [0.06, 0.94, 0.18], [0.015, 0.82, 0.19], [0.09, 0.72, 0.21], [0.035, 0.61, 0.225], [0.12, 0.5, 0.24],
    ], [0.012, 0.018, 0.015, 0.014, 0.006], 5), DEEP, undefined, false);
  }
  b.matrix.identity();
  ball(b, [-0.39, seat.top - 0.2, 0.3], [0.19, 0.075, 0.13], MOSS, [0, 0.3, -0.15], false);
  ball(b, [0.4, seat.top - 0.24, -0.22], [0.15, 0.07, 0.17], MOSS, [0, 0, 0.1], false);
  return b.build();
}

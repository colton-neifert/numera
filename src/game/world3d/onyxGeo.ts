/**
 * Run 217: reusable Onyx geometry. Curve-swept tapered body, wedge head, bat-wing membranes.
 * No boxGeometry or sphereGeometry.
 */
import * as THREE from "three";

export function taperSweep(
  pts: THREE.Vector3[],
  radius: number[] | ((t: number) => number),
  tubular = 18,
  radial = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.22);
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const radAt = (t: number) => {
    if (typeof radius === "function") return radius(t);
    if (radius.length === 1) return radius[0]!;
    const x = t * (radius.length - 1);
    const i = Math.min(radius.length - 2, Math.floor(x));
    const f = x - i;
    return radius[i]! * (1 - f) + radius[i + 1]! * f;
  };
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const N = frames.normals[i]!;
    const B = frames.binormals[i]!;
    const r = radAt(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const nx = N.x * c + B.x * s;
      const ny = N.y * c + B.y * s;
      const nz = N.z * c + B.z * s;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      nrm.push(nx, ny, nz);
      uv.push(t, j / radial);
    }
  }
  const cols = radial + 1;
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = a + cols;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function geoTris(g: THREE.BufferGeometry) {
  return (g.getIndex()?.count ?? g.getAttribute("position").count) / 3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Hips through the S-curved neck (head is a separate wedge). Tail is onyxTailPts. */
export function onyxBodyPts() {
  return [
    V(0, 0.00, -1.35),
    V(0, -0.03, -0.45),
    V(0, 0.06,  0.35),
    V(0, 0.10,  0.85),
    V(0, 0.30,  1.28),
    V(0, 0.08,  1.70),
    V(0, 0.34,  2.12),
    V(0, 0.42,  2.42),
  ];
}

export function onyxBodyRadii() {
  return [0.30, 0.38, 0.42, 0.30, 0.18, 0.145, 0.135, 0.16];
}

/** Local to the hip hinge at (0, 0, -1.35). Curves up so the tip stays above a perch. */
export function onyxTailPts() {
  return [
    V(0, 0.00, 0),
    V(0, 0.10, -0.95),
    V(0, 0.46, -2.35),
    V(0, 0.18, -3.70),
  ];
}

export function onyxTailRadii() {
  return [0.30, 0.16, 0.09, 0.035];
}

/** Wedge skull + upper snout, facing +Z, hinge at the origin of head space. */
export function onyxSkullGeo(): THREE.BufferGeometry {
  // rings along +Z: [z, yOff, rx, ry]
  const rings: [number, number, number, number][] = [
    [-0.18, 0.04, 0.22, 0.18],
    [0.02, 0.08, 0.26, 0.22],
    [0.22, 0.06, 0.24, 0.18],
    [0.42, 0.02, 0.16, 0.13],
    [0.68, -0.01, 0.09, 0.08],
    [0.92, 0.00, 0.035, 0.04],
  ];
  const radial = 8;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, y, rx, ry] of rings) {
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      // flatten the underside a little so the jaw can sit under it
      const s = Math.sin(a);
      const c = Math.cos(a);
      const yy = s < 0 ? s * ry * 0.55 : s * ry;
      pos.push(c * rx, y + yy, z);
    }
  }
  const cols = radial + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = a + cols;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  // cap the snout
  const last = (rings.length - 1) * cols;
  const tip = pos.length / 3;
  pos.push(0, rings[rings.length - 1]![1], rings[rings.length - 1]![0] + 0.06);
  for (let j = 0; j < radial; j++) idx.push(last + j, tip, last + j + 1);
  // cap the back
  const back = pos.length / 3;
  pos.push(0, rings[0]![1], rings[0]![0] - 0.04);
  for (let j = 0; j < radial; j++) idx.push(j, j + 1, back);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function onyxJawGeo(): THREE.BufferGeometry {
  const rings: [number, number, number, number][] = [
    [0.00, 0.00, 0.13, 0.06],
    [0.28, -0.02, 0.11, 0.05],
    [0.58, -0.01, 0.06, 0.035],
    [0.82, 0.00, 0.025, 0.02],
  ];
  const radial = 7;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, y, rx, ry] of rings) {
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(Math.cos(a) * rx, y + Math.sin(a) * ry, z);
    }
  }
  const cols = radial + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = a + cols;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const tip = pos.length / 3;
  const last = (rings.length - 1) * cols;
  pos.push(0, 0, 0.90);
  for (let j = 0; j < radial; j++) idx.push(last + j, tip, last + j + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Bat membrane in the wing's local space (shoulder at origin, +X out, -Z back). */
export function onyxWingOutline(side: 1 | -1): [number, number, number][] {
  const s = side;
  return [
    [0, 0.02, 0],
    [1.15 * s, 0.14, 0.28],
    [2.18 * s, 0.18, 0.10],
    [2.58 * s, 0.10, -0.48],
    [2.32 * s, 0.00, -1.12],
    [1.55 * s, -0.04, -1.62],
    [0.58 * s, 0.00, -1.48],
    [0.08 * s, 0.04, -0.52],
  ];
}

export function onyxWingMembrane(side: 1 | -1): THREE.BufferGeometry {
  const outline = onyxWingOutline(side);
  // Slight downward camber so the sail reads from the side instead of vanishing edge-on.
  const camber = outline.map((p, i) => {
    const u = i / (outline.length - 1);
    const dip = Math.sin(u * Math.PI) * 0.12;
    return [p[0]!, p[1]! - dip, p[2]!] as [number, number, number];
  });
  const pos: number[] = [];
  const idx: number[] = [];
  for (const p of camber) pos.push(p[0], p[1], p[2]);
  // Fan from the shoulder through the outline. Winding is consistent for both sides.
  for (let i = 1; i < camber.length - 1; i++) {
    if (side > 0) idx.push(0, i, i + 1);
    else idx.push(0, i + 1, i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function onyxWingTrail(side: 1 | -1) {
  const outline = onyxWingOutline(side).slice(2);
  const pos: number[] = [];
  const idx: number[] = [];
  for (const p of outline) {
    pos.push(p[0]!, p[1]! + 0.018, p[2]!, p[0]!, p[1]! - 0.018, p[2]!);
  }
  for (let i = 0; i < outline.length - 1; i++) {
    const a = i * 2;
    if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export const ONYX_WING_BONES: [number, number, number][][] = [
  // each bone is [start, end] in +X wing space; mirrored for -X
  [[0, 0, 0], [1.15, 0.14, 0.28]],
  [[1.15, 0.14, 0.28], [2.18, 0.18, 0.10]],
  [[1.15, 0.14, 0.28], [2.58, 0.10, -0.48]],
  [[1.15, 0.14, 0.28], [2.32, 0.00, -1.12]],
  [[1.15, 0.14, 0.28], [1.55, -0.04, -1.62]],
];

export function boneGeo(len: number, r0 = 0.035, r1 = 0.016) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, false);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, len / 2);
  return g;
}

export function onyxSpadeGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.22, 0.08, 0.18, 0.32);
  shape.quadraticCurveTo(0.0, 0.22, -0.18, 0.32);
  shape.quadraticCurveTo(-0.22, 0.08, 0, 0);
  const g = new THREE.ShapeGeometry(shape, 3);
  // XY -> XZ, slightly thick by duplicating? Shape is flat; give it a little Y by extrusion via scale after
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setXYZ(i, x, 0, -y);
  }
  g.computeVertexNormals();
  return g;
}

export function onyxSpikePts(z: number, y = 0.38) {
  return [V(0, y, z), V(0, y + 0.10, z - 0.02), V(0, y + 0.22, z - 0.08)];
}

export function countOnyxTris(geos: THREE.BufferGeometry[]) {
  return geos.reduce((n, g) => n + geoTris(g), 0);
}

/** Representative tri count for one Onyx (body, tail, head, wings, spikes, bones, legs, eyes). */
export function measureOnyxTris() {
  const geos: THREE.BufferGeometry[] = [
    taperSweep(onyxBodyPts(), onyxBodyRadii(), 20, 7),
    taperSweep(onyxTailPts(), onyxTailRadii(), 14, 6),
    onyxSkullGeo(),
    onyxJawGeo(),
    taperSweep([V(-0.08, 0.16, 0.02), V(-0.14, 0.34, -0.12), V(-0.16, 0.48, -0.32)], [0.04, 0.025, 0.008], 7, 5),
    taperSweep([V(0.08, 0.16, 0.02), V(0.14, 0.34, -0.12), V(0.16, 0.48, -0.32)], [0.04, 0.025, 0.008], 7, 5),
    onyxSpadeGeo(),
    onyxWingMembrane(-1),
    onyxWingMembrane(1),
    onyxWingTrail(-1),
    onyxWingTrail(1),
  ];
  for (let i = 0; i < 6; i++) geos.push(new THREE.ConeGeometry(0.045, 0.26, 5));
  for (const side of [-1, 1] as const) {
    for (const [a, b] of ONYX_WING_BONES) {
      const dx = (b![0]! - a![0]!) * side, dy = b![1]! - a![1]!, dz = b![2]! - a![2]!;
      geos.push(boneGeo(Math.hypot(dx, dy, dz) || 1, 0.032, 0.014));
    }
  }
  geos.push(new THREE.LatheGeometry([new THREE.Vector2(0, -0.03), new THREE.Vector2(0.05, 0), new THREE.Vector2(0, 0.035)], 8));
  geos.push(new THREE.LatheGeometry([new THREE.Vector2(0, -0.03), new THREE.Vector2(0.05, 0), new THREE.Vector2(0, 0.035)], 8));
  for (let i = 0; i < 4; i++) {
    geos.push(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 6, 1, false));
    geos.push(new THREE.CylinderGeometry(0.03, 0.05, 0.36, 6, 1, false));
    geos.push(new THREE.ConeGeometry(0.02, 0.1, 5));
    geos.push(new THREE.ConeGeometry(0.02, 0.1, 5));
    geos.push(new THREE.ConeGeometry(0.02, 0.1, 5));
  }
  const n = countOnyxTris(geos);
  geos.forEach((g) => g.dispose());
  return n;
}

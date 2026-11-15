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
  curveType: THREE.CurveType = "catmullrom",
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, curveType, 0.22);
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

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Bat membrane in the wing's local space (shoulder at origin, +X out, -Z back).
 *  Trailing edge is scalloped inward between finger tips, not a kite/paddle. */
export function onyxWingOutline(side: 1 | -1): [number, number, number][] {
  const s = side;
  const shoulder: [number, number, number] = [0, 0.02, 0];
  const wrist: [number, number, number] = [1.15 * s, 0.14, 0.28];
  const tips: [number, number, number][] = [
    [2.22 * s, 0.18, 0.12],
    [2.62 * s, 0.10, -0.42],
    [2.38 * s, 0.01, -1.05],
    [1.62 * s, -0.04, -1.58],
    [0.62 * s, 0.00, -1.52],
  ];
  const root: [number, number, number] = [0.08 * s, 0.04, -0.50];
  const out: [number, number, number][] = [shoulder, wrist, tips[0]!];
  for (let i = 0; i < tips.length - 1; i++) {
    const a = tips[i]!, b = tips[i + 1]!;
    const steps = 4;
    for (let k = 1; k <= steps; k++) {
      const u = k / steps;
      const mid = lerp3(a, b, u);
      const scoop = Math.sin(u * Math.PI);
      out.push(lerp3(mid, wrist, 0.42 * scoop));
    }
  }
  out.push(root);
  return out;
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
  const last = camber.length - 1;
  // Fan from the wrist (1) through the finger tips and scallops so the trailing edge stays scalloped.
  for (let i = 2; i < last; i++) {
    if (side > 0) idx.push(1, i, i + 1);
    else idx.push(1, i + 1, i);
  }
  // Inner arm: shoulder to wrist to the trailing root.
  if (side > 0) idx.push(0, 1, last);
  else idx.push(0, last, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function onyxWingTrail(side: 1 | -1) {
  // Purple rim follows the scalloped trailing edge, from the leading tip to the root.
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
  [[1.15, 0.14, 0.28], [2.22, 0.18, 0.12]],
  [[1.15, 0.14, 0.28], [2.62, 0.10, -0.42]],
  [[1.15, 0.14, 0.28], [2.38, 0.01, -1.05]],
  [[1.15, 0.14, 0.28], [1.62, -0.04, -1.58]],
  [[1.15, 0.14, 0.28], [0.62, 0.00, -1.52]],
];

export function boneGeo(len: number, r0 = 0.035, r1 = 0.016) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, false);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, len / 2);
  return g;
}

export function onyxSpadeGeo() {
  // Vertical blade pointing -Z so the spade reads from the side, not a thin horizontal flake.
  const shape = new THREE.Shape();
  shape.moveTo(-0.03, 0);
  shape.lineTo(-0.03, 0.05);
  shape.quadraticCurveTo(-0.22, 0.08, -0.24, 0.22);
  shape.quadraticCurveTo(-0.16, 0.32, 0, 0.46);
  shape.quadraticCurveTo(0.16, 0.32, 0.24, 0.22);
  shape.quadraticCurveTo(0.22, 0.08, 0.03, 0.05);
  shape.lineTo(0.03, 0);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 5, steps: 1 });
  // (x=width, y=length, z=thick) -> (z=thick, x=width-up, -y=back)
  g.applyMatrix4(new THREE.Matrix4().set(
    0, 0, 1, 0,
    1, 0, 0, 0,
    0, -1, 0, 0,
    0, 0, 0, 1,
  ));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** A small spine spike that hooks backward. Centripetal curve so it doesn't overshoot. */
export function onyxSpikeGeo() {
  return taperSweep(
    [V(0, 0, 0), V(0, 0.10, -0.05), V(0, 0.17, -0.14), V(0, 0.20, -0.26)],
    [0.042, 0.028, 0.014, 0.004],
    6,
    5,
    "centripetal",
  );
}

export function onyxSpikePts(z: number, y = 0.38) {
  return [V(0, y, z), V(0, y + 0.10, z - 0.05), V(0, y + 0.17, z - 0.14), V(0, y + 0.20, z - 0.26)];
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
  for (let i = 0; i < 6; i++) geos.push(onyxSpikeGeo());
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

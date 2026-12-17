/**
 * Run 217: reusable Onyx geometry. Curve-swept tapered body, wedge head, bat-wing membranes.
 * No boxGeometry or sphereGeometry.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

/**
 * Hips through the neck (head is a separate piece). NUM-87 SCULPT (Kal t1459u: the neck was a flat angular zigzag):
 * one smooth, rising swan curve instead of up-down-up control points, so the neck flows out of the chest and lifts
 * the head. Tail is onyxTailPts.
 */
export function onyxBodyPts() {
  return [
    V(0, 0.00, -1.35),
    V(0, -0.02, -0.55),
    V(0, 0.03,  0.20),
    V(0, 0.12,  0.80),
    V(0, 0.28,  1.30),
    V(0, 0.46,  1.78),
    V(0, 0.58,  2.18),
    V(0, 0.62,  2.44),
  ];
}

export function onyxBodyRadii() {
  return [0.30, 0.39, 0.43, 0.34, 0.22, 0.17, 0.15, 0.155];
}

/** Where the neck ends: the head (and its neck-turn pivot) sits exactly here, so the head never floats off the neck. */
export const ONYX_HEAD_AT: [number, number, number] = [0, 0.62, 2.44];

/** Same curve taperSweep builds (catmullrom, tension 0.22). */
export function sweepCurve(pts: THREE.Vector3[], curveType: THREE.CurveType = "catmullrom") {
  return new THREE.CatmullRomCurve3(pts, false, curveType, 0.22);
}

/** Same radius lerp taperSweep uses. */
export function sweepRadius(radius: number[], t: number) {
  if (radius.length === 1) return radius[0]!;
  const x = Math.max(0, Math.min(1, t)) * (radius.length - 1);
  const i = Math.min(radius.length - 2, Math.floor(x));
  const f = x - i;
  return radius[i]! * (1 - f) + radius[i + 1]! * f;
}

/** Strip to position + normal (non-indexed) and merge, so a whole rigid part is one draw call. */
export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const clean = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    if (!n.getAttribute("normal")) n.computeVertexNormals();
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k);
    return n;
  });
  const m = mergeGeometries(clean, false)!;
  clean.forEach((g) => g.dispose());
  m.computeBoundingSphere();
  return m;
}

/** One back spine: a thick-rooted, side-flattened hooked spike (local: root at origin, rises +Y, hooks back -Z). */
export function onyxSpineGeo(size: number) {
  const g = taperSweep(
    [V(0, -0.05 * size, 0.04 * size), V(0, 0.10 * size, -0.02 * size), V(0, 0.2 * size, -0.12 * size), V(0, 0.26 * size, -0.27 * size)],
    [0.075 * size, 0.05 * size, 0.024 * size, 0.004],
    6,
    5,
    "centripetal",
  );
  g.scale(0.62, 1, 1); // a blade, thinner side to side than front to back
  return g;
}

/**
 * NUM-87 SCULPT: the back ridge. Spines sampled on the real swept curve (not the control points), their roots sunk
 * well inside the skin (rootIn x radius above the centre line), leaning back along the curve, sized by size(t).
 */
export function onyxRidgeGeo(
  pts: THREE.Vector3[],
  radii: number[],
  count: number,
  t0: number,
  t1: number,
  size: (t: number) => number,
  rootIn = 0.7,
): THREE.BufferGeometry {
  const curve = sweepCurve(pts);
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3();
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const t = t0 + ((t1 - t0) * (i + 0.5)) / count;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    up.set(0, 1, 0).addScaledVector(tan, -tan.y).normalize();
    const back = tan.clone().negate();
    const side = new THREE.Vector3().crossVectors(up, back).normalize();
    // local +Y = up off the back, local -Z = back along the curve
    m.makeBasis(side, up, back.clone().negate());
    const r = sweepRadius(radii, t);
    const root = p.clone().addScaledVector(up, r * rootIn);
    m.setPosition(root);
    const g = onyxSpineGeo(size(t));
    g.applyMatrix4(m);
    parts.push(g);
  }
  return mergeParts(parts);
}

/** Root point of each ridge spine (for the connected-geometry tests). */
export function onyxRidgeRoots(pts: THREE.Vector3[], radii: number[], count: number, t0: number, t1: number, rootIn = 0.7) {
  const curve = sweepCurve(pts);
  const out: { t: number; root: THREE.Vector3; centre: THREE.Vector3; r: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = t0 + ((t1 - t0) * (i + 0.5)) / count;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(tan, -tan.y).normalize();
    const r = sweepRadius(radii, t);
    out.push({ t, root: p.clone().addScaledVector(up, r * rootIn), centre: p, r });
  }
  return out;
}

/** Local to the hip hinge at (0, 0, -1.35). Curves up so the tip stays above a perch. */
export function onyxTailPts() {
  return [
    V(0, 0.00, 0),
    V(0, 0.08, -0.95),
    V(0, 0.30, -2.05),
    V(0, 0.34, -2.95),
    V(0, 0.18, -3.70),
  ];
}

export function onyxTailRadii() {
  return [0.30, 0.19, 0.12, 0.075, 0.035];
}

/** Loft rings [z, yCentre, rx, ryTop, ryBottom] into a closed smooth shell (capped both ends). */
function loftRings(rings: [number, number, number, number, number][], radial: number, tipZ: number, backZ: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, y, rx, ryT, ryB] of rings) {
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      pos.push(c * rx, y + sn * (sn >= 0 ? ryT : ryB), z);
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
  const lastR = rings[rings.length - 1]!;
  const last = (rings.length - 1) * cols;
  const tip = pos.length / 3;
  pos.push(0, lastR[1], tipZ);
  for (let j = 0; j < radial; j++) idx.push(last + j, tip, last + j + 1);
  const back = pos.length / 3;
  pos.push(0, rings[0]![1], backZ);
  for (let j = 0; j < radial; j++) idx.push(j, j + 1, back);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * NUM-87 SCULPT: the skull. A rounded cranium that grows out of the neck, a heavy brow ridge over the eyes, a long
 * tapering muzzle with flared nostrils, and a flat palate underneath that the jaw closes flush against.
 * Head space: +Z forward, the neck joins at the origin, jaw hinge at ONYX_JAW_HINGE.
 */
export function onyxSkullGeo(): THREE.BufferGeometry {
  // [z, yCentre, rx, ryTop, ryBottom]
  const rings: [number, number, number, number, number][] = [
    [-0.20, 0.02, 0.17, 0.16, 0.12],
    [-0.08, 0.05, 0.23, 0.2, 0.1],
    [0.06, 0.07, 0.25, 0.21, 0.08],
    [0.20, 0.08, 0.24, 0.2, 0.07], // brow ridge
    [0.32, 0.06, 0.2, 0.15, 0.07],
    [0.46, 0.03, 0.16, 0.12, 0.065],
    [0.62, 0.015, 0.13, 0.1, 0.06],
    [0.78, 0.01, 0.11, 0.09, 0.055],
    [0.9, 0.02, 0.115, 0.095, 0.05], // nostril flare
    [0.98, 0.015, 0.08, 0.065, 0.04],
  ];
  return loftRings(rings, 12, 1.03, -0.27);
}

/** Jaw hinge in head space: at the back of the skull, so the open jaw stays joined at the cheek. */
export const ONYX_JAW_HINGE: [number, number, number] = [0, -0.035, -0.1];
/** Most the jaw opens (radians), so the mouth reads open without tearing away from the head. */
export const ONYX_JAW_MAX = 0.42;

/**
 * Lower jaw in jaw space (hinge at the origin, +Z forward). Wide at the hinge (tucked up inside the cheeks), tapering
 * to the chin, plus a dark throat wedge behind the teeth that fills the back of the mouth as it opens, so you never see
 * sky between jaw and head.
 */
export function onyxJawGeo(): THREE.BufferGeometry {
  const jaw = loftRings(
    [
      [-0.06, 0.01, 0.16, 0.08, 0.07],
      [0.12, -0.01, 0.17, 0.05, 0.07],
      [0.36, -0.02, 0.14, 0.04, 0.06],
      [0.6, -0.015, 0.11, 0.035, 0.05],
      [0.84, -0.005, 0.085, 0.03, 0.04],
      [0.98, 0.0, 0.06, 0.025, 0.03],
    ],
    10,
    1.03,
    -0.11,
  );
  // Throat wedge: from the hinge up into the skull, thinning toward the front of the mouth.
  const th = new THREE.BufferGeometry();
  const w = 0.11;
  const P = [
    [-w, 0.0, -0.06], [w, 0.0, -0.06], [w, 0.2, -0.06], [-w, 0.2, -0.06], // back
    [-w * 0.7, 0.0, 0.5], [w * 0.7, 0.0, 0.5], [w * 0.7, 0.03, 0.5], [-w * 0.7, 0.03, 0.5], // front
  ];
  const F = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  th.setAttribute("position", new THREE.Float32BufferAttribute(P.flat(), 3));
  th.setIndex(F);
  th.computeVertexNormals();
  const m = mergeParts([jaw, th]);
  jaw.dispose();
  th.dispose();
  return m;
}

/** Brow-to-back swept horns plus two small cheek spikes, one merged piece (head space). */
export function onyxHornsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(
      taperSweep(
        [V(0.1 * s, 0.17, 0.16), V(0.15 * s, 0.3, -0.02), V(0.19 * s, 0.38, -0.26), V(0.2 * s, 0.37, -0.5), V(0.17 * s, 0.3, -0.66)],
        [0.06, 0.045, 0.03, 0.016, 0.004],
        10,
        6,
        "centripetal",
      ),
    );
    parts.push(
      taperSweep(
        [V(0.2 * s, 0.0, -0.02), V(0.27 * s, 0.01, -0.16), V(0.31 * s, 0.03, -0.3)],
        [0.035, 0.018, 0.003],
        5,
        5,
        "centripetal",
      ),
    );
  }
  return mergeParts(parts);
}

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function bez3(a: [number, number, number], c: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const u = 1 - t;
  return [
    u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
    u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    u * u * a[2] + 2 * u * t * c[2] + t * t * b[2],
  ];
}

/** Deep smooth concave bite between two finger tips, pulled toward the wrist. */
function scallopBay(
  a: [number, number, number],
  b: [number, number, number],
  wrist: [number, number, number],
  depth: number,
  steps = 8,
): [number, number, number][] {
  const mid = lerp3(a, b, 0.5);
  const ctrl = lerp3(mid, wrist, depth);
  const pts: [number, number, number][] = [];
  for (let k = 1; k <= steps; k++) pts.push(bez3(a, ctrl, b, k / steps));
  return pts;
}

/** Bat membrane in the wing's local space (shoulder at origin, +X out, -Z back).
 *  5 finger tips with 5 deep smooth concave scallops between them (not a fringe of thin strands). */
export function onyxWingOutline(side: 1 | -1): [number, number, number][] {
  const s = side;
  const shoulder: [number, number, number] = [0, 0.02, 0];
  const wrist: [number, number, number] = [1.12 * s, 0.14, 0.26];
  const tips: [number, number, number][] = [
    [2.20 * s, 0.18, 0.20],
    [2.68 * s, 0.12, -0.32],
    [2.42 * s, 0.04, -0.98],
    [1.58 * s, -0.02, -1.52],
    [0.58 * s, 0.02, -1.38],
  ];
  const root: [number, number, number] = [0.10 * s, 0.04, -0.42];
  const out: [number, number, number][] = [shoulder, wrist, tips[0]!];
  for (let i = 0; i < tips.length - 1; i++) {
    out.push(...scallopBay(tips[i]!, tips[i + 1]!, wrist, 0.34, 8));
  }
  // Fifth scallop, last finger back to the body.
  out.push(...scallopBay(tips[tips.length - 1]!, root, wrist, 0.26, 6));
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
    pos.push(p[0]!, p[1]! + 0.04, p[2]!, p[0]!, p[1]! - 0.04, p[2]!);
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
  // arm + 5 thicker finger bones in +X wing space; mirrored for -X
  [[0, 0, 0], [1.12, 0.14, 0.26]],
  [[1.12, 0.14, 0.26], [2.20, 0.18, 0.20]],
  [[1.12, 0.14, 0.26], [2.68, 0.12, -0.32]],
  [[1.12, 0.14, 0.26], [2.42, 0.04, -0.98]],
  [[1.12, 0.14, 0.26], [1.58, -0.02, -1.52]],
  [[1.12, 0.14, 0.26], [0.58, 0.02, -1.38]],
];

export function boneGeo(len: number, r0 = 0.088, r1 = 0.034) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, false);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, len / 2);
  return g;
}

export function onyxSpadeGeo() {
  // Vertical blade pointing -Z so the spade reads from the side, not a thin horizontal flake.
  const shape = new THREE.Shape();
  shape.moveTo(-0.02, 0);
  shape.lineTo(-0.02, 0.03);
  shape.quadraticCurveTo(-0.11, 0.05, -0.12, 0.12);
  shape.quadraticCurveTo(-0.08, 0.17, 0, 0.24);
  shape.quadraticCurveTo(0.08, 0.17, 0.12, 0.12);
  shape.quadraticCurveTo(0.11, 0.05, 0.02, 0.03);
  shape.lineTo(0.02, 0);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false, curveSegments: 5, steps: 1 });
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

/** Everything one Onyx builds (onyx.tsx uses exactly these), for the tri budget and the connected-geometry tests. */
export function buildOnyxGeos() {
  const bodyPts = onyxBodyPts();
  const bodyRad = onyxBodyRadii();
  const tailPts = onyxTailPts();
  const tailRad = onyxTailRadii();
  // Back ridge: bigger over the shoulders, smaller up the neck; then a smaller row down the tail.
  const ridgeSize = (t: number) => 0.55 + 0.6 * Math.sin(Math.min(1, t / 0.55) * Math.PI * 0.5) * (1 - Math.max(0, t - 0.55) * 1.3);
  const bodyBare = taperSweep(bodyPts, bodyRad, 30, 10);
  const ridge = onyxRidgeGeo(bodyPts, bodyRad, 9, 0.08, 0.9, ridgeSize, 0.72);
  const body = mergeParts([bodyBare, ridge]);
  const tailBare = taperSweep(tailPts, tailRad, 20, 8);
  const tailRidge = onyxRidgeGeo(tailPts, tailRad, 5, 0.06, 0.8, (t) => 0.5 - t * 0.35, 0.7);
  // Run 553 NUM-90: center spade X (-0.0175) and snap directly from last tail spine point so it overlaps with zero gap.
  const spade = onyxSpadeGeo();
  const last = tailPts[tailPts.length - 1]!;
  spade.translate(-0.0175, last.y, last.z + 0.04);
  const tail = mergeParts([tailBare, tailRidge, spade]);
  // Run 553 NUM-90: fiercer, beefier skull/snout proportions; jaw scaled to match so it closes flush.
  const skullBare = onyxSkullGeo().scale(1.18, 1.26, 1.06);
  const horns = onyxHornsGeo();
  const skull = mergeParts([skullBare, horns]);
  const jawGeo = onyxJawGeo().scale(1.18, 1.26, 1.06);
  const eyeOne = new THREE.LatheGeometry(
    [new THREE.Vector2(0.0, -0.03), new THREE.Vector2(0.045, -0.02), new THREE.Vector2(0.05, 0), new THREE.Vector2(0.02, 0.03), new THREE.Vector2(0, 0.035)],
    8,
  );
  // Eyes sit in the skull under the brow ridge (slanted, fierce), one merged piece.
  const eyeL = eyeOne.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(-0.19, 0.15, 0.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.5, 0.35)), new THREE.Vector3(1.35, 0.85, 1.6)));
  const eyeR = eyeOne.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0.19, 0.15, 0.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, -0.35)), new THREE.Vector3(1.35, 0.85, 1.6)));
  const eyes = mergeParts([eyeL, eyeR]);
  [bodyBare, ridge, tailBare, tailRidge, spade, skullBare, horns, eyeOne, eyeL, eyeR].forEach((g) => g.dispose());
  const memL = onyxWingMembrane(-1);
  const memR = onyxWingMembrane(1);
  const trailL = onyxWingTrail(-1);
  const trailR = onyxWingTrail(1);
  // One leg (thigh, shin, three claws) as one piece in hip space.
  const legParts: THREE.BufferGeometry[] = [];
  const thigh = new THREE.CylinderGeometry(0.068, 0.11, 0.46, 7, 1, false);
  thigh.translate(0, -0.18, 0);
  const shin = new THREE.CylinderGeometry(0.042, 0.068, 0.39, 7, 1, false);
  shin.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, -0.48, 0.04), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, 0)), new THREE.Vector3(1, 1, 1)));
  legParts.push(thigh, shin);
  for (const cx of [-0.045, 0, 0.045]) {
    const c = new THREE.ConeGeometry(0.022, 0.12, 5);
    c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(cx, -0.68, 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1, 0, 0)), new THREE.Vector3(1, 1, 1)));
    legParts.push(c);
  }
  const leg = mergeParts(legParts);
  legParts.forEach((g) => g.dispose());
  return { body, tail, skull, jawGeo, eyes, memL, memR, trailL, trailR, leg };
}

/** Wing bones for one side, merged: inner (arm + leading finger) and outer (the 4 other fingers) pieces. */
export function onyxWingBoneGeos(side: 1 | -1) {
  const make = (list: [number, number, number][][], first: number) =>
    mergeParts(
      list.map(([a, b], k) => {
        const i = first + k;
        const from = new THREE.Vector3(a![0]! * side, a![1]!, a![2]!);
        const to = new THREE.Vector3(b![0]! * side, b![1]!, b![2]!);
        const d = to.clone().sub(from);
        const len = d.length() || 1;
        const g = boneGeo(len, i === 0 ? 0.085 : 0.07, i === 0 ? 0.045 : 0.028);
        g.applyMatrix4(new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), new THREE.Vector3(1, 1, 1)));
        return g;
      }),
    );
  return { inner: make(ONYX_WING_BONES.slice(0, 2), 0), outer: make(ONYX_WING_BONES.slice(2), 2) };
}

/** Representative tri count for one Onyx (body + ridge, tail + ridge + spade, head, jaw, eyes, wings, bones, legs). */
export function measureOnyxTris() {
  const g = buildOnyxGeos();
  const geos: THREE.BufferGeometry[] = [g.body, g.tail, g.skull, g.jawGeo, g.eyes, g.memL, g.memR, g.trailL, g.trailR, g.leg, g.leg, g.leg, g.leg];
  const bl = onyxWingBoneGeos(-1), br = onyxWingBoneGeos(1);
  geos.push(bl.inner, bl.outer, br.inner, br.outer);
  const n = countOnyxTris(geos);
  new Set(geos).forEach((x) => x.dispose());
  return n;
}

/** Draw calls one Onyx makes (onyx.tsx meshes): body, tail, skull, jaw, eyes, 2 x (inner bones, outer bones, membrane, rim), 4 legs. */
export const ONYX_DRAWS = 5 + 2 * 4 + 4;

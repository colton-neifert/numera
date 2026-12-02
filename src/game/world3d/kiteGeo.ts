/**
 * Run 332 KITE_GLIDER (Payton): a pop-out wooden kite, not metal "seatbelt" wings.
 * Structure: one main wooden spine-stick, plus two cross spars facing the opposite way,
 * with dark kite cloth (navy / charcoal, the gold Oakstead mark on top) stretched between, a stitched hem, a small tail, and a
 * wooden handle bar with leather lines. No box/sphere primitives, no metal.
 */
import * as THREE from "three";

export const WOOD = "#8a5a2e";
export const WOOD_DK = "#5c3818";
export const WOOD_LT = "#c48a4a";
/** Run 340 (Payton): dark cloth with the gold Oakstead mark. Deep navy and charcoal panels, a gold trim on the tail. */
export const CLOTH_NAVY = "#1b2540";
export const CLOTH_CHARCOAL = "#2b2e36";
export const CLOTH_GOLD = "#e2a84a";
export const CLOTH_CREAM = "#cfd3dc";
export const STITCH = "#5a2a18";
export const LEATHER = "#5a3a22";
export const LEATHER_LT = "#7a5232";

/** Seconds for the snap-open. */
export const KITE_OPEN_T = 0.22;
/** Seconds for the fold-away. */
export const KITE_FOLD_T = 0.28;
/** Run 378 (Payton): noticeably bigger — wingspan about 2–2.5× the shoulders. Was 0.66 in Run 340. */
export const KITE_SCALE = 1.0;
/** Open canopy tilt (rad): mostly flat like a hang-glider, nose slightly up. */
export const KITE_OPEN_TILT = -Math.PI / 2 + 0.28;
/** Closed / packed tilt: nearly upright, tucked to the back. */
export const KITE_PACK_TILT = 0.55;
/** Torso-space position of the open canopy (directly overhead, just above the head). */
export const KITE_OPEN_POS: [number, number, number] = [0, 1.62, 0.04];
/** Torso-space position of the packed kite (between the shoulder blades). */
export const KITE_PACK_POS: [number, number, number] = [0, 0.32, 0.22];
/** Torso-space position of the wooden handle bar, just above the head where both hands grip it. */
export const KITE_HANDLE_POS: [number, number, number] = [0, 1.00, -0.08];

/**
 * Snap-open ease: a quick pop with a tiny overshoot, then settle to 1.
 * `t` is 0..1 along the open clock.
 */
export function kiteSnapEase(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  if (x <= 0) return 0;
  if (x < 0.62) {
    const u = x / 0.62;
    return (1 - (1 - u) * (1 - u) * (1 - u)) * 1.1;
  }
  const u = (x - 0.62) / 0.38;
  return 1.1 - 0.1 * (1 - (1 - u) * (1 - u));
}

/** Fold-away ease: remaining open amount as `t` goes 0..1 along the fold clock. */
export function kiteFoldEase(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  const u = 1 - (1 - x) * (1 - x);
  return 1 - u;
}

function tube(pts: [number, number, number][], r: number, tubular = 12, radial = 8): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, tubular, r, radial, false);
}

function lathe(pts: [number, number][], segs = 16): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    segs,
  );
}

/** A slightly oval wooden spar (circle tube, squashed in z by the mesh scale). */
export function spineGeo(): THREE.TubeGeometry {
  // Main stick: nose at +y, tail at -y, a hint of back-camber so it sits off the back.
  return tube(
    [
      [0, -0.78, 0.01],
      [0, -0.35, 0.02],
      [0, 0.1, 0.025],
      [0, 0.55, 0.02],
      [0, 0.92, 0.01],
    ],
    0.016,
    16,
    8,
  );
}

/** Left or right cross spar, facing the opposite way of the spine (along ±x). */
export function crossSparGeo(side: -1 | 1): THREE.TubeGeometry {
  const s = side;
  return tube(
    [
      [s * 0.02, 0.16, 0.01],
      [s * 0.38, 0.18, 0.03],
      [s * 0.72, 0.14, 0.02],
      [s * 1.02, 0.08, 0.0],
    ],
    0.013,
    12,
    7,
  );
}

export function sparTipGeo(): THREE.LatheGeometry {
  return lathe(
    [
      [0.0, -0.012],
      [0.015, -0.008],
      [0.018, 0.0],
      [0.012, 0.016],
      [0.0, 0.022],
    ],
    10,
  );
}

export function wrapRingGeo(): THREE.LatheGeometry {
  // Leather binding where the spars cross — a rounded wrap, not a metal ferrule.
  return lathe(
    [
      [0.02, -0.03],
      [0.032, -0.022],
      [0.034, 0.0],
      [0.032, 0.022],
      [0.02, 0.03],
    ],
    12,
  );
}

/** Wooden handle bar the hero holds under the kite. Slightly bowed so it reads as a bar, not a rod. */
export function handleBarGeo(): THREE.TubeGeometry {
  return tube(
    [
      [-0.38, 0, 0.01],
      [-0.2, 0.01, 0.0],
      [0, 0.016, -0.004],
      [0.2, 0.01, 0.0],
      [0.38, 0, 0.01],
    ],
    0.022,
    14,
    8,
  );
}

export function handleGripGeo(side: -1 | 1): THREE.TubeGeometry {
  const s = side;
  return tube(
    [
      [s * 0.22, 0.002, 0.002],
      [s * 0.28, 0.0, 0.006],
      [s * 0.33, -0.002, 0.01],
    ],
    0.02,
    8,
    8,
  );
}

/** Leather flying lines from the handle up to an overhead canopy (two per side). */
export function lineGeo(side: -1 | 1, which: 0 | 1): THREE.TubeGeometry {
  const s = side;
  if (which === 0) {
    // Handle end → the spar crossing above.
    return tube(
      [
        [s * 0.3, 0, 0],
        [s * 0.16, 0.22, 0.06],
        [s * 0.06, 0.4, 0.12],
        [s * 0.02, 0.52, 0.16],
      ],
      0.0045,
      10,
      5,
    );
  }
  // Handle end → out toward that wing tip.
  return tube(
    [
      [s * 0.3, 0, 0],
      [s * 0.48, 0.22, 0.05],
      [s * 0.72, 0.4, 0.1],
      [s * 0.92, 0.54, 0.14],
    ],
    0.004,
    10,
    5,
  );
}

const NOSE: [number, number, number] = [0, 0.9, 0.02];
const TAIL: [number, number, number] = [0, -0.76, 0.03];
const LEFT: [number, number, number] = [-1.05, 0.1, 0.0];
const RIGHT: [number, number, number] = [1.05, 0.1, 0.0];
const CENTER: [number, number, number] = [0, 0.14, 0.11];

function camber(x: number, y: number): number {
  const xn = x / 1.05;
  const yn = (y - 0.14) / 0.9;
  return 0.11 * (1 - xn * xn) * (1 - yn * yn * 0.7);
}

/** One kite panel (three corners + a billowing center), tessellated for a soft flutter. */
export function clothPanelGeo(
  a: [number, number, number],
  b: [number, number, number],
  color: string,
  div = 6,
): { geo: THREE.BufferGeometry; rest: Float32Array; color: string } {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const col = new THREE.Color(color);
  const cols: number[] = [];
  // Grid in barycentric space from the diamond center to edge a–b.
  const point = (u: number, v: number): [number, number, number] => {
    // u along a→b, v from edge (0) to center (1)
    const x = a[0] * (1 - u) * (1 - v) + b[0] * u * (1 - v) + CENTER[0] * v;
    const y = a[1] * (1 - u) * (1 - v) + b[1] * u * (1 - v) + CENTER[1] * v;
    const z = a[2] * (1 - u) * (1 - v) + b[2] * u * (1 - v) + CENTER[2] * v + camber(x, y) * v;
    return [x, y, z];
  };
  const rows = div;
  const colsN = div;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= colsN; i++) {
      const u = i / colsN;
      const p = point(u, v);
      pos.push(p[0], p[1], p[2]);
      uv.push(u, v);
      cols.push(col.r, col.g, col.b);
      nrm.push(0, 0, 1);
    }
  }
  const stride = colsN + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < colsN; i++) {
      const a0 = j * stride + i;
      const b0 = a0 + 1;
      const c0 = a0 + stride;
      const d0 = c0 + 1;
      idx.push(a0, c0, b0, b0, c0, d0);
    }
  }
  const geo = new THREE.BufferGeometry();
  const rest = new Float32Array(pos);
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nrm), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(cols), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, rest, color };
}

export function allClothPanels(): { geo: THREE.BufferGeometry; rest: Float32Array; color: string }[] {
  return [
    clothPanelGeo(NOSE, LEFT, CLOTH_NAVY),
    clothPanelGeo(NOSE, RIGHT, CLOTH_CHARCOAL),
    clothPanelGeo(TAIL, LEFT, CLOTH_CHARCOAL),
    clothPanelGeo(TAIL, RIGHT, CLOTH_NAVY),
  ];
}

/** A rounded hem / stitched edge around the diamond. */
export function hemGeo(): THREE.TubeGeometry {
  return tube(
    [
      [NOSE[0], NOSE[1], NOSE[2] + 0.01],
      [RIGHT[0] * 0.55, (NOSE[1] + RIGHT[1]) * 0.5, 0.03],
      [RIGHT[0], RIGHT[1], RIGHT[2] + 0.01],
      [RIGHT[0] * 0.55, (TAIL[1] + RIGHT[1]) * 0.5, 0.03],
      [TAIL[0], TAIL[1], TAIL[2] + 0.01],
      [LEFT[0] * 0.55, (TAIL[1] + LEFT[1]) * 0.5, 0.03],
      [LEFT[0], LEFT[1], LEFT[2] + 0.01],
      [LEFT[0] * 0.55, (NOSE[1] + LEFT[1]) * 0.5, 0.03],
      [NOSE[0], NOSE[1], NOSE[2] + 0.01],
    ],
    0.011,
    32,
    6,
  );
}

/** A short tail ribbon segment (soft tapered flag, not a box). */
export function tailFlagGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.045, -0.04, 0.04, -0.16);
  shape.quadraticCurveTo(0.01, -0.28, 0.0, -0.34);
  shape.quadraticCurveTo(-0.01, -0.28, -0.04, -0.16);
  shape.quadraticCurveTo(-0.045, -0.04, 0, 0);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false, steps: 1 });
}

/** Folded pack on his back: a short bound stick with a cloth sleeve. */
export function packSpineGeo(): THREE.TubeGeometry {
  return tube(
    [
      [0, -0.22, 0],
      [0, -0.05, 0.01],
      [0, 0.12, 0.01],
      [0, 0.28, 0],
    ],
    0.018,
    10,
    8,
  );
}

export function packSleeveGeo(): THREE.LatheGeometry {
  return lathe(
    [
      [0.016, -0.16],
      [0.034, -0.12],
      [0.038, -0.02],
      [0.036, 0.1],
      [0.03, 0.2],
      [0.016, 0.24],
    ],
    14,
  );
}

export function packStrapGeo(): THREE.TubeGeometry {
  return tube(
    [
      [-0.05, 0.06, 0.02],
      [-0.02, 0.1, 0.04],
      [0.02, 0.1, 0.04],
      [0.05, 0.06, 0.02],
    ],
    0.008,
    8,
    6,
  );
}

/**
 * Flutter a cloth panel in place. `rest` is the bind pose; `amt` is 0..1 (open).
 * Writes positions and recomputes normals. Cheap enough for iPad (a few hundred verts).
 */
export function flutterCloth(geo: THREE.BufferGeometry, rest: Float32Array, t: number, amt: number, seed = 0): void {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const n = rest.length / 3;
  const a = amt * 0.035;
  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const x = rest[i3]!;
    const y = rest[i3 + 1]!;
    const z = rest[i3 + 2]!;
    const edge = Math.min(1, Math.abs(x) / 1.05 + Math.max(0, (0.2 - (y + 0.76)) * 0.4));
    const w = (1 - edge * 0.55) * a;
    const wave = Math.sin(t * 5.4 + x * 4.2 + y * 3.1 + seed) * 0.55 + Math.sin(t * 8.1 + x * 7 + seed * 2) * 0.3;
    arr[i3] = x;
    arr[i3 + 1] = y;
    arr[i3 + 2] = z + wave * w;
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export const KITE_CORNERS = { NOSE, TAIL, LEFT, RIGHT, CENTER };

/**
 * Run 340: a curved plane that lies on top of the sail (it follows the billow), for the gold Oakstead mark. `back`
 * builds the under-side copy (mirrored U so it also reads right from below).
 */
export function emblemPlaneGeo(back = false): THREE.PlaneGeometry {
  const size = 0.92;
  const g = new THREE.PlaneGeometry(size, size, 10, 10);
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + 0.12;
    // 0 at the sail edge, 1 at the middle of the diamond (same shape the panels use).
    const v = Math.max(0, 1 - (Math.abs(x) / 1.05 + Math.abs(y - 0.1) / 0.83));
    const z = 0.02 * (1 - v) + 0.11 * v + camber(x, y) * v;
    pos.setXYZ(i, x, y, z + (back ? -0.035 : 0.035));
    if (back) uv.setX(i, 1 - uv.getX(i));
  }
  g.computeVertexNormals();
  return g;
}

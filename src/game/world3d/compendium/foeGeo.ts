/**
 * Run 177 COMPENDIUM: chunky, rounded, readable foe geometry in the style of Payton's sheet. Every part is one merged,
 * vertex-coloured BufferGeometry (built once per species and shared by every copy), so a foe costs 3-7 draw calls
 * with ONE shared Lambert material. Shapes are lathed / squashed / gently lumped so nothing reads as a raw ball or box.
 */
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 177 FIDELITY pass: every primitive is built with SEG x more segments than its call asks for, and merge() keeps
 * smooth (creased) normals per part instead of faceting the whole foe. Per-vertex PBR lives in a `pbr` attribute
 * (roughness, metalness, glow) read by the shared foe material (foeMats.ts), so a shell can be glossy, a blade
 * metal and an eye glowing inside ONE merged mesh / ONE material.
 */
export const SEG = 1.9;
const sg = (n: number, min = 3) => Math.max(min, Math.round(n * SEG));

/** PBR presets: [roughness, metalness, glow]. */
export const PBR = {
  skin: [0.78, 0, 0],
  fur: [0.96, 0, 0],
  leather: [0.62, 0, 0],
  shell: [0.26, 0.08, 0],
  chitin: [0.34, 0.05, 0],
  metal: [0.32, 0.88, 0],
  rust: [0.7, 0.45, 0],
  bone: [0.55, 0, 0],
  tooth: [0.3, 0, 0],
  wet: [0.18, 0, 0],
  stone: [0.92, 0, 0],
  wood: [0.85, 0, 0],
  cloth: [1, 0, 0],
  glow: [1, 0, 1.6],
  ember: [0.9, 0, 0.9],
} as const satisfies Record<string, readonly [number, number, number]>;
export type PbrKind = keyof typeof PBR;

/** Tag a geometry's surface (default for untagged parts is `skin`). */
export function surf(g: THREE.BufferGeometry, kind: PbrKind | readonly [number, number, number]): THREE.BufferGeometry {
  const v = typeof kind === "string" ? PBR[kind] : kind;
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = v[0];
    a[i * 3 + 1] = v[1];
    a[i * 3 + 2] = v[2];
  }
  g.setAttribute("pbr", new THREE.BufferAttribute(a, 3));
  return g;
}

type G = THREE.BufferGeometry;

function hash(i: number, s: number) {
  return Math.abs(Math.sin(i * 12.9898 + s * 78.233) * 43758.5453) % 1;
}

/** Paint a geometry one colour with a little per-vertex jitter (hand-painted N64 look). */
export function paint(g: G, c: string, jitter = 0.07, seed = 1): G {
  const col = new THREE.Color(c);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + (hash(i, seed) - 0.5) * jitter;
    a[i * 3] = col.r * k;
    a[i * 3 + 1] = col.g * k;
    a[i * 3 + 2] = col.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

/** Vertical two-tone paint: `low` below y0, `high` above y1, blended between (bellies, socks, tips). */
export function paint2(g: G, low: string, high: string, y0: number, y1: number, seed = 1, axis: 0 | 1 | 2 = 1): G {
  const a0 = new THREE.Color(low);
  const a1 = new THREE.Color(high);
  const p = g.getAttribute("position");
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = axis === 0 ? p.getX(i) : axis === 1 ? p.getY(i) : p.getZ(i);
    const u = Math.min(1, Math.max(0, (v - y0) / (y1 - y0 || 1)));
    c.copy(a0).lerp(a1, u * u * (3 - 2 * u));
    const k = 1 + (hash(i, seed) - 0.5) * 0.07;
    out[i * 3] = c.r * k;
    out[i * 3 + 1] = c.g * k;
    out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
}

/** Merge parts into one geometry. Each part keeps smooth normals (creased at hard edges > `crease`). */
export function merge(parts: G[], crease = 1.05): G {
  const list = parts.map((p) => {
    if (p.getAttribute("uv")) p.deleteAttribute("uv");
    if (!p.getAttribute("color")) paint(p, "#808080", 0);
    if (!p.getAttribute("pbr")) surf(p, "skin");
    // already-merged parts (non-indexed with normals) keep their normals; raw parts get smooth creased normals
    if (!p.index && p.getAttribute("normal") && p.userData.smooth) return p;
    if (p.userData.keepNormals && p.getAttribute("normal")) return p.index ? p.toNonIndexed() : p;
    if (p.getAttribute("normal")) p.deleteAttribute("normal");
    const q = toCreasedNormals(p, crease);
    return q;
  });
  const g = mergeGeometries(list)!;
  g.userData.smooth = true;
  return g;
}

/** A lumpy, squashed blob (organic body mass) — low poly, gently noised so it never reads as a perfect ball. */
export function blob(rx: number, ry: number, rz: number, seed = 1, lump = 0.06, w = 10, h = 8): G {
  const g = new THREE.SphereGeometry(1, sg(w), sg(h));
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + seed * 1.3) + Math.sin(y * 4.3 + seed * 0.7)) * lump * 0.5;
    p.setXYZ(i, x * rx * n, y * ry * n, z * rz * n);
  }
  return g;
}

/** Lathed profile around Y: pts are [radius, y] pairs bottom->top. */
export function lathe(pts: [number, number][], seg = 10): G {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), sg(seg));
}

/** Tapered limb along -Y from the origin (a pivot at the top), length len. */
export function limb(r0: number, r1: number, len: number, seg = 7): G {
  seg = sg(seg);
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 3, true);
  g.translate(0, -len / 2, 0);
  const cap = new THREE.SphereGeometry(r1, seg, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  cap.translate(0, -len, 0);
  const top = new THREE.SphereGeometry(r0, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  return merge([g, cap, top], 1.4);
}

/** Curved horn / tusk: a cone bent along an arc. dir: tip heads +Y then curls toward +Z by `curl`. */
export function horn(r: number, len: number, curl = 0.6, seg = 6): G {
  const g = new THREE.ConeGeometry(r, len, sg(seg), 8, true);
  g.translate(0, len / 2, 0);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const u = y / len;
    p.setZ(i, p.getZ(i) + u * u * curl * len);
  }
  return g;
}

/** A flat leaf / ear / wing-claw shape (a squashed cone). */
export function petal(w: number, len: number, thick = 0.25, seg = 6): G {
  const g = new THREE.ConeGeometry(w, len, sg(seg), 3);
  g.scale(1, 1, thick);
  g.translate(0, len / 2, 0);
  return g;
}

/**
 * Eye (Run 177 SCARY pass, Payton: "scary, not cute"): a narrowed, glowing almond under a heavy lid, with a slit
 * pupil and no catchlight. Light "white" colours become a hot glow (yellow-orange) so nothing reads as a cute
 * round cartoon eye. Facing +Z.
 */
export function eye(r: number, white = "#ffc830", pupil = "#201410", seed = 1, side = 0): G[] {
  const c = new THREE.Color(white);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const glow = hsl.l > 0.82 && hsl.s < 0.6 ? "#ffc830" : white;
  const w = surf(paint(blob(r * 1.05, r * 0.42, r * 0.55, seed, 0, 8, 6), glow, 0.03, seed), "glow");
  const p = surf(paint(blob(r * 0.16, r * 0.4, r * 0.2, seed, 0, 5, 4), pupil, 0.02, seed + 1), "wet");
  p.translate(0, 0, r * 0.42);
  // heavy brow-lid over the top: dark, slightly forward, so the eye reads as a squint / glare
  const lid = paint(blob(r * 1.25, r * 0.38, r * 0.6, seed + 2, 0, 8, 5), "#1a1210", 0.03, seed + 2);
  lid.translate(0, r * 0.36, r * 0.12);
  // angry slant: the inner end (toward the nose) dips. side = +1 for the eye on +X, -1 on -X.
  if (side) {
    lid.rotateZ(side * 0.42);
    w.rotateZ(side * 0.22);
    p.rotateZ(side * 0.22);
  }
  return [w, p, lid];
}

/** Bat wing membrane: a fan of 3 fingers with scalloped webbing, in the XY plane, root at origin, spanning +X. */
export function wingFan(span: number, depth: number, skin: string, bone: string, seed = 1): G {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.08 * depth);
  shape.lineTo(span * 0.45, 0.42 * depth);
  shape.lineTo(span, 0.18 * depth);
  shape.quadraticCurveTo(span * 0.82, -0.1 * depth, span * 0.74, -0.42 * depth);
  shape.quadraticCurveTo(span * 0.6, -0.22 * depth, span * 0.48, -0.5 * depth);
  shape.quadraticCurveTo(span * 0.32, -0.3 * depth, span * 0.2, -0.48 * depth);
  shape.quadraticCurveTo(span * 0.1, -0.2 * depth, 0, -0.22 * depth);
  const mem = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false, curveSegments: 4 });
  mem.translate(0, 0, -0.012);
  paint(mem, skin, 0.1, seed);
  const bones: G[] = [];
  for (const [ex, ey] of [[span, 0.18], [span * 0.74, -0.42], [span * 0.48, -0.5]] as [number, number][]) {
    const len = Math.hypot(ex - span * 0.42, ey * depth - 0.4 * depth);
    const b = new THREE.CylinderGeometry(0.018, 0.03, len, 5);
    b.rotateZ(Math.PI / 2 - Math.atan2(ey * depth - 0.4 * depth, ex - span * 0.42));
    b.translate((ex + span * 0.42) / 2, (ey * depth + 0.4 * depth) / 2, 0.015);
    bones.push(paint(b, bone, 0.05, seed + 3));
  }
  const arm = new THREE.CylinderGeometry(0.03, 0.04, span * 0.45, 5);
  arm.rotateZ(Math.PI / 2 - Math.atan2(0.34 * depth, span * 0.45));
  arm.translate(span * 0.22, 0.25 * depth, 0.015);
  bones.push(paint(arm, bone, 0.05, seed + 4));
  return merge([mem, ...bones]);
}

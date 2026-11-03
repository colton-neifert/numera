// Run 177 BRINECOIL_REBUILD (Payton: "doesn't look as good as the design"): the Tide Serpent's art, built to match
// the approved concept (screenshots/run161/boss-concepts.png, middle): a tall dark-teal serpent with a smooth
// tapered, segmented body (ridge plates down the back, pale belly scutes in front), a long head with a hinged jaw,
// teeth, glowing eyes and a spiky fin crown, a glowing lure on a stalk, in a dark blue crypt with stone pillars,
// fake god-ray shafts and lily pads. Pure geometry/material builders (no React). iPad: Lambert + unlit glow only,
// no real lights; the body is ONE dynamic tube mesh (positions rewritten per frame, ~700 verts).
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { waterTime } from "./lush/water";

export const PAL = {
  back: "#145866",
  side: "#2a8a94",
  belly: "#cdeede",
  bellyLine: "#86b8a8",
  plate: "#173e4a",
  plateEdge: "#5fb0aa",
  crown: "#f08458",
  crownTip: "#ffc9a4",
  tooth: "#eef3e4",
  mouth: "#2a1424",
  eye: "#d4ffff",
  lure: "#7ef7ff",
};

const hash = (i: number, seed: number) => (Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1) - 0.5;
const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const _ca = new THREE.Color();
const _cb = new THREE.Color();

export function paintGeo(g: THREE.BufferGeometry, c: string, jitter = 0.06, seed = 1, c2?: string, axis: "y" | "x" | "z" = "y") {
  const p = g.getAttribute("position");
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const lo = bb.min[axis];
  const span = Math.max(1e-4, bb.max[axis] - lo);
  const a = new Float32Array(p.count * 3);
  _ca.set(c);
  if (c2) _cb.set(c2);
  for (let i = 0; i < p.count; i++) {
    const k = 1 + hash(i, seed) * jitter;
    let r = _ca.r, gg = _ca.g, b = _ca.b;
    if (c2) {
      const u = ((axis === "y" ? p.getY(i) : axis === "x" ? p.getX(i) : p.getZ(i)) - lo) / span;
      r += (_cb.r - r) * u;
      gg += (_cb.g - gg) * u;
      b += (_cb.b - b) * u;
    }
    a[i * 3] = r * k;
    a[i * 3 + 1] = gg * k;
    a[i * 3 + 2] = b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
export function mergeAll(parts: THREE.BufferGeometry[]) {
  const list = parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    for (const k of Object.keys(q.attributes)) if (k !== "position" && k !== "color") q.deleteAttribute(k);
    return q;
  });
  const g = mergeVertices(mergeGeometries(list)!, 1e-4);
  g.computeVertexNormals();
  return g;
}

/** A tapered blade between two points (a spine, a tooth, a fin ray): 4-sided, pointed, no cones/balls. */
function blade(a: THREE.Vector3, b: THREE.Vector3, w: number, flat = 0.45, side?: THREE.Vector3) {
  const d = b.clone().sub(a);
  const len = d.length();
  const g = new THREE.ConeGeometry(w, len, 4, 1, false);
  g.scale(1, 1, flat);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  if (side) {
    // roll so the flat face lies across `side`
    const x = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const want = side.clone().sub(d.clone().multiplyScalar(side.dot(d))).normalize();
    const ang = Math.atan2(x.clone().cross(want).dot(d), x.dot(want));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(d, ang));
  }
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g;
}

// ---------- the body: one dynamic tube ----------

export const TUBE_RINGS = 44;
export const TUBE_SEG = 16;
/** Every SEG_EVERY rings the tube pinches in a little: the segmented, ridged look of the concept. */
const SEG_EVERY = 3;

export function tubeGeo() {
  const n = TUBE_RINGS * TUBE_SEG;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const col = new Float32Array(n * 3);
  const back = new THREE.Color(PAL.back);
  const side = new THREE.Color(PAL.side);
  const belly = new THREE.Color(PAL.belly);
  const line = new THREE.Color(PAL.bellyLine);
  const c = new THREE.Color();
  for (let j = 0; j < TUBE_RINGS; j++)
    for (let k = 0; k < TUBE_SEG; k++) {
      const th = (k / TUBE_SEG) * Math.PI * 2; // 0 = dorsal (back), PI = belly
      const cs = Math.cos(th);
      const bel = sstep(-0.35, -0.72, cs);
      const groove = j % SEG_EVERY === 0;
      c.copy(back).lerp(side, sstep(0.75, 0.0, cs) * 0.9);
      // dark speckles along the back
      if (cs > 0.2 && hash(j * 31 + k, 7) > 0.32) c.multiplyScalar(0.72);
      const bc = (groove ? line : belly).clone();
      if (!groove && j % SEG_EVERY === 1) bc.multiplyScalar(0.93);
      c.lerp(bc, bel);
      if (groove && bel < 0.5) c.multiplyScalar(0.8);
      const kk = 1 + hash(j * TUBE_SEG + k, 3) * 0.05;
      col.set([c.r * kk, c.g * kk, c.b * kk], (j * TUBE_SEG + k) * 3);
    }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const idx: number[] = [];
  for (let j = 0; j < TUBE_RINGS - 1; j++)
    for (let k = 0; k < TUBE_SEG; k++) {
      const a = j * TUBE_SEG + k;
      const b = j * TUBE_SEG + ((k + 1) % TUBE_SEG);
      const c2 = a + TUBE_SEG;
      const d = b + TUBE_SEG;
      idx.push(a, c2, b, b, c2, d);
    }
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

const _t = new THREE.Vector3();
const _d = new THREE.Vector3();
const _s = new THREE.Vector3();
const _o = new THREE.Vector3();
/**
 * Rewrites the tube along a spine. spine(u, out) gives the centre at u (0 = tail end in the water, 1 = the back of
 * the head); radius(u) the body radius; hint is the "back" direction (away from the face, the tube turns its pale
 * belly toward the hero). Writes the ring frames into frames (for plates and the camera guard).
 */
export function writeTube(
  g: THREE.BufferGeometry,
  spine: (u: number, out: THREE.Vector3) => THREE.Vector3,
  radius: (u: number) => number,
  hint: THREE.Vector3,
  frames: { p: THREE.Vector3; t: THREE.Vector3; d: THREE.Vector3; s: THREE.Vector3; r: number }[],
) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const nor = g.getAttribute("normal") as THREE.BufferAttribute;
  const pa = pos.array as Float32Array;
  const na = nor.array as Float32Array;
  const prev = new THREE.Vector3();
  for (let j = 0; j < TUBE_RINGS; j++) {
    const u = j / (TUBE_RINGS - 1);
    const f = frames[j]!;
    spine(u, f.p);
    spine(Math.min(1, u + 0.01), _t);
    spine(Math.max(0, u - 0.01), _o);
    _t.sub(_o).normalize();
    f.t.copy(_t);
    // back direction: the world-up/away blend with the tangent part removed (vertical neck: away from the
    // hero; bent forward at the head: up)
    _d.set(hint.x, hint.y + 0.85, hint.z);
    _d.addScaledVector(_t, -_d.dot(_t));
    if (_d.lengthSq() < 1e-6) _d.copy(prev.lengthSq() ? prev : _s.set(1, 0, 0));
    _d.normalize();
    // keep frames from flipping between rings
    if (j > 0 && _d.dot(prev) < 0) _d.lerp(prev, 0.5).normalize();
    prev.copy(_d);
    f.d.copy(_d);
    _s.crossVectors(_t, _d).normalize();
    f.s.copy(_s);
    const groove = j % SEG_EVERY === 0 ? 0.93 : j % SEG_EVERY === 1 ? 1.03 : 1.0;
    const r = radius(u) * groove;
    f.r = r;
    for (let k = 0; k < TUBE_SEG; k++) {
      const th = (k / TUBE_SEG) * Math.PI * 2;
      const cs = Math.cos(th);
      const sn = Math.sin(th);
      // a slightly flattened belly and a low keel on the back
      const dr = cs < 0 ? 0.86 : 1 + Math.max(0, cs - 0.85) * 0.5;
      const i = (j * TUBE_SEG + k) * 3;
      const ox = f.d.x * cs * dr * r + f.s.x * sn * r * 1.06;
      const oy = f.d.y * cs * dr * r + f.s.y * sn * r * 1.06;
      const oz = f.d.z * cs * dr * r + f.s.z * sn * r * 1.06;
      pa[i] = f.p.x + ox;
      pa[i + 1] = f.p.y + oy;
      pa[i + 2] = f.p.z + oz;
      const l = Math.hypot(ox, oy, oz) || 1;
      na[i] = ox / l;
      na[i + 1] = oy / l;
      na[i + 2] = oz / l;
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}
export function makeFrames() {
  return Array.from({ length: TUBE_RINGS }, () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), r: 1 }));
}

/** A ridge plate for the back (instanced): a swept, curved blade, local +y = out of the back, +z = toward the head. */
export function plateGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(-0.55, 0);
  sh.quadraticCurveTo(-0.35, 0.55, 0.25, 0.85);
  sh.quadraticCurveTo(0.12, 0.42, 0.55, 0);
  sh.lineTo(-0.55, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -0.07);
  // shape is in xy; we want length along z: rotate so shape-x -> z
  g.rotateY(-Math.PI / 2);
  paintGeo(g, PAL.plate, 0.08, 4, PAL.plateEdge);
  return g;
}

/** A body loop out of the water (static): a half ring of tube with plates, belly inward. */
export function archGeo(R = 1.9, r0 = 0.66, ridges = 7) {
  const parts: THREE.BufferGeometry[] = [];
  const g = tubeGeo();
  const frames = makeFrames();
  const hint = new THREE.Vector3();
  // the hint is the outward radial at each u, done via a per-ring write below
  const spine = (u: number, out: THREE.Vector3) => out.set(Math.cos(Math.PI * (1 - u)) * R, Math.sin(Math.PI * u) * R, 0);
  writeTube(g, spine, (u) => r0 * (0.82 + 0.18 * Math.sin(Math.PI * u)), hint.set(0, 0.15, 0), frames);
  // fix the frames to radial-out for a loop (rewrite with per-ring hint)
  {
    const pa = g.getAttribute("position").array as Float32Array;
    for (let j = 0; j < TUBE_RINGS; j++) {
      const f = frames[j]!;
      const d = f.p.clone().normalize();
      const s = new THREE.Vector3().crossVectors(f.t, d).normalize();
      for (let k = 0; k < TUBE_SEG; k++) {
        const th = (k / TUBE_SEG) * Math.PI * 2;
        const cs = Math.cos(th);
        const sn = Math.sin(th);
        const dr = cs < 0 ? 0.86 : 1;
        const i = (j * TUBE_SEG + k) * 3;
        pa[i] = f.p.x + d.x * cs * dr * f.r + s.x * sn * f.r * 1.06;
        pa[i + 1] = f.p.y + d.y * cs * dr * f.r + s.y * sn * f.r * 1.06;
        pa[i + 2] = f.p.z + d.z * cs * dr * f.r + s.z * sn * f.r * 1.06;
      }
      f.d.copy(d);
    }
  }
  parts.push(g);
  const pg = plateGeo();
  for (let k = 0; k < ridges; k++) {
    const u = 0.12 + (k / (ridges - 1)) * 0.76;
    const j = Math.round(u * (TUBE_RINGS - 1));
    const f = frames[j]!;
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f.d, f.t).normalize(), f.d, f.t);
    const s = 0.75 + Math.sin(Math.PI * u) * 0.35;
    const q = pg.clone().scale(s, s, s).applyMatrix4(m);
    q.translate(f.p.x + f.d.x * f.r * 0.85, f.p.y + f.d.y * f.r * 0.85, f.p.z + f.d.z * f.r * 0.85);
    parts.push(q);
  }
  return mergeAll(parts);
}

// ---------- the head ----------

type Sec = { z: number; w: number; cy: number; ht: number; hb: number };
/** Upper skull sections, back (neck joint) to snout tip, local +z forward, y up. */
const SKULL: Sec[] = [
  { z: -1.0, w: 0.74, cy: 0.0, ht: 0.74, hb: 0.6 },
  { z: -0.55, w: 0.98, cy: 0.06, ht: 0.84, hb: 0.42 },
  { z: 0.0, w: 1.04, cy: 0.1, ht: 0.78, hb: 0.3 },
  { z: 0.55, w: 0.86, cy: 0.06, ht: 0.58, hb: 0.24 },
  { z: 1.15, w: 0.66, cy: 0.0, ht: 0.42, hb: 0.2 },
  { z: 1.75, w: 0.52, cy: -0.04, ht: 0.32, hb: 0.17 },
  { z: 2.2, w: 0.4, cy: -0.06, ht: 0.22, hb: 0.13 },
  { z: 2.48, w: 0.16, cy: -0.08, ht: 0.08, hb: 0.06 },
];
/** Lower jaw sections, in the jaw pivot's frame (pivot = back of the jaw). */
const JAW: Sec[] = [
  { z: 0.0, w: 0.7, cy: 0.0, ht: 0.1, hb: 0.42 },
  { z: 0.6, w: 0.74, cy: 0.0, ht: 0.12, hb: 0.36 },
  { z: 1.3, w: 0.58, cy: 0.0, ht: 0.1, hb: 0.26 },
  { z: 2.0, w: 0.42, cy: 0.0, ht: 0.08, hb: 0.17 },
  { z: 2.55, w: 0.3, cy: 0.0, ht: 0.06, hb: 0.11 },
  { z: 2.78, w: 0.1, cy: 0.0, ht: 0.03, hb: 0.04 },
];
const JAW_PIVOT = new THREE.Vector3(0, -0.26, -0.55);

function secAt(list: Sec[], z: number): Sec {
  if (z <= list[0]!.z) return list[0]!;
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i]!;
    const b = list[i + 1]!;
    if (z <= b.z) {
      const u = (z - a.z) / (b.z - a.z);
      const e = u * u * (3 - 2 * u);
      return { z, w: a.w + (b.w - a.w) * e, cy: a.cy + (b.cy - a.cy) * e, ht: a.ht + (b.ht - a.ht) * e, hb: a.hb + (b.hb - a.hb) * e };
    }
  }
  return list[list.length - 1]!;
}
function secPoint(s: Sec, phi: number, out = new THREE.Vector3()) {
  const sn = Math.sin(phi);
  return out.set(Math.cos(phi) * s.w, s.cy + sn * (sn >= 0 ? s.ht : s.hb), s.z);
}

function loft(list: Sec[], steps: number, seg: number, bump: (z: number, phi: number) => number, color: (z: number, phi: number, c: THREE.Color) => void) {
  const z0 = list[0]!.z;
  const z1 = list[list.length - 1]!.z;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let j = 0; j <= steps; j++) {
    const z = z0 + ((z1 - z0) * j) / steps;
    const s = secAt(list, z);
    for (let k = 0; k < seg; k++) {
      const phi = (k / seg) * Math.PI * 2;
      secPoint(s, phi, v);
      const b = bump(z, phi);
      v.x *= 1 + b;
      v.y = s.cy + (v.y - s.cy) * (1 + b);
      pos.push(v.x, v.y, v.z);
      color(z, phi, c);
      const kk = 1 + hash(j * seg + k, 9) * 0.05;
      col.push(c.r * kk, c.g * kk, c.b * kk);
    }
  }
  for (let j = 0; j < steps; j++)
    for (let k = 0; k < seg; k++) {
      const a = j * seg + k;
      const b = j * seg + ((k + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  // tip cap
  const tip = pos.length / 3;
  const last = secAt(list, z1);
  pos.push(0, last.cy, z1 + 0.05);
  color(z1, Math.PI / 2, c);
  col.push(c.r, c.g, c.b);
  for (let k = 0; k < seg; k++) idx.push(steps * seg + k, steps * seg + ((k + 1) % seg), tip);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g.toNonIndexed();
}

/** Where the eyes sit on the skull (left, right). */
export const EYE_Z = 0.42;
function eyeSpot(side: number) {
  const s = secAt(SKULL, EYE_Z);
  const p = secPoint(s, 0.62, new THREE.Vector3());
  p.x *= side * 1.04;
  return p;
}

export function headGeo() {
  const back = new THREE.Color(PAL.back);
  const side = new THREE.Color(PAL.side);
  const belly = new THREE.Color(PAL.belly);
  const mouth = new THREE.Color(PAL.mouth);
  const skin = loft(
    SKULL,
    22,
    18,
    (z, phi) => {
      // brow ridges over the eyes, cheek ridges behind them, nostril bumps at the snout
      const brow = Math.exp(-(((z - 0.25) / 0.38) ** 2)) * (Math.exp(-(((phi - 0.95) / 0.28) ** 2)) + Math.exp(-(((phi - (Math.PI - 0.95)) / 0.28) ** 2))) * 0.16;
      const cheek = Math.exp(-(((z + 0.4) / 0.4) ** 2)) * (Math.exp(-((phi / 0.35) ** 2)) + Math.exp(-(((phi - Math.PI) / 0.35) ** 2))) * 0.12;
      const nose = Math.exp(-(((z - 2.05) / 0.16) ** 2)) * (Math.exp(-(((phi - 1.2) / 0.25) ** 2)) + Math.exp(-(((phi - (Math.PI - 1.2)) / 0.25) ** 2))) * 0.18;
      return brow + cheek + nose;
    },
    (z, phi, c) => {
      const sn = Math.sin(phi);
      if (sn < -0.55) c.copy(mouth); // the palate (seen when the jaw opens)
      else if (sn < -0.05) c.copy(side).lerp(belly, 0.55);
      else c.copy(back).lerp(side, 1 - sn);
      // darker mask band through the eyes, paler snout tip
      if (Math.abs(z - EYE_Z) < 0.28 && sn > 0.1 && sn < 0.75) c.multiplyScalar(0.7);
      if (z > 1.9 && sn > -0.05) c.lerp(side, 0.4);
    },
  );
  const parts: THREE.BufferGeometry[] = [skin];
  const toothMat = PAL.tooth;
  // upper teeth: a row along each side of the upper lip, pointing down; a long fang at the front
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const z = 0.55 + k * 0.27;
      const sec = secAt(SKULL, z);
      const p = secPoint(sec, -0.32, new THREE.Vector3());
      p.x *= s * 0.9;
      const len = k === 6 ? 0.42 : k === 5 ? 0.24 : 0.18 + (k % 2) * 0.05;
      parts.push(paintGeo(blade(p, p.clone().add(new THREE.Vector3(0, -len, 0.04)), 0.055, 0.6), toothMat, 0.04, 20 + k));
    }
    // eye sockets (dark rims, the glowing eye sits in them)
    const e = eyeSpot(s);
    const rim = new THREE.TorusGeometry(0.2, 0.06, 5, 12);
    rim.scale(1.25, 0.8, 1);
    rim.lookAt(new THREE.Vector3(s, 0.45, 0.35));
    rim.translate(e.x, e.y, e.z);
    parts.push(paintGeo(rim, "#081e24", 0.05, 30));
    // whiskers: two drooping barbels from the snout
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.32, -0.12, 2.2),
      new THREE.Vector3(s * 0.75, -0.42, 2.05),
      new THREE.Vector3(s * 1.0, -1.15, 1.75),
      new THREE.Vector3(s * 0.92, -1.9, 1.55),
    ]);
    const wh = new THREE.TubeGeometry(curve, 12, 0.05, 5, false);
    // taper the whisker toward its tip
    {
      const pa = wh.getAttribute("position");
      for (let i = 0; i < pa.count; i++) {
        const t = Math.floor(i / 6) / 12;
        const cp = curve.getPoint(Math.min(1, t));
        pa.setXYZ(i, cp.x + (pa.getX(i) - cp.x) * (1 - t * 0.8), cp.y + (pa.getY(i) - cp.y) * (1 - t * 0.8), cp.z + (pa.getZ(i) - cp.z) * (1 - t * 0.8));
      }
    }
    parts.push(paintGeo(wh, "#6fb8b4", 0.04, 40));
    // cheek frills under the crown
    for (let k = 0; k < 3; k++) {
      const a = new THREE.Vector3(s * 0.85, -0.15 - k * 0.12, -0.45 - k * 0.12);
      const b = a.clone().add(new THREE.Vector3(s * (0.55 - k * 0.08), -0.25 - k * 0.1, -0.55));
      parts.push(paintGeo(blade(a, b, 0.11, 0.3), PAL.crown, 0.06, 50 + k, PAL.crownTip));
    }
  }
  // the central crest: spines down the top of the skull
  for (let k = 0; k < 5; k++) {
    const z = 0.2 - k * 0.3;
    const sec = secAt(SKULL, z);
    const a = new THREE.Vector3(0, sec.cy + sec.ht * 0.96, z);
    const len = 0.35 + k * 0.08;
    parts.push(paintGeo(blade(a, a.clone().add(new THREE.Vector3(0, len, -len * 0.7)), 0.09, 0.35), PAL.crown, 0.05, 60 + k, PAL.crownTip));
  }
  // the lure stalk: up from the brow, arching forward over the snout
  const stalk = new THREE.CatmullRomCurve3(LURE_STALK);
  const st = new THREE.TubeGeometry(stalk, 20, 0.075, 6, false);
  {
    const pa = st.getAttribute("position");
    for (let i = 0; i < pa.count; i++) {
      const t = Math.floor(i / 7) / 20;
      const cp = stalk.getPoint(Math.min(1, t));
      const k = 1.3 - t * 0.75;
      pa.setXYZ(i, cp.x + (pa.getX(i) - cp.x) * k, cp.y + (pa.getY(i) - cp.y) * k, cp.z + (pa.getZ(i) - cp.z) * k);
    }
  }
  parts.push(paintGeo(st, "#2d7a80", 0.05, 70, "#7fd0d0"));
  return mergeAll(parts);
}
export const LURE_STALK = [
  new THREE.Vector3(0, 0.78, 0.15),
  new THREE.Vector3(0, 1.9, -0.05),
  new THREE.Vector3(0, 2.85, 0.65),
  new THREE.Vector3(0, 3.0, 1.65),
  new THREE.Vector3(0, 2.55, 2.35),
];
/** The lure bulb hangs just under the stalk's tip. */
export const LURE_AT = new THREE.Vector3(0, 2.12, 2.42);

export function jawGeo() {
  const belly = new THREE.Color(PAL.belly);
  const side = new THREE.Color(PAL.side);
  const mouth = new THREE.Color(PAL.mouth);
  const j = loft(
    JAW,
    16,
    14,
    () => 0,
    (z, phi, c) => {
      const sn = Math.sin(phi);
      if (sn > 0.35) c.set(mouth);
      else if (sn > -0.25) c.copy(side).lerp(belly, 0.35);
      else c.copy(belly);
      if (sn < -0.3 && Math.floor(z * 3.2) % 2 === 0) c.multiplyScalar(0.9); // throat scutes
    },
  );
  const parts: THREE.BufferGeometry[] = [j];
  for (const s of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const z = 0.75 + k * 0.28;
      const sec = secAt(JAW, z);
      const p = secPoint(sec, 0.5, new THREE.Vector3());
      p.x *= s * 0.9;
      const len = k === 6 ? 0.34 : 0.15 + (k % 2) * 0.05;
      parts.push(paintGeo(blade(p, p.clone().add(new THREE.Vector3(0, len, 0.03)), 0.05, 0.6), PAL.tooth, 0.04, 80 + k));
    }
  // a small forked tongue resting in the mouth
  const tq = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.05, 0.3), new THREE.Vector3(0, 0.07, 1.2), new THREE.Vector3(0, 0.05, 1.9)]);
  parts.push(paintGeo(new THREE.TubeGeometry(tq, 8, 0.09, 5, false).scale(1.6, 0.5, 1), "#7a3a56", 0.05, 90));
  const g = mergeAll(parts);
  return g;
}
export { JAW_PIVOT };

/** Eyes: glowing almond lenses in the sockets (unlit), both in one geometry. */
export function eyesGeo() {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const e = eyeSpot(s);
    const pts = [new THREE.Vector2(0, -0.13), new THREE.Vector2(0.09, -0.08), new THREE.Vector2(0.12, 0), new THREE.Vector2(0.09, 0.08), new THREE.Vector2(0, 0.13)];
    const g = new THREE.LatheGeometry(pts, 10);
    g.rotateZ(Math.PI / 2);
    g.scale(1.6, 1.0, 0.7);
    g.lookAt(new THREE.Vector3(s, 0.45, 0.35));
    g.translate(e.x, e.y, e.z);
    parts.push(g);
  }
  const g = mergeAll(parts);
  g.deleteAttribute("color");
  return g;
}
export function eyeSpots() {
  return [eyeSpot(-1), eyeSpot(1)];
}

/** The spiky fin crown: a fan of rays with membranes on each side of the skull, swept up and back. */
export function crownGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const cA = new THREE.Color(PAL.crown);
  const cB = new THREE.Color(PAL.crownTip);
  for (const s of [-1, 1]) {
    const root = new THREE.Vector3(s * 0.72, 0.42, -0.5);
    const rays = 8;
    const tips: THREE.Vector3[] = [];
    for (let k = 0; k < rays; k++) {
      const u = k / (rays - 1);
      // from up-and-back (u=0) round to out-to-the-side (u=1)
      const a = 0.15 + u * 1.3;
      const len = 1.9 + Math.sin(u * Math.PI) * 1.6 + (k % 2 ? -0.3 : 0.12);
      const dir = new THREE.Vector3(s * Math.sin(a), Math.cos(a) * 0.95 + 0.15, -0.7 + u * 0.25).normalize();
      tips.push(root.clone().addScaledVector(dir, len));
    }
    // membranes: between neighbouring rays, scalloped (stopping ~65% out so the ray tips poke past)
    const pos: number[] = [];
    const col: number[] = [];
    for (let k = 0; k < rays - 1; k++) {
      const a = tips[k]!;
      const b = tips[k + 1]!;
      const ma = root.clone().lerp(a, 0.68);
      const mb = root.clone().lerp(b, 0.68);
      const mid = root.clone().lerp(a.clone().add(b).multiplyScalar(0.5), 0.52);
      for (const [p, q] of [
        [ma, mid],
        [mid, mb],
      ] as const) {
        pos.push(root.x, root.y, root.z, p.x, p.y, p.z, q.x, q.y, q.z);
        col.push(cA.r * 0.85, cA.g * 0.85, cA.b * 0.85);
        const cc = cA.clone().lerp(cB, 0.55);
        col.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
      }
    }
    const mem = new THREE.BufferGeometry();
    mem.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    mem.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    parts.push(mem);
    // the rays: thin pointed spines, paler at the tips
    tips.forEach((t, k) => parts.push(paintGeo(blade(root, t, 0.085 - k * 0.003, 0.55), PAL.crown, 0.06, 100 + k + (s > 0 ? 10 : 0), PAL.crownTip)));
    // a short second fan low behind the jaw hinge
    const r2 = new THREE.Vector3(s * 0.8, -0.2, -0.75);
    for (let k = 0; k < 4; k++) {
      const a = 1.2 + k * 0.3;
      const dir = new THREE.Vector3(s * Math.sin(a), Math.cos(a), -0.9).normalize();
      parts.push(paintGeo(blade(r2, r2.clone().addScaledVector(dir, 0.9 + (k % 2) * 0.3), 0.07, 0.5), PAL.crown, 0.06, 130 + k, PAL.crownTip));
    }
  }
  return mergeAll(parts);
}

/** Gill frills behind the jaw (the weak spot when it slumps): feathery coral blades. */
export function gillGeo() {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const a = new THREE.Vector3(s * 0.62, 0.35 - k * 0.25, 0.1);
      const b = a.clone().add(new THREE.Vector3(s * 0.55, 0.1 - k * 0.08, -0.55));
      parts.push(blade(a, b, 0.16, 0.25));
    }
  const g = mergeAll(parts);
  g.deleteAttribute("color");
  return g;
}

/** A teardrop (lure bulb, water blob): a lathe, point up. */
export function dropGeo(r = 0.34, h = 0.9) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const y = -h * 0.42 + t * h;
    const w = r * Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - t * 0.35);
    pts.push(new THREE.Vector2(Math.max(0.001, w), y));
  }
  return new THREE.LatheGeometry(pts, 14);
}

// ---------- glow: halos and god rays (unlit, additive) ----------

let haloTex: THREE.CanvasTexture | null = null;
export function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(0.6, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}
let rayTex: THREE.CanvasTexture | null = null;
/** Streaky shaft texture: u across the shaft (streaks), v down it (bright at the top, fading to the water). */
export function rayTexture() {
  if (rayTex) return rayTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const x = c.getContext("2d")!;
  const img = x.createImageData(128, 128);
  const streak: number[] = [];
  for (let i = 0; i < 128; i++) streak.push(0.35 + 0.65 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1.3)));
  for (let v = 0; v < 128; v++)
    for (let u = 0; u < 128; u++) {
      const fv = v / 127; // 0 top
      const edge = Math.sin((u / 127) * Math.PI);
      const a = Math.pow(edge, 1.6) * streak[u]! * (0.25 + 0.75 * (1 - fv)) * (fv > 0.9 ? (1 - fv) / 0.1 : 1);
      const i = (v * 128 + u) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  x.putImageData(img, 0, 0);
  rayTex = new THREE.CanvasTexture(c);
  rayTex.wrapS = THREE.RepeatWrapping;
  return rayTex;
}
/** God-ray shafts from the ceiling oculus: open tapered cones (additive), merged. Local to the lake centre. */
export function raysGeo(top: number, bottom: number) {
  const parts: THREE.BufferGeometry[] = [];
  const shafts = [
    { x: 0.8, z: -9.5, rt: 1.9, rb: 3.6, lean: 0.06 },
    { x: -0.4, z: -1.0, rt: 1.6, rb: 3.4, lean: -0.05 },
    { x: 5.5, z: -4.5, rt: 0.8, rb: 1.8, lean: 0.12 },
    { x: -6, z: -6.5, rt: 0.7, rb: 1.5, lean: -0.1 },
  ];
  for (const s of shafts) {
    const h = top - bottom;
    const g = new THREE.CylinderGeometry(s.rt, s.rb, h, 18, 1, true);
    g.rotateZ(s.lean);
    g.translate(s.x, bottom + h / 2, s.z);
    parts.push(g);
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
  return g;
}

// ---------- the crypt round the lake ----------

export const CRYPT_R = 21;
export const CRYPT_H = 17.5;
/** Half-angle of the north archway (the way in), measured from +z. */
export const CRYPT_GAP = 0.36;
export const CRYPT_ARCH_TOP = 9.5;

/** Ring wall with engaged columns and dark arched niches, a domed ceiling with an oculus. Local to the lake. */
export function cryptGeo(bed: number) {
  const A = 120;
  const H = [bed - 0.2, 0.25, 0.6, 1.2, 2.2, 3.4, 4.6, 5.8, 7.0, 8.2, 9.2, 10.2, 11.2, 12.6, 14.0, 15.4, CRYPT_H];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const stone = new THREE.Color("#284660");
  const dark = new THREE.Color("#07111c");
  const moss = new THREE.Color("#1f4a3c");
  const band = new THREE.Color("#30506a");
  const c = new THREE.Color();
  const COLS = 16;
  const keep: boolean[] = [];
  for (let i = 0; i <= A; i++) {
    const a = (i / A) * Math.PI * 2; // 0 = +z (north)
    const colPhase = ((a / (Math.PI * 2)) * COLS) % 1; // 0..1 between columns
    const colW = Math.exp(-(((colPhase - 0) / 0.08) ** 2)) + Math.exp(-(((colPhase - 1) / 0.08) ** 2));
    const niche = colPhase > 0.18 && colPhase < 0.82;
    const nu = (colPhase - 0.5) / 0.32; // -1..1 across a niche
    for (let j = 0; j < H.length; j++) {
      const y = H[j]!;
      let r = CRYPT_R - colW * 0.9;
      if (y < 0.7) r -= 0.5; // plinth
      // niche: recessed, round-topped, between 1.2 m and its arch
      const archTop = 7.0 + Math.sqrt(Math.max(0, 1 - nu * nu)) * 2.4;
      let inNiche = false;
      if (niche && y > 1.1 && y < archTop) {
        r += 1.1;
        inNiche = true;
      }
      // the ceiling ring cornice
      if (y > 14) r -= (y - 14) * 0.35;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      pos.push(x, y, z);
      if (inNiche) c.copy(dark);
      else {
        c.copy(stone);
        if (Math.abs(y - 4.6) < 0.2 || Math.abs(y - 11.2) < 0.2 || y > 14) c.lerp(band, 0.7);
        if (colW > 0.5) c.multiplyScalar(1.12);
        c.multiplyScalar(0.7 + 0.3 * Math.min(1, y / 6)); // darker low
        if (y < 1.3) c.lerp(moss, 0.5);
      }
      const kk = 1 + hash(i * 31 + j, 13) * 0.12;
      col.push(c.r * kk, c.g * kk, c.b * kk);
    }
    const ang = Math.min(a, Math.PI * 2 - a);
    keep.push(ang > CRYPT_GAP);
  }
  const NH = H.length;
  for (let i = 0; i < A; i++) {
    const open = !keep[i] || !keep[i + 1];
    for (let j = 0; j < NH - 1; j++) {
      if (open && H[j]! < CRYPT_ARCH_TOP) continue;
      const a = i * NH + j;
      const b = (i + 1) * NH + j;
      // faces inward
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  wall.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  wall.setIndex(idx);
  const parts: THREE.BufferGeometry[] = [wall.toNonIndexed()];
  // the dome: rings from the cornice up to the oculus, ribbed
  {
    const R0 = CRYPT_R - 1.2;
    const rings = 7;
    const p2: number[] = [];
    const c2: number[] = [];
    const i2: number[] = [];
    const A2 = 64;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      const r = R0 * (1 - t) + 4.2 * t;
      const y = CRYPT_H + Math.sin(t * Math.PI * 0.5) * 4.5;
      for (let i = 0; i <= A2; i++) {
        const a = (i / A2) * Math.PI * 2;
        p2.push(Math.sin(a) * r, y, Math.cos(a) * r);
        c.set("#0c1a28");
        if (i % 4 === 0) c.set("#1d3346");
        if (j === rings) c.set("#2c4a62");
        const kk = 1 + hash(i * 7 + j, 17) * 0.1;
        c2.push(c.r * kk, c.g * kk, c.b * kk);
      }
    }
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < A2; i++) {
        const a = j * (A2 + 1) + i;
        const b = a + A2 + 1;
        i2.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const dome = new THREE.BufferGeometry();
    dome.setAttribute("position", new THREE.Float32BufferAttribute(p2, 3));
    dome.setAttribute("color", new THREE.Float32BufferAttribute(c2, 3));
    dome.setIndex(i2);
    parts.push(dome.toNonIndexed());
  }
  // archway frame round the way in: two jambs and a keystone band
  for (const s of [-1, 1]) {
    const a = s * (CRYPT_GAP + 0.02);
    const j = new THREE.CylinderGeometry(0.9, 1.05, CRYPT_ARCH_TOP + 0.6, 8, 1);
    j.translate(Math.sin(a) * (CRYPT_R - 0.6), (CRYPT_ARCH_TOP + 0.6) / 2 - 0.2, Math.cos(a) * (CRYPT_R - 0.6));
    parts.push(paintGeo(j, "#2a4658", 0.1, 140 + s));
  }
  return mergeAll(parts);
}

/** Tall banded pillars reaching the ceiling, with a flared capital and a mossy foot (local, one each at pts). */
export function pillarGeo(pts: { x: number; z: number }[], r: number, bed: number, surf: number) {
  const parts: THREE.BufferGeometry[] = [];
  pts.forEach((p, i) => {
    const prof: THREE.Vector2[] = [];
    const top = CRYPT_H + 1.5;
    const ys = [bed, surf + 0.3, surf + 0.6, 2, 2.3, 5.6, 5.9, 9.2, 9.5, 12.8, 13.1, top - 1.6, top - 0.6, top];
    for (const y of ys) {
      let w = r * (1 - y * 0.006);
      if (y <= surf + 0.6) w = r * 1.22;
      if ([2.3, 5.9, 9.5, 13.1].includes(y)) w = r * 1.1;
      if (y >= top - 0.6) w = r * 1.45;
      prof.push(new THREE.Vector2(w, y));
    }
    const g = new THREE.LatheGeometry(prof, 14);
    g.translate(p.x, 0, p.z);
    // colour by height: dark stone, lighter bands, moss at the water
    const pa = g.getAttribute("position");
    const col = new Float32Array(pa.count * 3);
    const c = new THREE.Color();
    for (let k = 0; k < pa.count; k++) {
      const y = pa.getY(k);
      c.set("#2a4c60");
      if ([2, 2.3, 5.6, 5.9, 9.2, 9.5, 12.8, 13.1].some((b) => Math.abs(b - y) < 0.01)) c.set("#4c7a90");
      if (y < surf + 0.65) c.set("#1f4c3e");
      if (y > top - 1.7) c.set("#2e4e62");
      c.multiplyScalar(0.75 + 0.25 * Math.min(1, y / 8));
      const kk = 1 + hash(k + i * 97, 19) * 0.1;
      col.set([c.r * kk, c.g * kk, c.b * kk], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    parts.push(g);
  });
  return mergeAll(parts);
}

/** A lily pad (instanced): a flat disc with its notch, a slightly raised rim. */
export function padGeo() {
  const g = new THREE.CircleGeometry(1, 14, 0.35, Math.PI * 2 - 0.7);
  g.rotateX(-Math.PI / 2);
  const pa = g.getAttribute("position");
  for (let i = 0; i < pa.count; i++) {
    const d = Math.hypot(pa.getX(i), pa.getZ(i));
    pa.setY(i, d * d * 0.05);
  }
  paintGeo(g, "#2f6a3a", 0.12, 7, "#4a8a44");
  return g;
}

// ---------- the dark lake water ----------

let deepWater: THREE.ShaderMaterial | null = null;
/** Deep blue-black water with slow swells and pale glints where the shafts strike (no sky mirror). */
export function deepWaterMaterial() {
  if (deepWater) return deepWater;
  deepWater = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uTime: waterTime, uDim: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      varying vec3 vL;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += sin(w.x * 0.5 + uTime * 0.9) * 0.025 + sin(w.z * 0.4 - uTime * 0.7) * 0.02;
        vW = w.xyz;
        vL = position;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uDim;
      varying vec3 vW;
      varying vec3 vL;
      #include <fog_pars_fragment>
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
      float h(vec2 p){ return noise(p * 0.5 + vec2(uTime * 0.06, uTime * 0.03)) * 0.7 + noise(p * 1.7 - vec2(uTime * 0.1, -uTime * 0.05)) * 0.3; }
      void main() {
        vec2 p = vW.xz;
        float h0 = h(p);
        vec3 n = normalize(vec3(h0 - h(p + vec2(0.2, 0.0)), 0.9, h0 - h(p + vec2(0.0, 0.2))));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(V, n), 0.0), 3.0);
        vec3 deep = vec3(0.025, 0.1, 0.19);
        vec3 mid = vec3(0.07, 0.27, 0.42);
        vec3 col = mix(deep, mid, 0.35 + h0 * 0.5);
        // the oculus overhead: a cool sheen on the swells
        vec3 L = normalize(vec3(0.0, 1.0, 0.25));
        float spec = pow(max(dot(reflect(-V, n), L), 0.0), 60.0);
        col += vec3(0.35, 0.65, 0.8) * fres * 0.5 + vec3(0.7, 0.9, 1.0) * spec * 0.35;
        // light pools where the god rays strike (lake-local, matching raysGeo)
        float pool = smoothstep(4.2, 0.5, length(vL.xz - vec2(0.9, -9.6))) + smoothstep(3.9, 0.4, length(vL.xz - vec2(-0.5, -1.1)));
        float caus = smoothstep(0.55, 0.85, noise(p * 2.2 + vec2(uTime * 0.35, -uTime * 0.25)) * noise(p * 1.3 - vec2(uTime * 0.2)) * 2.0);
        col += vec3(0.3, 0.6, 0.75) * pool * (0.35 + caus * 0.9);
        col += vec3(0.25, 0.5, 0.6) * caus * 0.06;
        col *= 1.0 - uDim * 0.35;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  return deepWater;
}

// ---------- camera guard (WorldCanvas): never inside a pillar, the crypt wall or the serpent ----------

/** Live serpent spine for the camera guard (filled by the Serpent each frame; on = visible above water). */
export const brineSpine = { on: false, n: 0, pts: Array.from({ length: 18 }, () => ({ x: 0, y: 0, z: 0, r: 1 })) };

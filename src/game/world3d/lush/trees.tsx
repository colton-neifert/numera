import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight } from "../field";
import { live } from "../live";
import { atmo } from "./atmo";
import { seeded } from "./grid";
import { registerTree } from "../ambientLife";

/**
 * Key-art trees: chunky faceted canopies with sun-struck tops and deep blue-green undersides,
 * on thick planar trunks. Every tree is one vertex-coloured mesh, so a forest can be instanced.
 */

const LEAF = {
  top: new THREE.Color("#a7c843"),
  lit: new THREE.Color("#7fae35"),
  mid: new THREE.Color("#4f8a2c"),
  dark: new THREE.Color("#2c5f2a"),
  deep: new THREE.Color("#1e4a2b"),
};
const PINE = {
  top: new THREE.Color("#6f9e3c"),
  lit: new THREE.Color("#3f7a34"),
  mid: new THREE.Color("#2a5c30"),
  dark: new THREE.Color("#1b4430"),
  deep: new THREE.Color("#12332a"),
};
const BARK = {
  lit: new THREE.Color("#8a6238"),
  mid: new THREE.Color("#6a472a"),
  dark: new THREE.Color("#45301f"),
};
// Run 51: birch — chalk-white bark with dark flecks (the random facet shade does the flecking), airy yellow-green leaves.
const BIRCH_BARK = {
  lit: new THREE.Color("#f1ece0"),
  mid: new THREE.Color("#dcd6c8"),
  dark: new THREE.Color("#a9a294"),
};
const BIRCH_LEAF = {
  top: new THREE.Color("#d6dc6a"),
  lit: new THREE.Color("#a9c94a"),
  mid: new THREE.Color("#7ea83a"),
  dark: new THREE.Color("#4f7a2c"),
  deep: new THREE.Color("#365a26"),
};

/** Run 148 pass 2: the dark bands and flecks on a birch trunk. */
const BIRCH_MARK = new THREE.Color("#2f2a25");

type Pal = { top?: THREE.Color; lit: THREE.Color; mid: THREE.Color; dark: THREE.Color; deep?: THREE.Color };
/** Painted light: v in -1..1 picks deep .. dark .. mid .. lit .. top. */
function shade(v: number, pal: Pal) {
  v = Math.max(-1, Math.min(1, v));
  if (v > 0.5 && pal.top) _col.copy(pal.lit).lerp(pal.top, (v - 0.5) * 2);
  else if (v > 0) _col.copy(pal.mid).lerp(pal.lit, Math.min(1, v * 2));
  else if (v > -0.5 || !pal.deep) _col.copy(pal.mid).lerp(pal.dark, Math.min(1, -v * 2));
  else _col.copy(pal.dark).lerp(pal.deep, (-v - 0.5) * 2);
  return _col;
}

type Buf = { pos: number[]; col: number[]; sway: number[]; nrm: number[] };

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _col = new THREE.Color();

/** Append a flat-shaded triangle soup, colouring each face by where it points. */
function pushFaces(
  buf: Buf,
  geo: THREE.BufferGeometry,
  m: THREE.Matrix4,
  pal: Pal,
  rnd: () => number,
  sway: number,
  swayBase = 0,
  bias = 0,
  marks = 0,
) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 3) {
    _a.fromBufferAttribute(p, i).applyMatrix4(m);
    _b.fromBufferAttribute(p, i + 1).applyMatrix4(m);
    _c.fromBufferAttribute(p, i + 2).applyMatrix4(m);
    _n.subVectors(_b, _a).cross(_c.clone().sub(_a)).normalize();
    // Painted light: up-facing and sun-side facets go bright, undersides go deep and cool.
    const up = _n.y;
    const side = _n.x * -0.55 + _n.z * 0.6;
    shade(up * 0.62 + side * 0.3 + (rnd() - 0.5) * 0.42 + bias, pal);
    if (marks && rnd() < marks) _col.copy(BIRCH_MARK).lerp(pal.mid, rnd() * 0.25);
    for (const q of [_a, _b, _c]) {
      buf.pos.push(q.x, q.y, q.z);
      buf.nrm.push(_n.x, _n.y, _n.z);
      buf.col.push(_col.r, _col.g, _col.b);
      buf.sway.push(swayBase + sway);
    }
  }
  if (g !== geo) g.dispose();
}

function finish(buf: Buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(buf.col, 3));
  g.setAttribute("aSway", new THREE.Float32BufferAttribute(buf.sway, 1));
  // Run 148 pass 2: normals come from the builders (face normals for bark and pine skirts, soft ellipsoid normals for
  // broadleaf lobes), so the material is no longer flatShaded.
  g.setAttribute("normal", new THREE.Float32BufferAttribute(buf.nrm, 3));
  g.computeBoundingSphere();
  return g;
}

function trunkInto(buf: Buf, rnd: () => number, h: number, r0: number, r1: number, sides = 7, bark: typeof BARK = BARK, bendK = 0.5, marks = 0, hseg = 1) {
  const rings = 4;
  const bend = (rnd() - 0.5) * bendK;
  const bendA = rnd() * Math.PI * 2;
  const m = new THREE.Matrix4();
  for (let k = 0; k < rings; k++) {
    const u0 = k / rings;
    const u1 = (k + 1) / rings;
    const ra = r0 + (r1 - r0) * Math.pow(u0, 0.7) + (k === 0 ? r0 * 0.55 : 0);
    const rb = r0 + (r1 - r0) * Math.pow(u1, 0.7);
    const seg = new THREE.CylinderGeometry(rb, ra, h / rings, sides, hseg, true);
    const off = (u: number) => Math.sin(u * Math.PI) * bend;
    m.makeTranslation(Math.cos(bendA) * off((u0 + u1) / 2), h * (u0 + u1) * 0.5, Math.sin(bendA) * off((u0 + u1) / 2));
    pushFaces(buf, seg, m, bark, rnd, 0, 0, 0, marks);
    seg.dispose();
  }
  const top = Math.sin(0.875 * Math.PI) * bend;
  return { bend, bendA, tip: new THREE.Vector3(Math.cos(bendA) * top, h, Math.sin(bendA) * top) };
}

/**
 * Run 148: root flare. Open 4-sided wedges from a little up the trunk, out and down into the ground (the instance
 * sits 0.12 x scale low, so the tips are buried), so the trunk grows out of the ground instead of standing on it.
 */
function rootsInto(buf: Buf, rnd: () => number, r0: number, n: number, bark: typeof BARK = BARK) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.9;
    const len = r0 * (2.3 + rnd() * 1.3);
    const dir = new THREE.Vector3(Math.cos(a), -0.42 - rnd() * 0.22, Math.sin(a)).normalize();
    const start = new THREE.Vector3(Math.cos(a) * r0 * 0.5, r0 * (0.95 + rnd() * 0.5), Math.sin(a) * r0 * 0.5);
    // Cone apex is +y: point it along dir so the thick end is at the trunk.
    q.setFromUnitVectors(up, dir);
    m.compose(start.addScaledVector(dir, len * 0.5), q, new THREE.Vector3(1, 1, 1));
    const g = new THREE.ConeGeometry(r0 * (0.38 + rnd() * 0.12), len, 4, 1, true);
    pushFaces(buf, g, m, bark, rnd, 0);
    g.dispose();
  }
}

/**
 * Run 148 pass 2: one soft leaf lobe. A low-res ellipsoid with a gentle low-frequency wobble (not per-vertex jitter,
 * which read as cut gems) and SMOOTH normals: half the lobe's own ellipsoid normal, half the whole crown's, so the
 * lobes shade as one connected form and only the silhouette shows the bumps. Colour is per vertex from the same
 * blended normal: sun-side top light, underside dark.
 */
function lobeInto(
  buf: Buf,
  rnd: () => number,
  lc: THREE.Vector3,
  rx: number,
  ry: number,
  crown: { c: THREE.Vector3; R: number; H: number },
  pal: Pal,
  segs: [number, number],
  sway: number,
  bias: number,
  wob = 1,
  flat = 0.86,
) {
  const g = new THREE.SphereGeometry(1, segs[0], segs[1]);
  const ng = g.toNonIndexed();
  g.dispose();
  const p = ng.getAttribute("position");
  const ph = rnd() * 6.28;
  const ph2 = rnd() * 6.28;
  const rz = rx * (0.9 + rnd() * 0.2);
  const u = new THREE.Vector3();
  const nl = new THREE.Vector3();
  const nc = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    u.fromBufferAttribute(p, i);
    const k =
      1 +
      wob * (0.08 * Math.sin(u.x * 2.6 + ph) * Math.cos(u.z * 2.2 + ph2) + 0.05 * Math.sin(u.y * 2.4 + ph2)) +
      (wob > 1 ? (wob - 1) * 0.06 * Math.sin(u.x * 5.3 + u.y * 4.1 + ph2) * Math.cos(u.z * 4.7 - ph) : 0);
    // A slightly flatter underside, as leaf masses hang.
    const yk = u.y < 0 ? flat : 1;
    const qx = lc.x + u.x * rx * k;
    const qy = lc.y + u.y * ry * k * yk;
    const qz = lc.z + u.z * rz * k;
    nl.set(u.x / rx, (u.y / ry) * (u.y < 0 ? 1.15 : 1), u.z / rz).normalize();
    nc.set((qx - crown.c.x) / (crown.R * crown.R), (qy - crown.c.y) / (crown.H * crown.H), (qz - crown.c.z) / (crown.R * crown.R)).normalize();
    nl.multiplyScalar(0.55).addScaledVector(nc, 0.45).normalize();
    const hsh = Math.sin(qx * 12.9898 + qy * 78.233 + qz * 37.719) * 43758.5453;
    const v = nl.y * 0.72 + (nl.x * -0.55 + nl.z * 0.6) * 0.22 + ((hsh - Math.floor(hsh)) - 0.5) * 0.08 + bias;
    shade(v, pal);
    buf.pos.push(qx, qy, qz);
    buf.nrm.push(nl.x, nl.y, nl.z);
    buf.col.push(_col.r, _col.g, _col.b);
    buf.sway.push(0.2 + sway);
  }
  ng.dispose();
}

/**
 * Run 148 pass 2: a broadleaf crown of n (3-5) big lobes that clearly overlap: a core lobe, a ring of side lobes set
 * well inside the core's radius, and (n >= 4) a top lobe. Returns the side-lobe centres so limbs can reach into them.
 */
function crownInto(buf: Buf, rnd: () => number, c: THREE.Vector3, R: number, H: number, n: number, pal: Pal, segs: [number, number]) {
  const crown = { c, R, H };
  lobeInto(buf, rnd, new THREE.Vector3(c.x, c.y - H * 0.06, c.z), R * 0.8, H * 0.8, crown, pal, segs, 0.45, 0);
  const sides: THREE.Vector3[] = [];
  const ring = n >= 4 ? n - 2 : n - 1;
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < ring; i++) {
    const a = turn + (i / ring) * Math.PI * 2 + (rnd() - 0.5) * 0.8;
    const d = R * (0.46 + rnd() * 0.1);
    const lc = new THREE.Vector3(c.x + Math.cos(a) * d, c.y + H * (-0.14 + rnd() * 0.3), c.z + Math.sin(a) * d);
    lobeInto(buf, rnd, lc, R * (0.56 + rnd() * 0.1), H * (0.56 + rnd() * 0.1), crown, pal, segs, 0.55 + rnd() * 0.25, (rnd() - 0.5) * 0.1);
    sides.push(lc);
  }
  if (n >= 4) {
    const a = rnd() * Math.PI * 2;
    const lc = new THREE.Vector3(c.x + Math.cos(a) * R * 0.14, c.y + H * 0.4, c.z + Math.sin(a) * R * 0.14);
    lobeInto(buf, rnd, lc, R * 0.56, H * 0.52, crown, pal, segs, 0.8, 0.04);
  }
  return sides;
}

/** Conifer: stacked skirts of faceted cones, ~7.5 units tall at scale 1. */
export function pineGeo(seed: number) {
  const rnd = seeded(seed * 4157 + 5);
  const buf: Buf = { pos: [], col: [], sway: [], nrm: [] };
  const h = 7 + rnd() * 1.4;
  trunkInto(buf, rnd, h * 0.42, 0.26, 0.14, 6);
  rootsInto(buf, rnd, 0.26, 4);
  const tiers = 4 + Math.floor(rnd() * 2);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    // Pass 2: a little narrower and taller per skirt, so tiers overlap more and read less flat.
    const r = (1.9 - u * 1.35) * (0.9 + rnd() * 0.2);
    const th = (2.85 - u * 0.75) * (0.9 + rnd() * 0.2);
    const y = h * 0.24 + u * h * 0.62;
    const cone = new THREE.ConeGeometry(r, th, 7, 2, true);
    const p = cone.getAttribute("position");
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const yy = p.getY(k);
      const z = p.getZ(k);
      const hsh = Math.sin(x * 12.9898 + yy * 78.233 + z * 37.719 + i) * 43758.5453;
      const j = 1 + ((hsh - Math.floor(hsh)) - 0.5) * 0.3;
      // Skirt hem droops.
      const droop = yy < -th * 0.4 ? -0.25 * (hsh - Math.floor(hsh)) : 0;
      p.setXYZ(k, x * j, yy + droop, z * j);
    }
    q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.1, rnd() * 6, (rnd() - 0.5) * 0.1));
    m.compose(new THREE.Vector3(0, y + th * 0.5, 0), q, new THREE.Vector3(1, 1, 1));
    // Run 148: lower skirts darker, the top lighter, so a pine is not one flat green.
    pushFaces(buf, cone, m, PINE, rnd, 0.3 + u * 0.7, 0.1, (u - 0.55) * 0.42);
    cone.dispose();
  }
  return finish(buf);
}

/**
 * Run 158 BRIEF19_BUSHES: an irregular leafy shrub, not a ball. A low spread of 5-7 flat-bottomed leaf clusters of
 * different sizes and heights (one taller tuft), with a dark inner mass and a few twig stems showing at the base.
 */
export function bushGeo(seed: number) {
  return shrubGeo(seed, false);
}

function shrubGeo(seed: number, lite: boolean) {
  const rnd = seeded(seed * 3301 + 29);
  const buf: Buf = { pos: [], col: [], sway: [], nrm: [] };
  const c = new THREE.Vector3(0, 0.5, 0);
  const crown = { c, R: 1.0, H: 0.62 };
  const segs: [number, number] = lite ? [6, 4] : [8, 6];
  lobeInto(buf, rnd, new THREE.Vector3(0, 0.38, 0), 0.62, 0.36, crown, LEAF, segs, 0.2, -0.18, 1.2, 0.7);
  // Run 158 b32 (Payton: bigger, more realistic bush shapes): more, smaller-varied lobes in two tiers, so the outline
  // is a broken leafy mound rather than a few balls; finish() scales the whole shrub up (BUSH_SCALE).
  const n = lite ? 5 : 7 + Math.floor(rnd() * 3);
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.7;
    const d = 0.48 + rnd() * 0.3;
    const r = 0.26 + rnd() * 0.18;
    const lc = new THREE.Vector3(Math.cos(a) * d, 0.26 + rnd() * 0.26, Math.sin(a) * d * 0.85);
    lobeInto(buf, rnd, lc, r, r * (0.62 + rnd() * 0.15), crown, LEAF, segs, 0.35 + rnd() * 0.2, (rnd() - 0.45) * 0.16, 2.4, 0.55);
  }
  if (!lite) {
    const m = 4 + Math.floor(rnd() * 2);
    for (let i = 0; i < m; i++) {
      const a = turn + 0.5 + (i / m) * Math.PI * 2 + (rnd() - 0.5) * 0.6;
      const d = 0.22 + rnd() * 0.18;
      const r = 0.24 + rnd() * 0.12;
      lobeInto(buf, rnd, new THREE.Vector3(Math.cos(a) * d, 0.62 + rnd() * 0.16, Math.sin(a) * d * 0.85), r, r * 0.7, crown, LEAF, segs, 0.45, 0.04, 2.2, 0.62);
    }
  }
  const ta = rnd() * Math.PI * 2;
  lobeInto(buf, rnd, new THREE.Vector3(Math.cos(ta) * 0.18, 0.8, Math.sin(ta) * 0.18), 0.34, 0.3, crown, LEAF, segs, 0.5, 0.08, 2.2, 0.7);
  if (!lite) {
    for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2;
      limbBetween(buf, rnd, new THREE.Vector3(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1), new THREE.Vector3(Math.cos(a) * 0.5, 0.36, Math.sin(a) * 0.5), 0.045, 0.02);
    }
  }
  const g = finish(buf);
  g.scale(BUSH_SCALE, BUSH_SCALE * 0.92, BUSH_SCALE);
  return g;
}
/** Run 158 b32: shrubs stand ~1.45x bigger everywhere. */
const BUSH_SCALE = 1.45;

function limbBetween(buf: Buf, rnd: () => number, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, bark: typeof BARK = BARK) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const dir = to.clone().sub(from);
  const len = Math.max(0.2, dir.length());
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.compose(from.clone().add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1));
  const cyl = new THREE.CylinderGeometry(r1, r0, 1, 5, 1, true);
  pushFaces(buf, cyl, m, bark, rnd, 0);
  cyl.dispose();
}

function pineLite(seed: number) {
  const rnd = seeded(seed * 7919 + 13);
  const buf: Buf = { pos: [], col: [], sway: [], nrm: [] };
  trunkInto(buf, rnd, 2.4, 0.28, 0.12, 6);
  rootsInto(buf, rnd, 0.28, 3);
  const m = new THREE.Matrix4();
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const r = 1.45 - u * 1.0;
    const th = 1.75 - u * 0.25;
    const g = new THREE.ConeGeometry(r, th, 7, 1, true);
    const p = g.getAttribute("position");
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const yy = p.getY(k);
      const z = p.getZ(k);
      const j = 1 + (rnd() - 0.5) * 0.22;
      const droop = yy < -th * 0.35 ? -0.18 * rnd() : 0;
      p.setXYZ(k, x * j, yy + droop, z * j);
    }
    m.makeTranslation((rnd() - 0.5) * 0.08, 1.7 + i * 0.72, (rnd() - 0.5) * 0.08);
    pushFaces(buf, g, m, PINE, rnd, 0.25 + u * 0.35, 0.08, (u - 0.55) * 0.42);
    g.dispose();
  }
  return finish(buf);
}

function bushLite(seed: number) {
  return shrubGeo(seed, true);
}

/**
 * Run 148: every broadleaf silhouette from one builder. Tapered, slightly bent trunk with a root flare; a crown of
 * clustered clumps (canopy) sitting on the trunk tip, limbs reaching into its underside. lite (iPad) = fewer, lower-detail
 * clumps (the old lite oak was ~1670 tris of tiny clumps on sticks; this is ~250).
 * Sizes at scale 1 roughly match the old shapes so BroadTrees' per-shape scales and trunk collision still fit.
 */
const BROAD: Record<string, { h: [number, number]; r0: number; R: number; H: number; up: number; n: number; nl: number; bend: number; limbs: number; side?: number }> = {
  oak: { h: [2.7, 0.6], r0: 0.4, R: 2.45, H: 1.85, up: 1.1, n: 5, nl: 4, bend: 0.7, limbs: 3 },
  wide: { h: [2.0, 0.3], r0: 0.38, R: 3.0, H: 1.4, up: 0.8, n: 5, nl: 4, bend: 0.5, limbs: 3 },
  tall: { h: [3.7, 0.4], r0: 0.44, R: 1.8, H: 2.5, up: 1.5, n: 5, nl: 4, bend: 0.4, limbs: 3 },
  crooked: { h: [2.5, 0.4], r0: 0.38, R: 2.05, H: 1.55, up: 0.95, n: 4, nl: 4, bend: 1.6, limbs: 2, side: 0.9 },
  short: { h: [1.4, 0.2], r0: 0.36, R: 1.8, H: 1.35, up: 0.85, n: 4, nl: 3, bend: 0.5, limbs: 2 },
  young: { h: [1.35, 0.2], r0: 0.22, R: 1.05, H: 1.1, up: 0.7, n: 3, nl: 3, bend: 0.6, limbs: 2 },
};
/** A limb as two tapered segments with a lift at the middle, so it reads as a branch, not a stick. */
function bentLimb(buf: Buf, rnd: () => number, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, lift: number) {
  const mid = new THREE.Vector3().lerpVectors(from, to, 0.5);
  mid.y += lift;
  mid.x += (rnd() - 0.5) * lift * 0.6;
  mid.z += (rnd() - 0.5) * lift * 0.6;
  const rm = (r0 + r1) * 0.5;
  limbBetween(buf, rnd, from, mid, r0, rm);
  limbBetween(buf, rnd, mid, to, rm, r1);
  return mid;
}

/**
 * Run 158 BRIEF19_TREES: broadleaf rebuilt as a real tree, not balls on a stick. The tapered trunk forks into 3-4
 * bent primary limbs (plus side twigs on high), and the crown is many smaller, irregular leaf clusters set on the
 * limb ends, flat-bottomed like hanging leaf masses, with a darker inner mass so the canopy is layered and branches
 * show in the gaps. All lobes share the crown's shading, so it still reads as one tree.
 */
function broadGeo(kind: string, seed: number, lite: boolean) {
  const P = BROAD[kind] ?? BROAD.oak!;
  const rnd = seeded(seed * 7919 + 13);
  const buf: Buf = { pos: [], col: [], sway: [], nrm: [] };
  const h = P.h[0] + rnd() * P.h[1];
  const { tip, bendA } = trunkInto(buf, rnd, h, P.r0, P.r0 * 0.5, lite ? 6 : 8, BARK, P.bend, 0, lite ? 1 : 2);
  rootsInto(buf, rnd, P.r0, lite ? 3 : 5);
  const c = tip.clone();
  c.y += P.up;
  if (P.side) {
    c.x += Math.cos(bendA) * P.side;
    c.z += Math.sin(bendA) * P.side;
  }
  const R = P.R * (0.92 + rnd() * 0.16);
  const H = P.H * (0.9 + rnd() * 0.2);
  const crown = { c, R, H };
  const segs: [number, number] = lite ? [6, 4] : [9, 7];
  // Inner mass: darker, smaller than the old core, so the outer clusters give the silhouette.
  lobeInto(buf, rnd, new THREE.Vector3(c.x, c.y - H * 0.1, c.z), R * 0.62, H * 0.62, crown, LEAF, segs, 0.4, -0.16, 1.2, 0.8);
  const nPrim = Math.max(3, Math.min(4, P.limbs + 1));
  const turn = rnd() * Math.PI * 2;
  const fork = new THREE.Vector3(tip.x, h * 0.92, tip.z);
  for (let i = 0; i < nPrim; i++) {
    const a = turn + (i / nPrim) * Math.PI * 2 + (rnd() - 0.5) * 0.7;
    const reach = R * (0.62 + rnd() * 0.18);
    const end = new THREE.Vector3(c.x + Math.cos(a) * reach, c.y + H * (-0.25 + rnd() * 0.45), c.z + Math.sin(a) * reach);
    const from = new THREE.Vector3(fork.x, fork.y - rnd() * h * 0.12, fork.z);
    const mid = bentLimb(buf, rnd, from, end, P.r0 * 0.5, P.r0 * 0.14, H * 0.18);
    // Leaf cluster on the limb end: a main pad and a smaller offset one.
    const cr = R * (0.4 + rnd() * 0.1);
    lobeInto(buf, rnd, end, cr, cr * (0.62 + rnd() * 0.12), crown, LEAF, segs, 0.6 + rnd() * 0.2, (rnd() - 0.4) * 0.12, 2.2, 0.62);
    const off = new THREE.Vector3(end.x + Math.cos(a + 1.4) * cr * 0.6, end.y + cr * 0.25, end.z + Math.sin(a + 1.4) * cr * 0.6);
    lobeInto(buf, rnd, off, cr * 0.62, cr * 0.46, crown, LEAF, segs, 0.75, 0.04, 2.2, 0.62);
    if (!lite) {
      // A side twig from the limb's middle to its own small cluster.
      const ta = a + (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.4);
      const tEnd = new THREE.Vector3(mid.x + Math.cos(ta) * R * 0.38, mid.y + H * (0.1 + rnd() * 0.25), mid.z + Math.sin(ta) * R * 0.38);
      limbBetween(buf, rnd, mid, tEnd, P.r0 * 0.2, P.r0 * 0.08);
      const tr = R * (0.26 + rnd() * 0.08);
      lobeInto(buf, rnd, tEnd, tr, tr * 0.66, crown, LEAF, segs, 0.8, (rnd() - 0.5) * 0.1, 2.4, 0.6);
    }
  }
  // Crown top: one lit cluster, a little off-centre.
  const ta = rnd() * Math.PI * 2;
  const topC = new THREE.Vector3(c.x + Math.cos(ta) * R * 0.18, c.y + H * 0.42, c.z + Math.sin(ta) * R * 0.18);
  lobeInto(buf, rnd, topC, R * 0.44, H * 0.4, crown, LEAF, segs, 0.85, 0.06, 2, 0.7);
  return finish(buf);
}

/**
 * Run 148: birch. A slender tapering chalk trunk (slight bend), roots, two thin upswept branches, and an upright airy
 * crown of small yellow-green clumps over the top half instead of a few balls stuck to a pole.
 */
function birchGeo(seed: number, lite: boolean) {
  const rnd = seeded(seed * 7919 + 13);
  const buf: Buf = { pos: [], col: [], sway: [], nrm: [] };
  const h = 4.0 + rnd() * 0.6;
  // Pass 2: white trunk with dark bark marks (single facets painted near-black), more taper.
  const { tip } = trunkInto(buf, rnd, h, 0.24, 0.08, lite ? 6 : 9, BIRCH_BARK, 0.45, 0.2, lite ? 2 : 4);
  rootsInto(buf, rnd, 0.22, 3, BIRCH_BARK);
  // Tall oval crown of stacked lobes that merge: a wide lower lobe, a fuller middle, a narrower top, plus one or two
  // offset side lobes (high) so the outline is not a pill.
  const c = new THREE.Vector3(tip.x, h * 0.92, tip.z);
  const R = 1.2 * (0.92 + rnd() * 0.16);
  const H = 2.2 * (0.92 + rnd() * 0.16);
  const crown = { c, R, H };
  const segs: [number, number] = lite ? [6, 4] : [9, 7];
  // Run 158 BRIEF19_TREES: an airy crown of small irregular clusters on upswept branches (it was three stacked
  // ovals), with a slim inner mass so it is not see-through.
  lobeInto(buf, rnd, new THREE.Vector3(c.x, c.y - H * 0.05, c.z), R * 0.5, H * 0.5, crown, BIRCH_LEAF, segs, 0.45, -0.14, 1.2, 0.8);
  const n = lite ? 4 : 6;
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.6;
    const u = i / (n - 1);
    const end = new THREE.Vector3(c.x + Math.cos(a) * R * (0.55 - u * 0.2), c.y + H * (-0.4 + u * 0.75), c.z + Math.sin(a) * R * (0.55 - u * 0.2));
    const from = new THREE.Vector3(tip.x * 0.6, h * (0.55 + u * 0.35), tip.z * 0.6);
    limbBetween(buf, rnd, from, end, 0.07, 0.03, BIRCH_BARK);
    const cr = R * (0.36 - u * 0.08);
    lobeInto(buf, rnd, end, cr, H * (0.22 + rnd() * 0.06), crown, BIRCH_LEAF, segs, 0.6 + u * 0.3, (u - 0.4) * 0.12, 2.3, 0.62);
  }
  lobeInto(buf, rnd, new THREE.Vector3(c.x, c.y + H * 0.5, c.z), R * 0.28, H * 0.22, crown, BIRCH_LEAF, segs, 0.9, 0.08, 2, 0.7);
  return finish(buf);
}

export type TreeKind = "oak" | "pine" | "bush" | "tall" | "short" | "wide" | "crooked" | "young" | "birch";
const geoCache = new Map<string, THREE.BufferGeometry>();
export function treeGeo(kind: TreeKind, variant: number) {
  const lite = live.quality !== "high";
  const k = `${lite ? "L" : ""}${kind}${variant}`;
  let g = geoCache.get(k);
  if (!g) {
    const seed = variant + 1;
    if (kind === "birch") g = birchGeo(seed, lite);
    else if (kind === "pine") g = lite ? pineLite(seed) : pineGeo(seed);
    else if (kind === "bush") g = lite ? bushLite(seed) : bushGeo(seed);
    else g = broadGeo(kind, seed, lite);
    geoCache.set(k, g);
  }
  return g;
}
export const OAK_VARIANTS = 5;
/** Base trunk radius per silhouette at scale 1 (matches the trunkInto calls above). */
export function trunkRadius(kind: TreeKind) {
  return kind === "bush" ? 0 : kind === "birch" ? 0.24 : kind === "oak" ? 0.4 : kind === "pine" ? 0.26 : kind === "tall" ? 0.44 : kind === "young" ? 0.22 : 0.38;
}
export const PINE_VARIANTS = 4;
export const BUSH_VARIANTS = 3;
export const SHAPE_VARIANTS = 3;

const uniforms = {
  uTime: { value: 0 },
  uSunDir: { value: atmo.sunDir },
  uSunColor: { value: atmo.sunColor },
  uBack: { value: 1 },
  // Run 67: leaves near the camera or on its sight line to the hero dither away (see LushTreeClock's fade prop).
  uFadeOn: { value: 0 },
  uFadeHero: { value: new THREE.Vector3() },
};

let sharedMat: THREE.MeshStandardMaterial | null = null;
/** One material for every lush tree. Leaves sway; canopy edges glow toward a low sun. */
export function treeMaterial() {
  if (sharedMat) return sharedMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.1 });
  m.customProgramCacheKey = () => "lush-tree";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float aSway; uniform float uTime; varying float vLushLeaf; varying vec3 vLushW;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          vec3 wp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #ifdef USE_INSTANCING
            wp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #endif
          float ph = wp.x * 0.13 + wp.z * 0.17;
          float gust = sin(uTime * 0.55 + wp.x * 0.045 + wp.z * 0.06) * 0.5 + 0.5;
          float s = aSway * (0.03 + gust * 0.07);
          transformed.x += sin(uTime * 1.3 + ph + position.y * 0.6) * s;
          transformed.z += cos(uTime * 1.1 + ph * 1.3 + position.x * 0.5) * s * 0.7;
          transformed.y += sin(uTime * 1.7 + ph + position.x * 0.9) * s * 0.25;
          vLushLeaf = step(0.05, aSway);
        }`,
      )
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>\nvLushW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef USE_INSTANCING\nvLushW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uBack; uniform float uFadeOn; uniform vec3 uFadeHero; varying float vLushLeaf; varying vec3 vLushW;`)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (uFadeOn > 0.5) {
          vec3 seg = uFadeHero - cameraPosition;
          float t = clamp(dot(vLushW - cameraPosition, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
          float off = length(vLushW - (cameraPosition + seg * t));
          float ends = 1.0 - smoothstep(0.8, 0.95, t);
          // Run 151: trunks too, in a narrower band (only the bit right on the sight line, or one the camera is
          // nearly touching), so a trunk between the camera and the hero no longer hides him.
          float line = vLushLeaf > 0.5 ? (1.0 - smoothstep(1.3, 2.4, off)) * ends : (1.0 - smoothstep(0.45, 0.9, off)) * ends;
          float near = vLushLeaf > 0.5 ? 1.0 - smoothstep(1.8, 3.0, length(vLushW - cameraPosition)) : 1.0 - smoothstep(0.9, 1.6, length(vLushW - cameraPosition));
          float fade = max(line, near);
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (noise < fade * 0.82) discard;
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vLushW - cameraPosition);
          float toward = pow(max(dot(V, uSunDir), 0.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * uSunColor * toward * 0.55 * vLushLeaf * uBack;
        }`,
      );
  };
  sharedMat = m;
  return m;
}

/** fade: Run 67, in the world only (not the character lab): leaves the camera sits in, or that stand on its sight
 *  line to the hero, dither to ~20% so a low wide canopy reads as see-through instead of a green wall. Trunks dither only
 *  where they sit right on that line (Run 151). */
export function LushTreeClock({ fade = false }: { fade?: boolean }) {
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uFadeOn.value = fade && !live.house && !live.dungeon ? 1 : 0;
    uniforms.uFadeHero.value.set(live.x, live.y + (live.mounted ? 2.2 : 1.3), live.z);
    uniforms.uBack.value = Math.max(0, 1 - atmo.dusk * 1.3) * Math.min(1.4, atmo.sunI);
  });
  return null;
}

export type TreeSpec = { x: number; z: number; s: number; kind: TreeKind; y?: number; seed?: number };

const CELL = 320;
const WHITE = new THREE.Color(1, 1, 1);

/** A whole forest in a handful of draw calls: instanced per variant, bucketed so far cells cull. */
export function LushForest({ spots, castShadow = true }: { spots: TreeSpec[]; castShadow?: boolean }) {
  const group = useRef<THREE.Group>(null);
  // Leafy trees shed the odd leaf near the hero (ambientLife); pines and bushes don't.
  useEffect(() => {
    const offs: (() => void)[] = [];
    for (const t of spots) {
      if (t.kind === "pine" || t.kind === "bush") continue;
      const off = registerTree(t.x, t.y ?? Number.NaN, t.z, t.s);
      if (off) offs.push(off);
    }
    return () => offs.forEach((f) => f());
  }, [spots]);
  const meshes = useMemo(() => {
    const buckets = new Map<string, { kind: TreeSpec["kind"]; variant: number; items: TreeSpec[]; cx: number; cz: number }>();
    spots.forEach((t, i) => {
      const nVar = t.kind === "pine" ? PINE_VARIANTS : t.kind === "bush" ? BUSH_VARIANTS : t.kind === "oak" ? OAK_VARIANTS : SHAPE_VARIANTS;
      const variant = Math.abs(Math.floor((t.seed ?? i) * 2654435761)) % nVar;
      const cx = Math.floor(t.x / CELL);
      const cz = Math.floor(t.z / CELL);
      const k = `${cx},${cz},${t.kind}${variant}`;
      let b = buckets.get(k);
      if (!b) {
        b = { kind: t.kind, variant, items: [], cx, cz };
        buckets.set(k, b);
      }
      b.items.push(t);
    });
    const mat = treeMaterial();
    const dummy = new THREE.Object3D();
    const out: THREE.InstancedMesh[] = [];
    const tint = new THREE.Color();
    for (const b of buckets.values()) {
      const geo = treeGeo(b.kind, b.variant);
      const im = new THREE.InstancedMesh(geo, mat, b.items.length);
      im.name = `tree:${b.kind}`; // probes find a species by name
      const box = new THREE.Box3();
      b.items.forEach((t, i) => {
        const rnd = seeded(Math.round(t.x * 13 + t.z * 7) + 3);
        const y0 = t.y ?? fieldHeight(t.x, t.z);
        // Pass 2: on a slope, sink to (most of) the lowest ground under the root spread, so the downhill roots
        // are in the earth instead of over it.
        const rr = 0.9 * t.s;
        const lo = Math.min(fieldHeight(t.x + rr, t.z), fieldHeight(t.x - rr, t.z), fieldHeight(t.x, t.z + rr), fieldHeight(t.x, t.z - rr));
        const y = y0 - Math.max(0, Math.min(0.8 * t.s, (fieldHeight(t.x, t.z) - lo) * 0.85));
        dummy.position.set(t.x, y - 0.12 * t.s, t.z);
        // Pass 2: a visible lean per tree (up to ~4 degrees) and more height/squash spread.
        dummy.rotation.set((rnd() - 0.5) * 0.14, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
        const sy = t.s * (0.86 + rnd() * 0.3);
        // Run 148: copies of one variant differ: a little wider or narrower, and a slight per-tree tint
        // (greener / more olive, lighter / darker) so a grove is not one stamp repeated.
        const sw = t.s * (0.9 + rnd() * 0.2);
        dummy.scale.set(sw, sy, sw * (0.94 + rnd() * 0.12));
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.25 + (rnd() - 0.5) * 0.08, 0.35 + rnd() * 0.3, 0.5);
        tint.lerp(WHITE, 0.72).multiplyScalar(0.9 + rnd() * 0.2);
        im.setColorAt(i, tint);
        box.expandByPoint(new THREE.Vector3(t.x, y, t.z));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      box.expandByScalar(16);
      im.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      im.castShadow = castShadow;
      im.receiveShadow = true;
      im.matrixAutoUpdate = false;
      out.push(im);
    }
    return out;
  }, [spots, castShadow]);

  useEffect(() => {
    const g = group.current;
    if (!g) return;
    for (const m of meshes) g.add(m);
    return () => {
      for (const m of meshes) {
        g.remove(m);
        m.dispose();
      }
    };
  }, [meshes]);

  useFrame(({ camera }) => {
    const lim = live.quality === "high" ? 1700 : 480;
    for (const m of meshes) {
      const s = m.boundingSphere!;
      m.visible = s.center.distanceTo(camera.position) - s.radius < lim;
    }
  });

  return <group ref={group} />;
}

/** A single lush tree, for the places that still want one tree as a component. */
export function LushTree({
  kind = "oak",
  variant = 0,
  scale = 1,
  ...rest
}: { kind?: TreeKind; variant?: number; scale?: number | [number, number, number] } & Omit<
  React.ComponentProps<"mesh">,
  "scale"
>) {
  const nVar = kind === "pine" ? PINE_VARIANTS : kind === "bush" ? BUSH_VARIANTS : kind === "oak" ? OAK_VARIANTS : SHAPE_VARIANTS;
  return <mesh geometry={treeGeo(kind, Math.abs(variant) % nVar)} material={treeMaterial()} scale={scale} castShadow receiveShadow {...rest} />;
}

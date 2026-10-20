import * as THREE from "three";
import { SKULL_C, skullPoint } from "./lush/skull";

/**
 * Low-poly hair built from tapered locks that lie ON the skull.
 *
 * Every lock is a faceted wedge (flat inner face, ridged outer face, narrow tip) laid along a chord of the
 * sculpted skull, so its inner face sinks a hair into the scalp and its outer face stands clear of it. A thin
 * scalp underlay fills the gaps between locks so nothing reads bald. Nothing crosses the hairline on the face
 * (−Z), so the forehead, brows and eyes stay clear from every angle.
 *
 * Head space matches lush/face: centre ≈ (0, 0.8, 0.02), face looks down −Z.
 * Angles: `a` is azimuth (0 = front/face, +90° = +X side, 180° = back), `e` is elevation on the skull.
 */

export type HairShade = "dark" | "mid" | "base" | "lit";
export type HairStyle = "wavy" | "messy" | "parted" | "center" | "long" | "pony" | "braid";

type Lock = {
  /** Root on the skull. */
  a: number;
  e: number;
  /** Tip on the skull (or a free point for hanging hair). */
  a2?: number;
  e2?: number;
  tip?: [number, number, number];
  /** Free root point (off the scalp), for the hero's lifted arch locks. */
  root?: [number, number, number];
  w: number;
  t: number;
  shade: HairShade;
  /** How far the tip kicks off the scalp (tousle). */
  kick?: number;
  /** 0..1 width kept at the tip. */
  taper?: number;
};

const D = Math.PI / 180;
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();

export function dirAt(aDeg: number, eDeg: number, out = new THREE.Vector3()) {
  const a = aDeg * D;
  const e = eDeg * D;
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

export function scalpAt(aDeg: number, eDeg: number, out = new THREE.Vector3()) {
  return skullPoint(dirAt(aDeg, eDeg, _d), out);
}

/** Lowest elevation (degrees) that grows hair at azimuth `a`: high on the forehead, low at the nape. */
export function hairline(aDeg: number, style: HairStyle) {
  const a = Math.abs(((((aDeg + 180) % 360) + 360) % 360) - 180);
  const pts: [number, number][] =
    style === "long" || style === "braid" || style === "pony"
      ? [[0, 42], [35, 33], [60, 18], [85, 6], [110, -6], [150, -20], [180, -24]]
      : // Run 32: short styles lift over the ears (85-110°) so the pointed ears show.
        [[0, 41], [35, 33], [62, 26], [80, 40], [100, 38], [124, -4], [150, -20], [180, -26]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a0, e0] = pts[i]!;
    const [a1, e1] = pts[i + 1]!;
    if (a <= a1) return e0 + ((e1 - e0) * (a - a0)) / (a1 - a0);
  }
  return pts[pts.length - 1]![1];
}

function rng(seed: number) {
  let x = seed * 9301 + 49297;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

/** Faceted wedge: flat inner face, a ridge along the outside, tapering to a narrow tip. Local +Y root→tip, +Z outward. */
function wedge(len: number, w: number, t: number, taper: number) {
  const prof = (s: number, k: number): [number, number][] => [
    [-w * 0.5 * s, -t * 0.5],
    [-w * 0.42 * s, t * 0.12 * k],
    [0, t * 0.5 * k],
    [w * 0.42 * s, t * 0.12 * k],
    [w * 0.5 * s, -t * 0.5],
  ];
  const r = prof(1, 1);
  const tp = prof(taper, 0.55);
  const pos: number[] = [];
  const v = (p: [number, number], y: number) => pos.push(p[0], y, p[1]);
  const tipY = len;
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    // side quad (root i,j → tip i,j); index 4→0 is the inner face.
    v(r[i]!, 0);
    v(r[j]!, 0);
    v(tp[j]!, tipY);
    v(r[i]!, 0);
    v(tp[j]!, tipY);
    v(tp[i]!, tipY);
  }
  // caps
  for (const [ring, y, flip] of [[r, 0, true], [tp, tipY, false]] as const) {
    for (let i = 1; i < 4; i++) {
      if (flip) {
        v(ring[0]!, y);
        v(ring[i + 1]!, y);
        v(ring[i]!, y);
      } else {
        v(ring[0]!, y);
        v(ring[i]!, y);
        v(ring[i + 1]!, y);
      }
    }
  }
  return pos;
}

const _root = new THREE.Vector3();
const _tip = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _n = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _m = new THREE.Matrix4();

function placeLock(L: Lock, out: number[], depth = 0) {
  // Long scalp-to-scalp locks were one straight wedge, so they cut a chord across the curved skull and
  // stood off it like spikes. Bend them: two segments that follow the scalp, the kick only at the end.
  if (!L.tip && depth === 0 && L.a2 != null && L.e2 != null && Math.abs(L.a2 - L.a) + Math.abs(L.e2 - L.e) > 16) {
    const am = (L.a + L.a2) * 0.5;
    const em = (L.e + L.e2) * 0.5 + 2;
    placeLock({ ...L, a2: am, e2: em, kick: 0, taper: 0.92 }, out, 1);
    placeLock({ ...L, a: am, e: em, w: L.w * 0.92, kick: (L.kick ?? 0) * 0.55 }, out, 1);
    return;
  }
  if (L.root) _root.set(L.root[0], L.root[1], L.root[2]);
  else scalpAt(L.a, L.e, _root);
  if (L.tip) _tip.set(L.tip[0], L.tip[1], L.tip[2]);
  else scalpAt(L.a2 ?? L.a, L.e2 ?? L.e, _tip);
  // Outward normal at the middle of the lock.
  _mid.copy(_root).add(_tip).multiplyScalar(0.5);
  _n.copy(_mid).sub(SKULL_C).normalize();
  if (L.kick) _tip.addScaledVector(_n, L.kick);
  _y.copy(_tip).sub(_root);
  const len = _y.length();
  _y.normalize();
  // Make the outward axis perpendicular to the lock.
  _n.addScaledVector(_y, -_n.dot(_y)).normalize();
  _x.crossVectors(_y, _n).normalize();
  const embed = 0.012;
  _p.copy(_root).addScaledVector(_n, L.t * 0.5 - embed);
  _m.makeBasis(_x, _y, _n).setPosition(_p);
  const pos = wedge(len * 1.04, L.w, L.t, L.taper ?? 0.28);
  const start = out.length;
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3) {
    _mid.set(pos[i]!, pos[i + 1]!, pos[i + 2]!).applyMatrix4(_m);
    out.push(_mid.x, _mid.y, _mid.z);
    c.add(_mid);
  }
  c.multiplyScalar(3 / pos.length);
  orient(out, start, c);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
/** Flip any triangle whose face normal points back toward `center` (convex pieces only). */
function orient(out: number[], start: number, center: THREE.Vector3) {
  for (let i = start; i < out.length; i += 9) {
    _a.set(out[i]!, out[i + 1]!, out[i + 2]!);
    _b.set(out[i + 3]!, out[i + 4]!, out[i + 5]!);
    _c.set(out[i + 6]!, out[i + 7]!, out[i + 8]!);
    const n = _b.clone().sub(_a).cross(_c.clone().sub(_a));
    const f = _a.clone().add(_b).add(_c).multiplyScalar(1 / 3).sub(center);
    if (n.dot(f) < 0) {
      for (let k = 0; k < 3; k++) {
        const t = out[i + 3 + k]!;
        out[i + 3 + k] = out[i + 6 + k]!;
        out[i + 6 + k] = t;
      }
    }
  }
}

/** Tight low-poly scalp under the locks, cut at the hairline. Hidden gaps read as shadowed hair, not skin. */
function scalp(style: HairStyle, out: number[]) {
  const W = 16;
  const H = 10;
  const pt = (i: number, j: number) => {
    const a = (i / W) * 360 - 180;
    const e = 90 - (j / H) * 150;
    const p = scalpAt(a, e, new THREE.Vector3());
    const n = p.clone().sub(SKULL_C).normalize();
    return { p: p.addScaledVector(n, 0.014), ok: e >= hairline(a, style) - 2 };
  };
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      const tri = (A: (typeof q)[0], B: (typeof q)[0], C: (typeof q)[0]) => {
        if (!A.ok || !B.ok || !C.ok) return;
        out.push(A.p.x, A.p.y, A.p.z, B.p.x, B.p.y, B.p.z, C.p.x, C.p.y, C.p.z);
      };
      tri(q[0]!, q[2]!, q[1]!);
      tri(q[0]!, q[3]!, q[2]!);
    }
  }
}

function locksFor(style: HairStyle, under = false): Lock[] {
  const r = rng(style.length * 31 + style.charCodeAt(0) + (under ? 7 : 0));
  const j = (n: number) => (r() - 0.5) * 2 * n;
  const L: Lock[] = [];
  const long = style === "long" || style === "braid" || style === "pony";
  const messy = style === "messy";
  const shades: HairShade[] = ["base", "mid", "lit", "base", "mid"];
  // Crown: a loose whorl of broad locks (skipped under a hat or kerchief).
  for (let k = 0; k < (under ? 0 : 7); k++) {
    const a = k * (360 / 7) + 20 + j(8);
    // Center part: no crown lock lies across the front of the parting.
    if (style === "center" && (((a % 360) + 360) % 360 < 34 || ((a % 360) + 360) % 360 > 326)) continue;
    L.push({ a, e: 84, a2: a + 28, e2: 54 + j(4), w: 0.17, t: 0.075, shade: shades[k % 5]!, kick: messy ? 0.03 : 0.012 });
  }
  // Mid tier: sides and back, flowing down to just past the hairline.
  for (let k = 0; k < 17; k++) {
    const a = (under ? 72 : 50) + k * ((under ? 216 : 260) / 16) + j(5);
    // Layered: every other lock stops a little higher, so the tiers read as separate pointed clumps.
    const end = hairline(a, style) - (long ? 4 : 7) + (k % 2 ? 9 : 0);
    const back = a < 180 ? 1 : -1;
    L.push({ a, e: (under ? 38 : 62) + j(3), a2: a + back * (10 + j(6)), e2: end + j(3), w: 0.14, t: 0.07, shade: k % 3 === 0 ? "mid" : k % 3 === 1 ? "base" : "dark", kick: messy ? 0.045 : 0.022 });
  }
  // Nape tier: short locks at the back so the back of the head is fully covered.
  for (let k = 0; k < 6; k++) {
    const a = 108 + k * (144 / 5) + j(4);
    L.push({ a, e: 24 + j(3), a2: a + j(8), e2: hairline(a, style) - 5, w: 0.16, t: 0.06, shade: k % 2 ? "dark" : "mid", kick: messy ? 0.04 : 0.018, taper: 0.4 });
  }
  // Sideburns in front of the ears.
  for (const sd of under ? [] : [-1, 1]) {
    L.push({ a: sd * 66, e: 40, a2: sd * 74, e2: 8, w: 0.075, t: 0.05, shade: "dark", taper: 0.45, kick: 0.004 });
  }
  // Run 147d: the hero's center part as Payton drew it, /V\ from the front (run147/hair-v-sketch2.png). The hair
  // rises to a peak either side of the parting; between the peaks the top dips in a V down to the part (hair, not
  // scalp, all the way); from each peak it slopes down and a little outward past the temples toward the ears. A
  // short band covers the top of the forehead; nothing hangs into the middle. Every lock here is tip-at-the-peak,
  // so the peaks come to clean points and the wide roots sit on the hairline / sides.
  if (style === "center" && !under) {
    const off = (a: number, e: number, d: number): [number, number, number] => {
      const p = scalpAt(a, e, new THREE.Vector3());
      const n = p.clone().sub(SKULL_C).normalize();
      p.addScaledVector(n, d);
      return [p.x, p.y, p.z];
    };
    const lock = (root: [number, number, number], tip: [number, number, number], w: number, t: number, shade: HairShade, taper = 0.14) =>
      L.push({ a: 0, e: 0, root, tip, w, t, shade, taper: Math.max(taper, 0.45) }); // Run 147e: blunt tips = soft rounded tufts
    for (const sd of [-1, 1]) {
      const pk = (dx: number, dy: number, dz: number): [number, number, number] => [sd * (0.19 + dx), 1.195 + dy * 0.6, -0.05 + dz];
      // Fill along the parting and over the top: low at the part (the V dip), rising to the peak.
      ([[2, 88, 0.03, 0.01, 0.07], [2, 74, 0.0, 0.0, 0.0], [3, 60, -0.01, -0.02, -0.05], [22, 84, 0.025, -0.01, 0.06], [40, 80, 0.035, -0.03, 0.09]] as const).forEach(([a, e, dx, dy, dz], i) =>
        lock(off(sd * a, e, 0.012), pk(dx, dy, dz), 0.15, 0.07, i % 2 ? "mid" : "base", 0.12),
      );
      // Front face: wide roots on the forehead band, tips to the peak; the innermost one is the V's inner arm.
      ([[3, 47, "lit", 0.0], [13, 46, "base", 0.01], [24, 44, "lit", 0.02], [35, 41, "mid", 0.025]] as const).forEach(([a, e, sh, dx], i) =>
        lock(off(sd * a, e, 0.02), pk(dx - 0.01, -0.01 * i, -0.012), 0.15, 0.075, sh),
      );
      // Outer slopes "/" and "\": wide roots low beside the temples, flaring a little past the head, up to the peak.
      ([[0.265, 0.8, -0.12, "lit"], [0.305, 0.76, -0.07, "base"], [0.325, 0.76, 0.0, "mid"], [0.3, 0.8, 0.08, "dark"]] as const).forEach(([x, y, z, sh], i) =>
        lock([sd * x, y, z], pk(0.01 + i * 0.006, -0.012 * i, 0.02 * i), 0.15, 0.08, sh, 0.12),
      );
      // Back of the peak, so it has mass seen from the side and behind.
      ([[70, 60], [100, 66], [130, 70]] as const).forEach(([a, e], i) => lock(off(sd * a, e, 0.012), pk(0.015, -0.03 - i * 0.02, 0.08 + i * 0.04), 0.15, 0.07, i % 2 ? "dark" : "mid", 0.12));
    }
  }
  // Fringe: chunky locks swept to one side, ending above the brows.
  const sweep = style === "parted" ? -1 : 1;
  const fringe = style === "parted" ? [-34, -16, 4, 22, 40] : [-38, -18, 2, 22, 40];
  // Run 32 layered bangs: a back tier of longer locks first, then the front tier (below) on top, offset.
  if (!under && style !== "center") fringe.slice(0, 4).forEach((a0, i) => {
    const a = a0 + 9;
    L.push({ a: a - sweep * 4, e: 84, a2: a + sweep * 12, e2: Math.max(35, hairline(a, style)) - 1, w: 0.1, t: 0.06, shade: i % 2 ? "mid" : "dark", kick: 0.03 });
  });
  if (!under && style !== "center") fringe.forEach((a, i) => {
    const end = Math.max(37, hairline(a + sweep * 16, style)) - (Math.abs(a) < 30 ? 2 : 0);
    L.push({
      a: a - sweep * 6,
      e: 78 + j(3),
      a2: a + sweep * (16 + j(4)),
      e2: end,
      w: 0.13 - Math.abs(a) * 0.0006,
      t: 0.075,
      shade: i % 2 ? "lit" : "base",
      kick: messy ? 0.05 : 0.026,
    });
  });
  // A cowlick at the crown so the silhouette is never a smooth dome.
  if (!under) L.push({ a: 170, e: 80, a2: 182, e2: 66, w: 0.1, t: 0.06, shade: "lit", kick: 0.09, taper: 0.18 });
  // Run 32c: lifted, pointed locks over the back of the head so it is not a dense dome from behind.
  if (!under && !long) for (let k = 0; k < 6; k++) {
    const a = 135 + k * 18 + j(4);
    L.push({ a, e: 52 + j(4), a2: a + j(6), e2: 22 + (k % 2) * 8, w: 0.1, t: 0.06, shade: k % 2 ? "lit" : "base", kick: 0.075 + (k % 3) * 0.015, taper: 0.06 });
  }
  if (messy) L.push({ a: 120, e: 72, a2: 132, e2: 52, w: 0.09, t: 0.06, shade: "base", kick: 0.08, taper: 0.18 });

  if (long) {
    // Side curtains hang beside the cheeks, outside the face.
    for (const sd of [-1, 1]) {
      for (const [a, len, w] of [[74, 0.36, 0.11], [88, 0.44, 0.13], [104, 0.4, 0.13]] as const) {
        const root = scalpAt(sd * a, 14, new THREE.Vector3());
        const n = root.clone().sub(SKULL_C).normalize();
        root.addScaledVector(n, 0.03);
        L.push({ a: sd * a, e: 14, tip: [root.x * 1.1, root.y - len, root.z + 0.03], w, t: 0.075, shade: a === 88 ? "lit" : a === 74 ? "base" : "mid", taper: 0.3 });
      }
    }
  }
  if (style === "long" || style === "braid") {
    // Back drape: wide panels down to the shoulder blades.
    for (let k = 0; k < 5; k++) {
      const a = 132 + k * 24;
      const root = scalpAt(a, 2, new THREE.Vector3());
      const drop = style === "braid" ? 0.18 : 0.44;
      L.push({ a, e: 4, tip: [root.x * 0.9, root.y - drop, root.z + 0.05], w: 0.17, t: 0.08, shade: k % 2 ? "mid" : "base", taper: 0.5 });
    }
  }
  if (style === "pony") {
    for (let k = 0; k < 3; k++) {
      const a = 168 + k * 12;
      const root = scalpAt(a, 34, new THREE.Vector3());
      L.push({ a, e: 34, tip: [root.x * 0.4 + 0.04, root.y - 0.42, root.z + 0.16], w: 0.11, t: 0.09, shade: k === 1 ? "lit" : "base", taper: 0.35 });
    }
  }
  // Side part: still swept to one side, a touch flatter than the wild styles but spiky now (Run 32).
  // (Center part keeps its full volume: Link's hair is short but not slicked flat.)
  if (style === "parted") for (const q of L) {
    q.kick = (q.kick ?? 0) * 0.8;
    q.t *= 0.88;
  }
  // Run 32 anime locks: narrower, sharply pointed clumps with a little lift, so the scalp shade between them
  // separates each lock (all styles). Hanging hair (tip) keeps its width, only the point sharpens.
  for (const q of L) {
    if (q.root) continue; // the hero's arch segments keep their own widths/tapers so the chain stays joined
    q.taper = Math.min(q.taper ?? 0.28, q.tip ? 0.16 : 0.08);
    if (!q.tip) {
      q.w *= 0.74;
      q.kick = (q.kick ?? 0) + 0.018;
    }
  }
  return L;
}

export type HairGeos = Record<HairShade | "scalp", THREE.BufferGeometry>;
const cache = new Map<string, HairGeos>();

export function hairGeos(style: HairStyle, under = false): HairGeos {
  const key = `${style}${under ? "/u" : ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const buckets: Record<HairShade | "scalp", number[]> = { dark: [], mid: [], base: [], lit: [], scalp: [] };
  for (const L of locksFor(style, under)) placeLock(L, buckets[L.shade]);
  scalp(style, buckets.scalp);
  orient(buckets.scalp, 0, SKULL_C);
  const out = {} as HairGeos;
  for (const k of Object.keys(buckets) as (keyof HairGeos)[]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(buckets[k], 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    out[k] = g;
  }
  cache.set(key, out);
  return out;
}

export type CapKind = "kerchief" | "cap" | "beret" | "helm" | "hood";
const capCache = new Map<CapKind, THREE.BufferGeometry>();

/**
 * Faceted head covering that fits the skull: a shell over everything above a cut line (front → back elevation),
 * lifted clear of the skull and the hair under it. Few segments on purpose so the facets read.
 */
export function capGeo(kind: CapKind) {
  const hit = capCache.get(kind);
  if (hit) return hit;
  const spec = {
    kerchief: { front: 44, back: -6, lift: 0.05, puff: 0.02, W: 12, H: 6 },
    cap: { front: 50, back: 14, lift: 0.045, puff: 0.03, W: 10, H: 5 },
    beret: { front: 58, back: 34, lift: 0.05, puff: 0.07, W: 10, H: 4 },
    helm: { front: 40, back: -4, lift: 0.06, puff: 0.01, W: 10, H: 5 },
    hood: { front: 36, back: -30, lift: 0.06, puff: 0.02, W: 12, H: 7 },
  }[kind];
  const cut = (aDeg: number) => {
    const u = Math.abs(((((aDeg + 180) % 360) + 360) % 360) - 180) / 180;
    return spec.front + (spec.back - spec.front) * (0.5 - 0.5 * Math.cos(u * Math.PI));
  };
  const pos: number[] = [];
  const pt = (i: number, j: number) => {
    const a = (i / spec.W) * 360 - 180;
    const c = cut(a);
    // Rows run from the crown down to this azimuth's cut line, so the hem is a clean edge.
    const e = 90 - (j / spec.H) * (90 - c);
    const p = scalpAt(a, e, new THREE.Vector3());
    const n = p.clone().sub(SKULL_C).normalize();
    const top = Math.max(0, Math.sin(e * D));
    return p.addScaledVector(n, spec.lift + spec.puff * top);
  };
  for (let j = 0; j < spec.H; j++) {
    for (let i = 0; i < spec.W; i++) {
      const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      pos.push(...q[0]!.toArray(), ...q[2]!.toArray(), ...q[1]!.toArray(), ...q[0]!.toArray(), ...q[3]!.toArray(), ...q[2]!.toArray());
    }
  }
  // Hem band: a short skirt turned slightly outward, so the edge has thickness instead of a paper rim.
  for (let i = 0; i < spec.W; i++) {
    const a0 = pt(i, spec.H);
    const a1 = pt(i + 1, spec.H);
    const down = (p: THREE.Vector3) => {
      const n = p.clone().sub(SKULL_C).setY(0).normalize();
      return p.clone().add(new THREE.Vector3(0, -0.035, 0)).addScaledVector(n, 0.012);
    };
    const b0 = down(a0);
    const b1 = down(a1);
    pos.push(...a0.toArray(), ...b1.toArray(), ...a1.toArray(), ...a0.toArray(), ...b0.toArray(), ...b1.toArray());
  }
  orient(pos, 0, SKULL_C);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  capCache.set(kind, g);
  return g;
}

/** QA: hair vertices that intrude on the face (between the brows and the chin, in front of the cheeks). */
export function faceIntrusions(style: HairStyle) {
  const g = hairGeos(style);
  const bad: number[][] = [];
  for (const k of ["dark", "mid", "base", "lit", "scalp"] as const) {
    const p = g[k].getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (z < -0.12 && Math.abs(x) < 0.19 && y < 0.965 && y > 0.55) bad.push([x, y, z]);
    }
  }
  return bad;
}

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
      : style === "center"
        ? [[0, 70], [8, 58], [18, 40], [35, 33], [62, 26], [80, 40], [100, 38], [124, -4], [150, -20], [180, -26]] // Run 147z19: scalp clears the hero's part V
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

/** Run 147k: the hero's smooth faceted cap of hair (ref mannequin): one low-poly shell over the crown and back,
 *  cut above the bangs at the front, over the ears at the sides and just above the nape points at the back. */
function heroShell(out: number[], rim?: number[]) {
  const W = 10; // Run 147z6: bigger facets like the ref dome (was 14 x 8)
  const H = 5;
  const cut: [number, number][] = [[0, 72], [20, 60], [40, 54], /* Run 147z19: shell clears the part V */ [70, 34], [100, 6], [140, -4], [180, -8]]; // Run 147z6: back edge raised to a ledge over the nape locks
  const cutE = (a: number) => {
    const x = Math.abs(((((a + 180) % 360) + 360) % 360) - 180);
    for (let i = 0; i < cut.length - 1; i++) {
      const [a0, e0] = cut[i]!;
      const [a1, e1] = cut[i + 1]!;
      if (x <= a1) return e0 + ((e1 - e0) * (x - a0)) / (a1 - a0);
    }
    return 4;
  };
  const pt = (i: number, j: number) => {
    const a = (i / W) * 360 - 180;
    const lo = cutE(a);
    const e = 90 - (j / H) * (90 - lo);
    const p = scalpAt(a, e, new THREE.Vector3());
    const n = p.clone().sub(SKULL_C).normalize();
    // Run 147n: real volume like the ref - the hair stands well off the skull, most at the back.
    const back = (1 - Math.cos((a * Math.PI) / 180)) / 2;
    // Run 147z19: around the ear root the shell hugs the skull, so the ear sits in front of the hair (ref side view).
    const aa = Math.abs(a);
    const earK = Math.max(0, 1 - Math.abs(aa - 95) / 25) * Math.min(1, Math.max(0, (40 - e) / 20));
    return p.addScaledVector(n, (0.078 + 0.01 * back - (j / H) * 0.016) /* Run 147z31: no rim flare. Run 147z29: less flare */ * (1 - 0.75 * earK)); // Run 147z23: less boxy from behind (ref rounder). Run 147z18: softer rim (0.06 flared like a mushroom from behind). Run 147z6: dome bulges out at its back rim (overhang)
  };
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const A = pt(i, j), B = pt(i + 1, j), C = pt(i + 1, j + 1), D2 = pt(i, j + 1);
      // Run 147z7: the bottom row at the back (the ledge's rolled-under rim) in the shadow tone so the ledge reads.
      const a0 = (i / W) * 360 - 180;
      const dst = rim && j === H - 1 && Math.abs(a0 + 18) > 90 ? rim : out;
      dst.push(A.x, A.y, A.z, C.x, C.y, C.z, B.x, B.y, B.z, A.x, A.y, A.z, D2.x, D2.y, D2.z, C.x, C.y, C.z);
    }
  }
}

/** Run 147l: one bang section of the ref mannequin as a single solid faceted shape: from the part it covers the
 *  front of the head, its inner edge draws the forehead arch and it ends in one long point beside the eye. */
function heroBang(sd: number, out: number[]) {
  const P = (a: number, e: number, d: number) => {
    const p = scalpAt(sd * a, e, new THREE.Vector3());
    return p.addScaledVector(p.clone().sub(SKULL_C).normalize(), d);
  };
  // Outline (azimuth, elevation) clockwise from the top of the part; the tip is a free point.
  const ring: [number, number][] = [[1, 90], [2, 78], [4, 64], [9, 52], [17, 42], [28, 36], [42, 34], [-1, -1], [74, 44], [86, 58], [70, 70], [38, 84], [14, 90]];
  // Run 147o: the wing flares out wide past the cheek (ref front view: upside-down V notch, big swept wings).
  const tip = new THREE.Vector3(sd * 0.38, 0.86, -0.1); // Run 147q: short wing sweeping outward
  const front = ring.map(([a, e]) => (a < 0 ? tip.clone() : P(a, e, e >= 80 ? 0.085 : 0.1 + 0.05 * Math.min(1, a / 70))));
  const back = ring.map(([a, e]) => (a < 0 ? tip.clone() : P(a, e, 0.005))); // Run 147p: thick solid bang (back face sits on the skull)
  const c = P(34, 58, 0.16);
  const n0 = out.length;
  const tri = (A: THREE.Vector3, B: THREE.Vector3, C: THREE.Vector3) => out.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    tri(c, front[i]!, front[j]!);
    tri(front[i]!, back[i]!, back[j]!);
    tri(front[i]!, back[j]!, front[j]!);
  }
  orient(out, n0, SKULL_C);
}

/** Run 147r: one closed faceted chunk of hair (built like heroBang): outline points (azimuth, elevation) on the scalp,
 *  free points given as [x, y, z] vectors (spike tips), an outer face lifted d off the skull plus a raised centre. */
function heroChunk(ring: ([number, number] | THREE.Vector3)[], d: number, lift: number, out: number[], dIn = 0.01) {
  const P = (a: number, e: number, k: number) => {
    const p = scalpAt(a, e, new THREE.Vector3());
    return p.addScaledVector(p.clone().sub(SKULL_C).normalize(), k);
  };
  const front = ring.map((r) => (r instanceof THREE.Vector3 ? r.clone() : P(r[0], r[1], d)));
  const back = ring.map((r) => (r instanceof THREE.Vector3 ? r.clone() : P(r[0], r[1], dIn)));
  const avg = front.reduce((m, p) => m.add(p), new THREE.Vector3()).multiplyScalar(1 / front.length);
  const c = avg.clone().addScaledVector(avg.clone().sub(SKULL_C).normalize(), lift);
  const cb = back.reduce((m, p) => m.add(p), new THREE.Vector3()).multiplyScalar(1 / back.length);
  const n0 = out.length;
  const tri = (A: THREE.Vector3, B: THREE.Vector3, C: THREE.Vector3) => out.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    tri(c, front[i]!, front[j]!);
    tri(front[i]!, back[i]!, back[j]!);
    tri(front[i]!, back[j]!, front[j]!);
    tri(cb, back[j]!, back[i]!);
  }
  orient(out, n0, SKULL_C);
}

/** Run 147s: bangs as pointed chunks per side from the centre part (sharp upside-down V), the outer one a wing
 *  sweeping down beside the eye; plus the top as two faceted halves split by the part. */
function heroBangs(base: number[], lit: number[], mid: number[]) {
  const V = (a: number, e: number, k: number) => {
    const p = scalpAt(a, e, new THREE.Vector3());
    return p.addScaledVector(p.clone().sub(SKULL_C).normalize(), k);
  };
  for (const sd of [-1, 1]) {
    const A = (a: number, e: number): [number, number] => [sd * a, e];
    const own = sd < 0 ? lit : base;
    // Run 147u: fewer, bigger chunks - one broad bang per side beside the V, then the wing.
    // Run 147z2 (ref face close-up): heavier bangs - the centre V is narrower (skin only down to ~e40 at the part), a
    // middle point at the brows, and a thicker chunk.
    // Run 147z19 (ref front): a deep, high centre-part V - skin shows up to e60 at the part, widening to the brows.
    heroChunk([V(sd * 2, 88, 0.06), V(sd * 1.5, 60, 0.05) /* Run 148 FOREHEAD (ref face close-up): the part V stops mid-forehead, bangs cover the rest down to just above the brows */, V(sd * 4, 44, 0.06), V(sd * 9, 26, 0.1), V(sd * 17, 23, 0.1) /* Run 147z34: tips further in but ending above the brows, standing out from the face. Run 147z33: bangs reach further in over the forehead (ref) */, V(sd * 36, 14, 0.085), A(48, 32), V(sd * 30, 82, 0.128)], 0.12, 0.03, sd < 0 ? mid : own);
    heroChunk([A(42, 84), A(46, 36), new THREE.Vector3(sd * 0.32, 0.79, -0.15), A(74, 44), A(86, 58), A(70, 72)], 0.1, 0.035, own);
    // Top half: from the part over the crown to the back.
    // Run 147z20 (ref front): the top dips into an M at the part - low at the part, a raised peak each side.
    heroChunk([V(sd * 1, 90, 0.075), V(sd * 2, 78, 0.05), V(sd * 26, 80, 0.118), A(80, 70), A(130, 70), A(178, 74), A(179, 92)], 0.105, 0.0, own);
  }
}

/** Run 147r: the hero's back and side chunks (ref mannequin back/side views). */
function heroChunks(base: number[], mid: number[], dark?: number[]) {
  const V = (a: number, e: number, k: number) => {
    const p = scalpAt(a, e, new THREE.Vector3());
    return p.addScaledVector(p.clone().sub(SKULL_C).normalize(), k);
  };
  // Run 147z6 (ref back view): under the dome's ledge, a row of seven separate pointed locks in two layers (alternate
  // ones sit further out and end lower) so the back reads as faceted chunks with depth, not one sheet.
  const nape: [number, number, number][] = [[180, -92, 0.17], [154, -80, 0.14], [206, -80, 0.14], [167, -76, 0.155], [193, -76, 0.155] /* Run 147z29: fill the centre nape gap */, [129, -86, 0.11], [231, -86, 0.11], [116, -62, 0.05], [244, -62, 0.05]] /* Run 147z24: longer, spikier tips (ref) */ /* Run 147z22 */ /* Run 147z20: side locks flatter so the ear stays clear in side view */ /* Run 147z8: outer pair tucked in toward the ears */;
  nape.forEach(([a, tipE, d], k) => {
    const w = 19;
    heroChunk([[a - w, 8], [a + w, 8], [a + w * 0.4, -24], V(a, tipE, 0.06), [a - w * 0.4, -24]] /* Run 147z24: narrower toward the tip */, d, 0.035 /* Run 147z31: less outward lift, no flare */, k % 2 === 0 ? base : dark ?? mid); // inner layer in the shadow tone
  });
  // Side locks in front of the ear down to the jaw (ref front view), narrow so the ear still shows.
  for (const sd of [-1, 1]) heroChunk([[sd * 60, 54], [sd * 74, 52], [sd * 74, 22], new THREE.Vector3(sd * 0.28, 0.56, -0.12), [sd * 62, 26]], 0.07, 0.02, mid);
  // Run 147z14 (ref face close-up): finer cheek-framing strands - two thin pointed locks per side layered over the side lock.
  for (const sd of [-1, 1]) {
    heroChunk([[sd * 56, 50], [sd * 64, 50], [sd * 64, 28], new THREE.Vector3(sd * 0.255, 0.46, -0.16), [sd * 57, 26]], 0.085 /* Run 147z21: longer, runs down beside the face (ref) */, 0.02, base);
    heroChunk([[sd * 60, 48], [sd * 67, 46], [sd * 67, 20], new THREE.Vector3(sd * 0.27, 0.5, -0.14), [sd * 61, 22]], 0.07 /* Run 147z21: off the lower ear */, 0.02, base); // Run 147z18: moved forward off the ear (the ear poked through it)
  }
  // Solid locks behind the ears, down to the neck; the ear stays clear.
  for (const sd of [-1, 1]) heroChunk([[sd * 114, 50], [sd * 134, 46], [sd * 134, -6], V(sd * 124, -40, 0.01), [sd * 116, 0]], 0.04, 0.005 /* Run 147z22: narrower, closer */, base) /* Run 147z21: slimmer side panel */; // Run 147z8: tucked closer to the head
}

/** Run 147u: lab switch (charlab ?nocap=1) to view the hero's hair without the cap for the six-view hair ref. */
/** Run 147z40 (Payton): the hero goes bare-headed everywhere by default; charlab ?cap=1 still shows the cap. */
export const heroLab = { noCap: true };

export function heroCapGeo() {
  // Run 147v: a faceted dome lofted from a low brim (over the bang roots, like the ref) up to the crown,
  // flowing into a long soft tail: rings along a drooping curve, tapering to a point behind the shoulders.
  const out: number[] = [];
  const n = 16;
  const tri = (A: THREE.Vector3, B: THREE.Vector3, C: THREE.Vector3) => out.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
  const shell = (eF: number, eB: number, d: number, dB = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 360 - 180;
      const back = (1 - Math.cos((a * Math.PI) / 180)) / 2;
      const p = scalpAt(a, eF + (eB - eF) * back ** 2.5, new THREE.Vector3()); // Run 147z8: edge stays above the ears, drops only at the back
      // Run 147x: pulled in at the sides so the brim does not flare over the ears.
      const side = Math.sin((a * Math.PI) / 180) ** 2;
      return p.addScaledVector(p.clone().sub(SKULL_C).normalize(), d + dB * back - 0.03 * side);
    });
  const rings: THREE.Vector3[][] = [shell(38, -30, 0.105, 0.15), shell(58, 14, 0.135, 0.12), shell(74, 52, 0.135, 0.05)] /* Run 147z8 (ref back/side): the cap covers the whole back of the head down to the nape */ // Run 147w: brim hugs the forehead, lower dome;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.12, 0.2),
    new THREE.Vector3(0.01, 1.0, 0.42),
    new THREE.Vector3(0.02, 0.86, 0.54),
    new THREE.Vector3(0.03, 0.7, 0.57),
    new THREE.Vector3(0.04, 0.5, 0.52),
    new THREE.Vector3(0.05, 0.32, 0.44), // Run 147z10: long tail down to the shoulder blades (ref side/back views)
  ]); // Run 147y (ref sheet back/side views): a long sock down the middle of the back of the head, ending above the spike tips
  const T = 10;
  const k = 8;
  for (let s = 0; s <= T; s++) {
    const t = s / T;
    const c = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const u = new THREE.Vector3(1, 0, 0).sub(tan.clone().multiplyScalar(tan.x)).normalize();
    const v = tan.clone().cross(u).normalize();
    const r = s === T ? 0.004 : 0.24 * Math.pow(1 - t, 1.2) + 0.01; // Run 147z8: fuller sock (ref) // Run 147x: tapers sooner
    rings.push(Array.from({ length: k }, (_, i) => {
      const q = (i / k) * Math.PI * 2;
      return c.clone().addScaledVector(u, Math.cos(q) * r).addScaledVector(v, Math.sin(q) * r);
    }));
  }
  for (let s = 0; s < rings.length - 1; s++) {
    const A = rings[s]!, B = rings[s + 1]!;
    const m = Math.max(A.length, B.length);
    for (let i = 0; i < m; i++) {
      const a0 = A[Math.floor((i * A.length) / m)]!, a1 = A[Math.floor((((i + 1) % m) * A.length) / m)]!;
      const b0 = B[Math.floor((i * B.length) / m)]!, b1 = B[Math.floor((((i + 1) % m) * B.length) / m)]!;
      tri(a0, b0, b1);
      tri(a0, b1, a1);
    }
  }
  // Run 147y: close the crown. The top dome ring was open (the tail's first ring stands upright), so from above the
  // hair showed through a hole in the cap. A slightly domed fan over the last dome ring seals it.
  {
    const top = rings[2]!;
    const mid = top.reduce((acc, q) => acc.add(q), new THREE.Vector3()).multiplyScalar(1 / top.length);
    mid.y += 0.03;
    for (let i = 0; i < top.length; i++) tri(mid, top[(i + 1) % top.length]!, top[i]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/** Run 147l: the dark center seam of the part over the top of the hero's cap (ref mannequin, top view). */
function heroSeam(out: number[]) {
  const pts = [[0, 62], [0, 76], [0, 90], [180, 76], [180, 56], [180, 34]].map(([a, e]) => {
    const p = scalpAt(a!, e!, new THREE.Vector3());
    return p.addScaledVector(p.clone().sub(SKULL_C).normalize(), 0.081 + (a === 180 ? 0.02 : 0));
  });
  const n0 = out.length;
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]!, B = pts[i + 1]!;
    const w = 0.012;
    out.push(A.x - w, A.y, A.z, B.x - w, B.y, B.z, B.x + w, B.y, B.z, A.x - w, A.y, A.z, B.x + w, B.y, B.z, A.x + w, A.y, A.z);
  }
  orient(out, n0, SKULL_C);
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
    if (style === "center") continue; // Run 147i: the hero's crown is a few big smooth pieces (center block)
    L.push({ a, e: 84, a2: a + 28, e2: 54 + j(4), w: 0.17, t: 0.075, shade: shades[k % 5]!, kick: messy ? 0.03 : 0.012 });
  }
  // Mid tier: sides and back, flowing down to just past the hairline.
  const own = style === "center" && !under; // Run 147j: the hero builds every lock itself (ref mannequin)
  for (let k = 0; k < (own ? 0 : 17); k++) {
    const a = (under ? 72 : 50) + k * ((under ? 216 : 260) / 16) + j(5);
    // Layered: every other lock stops a little higher, so the tiers read as separate pointed clumps.
    const end = hairline(a, style) - (long ? 4 : 7) + (k % 2 ? 9 : 0);
    const back = a < 180 ? 1 : -1;
    L.push({ a, e: (under ? 38 : 62) + j(3), a2: a + back * (10 + j(6)), e2: end + j(3), w: 0.14, t: 0.07, shade: k % 3 === 0 ? "mid" : k % 3 === 1 ? "base" : "dark", kick: messy ? 0.045 : 0.022 });
  }
  // Nape tier: short locks at the back so the back of the head is fully covered.
  for (let k = 0; k < (own ? 0 : 6); k++) {
    const a = 108 + k * (144 / 5) + j(4);
    L.push({ a, e: 24 + j(3), a2: a + j(8), e2: hairline(a, style) - 5, w: 0.16, t: 0.06, shade: k % 2 ? "dark" : "mid", kick: messy ? 0.04 : 0.018, taper: 0.4 });
  }
  // Sideburns in front of the ears.
  for (const sd of under || own ? [] : [-1, 1]) {
    L.push({ a: sd * 66, e: 40, a2: sd * 74, e2: 8, w: 0.075, t: 0.05, shade: "dark", taper: 0.45, kick: 0.004 });
  }
  // Run 147j: the hero's hair copied from Payton's six-view mannequin (run147/ref-link-hair6.png): a smooth faceted
  // crown that flows into two big pointed bang sections from a center part (the forehead shows as an arch between
  // them), long narrow side locks in front of the ears to the jaw, and a back ending in a row of downward-pointing
  // tapered locks at the nape. Big flat pieces, shadowed gaps between locks.
  if (style === "center" && !under) {
    const off = (a: number, e: number, d: number): [number, number, number] => {
      const p = scalpAt(a, e, new THREE.Vector3());
      const n = p.clone().sub(SKULL_C).normalize();
      p.addScaledVector(n, d);
      return [p.x, p.y, p.z];
    };
    const lock = (root: [number, number, number], tip: [number, number, number], w: number, t: number, shade: HairShade, taper: number) =>
      L.push({ a: 0, e: 0, root, tip, w, t, shade, taper });
    // Crown and back: big smooth panels radiating from the crown down to the nape line.
    // Run 147k: fewer, larger smooth panels that run right down to the nape row (no shingled bumps).
    for (const a of [] as number[])
      lock(off(a * 0.15, 90, 0.02), off(a, Math.abs(a) > 130 ? 10 : Math.abs(a) > 90 ? 22 : 46, 0.04), 0.4, 0.07, Math.abs(a) === 105 || a === 180 ? "mid" : "base", 0.9);
    // Run 147r: everything else is built as closed faceted shells (heroChunk in hairGeos) - no thin lock pieces.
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
  if (!under && style !== "center") L.push({ a: 170, e: 80, a2: 182, e2: 66, w: 0.1, t: 0.06, shade: "lit", kick: 0.09, taper: 0.18 });
  // Run 32c: lifted, pointed locks over the back of the head so it is not a dense dome from behind.
  if (!under && !long && style !== "center") for (let k = 0; k < 6; k++) { // Run 147m: not on the hero's smooth cap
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
  if (style === "center" && !under) {
    const n0 = buckets.base.length;
    const m0 = buckets.mid.length;
    heroShell(buckets.base, buckets.mid);
    orient(buckets.base, n0, SKULL_C);
    orient(buckets.mid, m0, SKULL_C);
    heroBangs(buckets.base, buckets.lit, buckets.mid);
    heroChunks(buckets.base, buckets.mid, buckets.dark);
    heroSeam(buckets.dark);
  }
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
      // Run 147s: the hero's head is scaled taller than its hair (HERO_HEAD_SCALE about the origin), so its bangs may
      // reach a little lower in hair space and still end on the brows, clear of the eyes.
      if (z < -0.12 && Math.abs(x) < 0.19 && y < (style === "center" ? 0.945 : 0.965) && y > 0.55) bad.push([x, y, z]);
    }
  }
  return bad;
}

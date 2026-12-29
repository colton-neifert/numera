import * as THREE from "three";
import { NEW_FACES } from "./peopleSwitch";
import { getQuality } from "../../quality";
import { softSkinMat } from "./softSkin";

/**
 * Run 292 PEOPLE_PASS2: sculpted villager parts that replace boxes and mittens.
 *  - handGeo: a relaxed hand (palm loft, four jointed fingers with rounded tips, an opposed thumb), palm turned
 *    toward the thigh, thumb forward. One merged, smooth geometry per side and tier.
 *  - drapeGeo / sleeveFolds: soft cloth folds on lathe clothes (vertical drape deepening to the hem, compression
 *    rings at the elbow and cuff).
 *  - thickPanelGeo: a cloth panel with real thickness and rolled edges (vests, aprons, bibs) instead of a
 *    zero-thickness open cylinder.
 *  - noseGeo: a sculpted human nose (bridge, rounded tip, two wings) in place of cones and gems.
 */

type B = { pos: number[]; idx: number[] };
function ring(b: B, pts: THREE.Vector3[]) {
  const o = b.pos.length / 3;
  for (const p of pts) b.pos.push(p.x, p.y, p.z);
  return o;
}
function bridge(b: B, r0: number, r1: number, n: number) {
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    b.idx.push(r0 + i, r0 + i1, r1 + i, r0 + i1, r1 + i1, r1 + i); // NUM-167: outward winding
  }
}
function cap(b: B, r: number, n: number, tip: THREE.Vector3, flip: boolean) {
  const t = b.pos.length / 3;
  b.pos.push(tip.x, tip.y, tip.z);
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    if (flip) b.idx.push(r + i1, r + i, t);
    else b.idx.push(r + i, r + i1, t);
  }
}

/** A tube along points with per-point radius (and optional flattening), rounded shut at the far end. */
function tube(b: B, pts: THREE.Vector3[], rad: number[], n: number, flat = 1, closeStart = true) {
  const rings: number[] = [];
  const up = new THREE.Vector3(0, 0, 1);
  const T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3();
  const frameAt = (k: number) => {
    const a = pts[Math.max(0, k - 1)]!, c = pts[Math.min(pts.length - 1, k + 1)]!;
    T.subVectors(c, a).normalize();
    N.crossVectors(up, T);
    if (N.lengthSq() < 1e-6) N.set(1, 0, 0);
    N.normalize();
    Bn.crossVectors(T, N).normalize();
  };
  const mk = (k: number, c: THREE.Vector3, r: number) => {
    frameAt(k);
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      out.push(c.clone().addScaledVector(N, Math.cos(th) * r).addScaledVector(Bn, Math.sin(th) * r * flat));
    }
    return out;
  };
  pts.forEach((p, k) => rings.push(ring(b, mk(k, p, rad[k]!))));
  for (let k = 0; k < rings.length - 1; k++) bridge(b, rings[k]!, rings[k + 1]!, n);
  // Rounded tip: two shrinking rings along the tangent, then a point.
  const last = pts.length - 1;
  frameAt(last);
  const tT = T.clone();
  const rEnd = rad[last]!;
  let prev = rings[last]!;
  for (const [f, s] of [[0.45, 0.88], [0.8, 0.55]] as const) {
    const c = pts[last]!.clone().addScaledVector(tT, rEnd * f);
    const r = ring(b, mk(last, c, rEnd * s));
    bridge(b, prev, r, n);
    prev = r;
  }
  cap(b, prev, n, pts[last]!.clone().addScaledVector(tT, rEnd * 1.0), false);
  if (closeStart) {
    frameAt(0);
    cap(b, rings[0]!, n, pts[0]!.clone().addScaledVector(T, -rad[0]! * 0.6), true);
  }
}

const handCache = new Map<string, THREE.BufferGeometry>();
/**
 * Relaxed hand in hand space (wrist at the origin, fingers down −Y). Built palm toward −Z with the thumb on +X
 * (a right hand, palm forward), then turned so the palm faces the body and the thumb points forward; the left hand
 * is the mirror.
 */
/** `real` (Run 293, ?faces=new or the CharLab hero proposal): knuckled fingers with slimmer shafts. Off = the live hand. */
/** `grip` (Run 293c, real hands only): a closed fist round a hilt or strap, thumb wrapped over the fingers. */
export function handGeo(side: 1 | -1, hi: boolean, real = hi && NEW_FACES, grip = false, mudra = false) {
  // Run 309 BIG_DADDY_POSE: `mudra` = the "inner peace" hand (index curled round to meet the thumb tip in a circle,
  // the other three fingers loose and a little curled). Real hands only.
  const mk = mudra && real && !grip ? 1 : 0;
  const key = `${side}${hi ? "h" : "l"}${real ? "r" : ""}${grip && real ? "g" : ""}${mk ? "m" : ""}`;
  const gk = grip && real ? 1 : 0;
  const hit = handCache.get(key);
  if (hit) return hit;
  const b: B = { pos: [], idx: [] };
  const nb_: B = { pos: [], idx: [] };
  const n = hi ? 10 : 7;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // Palm: a loft of rounded-rectangle sections from wrist to knuckles.
  const secs = hi ? 6 : 4;
  const pn = hi ? 16 : 12;
  const palmRings: number[] = [];
  // Section 0 is the wrist, reaching up into the sleeve / forearm end so the hand never floats free of the arm.
  for (let s = 0; s <= secs; s++) {
    const t = s / secs;
    const y = 0.045 - 0.119 * t;
    const wr = smooth(0, 0.45, t);
    const w = 0.021 + 0.005 * wr + 0.012 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5) * wr;
    const d = 0.0175 - 0.004 * wr - 0.002 * t;
    const zc = 0.003 - 0.004 * t * t;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pn; i++) {
      const th = (i / pn) * Math.PI * 2;
      const c = Math.cos(th), sn = Math.sin(th);
      const x = w * Math.sign(c) * Math.pow(Math.abs(c), 0.62);
      // Palm side (−Z) a touch fuller at the heel; back of the hand flatter.
      const z = zc + d * Math.sign(sn) * Math.pow(Math.abs(sn), sn < 0 ? 0.9 : 0.7) * (sn < 0 ? 1 + 0.25 * (1 - t) * Math.max(0, c * 0.6 + 0.4) : 0.85);
      pts.push(V(x, y, z));
    }
    palmRings.push(ring(b, pts));
  }
  for (let s = 0; s < secs; s++) bridge(b, palmRings[s]!, palmRings[s + 1]!, pn);
  cap(b, palmRings[0]!, pn, V(0, 0.05, 0.002), true);
  cap(b, palmRings[secs]!, pn, V(0, -0.078, -0.001), false);
  // Fingers: knuckle x, length, curl. Each bends toward the palm (−Z) a little more per joint.
  const fingers = [
    { x: 0.024, l: 0.058, r: 0.0082, curl: 0.32 },
    { x: 0.0085, l: 0.065, r: 0.0085, curl: 0.38 },
    { x: -0.0075, l: 0.061, r: 0.008, curl: 0.44 },
    { x: -0.0225, l: 0.048, r: 0.0072, curl: 0.52 },
  ];
  // Mudra curls: the index loops right round (tip back up under the knuckle), the rest stay soft.
  const MUDRA_CURL = [0.95, 0.42, 0.5, 0.6];
  // The index bends in a "C" (per-joint turn), so its tip comes back up in front of the knuckles to meet the thumb.
  const MUDRA_INDEX = [0.84, 1.0, 0.7];
  for (const [fi, f0] of fingers.entries()) {
    const f = gk ? { ...f0, curl: 0.66 + f0.curl * 0.25 } : mk ? { ...f0, curl: MUDRA_CURL[fi]! } : f0;
    const pts: THREE.Vector3[] = [];
    const rad: number[] = [];
    let p = V(f.x, -0.068, 0.0);
    let ang = 0.06;
    const seg = [0.45, 0.31, 0.24];
    pts.push(p.clone());
    rad.push(f.r * (real ? 1.14 : 1.05)); // Run 293: a knuckle at the base
    let lastD = V(0, -1, 0), lastLen = 0;
    seg.forEach((s, k) => {
      const prev = p.clone();
      ang += mk && fi === 0 ? MUDRA_INDEX[k]! : f.curl * (k + 1) * 0.55;
      const len = f.l * s;
      // Fingers fan a hair outward from the middle.
      p = p.clone().add(V(f.x * 0.06, -Math.cos(ang) * len, -Math.sin(ang) * len));
      // Run 293 (Payton: "make the hands look real"): a slimmer shaft mid-segment, a fuller joint at each knuckle.
      if (real) {
        pts.push(prev.clone().lerp(p, 0.5));
        rad.push(f.r * (1 - 0.13 * (k + 1)) * 0.93);
      }
      pts.push(p.clone());
      rad.push(f.r * (1 - 0.13 * (k + 1)) * (real && k < 2 ? 1.06 : 1));
      lastD = V(0, -Math.cos(ang), -Math.sin(ang));
      lastLen = len;
    });
    // Run 293c (smooth fingers): resampled along a spline with eased radii and rounder sections (real hands only).
    if (real) smoothTube(b, pts, rad, 0.9);
    else tube(b, pts, rad, n, 0.9, true);
    // Nail on the back of the fingertip (−d is along the finger, nb the back of the finger).
    const nb = V(0, -Math.sin(ang), Math.cos(ang));
    const rt = f.r * (1 - 0.13 * 3);
    const c = p.clone().addScaledVector(lastD, -lastLen * 0.32).addScaledVector(nb, rt * 0.78);
    tube(nb_, [c.clone().addScaledVector(lastD, -0.0048), c.clone().addScaledVector(lastD, 0.0042)], [rt * 0.62, rt * 0.58], 8, 0.22, true);
  }
  // Thumb: from the heel of the palm on +X, out, then forward and down.
  {
    const tp = gk
      ? [V(0.022, -0.016, -0.004), V(0.034, -0.034, -0.016), V(0.03, -0.052, -0.036), V(0.014, -0.062, -0.044)] // wrapped over the curled fingers
      : mk
        ? [V(0.022, -0.016, -0.004), V(0.036, -0.03, -0.02), V(0.034, -0.048, -0.038), V(0.028, -0.058, -0.05)] // tip pressed to the index tip
        : [V(0.022, -0.016, -0.004), V(0.036, -0.032, -0.012), V(0.04, -0.05, -0.022), V(0.034, -0.066, -0.03)];
    const tr = [0.012, 0.0102, 0.0092, 0.0082];
    // Run 293c: the thumb gets the same smooth spline as the fingers, with a soft swell at its middle joint.
    if (real) smoothTube(b, tp, [0.0124, 0.0106, 0.0096, 0.0084], 0.92);
    else tube(b, tp, tr, n, 0.92, true);
  }
  // Thumbnail on the outer face of the thumb tip.
  {
    const d = gk ? V(-0.016, -0.01, -0.008).normalize() : mk ? V(-0.006, -0.01, -0.012).normalize() : V(-0.006, -0.016, -0.008).normalize();
    const out = gk ? V(0.2, 0.1, -0.95).normalize() : mk ? V(0.85, 0.2, -0.45).normalize() : V(0.8, 0.1, -0.5).normalize();
    const c = (gk ? V(0.014, -0.062, -0.044) : mk ? V(0.028, -0.058, -0.05) : V(0.034, -0.066, -0.03)).addScaledVector(d, -0.004).addScaledVector(out, 0.0068);
    tube(nb_, [c.clone().addScaledVector(d, -0.005), c.clone().addScaledVector(d, 0.004)], [0.0055, 0.005], 8, 0.22, true);
  }
  nailCache.set(key, finishHand(nb_, side));
  const g = finishHand(b, side);
  handCache.set(key, g);
  return g;
}

/** Run 293c: a tube through `pts` resampled on a centripetal spline (4 rows per span) with smoothstep-eased radii. */
function smoothTube(b: B, pts: THREE.Vector3[], rad: number[], flat: number) {
  const cv = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const m = (pts.length - 1) * 4;
  const sp: THREE.Vector3[] = [];
  const sr: number[] = [];
  for (let j = 0; j <= m; j++) {
    const u = j / m;
    sp.push(cv.getPoint(u));
    const f = u * (pts.length - 1);
    const k0 = Math.min(pts.length - 2, Math.floor(f));
    const w = f - k0;
    const e = w * w * (3 - 2 * w);
    sr.push(rad[k0]! * (1 - e) + rad[k0 + 1]! * e);
  }
  tube(b, sp, sr, 14, flat, true);
}

const nailCache = new Map<string, THREE.BufferGeometry>();
/** Run 293: fingernails for a hand built by handGeo (same transform); draw with a lighter, pinker skin. */
export function handNailGeo(side: 1 | -1, hi: boolean, grip = false, mudra = false) {
  handGeo(side, hi, true, grip, mudra);
  return nailCache.get(`${side}${hi ? "h" : "l"}r${grip ? "g" : ""}${mudra && !grip ? "m" : ""}`)!;
}

function finishHand(b: B, side: 1 | -1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  g.setIndex(b.idx);
  // Palm toward the body, thumb forward (front is −Z).
  g.rotateY(Math.PI / 2);
  if (side === -1) {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i + 1);
      ix.setX(i + 1, ix.getX(i + 2));
      ix.setX(i + 2, a);
    }
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Villager hand (replaces the boxy mitten). Same wrist origin as HandFingers. */
export function SoftHand({ skin, side }: { skin: string; side: 1 | -1 }) {
  const hi = getQuality() === "high";
  return <mesh geometry={handGeo(side, hi)} material={softSkinMat(skin)} scale={1.14} castShadow dispose={null} />;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Soft drape on a lathe garment (axis Y): irregular vertical folds that deepen from `top` down to `bottom` and
 * lift the hem into gentle waves. `seed` varies the fold rhythm so neighbours don't match. In place; returns g.
 */
export function drapeGeo(g: THREE.BufferGeometry, top: number, bottom: number, depth: number, folds = 7, seed = 0) {
  const p = g.getAttribute("position");
  const span = top - bottom || 1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const t = smooth(0, 1, (top - y) / span);
    if (t <= 0) continue;
    const a = Math.atan2(x, z);
    const w = 0.62 * Math.sin(a * folds + seed) + 0.38 * Math.sin(a * (folds * 2 + 1) + seed * 2.3 + y * 6);
    const k = (r + depth * t * w) / r;
    p.setX(i, x * k);
    p.setZ(i, z * k);
    if (t > 0.85) p.setY(i, y + depth * 0.6 * (t - 0.85) * 6.6 * (0.5 + 0.5 * w));
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/** Compression folds on a sleeve that hangs from y = 0 to −len: soft rings near `at` (0..1 down the sleeve). */
export function sleeveFolds(g: THREE.BufferGeometry, len: number, at: number[], depth: number) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const u = -y / len;
    const a = Math.atan2(x, z);
    let d = 0;
    for (const c of at) {
      const q = (u - c) / 0.09;
      if (Math.abs(q) > 2.5) continue;
      // Diagonal ridges round the arm (a spiral fold), fading off the centre line.
      d += Math.exp(-q * q) * Math.sin((u - c) * 70 + a * 2) * (0.6 + 0.4 * Math.cos(a));
    }
    if (d === 0) continue;
    const k = (r + depth * d) / r;
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

const panelCache = new Map<string, THREE.BufferGeometry>();
/**
 * A cloth panel cut from a cone (rTop at +h/2, rBottom at −h/2) over the arc thetaStart..+arc, with real
 * thickness, rolled edges and soft vertical folds on the lower half. Closed, so it needs no DoubleSide.
 */
export function thickPanelGeo(rTop: number, rBottom: number, h: number, thetaStart: number, arc: number, thick = 0.012, foldDepth = 0.008) {
  const key = [rTop, rBottom, h, thetaStart, arc, thick, foldDepth].map((v) => v.toFixed(4)).join(",");
  const hit = panelCache.get(key);
  if (hit) return hit;
  const cols = Math.max(6, Math.round((arc / (Math.PI * 2)) * 40));
  const rows = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const full = arc > Math.PI * 1.98;
  // Outer and inner skins, plus the rim rolled round the edges (rows of a closed tube cross-section).
  const at = (u: number, v: number, off: number) => {
    const th = thetaStart + arc * u;
    const y = h / 2 - h * v;
    let r = rTop + (rBottom - rTop) * v;
    const fold = foldDepth * smooth(0.3, 1, v) * Math.sin(th * 9 + 0.6) * (0.7 + 0.3 * Math.sin(th * 4));
    r += fold + off;
    return [Math.sin(th) * r, y, Math.cos(th) * r];
  };
  // Cross-section of the cloth edge: outer skin, round over to inner skin.
  const prof: [number, number][] = [[0, 1], [0.5, 0.86], [0.86, 0.5], [1, 0], [0.86, -0.5], [0.5, -0.86], [0, -1]];
  const W = cols + 1;
  const skins: number[] = [];
  for (const [, o] of prof) {
    const base = pos.length / 3;
    skins.push(base);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const p = at(i / cols, j / rows, (o * thick) / 2);
        pos.push(p[0]!, p[1]!, p[2]!);
      }
    }
  }
  const quads = (s: number, flip: boolean) => {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = s + j * W + i, c = a + 1, d = a + W, e = d + 1;
        if (flip) idx.push(a, c, d, c, e, d);
        else idx.push(a, d, c, c, d, e);
      }
    }
  };
  quads(skins[0]!, false); // outer
  quads(skins[prof.length - 1]!, true); // inner
  // Edges: stitch the skins together along the four borders (top, bottom, and the two side cuts unless full).
  for (let k = 0; k < prof.length - 1; k++) {
    const s0 = skins[k]!, s1 = skins[k + 1]!;
    for (let i = 0; i < cols; i++) {
      const t0 = s0 + i, t1 = s1 + i; // top row
      idx.push(t0, t0 + 1, t1, t0 + 1, t1 + 1, t1);
      const b0 = s0 + rows * W + i, b1 = s1 + rows * W + i; // bottom row
      idx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
    }
    if (!full) {
      for (let j = 0; j < rows; j++) {
        const l0 = s0 + j * W, l1 = s1 + j * W;
        idx.push(l0, l1, l0 + W, l0 + W, l1, l1 + W);
        const r0 = s0 + j * W + cols, r1 = s1 + j * W + cols;
        idx.push(r0, r0 + W, r1, r0 + W, r1 + W, r1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  panelCache.set(key, g);
  return g;
}

let buttonG: THREE.LatheGeometry | null = null;
/** A small domed button (lathe), facing −Z. */
export function buttonGeo() {
  if (!buttonG) {
    buttonG = new THREE.LatheGeometry(
      [[0.001, 0.007], [0.008, 0.006], [0.014, 0.003], [0.016, 0], [0.012, -0.002], [0.001, -0.002]].reverse().map(([r, y]) => new THREE.Vector2(r, y)),
      12,
    );
    buttonG.rotateX(-Math.PI / 2);
    buttonG.computeVertexNormals();
  }
  return buttonG;
}

let strapG: THREE.ExtrudeGeometry | null = null;
/** A cloth strap with rounded edges (w 1 x h 1 unit before scale), centred. */
export function strapGeo() {
  if (!strapG) {
    const s = new THREE.Shape();
    const w = 0.5, h = 0.5, r = 0.2;
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h);
    s.quadraticCurveTo(w, -h, w, -h + r);
    s.lineTo(w, h - r);
    s.quadraticCurveTo(w, h, w - r, h);
    s.lineTo(-w + r, h);
    s.quadraticCurveTo(-w, h, -w, h - r);
    s.lineTo(-w, -h + r);
    s.quadraticCurveTo(-w, -h, -w + r, -h);
    strapG = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.12, bevelSegments: 2, curveSegments: 3 });
    strapG.translate(0, 0, -0.3);
    strapG.computeVertexNormals();
  }
  return strapG;
}

const noseCache = new Map<string, THREE.BufferGeometry>();
/**
 * Sculpted human nose in its own frame: the root (between the eyes) at the origin, running down −Y to the tip,
 * standing out toward −Z. Bridge width, length, tip size, projection, hook and wing flare vary per kind.
 */
export function noseGeo(kind: string, hi: boolean) {
  const key = `${kind}${hi ? 1 : 0}`;
  const hit = noseCache.get(key);
  if (hit) return hit;
  const P = {
    len: 0.066, bridge: 0.011, tip: 0.019, proj: 0.034, hook: 0, wing: 0.021, up: 0.004,
    ...(kind === "button" ? { len: 0.052, tip: 0.017, proj: 0.026, up: 0.008 } : {}),
    ...(kind === "wide" ? { bridge: 0.014, tip: 0.024, wing: 0.03, proj: 0.03 } : {}),
    ...(kind === "pointy" ? { tip: 0.015, proj: 0.042, wing: 0.018 } : {}),
    ...(kind === "line" ? { bridge: 0.009, tip: 0.015, proj: 0.036, wing: 0.017, len: 0.072 } : {}),
    ...(kind === "hook" ? { hook: 0.012, proj: 0.044, tip: 0.017, len: 0.074, up: -0.006 } : {}),
    ...(kind === "bulb" ? { tip: 0.032, wing: 0.032, proj: 0.044, bridge: 0.016, len: 0.07 } : {}),
  };
  const rows = hi ? 12 : 8;
  const cols = hi ? 14 : 10;
  const pos: number[] = [];
  const idx: number[] = [];
  // A half-tube (front half only, it sinks into the face behind) swept down the nose line.
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const y = -P.len * t;
    // Profile: projection grows to the tip, a small hump for hooked noses, rounds under the tip.
    const z = -(P.proj * Math.pow(t, 1.15) + P.hook * Math.sin(t * Math.PI) * 0.9) + (t > 0.86 ? (t - 0.86) * 0.12 : 0);
    const tipBulge = Math.exp(-((t - 0.88) ** 2) / 0.012);
    const wide = P.bridge + (P.tip - P.bridge) * tipBulge + P.wing * 0.55 * smooth(0.7, 1, t);
    for (let i = 0; i <= cols; i++) {
      const th = Math.PI * (i / cols); // 0..π across the front
      const c = Math.cos(th), s = Math.sin(th);
      const wingFlare = smooth(0.72, 0.98, t) * Math.pow(Math.abs(c), 1.5) * P.wing * 0.5;
      const x = c * (wide + wingFlare);
      const zz = z * (0.25 + 0.75 * Math.pow(s, 0.8)) - s * 0.006 * tipBulge;
      pos.push(x, y + (t > 0.9 ? P.up * (t - 0.9) * 10 * s : 0), zz);
    }
  }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // Underside: fold the last row back toward the face so the tip has a bottom.
  const base = pos.length / 3;
  const lastY = -P.len;
  for (let i = 0; i <= cols; i++) {
    const th = Math.PI * (i / cols);
    pos.push(Math.cos(th) * P.wing * 0.9, lastY + 0.01, 0.004);
  }
  for (let i = 0; i < cols; i++) {
    const a = rows * W + i, b = a + 1, c = base + i, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  noseCache.set(key, g);
  return g;
}

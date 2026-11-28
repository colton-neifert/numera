import * as THREE from "three";
import { useMemo } from "react";
import { useGame } from "../../store";
import { V, cloth, leather, mat, patch, plain, sm, sweep, lath, weaveTex } from "./heroProposal";

/**
 * Run 333 HERO_OUTFITS_NEW_RIG (Payton: "the different suits on this guy don't work"). The ten backpack outfits and the
 * two temple suits (Water, Heat) were built for the old hero rig, and the new hero (heroProposal.tsx) never mounted
 * them, so they did nothing. Here every outfit is rebuilt on his own proportions: a palette that re-dresses his
 * shirt, overalls, belt and boots in the outfit's colours, plus gear built straight from his measurements (torso
 * ellipses, arm and leg centre lines, head radii) and mounted in his joint groups, so it moves with every animation.
 * Geometry is lathed, swept, lofted or extruded (no balls, no boxes), merged to one mesh per material per joint.
 */

/* ------------------------------------------------------------------ palettes */
export type Pal = { shirt: string; overalls: string; leather: string; leatherLight: string; boot: string; bootLight: string; sole: string; tongue: string; lace: string };
export const DEFAULT_PAL: Pal = { shirt: "#e8dcc4", overalls: "#4a443c", leather: "#5a3a22", leatherLight: "#7a5232", boot: "#5a3a22", bootLight: "#7a5232", sole: "#3a2616", tongue: "#4a3018", lace: "#111111" };
const PAL: Record<string, Partial<Pal>> = {
  iron: { shirt: "#2f7390", overalls: "#1d2c48", leather: "#3a3e46", leatherLight: "#5a606a", boot: "#2c3038", bootLight: "#4a4f58", sole: "#16181c", lace: "#c9c2b0" },
  fire: { shirt: "#c24a24", overalls: "#6e2218", leather: "#231c18", leatherLight: "#4a3226", boot: "#231c18", bootLight: "#e0782a", sole: "#14100e", tongue: "#3a2a20", lace: "#e0782a" },
  jungle: { shirt: "#5a8a3a", overalls: "#6a5a34", leather: "#5a3a22", leatherLight: "#8a6a3a", boot: "#5e4326", bootLight: "#7a5a30", sole: "#2e2012" },
  skull: { shirt: "#3a2e48", overalls: "#17131e", leather: "#14101a", leatherLight: "#3a2a40", boot: "#14101a", bootLight: "#3a2a40", sole: "#0c0a10", tongue: "#241a2c", lace: "#d8d2bc" },
  heavy: { shirt: "#58606c", overalls: "#363c46", leather: "#3a2a20", leatherLight: "#5a4430", boot: "#3a2a20", bootLight: "#5a4430", sole: "#22180f" },
  cliff: { shirt: "#c2ae78", overalls: "#8c7448", leather: "#5a3a22", leatherLight: "#7a5232", boot: "#5a3a22", bootLight: "#8a6238", lace: "#d8d0b0" },
  snow: { shirt: "#e4eff8", overalls: "#46659a", leather: "#7a5434", leatherLight: "#a8845a", boot: "#6a4a30", bootLight: "#e8eef2", sole: "#2c241c", lace: "#e8eef2" },
  royal: { shirt: "#2c4ca4", overalls: "#1f2f6c", leather: "#4a3220", leatherLight: "#c9a24a", boot: "#3a2616", bootLight: "#c9a24a", sole: "#22160c", lace: "#e8c860" },
  sky: { shirt: "#f0f2f4", overalls: "#2a3e5c", leather: "#6a4326", leatherLight: "#8a6a4a", boot: "#e6dcc6", bootLight: "#c8b898", sole: "#6a4a30", lace: "#6a4326" },
  desert: { shirt: "#2f8a84", overalls: "#d8c39a", leather: "#6a4326", leatherLight: "#a8844a", boot: "#c89a6e", bootLight: "#a8744a", sole: "#5a3a22", lace: "#6a4326" },
  water: { shirt: "#2c8c90", overalls: "#1c6474", leather: "#143c48", leatherLight: "#9adcd0", boot: "#143c48", bootLight: "#9adcd0", sole: "#0c242c", lace: "#cfeee8" },
  heat: { shirt: "#b4342a", overalls: "#4a1812", leather: "#2a1a14", leatherLight: "#f09a48", boot: "#2a1a14", bootLight: "#f09a48", sole: "#14100e", lace: "#f09a48" },
};
/** Which outfit the hero shows: a temple suit wins over a backpack outfit. */
export function useKitId(): string {
  return useGame((s) => (s.wearSuit ? `suit-${s.wearSuit}` : s.heroOutfit || ""));
}
const kitKey = (id: string) => (id.startsWith("suit-") ? (id === "suit-water" ? "water" : "heat") : id);
export function usePal(): Pal {
  const id = useKitId();
  return useMemo(() => ({ ...DEFAULT_PAL, ...(PAL[kitKey(id)] ?? {}) }), [id]);
}

/* ------------------------------------------------------------------ materials */
const DS = THREE.DoubleSide;
const clothD = (c: string) => mat(`kcd${c}`, () => patch(new THREE.MeshLambertMaterial({ color: c, map: weaveTex(), side: DS }), "kit-cloth-d", null));
const leatherD = (c: string) => mat(`kld${c}`, () => patch(new THREE.MeshLambertMaterial({ color: c, side: DS }), "kit-leather-d", null));
const metal = (c: string, dbl = false) => mat(`kmt${c}${dbl}`, () => new THREE.MeshPhongMaterial({ color: c, shininess: 52, specular: "#9aa4b0", side: dbl ? DS : THREE.FrontSide }));
const glow = (c: string) => mat(`kgl${c}`, () => new THREE.MeshBasicMaterial({ color: c }));
type Part = { g: THREE.BufferGeometry; m: THREE.Material };
type Parts = Part[];
const P = (g: THREE.BufferGeometry, m: THREE.Material): Part => ({ g, m });

/* ------------------------------------------------------------------ geometry helpers */
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const mv = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
/** A tube around the straight part of a limb between fractions t0..t1 of a→b, radii r0..r1. */
function limb(a: THREE.Vector3, b: THREE.Vector3, t0: number, t1: number, r0: number, r1: number, o: { n?: number; flat?: number; segs?: number } = {}) {
  return sweep([lerpV(a, b, t0), lerpV(a, b, t1)], (t) => r0 + (r1 - r0) * t, { segs: o.segs ?? 8, n: o.n ?? 16, flat: o.flat ?? 1, capStart: true, capEnd: true, up: V(0, 0, 1) });
}
/** A short vertical ring (lathe) around a limb at height y, centred (cx,cz). */
function ring(cx: number, cz: number, y: number, r: number, h: number, bulge = 0.004, n = 18, sx = 1, sz = 1) {
  const g = lath([[r, y + h / 2], [r + bulge, y + h * 0.3], [r + bulge, y - h * 0.3], [r, y - h / 2]], n, { sx, sz });
  // lath makes a closed surface from the profile; the profile is a ring wall so open ends are never seen
  return mv(g, cx, 0, cz);
}
/** A flared collar / cuff lathe: top (rt, yt) to bottom (rb, yb) with a rolled edge. */
function flare(cx: number, cz: number, yt: number, yb: number, rt: number, rb: number, n = 20, sx = 1, sz = 1) {
  const g = lath([[rt + 0.004, yt], [rt + 0.007, yt - 0.004], [rt + (rb - rt) * 0.4 + 0.004, yt + (yb - yt) * 0.4], [rb + 0.004, yb + 0.004], [rb, yb]], n, { sx, sz });
  return mv(g, cx, 0, cz);
}
function interp(T: [number, number][], y: number) {
  if (y >= T[0]![0]) return T[0]![1];
  for (let i = 0; i < T.length - 1; i++) {
    const [y0, v0] = T[i]!, [y1, v1] = T[i + 1]!;
    if (y <= y0 && y >= y1) return v0 + ((y0 - y) / (y0 - y1)) * (v1 - v0);
  }
  return T[T.length - 1]![1];
}
/** His torso: half-width, front depth (the bib stands out), back depth. Raw proposal space, pre-squash. */
const T_A: [number, number][] = [[1.34, 0.03], [1.3, 0.044], [1.27, 0.07], [1.248, 0.096], [1.22, 0.122], [1.165, 0.148], [1.1, 0.164], [1.04, 0.168], [0.97, 0.158], [0.91, 0.152], [0.85, 0.15], [0.78, 0.148]];
const T_F: [number, number][] = [[1.34, 0.045], [1.3, 0.07], [1.265, 0.1], [1.23, 0.13], [1.1, 0.136], [0.95, 0.133], [0.9, 0.124], [0.82, 0.108], [0.74, 0.1]];
const T_B: [number, number][] = [[1.34, 0.045], [1.3, 0.065], [1.26, 0.088], [1.2, 0.108], [1.1, 0.126], [1.0, 0.131], [0.9, 0.12], [0.82, 0.108], [0.74, 0.1]];
type Row = { y: number; a: number; f: number; b: number; cx?: number };
/** A shell around the torso (superellipse cross-sections, front depth ≠ back depth), `d` off the body. */
function torsoRows(y0: number, y1: number, n: number, d: number, df = d, flareK = 0, flareY = 0.9): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    const fl = flareK * Math.max(0, flareY - y);
    rows.push({ y, a: interp(T_A, y) + d + fl, f: interp(T_F, y) + df + fl * 0.8, b: interp(T_B, y) + d + fl * 0.8 });
  }
  return rows;
}
/** Loft rows into a shell. phi 0 = front (−z); the range [p0,p1] (radians, ±π = back) leaves it open at the ends. */
function loft(rows: Row[], o: { n?: number; p0?: number; p1?: number; pw?: number } = {}) {
  const n = o.n ?? 28, p0 = o.p0 ?? -Math.PI, p1 = o.p1 ?? Math.PI, pw = o.pw ?? 2.6;
  const full = Math.abs(p1 - p0 - Math.PI * 2) < 1e-3;
  const cols = full ? n : n + 1;
  const pos: number[] = [], idx: number[] = [];
  for (const r of rows) {
    for (let i = 0; i < cols; i++) {
      const ph = p0 + ((p1 - p0) * i) / n;
      const s = Math.sin(ph), c = Math.cos(ph);
      const x = r.a * Math.sign(s) * Math.pow(Math.abs(s), 2 / pw);
      const z = c >= 0 ? -r.f * Math.pow(c, 2 / pw) : r.b * Math.pow(-c, 2 / pw);
      pos.push((r.cx ?? 0) + x, r.y, z);
    }
  }
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < (full ? n : n); i++) {
      const i1 = full ? (i + 1) % n : i + 1;
      const a = j * cols + i, b = j * cols + i1, c = (j + 1) * cols + i, d = (j + 1) * cols + i1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function extrude(s: THREE.Shape, depth: number, bevel = 0.0025) {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}
function leafShape(w: number, L: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(w, L * 0.25, w * 0.9, L * 0.75, 0, L);
  s.bezierCurveTo(-w * 0.9, L * 0.75, -w, L * 0.25, 0, 0);
  return s;
}
/** A leaf plate hanging (tip down) from `pos`, leaning `lean` rad outward toward angle `a` (0 = front, +x = π/2). */
function leaf(w: number, L: number, pos: THREE.Vector3, a: number, lean: number, th = 0.004) {
  const g = extrude(leafShape(w, L), th, 0.0016);
  g.rotateX(Math.PI); // tip now points −y
  g.rotateX(lean); // tip swings toward −z (the plate's "forward")
  g.rotateY(-a); // forward → outward at angle a
  return mv(g, pos.x, pos.y, pos.z);
}
const ringPt = (a: number, y: number, d: number) => {
  const s = Math.sin(a), c = Math.cos(a);
  return V((interp(T_A, y) + d) * s, y, c >= 0 ? -(interp(T_F, y) + d) * c : (interp(T_B, y) + d) * -c);
};
/** A soft tuft (teardrop lathe) pointing along `dir` from `at`: fur, fringe. */
function tuft(at: THREE.Vector3, dir: THREE.Vector3, L: number, r: number) {
  const g = lath([[0.0005, L], [r * 0.7, L * 0.72], [r, L * 0.4], [r * 0.75, L * 0.1], [0.0005, 0]], 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()));
  return mv(g, at.x, at.y, at.z);
}
function merge(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let base = 0;
  for (const g0 of gs) {
    const g = g0.index ? g0 : g0;
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    const p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const id = g.getIndex();
    if (id) for (let i = 0; i < id.count; i++) idx.push(id.getX(i) + base);
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
    base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
/** Merge parts that share a material into one geometry each. */
function bake(parts: Parts) {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const p of parts) {
    const l = by.get(p.m) ?? [];
    l.push(p.g);
    by.set(p.m, l);
  }
  return [...by].map(([m, gs]) => ({ m, g: merge(gs) }));
}
const rr = (v: number) => Math.round(v * 1000) / 1000;
void rr;
const mirror = (g: THREE.BufferGeometry) => {
  g.scale(-1, 1, 1);
  const idx = g.getIndex();
  if (idx) for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 1)); idx.setX(i + 1, a); }
  g.computeVertexNormals();
  return g;
};
void mirror; void plain; void leather; void cloth; void sm;

/* ------------------------------------------------------------------ per-slot builders */
export type Slot = "head" | "torso" | "back" | "arm" | "fore" | "thigh" | "shin" | "foot";
type Limb = { sh: THREE.Vector3; el: THREE.Vector3; wr: THREE.Vector3 };
type Leg = { hip: THREE.Vector3; knee: THREE.Vector3; ank: THREE.Vector3 };
type Ctx = { sd: number; arm?: Limb; leg?: Leg };

const STEEL = "#a9b1ba", STEEL_DK = "#6e7681", STEEL_LT = "#d0d6dc", GOLD = "#d9b24c", BONE = "#e6dec6";

/** Round-topped pauldron lame: a lathed dome shell around the shoulder (centre c), opening downward, tilted out. */
function dome(c: THREE.Vector3, r: number, h: number, sd: number, tilt = 0.18, n = 20) {
  const g = lath([[0.001, h], [r * 0.45, h * 0.94], [r * 0.82, h * 0.7], [r, h * 0.28], [r * 1.02, 0], [r * 0.99, -0.004]], n, { sx: 1.0, sz: 0.95 });
  g.rotateZ(-sd * tilt);
  return mv(g, c.x, c.y, c.z);
}
function foldTri(g: THREE.BufferGeometry) { return g; }
void foldTri;

function headParts(id: string): Parts {
  const out: Parts = [];
  // Head frame: raw proposal space (face −z). Hair sits ~0.03 off the skull, so bands ride at radius +0.035.
  const band = (y: number, _h: number, a: number, b: number, tilt: number, m: THREE.Material, th = 0.006) => {
    const pts = Array.from({ length: 24 }, (_, i) => {
      const t = (i / 24) * Math.PI * 2;
      return V(Math.sin(t) * a, y + tilt * Math.cos(t), Math.cos(t) * b + 0.004);
    });
    return P(sweep(pts, () => th, { closed: true, segs: 48, n: 8, flat: 1.8, up: V(0, 1, 0) }), m);
  };
  const gogs = (rim: string, lens: string, strap: string, y = 1.462) => {
    // Goggles pushed up on the brow: a strap round the head with two round lens cups on the front.
    out.push(band(y, 0.02, 0.1, 0.108, 0.004, leather(strap), 0.0065));
    for (const sx of [-1, 1]) {
      const g = lath([[0.001, 0.016], [0.026, 0.013], [0.029, 0.004], [0.029, -0.012], [0.0255, -0.016], [0.001, -0.014]], 22);
      g.rotateX(-Math.PI / 2 + 0.55);
      mv(g, sx * 0.034, y + 0.002, -0.106);
      out.push(P(g, metal(rim)));
      const l = lath([[0.001, 0.0175], [0.0235, 0.0145], [0.0235, 0.012], [0.001, 0.012]], 18);
      l.rotateX(-Math.PI / 2 + 0.55);
      mv(l, sx * 0.034, y + 0.0024, -0.1075);
      out.push(P(l, glow(lens)));
    }
    out.push(P(sweep([V(-0.01, y + 0.001, -0.114), V(0, y + 0.004, -0.1155), V(0.01, y + 0.001, -0.114)], () => 0.0052, { segs: 6, n: 6, capStart: true, capEnd: true }), metal(rim)));
  };
  switch (id) {
    case "fire": gogs("#6a5a46", "#ffb23a", "#231c18"); break;
    case "sky": gogs("#c9a24a", "#9ad6e8", "#6a4326"); break;
    case "jungle": {
      out.push(band(1.455, 0, 0.1, 0.108, 0.004, leather("#6a4a2a"), 0.0075));
      // three leaves and a feather tucked into the band over the left ear
      for (const [z, lean, a] of [[-0.03, 1.1, -1.4], [0.0, 0.8, -1.65], [0.03, 0.55, -1.9]] as const)
        out.push(P(leaf(0.02, 0.075, V(-0.1, 1.462, z), a, lean), cloth("#4a8a34")));
      break;
    }
    case "cliff": {
      out.push(band(1.452, 0, 0.1, 0.108, 0.004, cloth("#b02a22"), 0.011));
      // the knot and two tails at the back
      for (const k of [-1, 1]) out.push(P(sweep([V(0, 1.45, 0.114), V(k * 0.02, 1.43, 0.13), V(k * 0.03, 1.395, 0.135)], (t) => 0.009 * (1 - 0.5 * t), { segs: 8, n: 8, flat: 0.4, capStart: true, capEnd: true }), cloth("#b02a22")));
      break;
    }
    case "desert": {
      out.push(band(1.452, 0, 0.1, 0.108, 0.004, cloth("#f0e6c8"), 0.012));
      out.push(band(1.452, 0, 0.1005, 0.1085, 0.004, cloth("#c8503a"), 0.0045));
      break;
    }
    case "snow": {
      // ear muffs: a band over the top of the head and a fur pad over each ear
      const arc = Array.from({ length: 13 }, (_, i) => {
        const t = -Math.PI / 2 + (i / 12) * Math.PI;
        return V(Math.sin(t) * 0.112, 1.392 + Math.cos(t) * 0.152, 0.01);
      });
      out.push(P(sweep(arc, () => 0.0075, { segs: 26, n: 8, flat: 1.5, capStart: true, capEnd: true, up: V(0, 0, 1) }), metal("#8a949e")));
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          out.push(P(tuft(V(sx * 0.104, 1.384 + Math.sin(a) * 0.026, 0.0 + Math.cos(a) * 0.026), V(sx * 0.9, Math.sin(a) * 0.5, Math.cos(a) * 0.5), 0.032, 0.012), cloth("#f4f8fb")));
        }
        const pad = lath([[0.001, 0.02], [0.032, 0.016], [0.036, 0], [0.032, -0.016], [0.001, -0.02]], 16);
        pad.rotateZ(Math.PI / 2);
        out.push(P(mv(pad, sx * 0.103, 1.384, 0.0), cloth("#e6eef6")));
      }
      break;
    }
    case "water": {
      out.push(band(1.458, 0, 0.1, 0.108, 0.004, metal("#c6dce0"), 0.0055));
      // a drop-shaped blue gem centred on the brow
      const s = new THREE.Shape();
      s.moveTo(0, 0.02);
      s.bezierCurveTo(0.014, 0.0, 0.014, -0.014, 0, -0.016);
      s.bezierCurveTo(-0.014, -0.014, -0.014, 0.0, 0, 0.02);
      const g = extrude(s, 0.006, 0.002);
      mv(g, 0, 1.462, -0.1095);
      out.push(P(g, glow("#4ac8f0")));
      out.push(P(mv(extrude((() => { const t = new THREE.Shape(); t.absellipse(0, 0, 0.019, 0.025, 0, Math.PI * 2, false, 0); return t; })(), 0.004, 0.002), 0, 1.4615, -0.1085), metal("#c6dce0")));
      break;
    }
    case "heavy": {
      // a plain steel circlet, nasal-free, so his face and hair stay his own
      out.push(band(1.452, 0, 0.1, 0.108, 0.004, metal(STEEL), 0.0085));
      for (const sx of [-1, 1]) {
        const g = lath([[0.001, 0.008], [0.011, 0.006], [0.012, -0.006], [0.001, -0.008]], 10);
        g.rotateX(Math.PI / 2);
        out.push(P(mv(g, sx * 0.04, 1.4545, -0.1085), metal(STEEL_LT)));
      }
      break;
    }
    case "royal": {
      // a thin gold circlet with five small points
      out.push(band(1.452, 0, 0.1, 0.108, 0.004, metal(GOLD), 0.0058));
      for (let k = 0; k < 7; k++) {
        const t = ((k - 3) / 6) * 1.5;
        const g = lath([[0.0006, 0.026], [0.006, 0.01], [0.007, 0.0]], 8);
        out.push(P(mv(g, Math.sin(t) * 0.1, 1.45 + 0.004, -Math.cos(t) * 0.108 + 0.004), metal(GOLD)));
      }
      break;
    }
    default:
  }
  return out;
}

function torsoParts(id: string): Parts {
  const out: Parts = [];
  const belt = (col: string, h = 0.034, d = 0.012) => out.push(P(loft(torsoRows(0.875, 0.875 + h, 3, d, d), { n: 36 }), leatherD(col)));
  const neckRing = (y: number, r: number, h: number, m: THREE.Material, flareK = 0.012) => {
    const g = lath([[r - 0.002, y + h], [r + 0.002, y + h * 0.8], [r + flareK * 0.2, y], [r + flareK, y - h * 0.8], [r + flareK - 0.002, y - h]], 28, { sz: 0.92 });
    return P(mv(g, 0, 0, 0.004), m);
  };
  const plate = (shape: THREE.Shape, depth: number, x: number, y: number, z: number, m: THREE.Material, rx = 0) => {
    const g = extrude(shape, depth, 0.0022);
    g.rotateX(rx);
    return P(mv(g, x, y, z), m);
  };
  const hexBadge = (w: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w, h * 0.55);
    s.quadraticCurveTo(-w, h, 0, h);
    s.quadraticCurveTo(w, h, w, h * 0.55);
    s.lineTo(w * 0.86, -h * 0.35);
    s.quadraticCurveTo(w * 0.5, -h * 0.85, 0, -h);
    s.quadraticCurveTo(-w * 0.5, -h * 0.85, -w * 0.86, -h * 0.35);
    s.lineTo(-w, h * 0.55);
    return s;
  };
  const cape = (col: string, col2: string, top: number, hem: number, w0: number, w1: number, out0 = 0.0) => {
    const rows: Row[] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const y = top + (hem - top) * u;
      const z = interp(T_B, Math.min(1.3, y)) + 0.012 + 0.07 * sm(0.0, 0.55, u) + 0.04 * u + out0;
      rows.push({ y, a: w0 + (w1 - w0) * Math.pow(u, 0.8), f: -z + 0.02, b: z });
    }
    // a back-only drape: front value unused because we only take the back half-arc
    const g = loft(rows, { n: 18, p0: Math.PI * 0.62, p1: Math.PI * 1.38, pw: 2.0 });
    out.push(P(g, clothD(col)));
    void col2;
  };
  switch (id) {
    case "iron": {
      // diver's ballast belt: a wide iron-plated belt with riveted plates, a brass neck ring, rope sling
      out.push(P(loft(torsoRows(0.86, 0.93, 3, 0.016, 0.016), { n: 36 }), metal("#4a4f58", true)));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + 0.13;
        const q = ringPt(a, 0.895, 0.019);
        const g = lath([[0.0006, 0.007], [0.0075, 0.005], [0.0085, 0.0], [0.0006, -0.002]], 8);
        g.rotateX(Math.PI / 2);
        out.push(P(mv(g, q.x, q.y, q.z), metal("#8a919a")));
      }
      out.push(neckRing(1.262, 0.05, 0.012, metal("#b88a3a", false), 0.018));
      // a rope loop over the right shoulder to the left hip, hemp
      const rope = Array.from({ length: 12 }, (_, i) => {
        const t = i / 11;
        return V(0.1 - 0.24 * t, 1.255 - 0.36 * t, -0.138 + 0.01 * Math.sin(t * Math.PI));
      });
      out.push(P(sweep(rope, () => 0.0095, { segs: 24, n: 8, capStart: true, capEnd: true }), cloth("#b89a62")));
      break;
    }
    case "fire": {
      // dark heat-plate over the bib with a forged ember flame, a rolled collar, a black belt with an ember buckle
      out.push(P(loft(torsoRows(0.99, 1.235, 6, 0.014, 0.014), { n: 18, p0: -0.86, p1: 0.86, pw: 2.4 }), metal("#2c2a30", true)));
      const f = new THREE.Shape();
      f.moveTo(0, -0.07);
      f.bezierCurveTo(0.05, -0.05, 0.05, 0.0, 0.02, 0.04);
      f.bezierCurveTo(0.03, 0.0, 0.012, -0.01, 0.01, 0.0);
      f.bezierCurveTo(0.012, 0.04, 0.0, 0.07, -0.012, 0.09);
      f.bezierCurveTo(-0.01, 0.05, -0.04, 0.03, -0.045, -0.015);
      f.bezierCurveTo(-0.05, -0.05, -0.02, -0.065, 0, -0.07);
      out.push(plate(f, 0.006, 0, 1.115, -0.166, glow("#ff7a22")));
      out.push(neckRing(1.258, 0.056, 0.014, leather("#231c18"), 0.016));
      belt("#231c18");
      out.push(plate(hexBadge(0.026, 0.02), 0.006, 0, 0.892, -0.131, glow("#ff8a2a")));
      break;
    }
    case "jungle": {
      // leaf mantle round the shoulders, a woven bandolier, a bark belt with a leaf pouch
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        const q = ringPt(a, 1.262, 0.012);
        out.push(P(leaf(0.028, 0.098, q, a, 0.55), cloth(k % 2 ? "#4a8a34" : "#5f9a3c")));
      }
      const band = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return V(-0.1 + 0.2 * t, 1.23 - 0.3 * t, -0.15 + 0.0 * t);
      });
      out.push(P(sweep(band, () => 0.011, { segs: 16, n: 6, flat: 2.6, capStart: true, capEnd: true, up: V(0, 0, 1) }), cloth("#7a5a30")));
      belt("#5a3a22", 0.03);
      const pouch = flare(0.14, -0.1, 0.86, 0.79, 0.022, 0.03, 12);
      out.push(P(pouch, cloth("#4a8a34")));
      break;
    }
    case "skull": {
      // hooded cloak (hood down behind his neck), a bone skull clasp, bone-studded belt, a hanging mask
      cape("#241a30", "#4a2a5a", 1.255, 0.5, 0.15, 0.2, 0.0);
      const hood = loft(
        Array.from({ length: 8 }, (_, i) => {
          const u = i / 7;
          return { y: 1.3 - 0.075 * u, a: 0.07 + 0.075 * Math.sin(u * 2.0), f: 0.03 + 0.04 * u, b: 0.07 + 0.052 * Math.sin(u * 2.4) };
        }),
        { n: 20, p0: Math.PI * 0.45, p1: Math.PI * 1.55, pw: 2.2 },
      );
      out.push(P(hood, clothD("#2a1e38")));
      out.push(neckRing(1.262, 0.056, 0.012, metal("#cfc7ae"), 0.012));
      const sk = new THREE.Shape();
      sk.moveTo(0, 0.046);
      sk.bezierCurveTo(0.03, 0.046, 0.04, 0.02, 0.034, -0.004);
      sk.bezierCurveTo(0.03, -0.016, 0.024, -0.02, 0.022, -0.03);
      sk.lineTo(0.014, -0.044);
      sk.lineTo(-0.014, -0.044);
      sk.lineTo(-0.022, -0.03);
      sk.bezierCurveTo(-0.024, -0.02, -0.03, -0.016, -0.034, -0.004);
      sk.bezierCurveTo(-0.04, 0.02, -0.03, 0.046, 0, 0.046);
      for (const sx of [-1, 1]) {
        const h = new THREE.Path();
        h.absellipse(sx * 0.0135, 0.008, 0.0095, 0.0115, 0, Math.PI * 2, false, 0);
        sk.holes.push(h);
      }
      const nose = new THREE.Path();
      nose.moveTo(0, -0.006); nose.lineTo(0.005, -0.019); nose.lineTo(-0.005, -0.019); nose.lineTo(0, -0.006);
      sk.holes.push(nose);
      out.push(plate(sk, 0.007, 0, 1.17, -0.1375, metal(BONE), 0));
      belt("#14101a", 0.03);
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI * 0.8 + (k / 8) * Math.PI * 1.6;
        const x = Math.sin(a) * (interp(T_A, 0.89) + 0.015), z = -Math.cos(a) * (a * a > 99 ? 0 : interp(T_F, 0.89) + 0.014);
        out.push(P(tuft(V(x, 0.885, z), V(Math.sin(a) * 0.4, 0, -Math.cos(a)), 0.026, 0.007), metal(BONE)));
      }
      break;
    }
    case "heavy": {
      // plate: gorget, breastplate with a ridge, layered fauld lames, a leather belt
      out.push(P(loft(torsoRows(0.955, 1.255, 10, 0.016, 0.018), { n: 26, p0: -1.2, p1: 1.2, pw: 2.8 }), metal(STEEL, true)));
      out.push(P(loft(torsoRows(0.955, 1.255, 8, 0.012, 0.012), { n: 18, p0: Math.PI - 1.0, p1: Math.PI + 1.0, pw: 2.8 }), metal(STEEL_DK, true)));
      out.push(P(sweep([V(0, 1.23, -0.158), V(0, 1.13, -0.168), V(0, 1.03, -0.166), V(0, 0.965, -0.152)], (t) => 0.008 - 0.003 * t, { segs: 12, n: 8, flat: 0.5, capStart: true, capEnd: true, up: V(1, 0, 0) }), metal(STEEL_LT)));
      out.push(neckRing(1.27, 0.058, 0.02, metal(STEEL), 0.02));
      belt("#3a2a20", 0.03, 0.02);
      for (let k = 0; k < 3; k++) {
        const y0 = 0.9 - k * 0.05;
        out.push(P(loft(torsoRows(y0 - 0.046, y0, 2, 0.026 + k * 0.012, 0.026 + k * 0.012), { n: 28 }), metal(k % 2 ? STEEL_DK : STEEL, true)));
      }
      out.push(P(plate(hexBadge(0.02, 0.016), 0.006, 0, 0.9, -0.136, metal(GOLD), 0).g, metal(GOLD)));
      break;
    }
    case "cliff": {
      // rope bandolier (several turns) across the chest, a webbing belt with carabiners, a chalk bag at the back
      // one diagonal rope band made of 4 parallel strands
      for (let k = 0; k < 4; k++) {
        const off = (k - 1.5) * 0.017;
        const pts = Array.from({ length: 22 }, (_, i) => {
          const t = i / 21;
          const ang = -Math.PI * 0.15 + t * Math.PI * 1.3;
          const y = 1.235 - 0.38 * t + off;
          const a = interp(T_A, y) + 0.02, f = interp(T_F, y) + 0.018, b = interp(T_B, y) + 0.018;
          const s = Math.sin(ang), c = Math.cos(ang);
          return V(a * s * 0.0 + (a * Math.pow(Math.abs(s), 0.8) * Math.sign(s)), y, c >= 0 ? -f * Math.pow(c, 0.8) : b * Math.pow(-c, 0.8));
        });
        out.push(P(sweep(pts, () => 0.0068, { segs: 44, n: 7, capStart: true, capEnd: true, up: V(0, 1, 0) }), cloth("#d8c690")));
      }
      belt("#6a5a3a", 0.034, 0.014);
      for (const x of [-0.07, 0.09]) {
        const g = lath([[0.0006, 0.02], [0.007, 0.012], [0.007, -0.012], [0.0006, -0.02]], 8, { sx: 0.7 });
        out.push(P(mv(g, x, 0.89, -0.15), metal("#b8c0c8")));
      }
      out.push(P(flare(0.0, 0.155, 0.9, 0.78, 0.028, 0.045, 14), cloth("#a83a2a")));
      break;
    }
    case "snow": {
      // fur collar, a thick striped scarf with tails, a quilted waist belt
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        for (const [rad, y] of [[0.062, 1.272], [0.074, 1.252]] as const)
          out.push(P(tuft(V(Math.sin(a) * rad, y, -Math.cos(a) * rad * 0.88 + 0.004), V(Math.sin(a), 0.5 - (rad > 0.07 ? 0.5 : 0), -Math.cos(a)), 0.034, 0.012), cloth("#f4f8fb")));
      }
      out.push(neckRing(1.258, 0.056, 0.018, cloth("#f0f6fa"), 0.014));
      out.push(P(sweep([V(0.02, 1.22, -0.14), V(0.04, 1.14, -0.158), V(0.05, 1.05, -0.158), V(0.055, 0.98, -0.15)], (t) => 0.016 - 0.003 * t, { segs: 16, n: 8, flat: 2.4, capStart: true, capEnd: true, up: V(0, 0, 1) }), cloth("#c0392b")));
      out.push(P(sweep([V(-0.06, 1.225, -0.136), V(-0.08, 1.14, -0.15), V(-0.075, 1.08, -0.15)], (t) => 0.015 - 0.003 * t, { segs: 12, n: 8, flat: 2.4, capStart: true, capEnd: true, up: V(0, 0, 1) }), cloth("#e8eef2")));
      belt("#5a3a22", 0.03, 0.014);
      break;
    }
    case "royal": {
      // royal tabard (front + back panels with gold borders and a crest), gold gorget, gold belt, a short cape
      const panel = (z: number, front: boolean) => {
        const rows: Row[] = [];
        const n = 8;
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          const y = 1.232 - 0.68 * u;
          rows.push({ y, a: 0.1 + 0.02 * u, f: interp(T_F, y) + 0.024 + 0.05 * u * u, b: interp(T_B, y) + 0.024 + 0.05 * u * u });
        }
        return loft(rows, front ? { n: 8, p0: -0.36, p1: 0.36, pw: 2.0 } : { n: 8, p0: Math.PI - 0.36, p1: Math.PI + 0.36, pw: 2.0 });
      };
      out.push(P(panel(0, true), clothD("#2c4ca4")));
      out.push(P(panel(0, false), clothD("#2c4ca4")));
      out.push(P(plate(hexBadge(0.036, 0.04), 0.006, 0, 1.0, -0.2, metal(GOLD), 0).g, metal(GOLD)));
      out.push(neckRing(1.265, 0.056, 0.016, metal(GOLD), 0.018));
      belt("#c9a24a", 0.034, 0.014);
      out.push(plate(hexBadge(0.026, 0.02), 0.006, 0, 0.892, -0.131, metal("#f0d070"), 0));
      cape("#1f3278", "#c9a24a", 1.26, 0.56, 0.13, 0.19, 0.0);
      break;
    }
    case "sky": {
      // sheepskin flight collar, a long scarf with two tails, a leather belt with a pouch
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * Math.PI * 2;
        out.push(P(tuft(V(Math.sin(a) * 0.066, 1.268, -Math.cos(a) * 0.058 + 0.004), V(Math.sin(a), 0.6, -Math.cos(a)), 0.03, 0.011), cloth("#f4efe0")));
      }
      out.push(neckRing(1.256, 0.052, 0.014, cloth("#e8dcc4"), 0.014));
      out.push(P(sweep([V(-0.07, 1.25, -0.12), V(-0.12, 1.18, -0.13), V(-0.11, 1.06, -0.145), V(-0.1, 0.9, -0.14)], (t) => 0.02 - 0.006 * t, { segs: 20, n: 8, flat: 2.0, capStart: true, capEnd: true, up: V(0, 0, 1) }), cloth("#3a86c8")));
      out.push(P(sweep([V(0.06, 1.252, 0.1), V(0.1, 1.2, 0.17), V(0.14, 1.1, 0.21), V(0.12, 0.95, 0.24)], (t) => 0.02 - 0.006 * t, { segs: 20, n: 8, flat: 2.0, capStart: true, capEnd: true, up: V(0, 0, 1) }), cloth("#3a86c8")));
      belt("#6a4326", 0.03);
      break;
    }
    case "desert": {
      // shemagh drape (neck cowl + shoulder fall), a wide striped sash with tassels, a water flask on a cord
      const cow = loft(
        Array.from({ length: 7 }, (_, i) => {
          const u = i / 6;
          return { y: 1.285 - 0.14 * u, a: 0.062 + 0.09 * u, f: 0.056 + 0.075 * u, b: 0.062 + 0.09 * u };
        }),
        { n: 28 },
      );
      out.push(P(cow, clothD("#f0e6c8")));
      out.push(P(loft(torsoRows(0.86, 0.94, 3, 0.016, 0.016), { n: 36 }), clothD("#b6402e")));
      out.push(P(loft(torsoRows(0.875, 0.92, 2, 0.019, 0.019), { n: 36 }), clothD("#e8d8a8")));
      out.push(P(sweep([V(0.1, 0.9, -0.14), V(0.13, 0.82, -0.14), V(0.14, 0.72, -0.13)], () => 0.011, { segs: 10, n: 8, flat: 2, capStart: true, capEnd: true, up: V(0, 0, 1) }), cloth("#b6402e")));
      const flask = lath([[0.008, 0.05], [0.014, 0.044], [0.03, 0.02], [0.03, -0.02], [0.022, -0.04], [0.001, -0.044]], 14, { sz: 0.7 });
      out.push(P(mv(flask, -0.12, 0.85, -0.1), leather("#7a5232")));
      break;
    }
    case "water": {
      // scalloped scale collar, a pearl belt, and a seafoam sash
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        out.push(P(leaf(0.026, 0.06, ringPt(a, 1.268, 0.012), a, 0.6), cloth(k % 2 ? "#6ad0c8" : "#8ae0d4")));
      }
      out.push(P(loft(torsoRows(0.865, 0.915, 3, 0.016, 0.016), { n: 36 }), clothD("#8ae0d4")));
      for (let k = 0; k < 11; k++) {
        const a = -Math.PI * 0.68 + (k / 10) * Math.PI * 1.36;
        const g = lath([[0.0006, 0.009], [0.008, 0.006], [0.009, 0.0], [0.008, -0.006], [0.0006, -0.009]], 8);
        out.push(P(mv(g, Math.sin(a) * (interp(T_A, 0.89) + 0.02), 0.89, -Math.cos(a) * (interp(T_F, 0.89) + 0.019)), metal("#f2ece0")));
      }
      break;
    }
    case "heat": {
      // ash-grey padded yoke, an ember sash, a heat-proof apron
      out.push(P(loft(torsoRows(1.17, 1.255, 3, 0.02, 0.02), { n: 30 }), cloth("#4a4440")));
      out.push(P(loft(torsoRows(0.87, 0.93, 3, 0.017, 0.017), { n: 36 }), clothD("#f09a48")));
      out.push(P(loft(torsoRows(0.62, 0.9, 6, 0.024, 0.035), { n: 10, p0: -0.5, p1: 0.5, pw: 2.0 }), leatherD("#3a2a22")));
      break;
    }
    default:
  }
  return out;
}

function armParts(id: string, c: Ctx): Parts {
  const { sd } = c, A = c.arm!;
  const out: Parts = [];
  const sh = A.sh, el = A.el;
  const cuffAt = (t: number, h: number, col: THREE.Material, d = 0.006) => {
    const p = lerpV(sh, el, t);
    return P(ring(p.x, p.z, p.y, 0.034 - 0.008 * t + d, h, 0.003), col);
  };
  switch (id) {
    case "iron": out.push(cuffAt(0.62, 0.02, metal("#4a4f58"))); break;
    case "fire": {
      out.push(P(dome(V(sd * 0.2, 1.205, 0), 0.058, 0.044, sd), metal("#2c2a30", true)));
      out.push(P(ring(sd * 0.2, 0, 1.17, 0.056, 0.012, 0.005), glow("#ff7a22")));
      break;
    }
    case "jungle": {
      for (let k = 0; k < 5; k++) {
        const a = lerpV(sh, el, 0.35 + k * 0.1);
        out.push(P(leaf(0.018, 0.06, V(a.x + sd * 0.03, a.y + 0.02, a.z + (k - 2) * 0.012), sd * Math.PI / 2, 0.9), cloth(k % 2 ? "#4a8a34" : "#5f9a3c")));
      }
      out.push(cuffAt(0.55, 0.03, cloth("#8a6a3a")));
      break;
    }
    case "skull": {
      out.push(P(dome(V(sd * 0.198, 1.206, 0), 0.056, 0.042, sd), leather("#14101a")));
      for (const t of [-0.5, 0, 0.5]) out.push(P(tuft(V(sd * (0.226 + 0.0 * t), 1.24 - 0.02 * Math.abs(t), t * 0.045), V(sd * 0.8, 0.9, t * 0.9), 0.04, 0.01), metal(BONE)));
      break;
    }
    case "heavy": {
      // three lames fanning off the shoulder, each slightly larger
      out.push(P(dome(V(sd * 0.196, 1.214, 0), 0.054, 0.046, sd, 0.2), metal(STEEL, true)));
      out.push(P(dome(V(sd * 0.202, 1.178, 0), 0.058, 0.03, sd, 0.2), metal(STEEL_DK, true)));
      out.push(P(dome(V(sd * 0.206, 1.15, 0), 0.057, 0.026, sd, 0.2), metal(STEEL, true)));
      out.push(P(ring(sd * 0.2, 0.0, 1.0, 0.0345, 0.04, 0.005), metal(STEEL_DK)));
      break;
    }
    case "cliff": {
      // leather elbow-top strap and a taped upper arm
      out.push(cuffAt(0.8, 0.034, leather("#5a3a22"), 0.007));
      out.push(cuffAt(0.35, 0.02, cloth("#e8e2cc"), 0.004));
      break;
    }
    case "snow": {
      for (const t of [0.22, 0.5, 0.78]) {
        const p = lerpV(sh, el, t);
        const g = lath([[0.001, 0.05], [0.042, 0.04], [0.054, 0.012], [0.054, -0.012], [0.042, -0.04], [0.001, -0.05]], 16);
        g.rotateX(0);
        out.push(P(mv(g, p.x, p.y, p.z), cloth("#e4eff8")));
      }
      break;
    }
    case "royal": {
      out.push(P(dome(V(sd * 0.198, 1.208, 0), 0.056, 0.04, sd), metal(GOLD)));
      out.push(P(ring(sd * 0.2, 0, 1.17, 0.056, 0.01, 0.004), metal("#f0d070")));
      out.push(cuffAt(0.9, 0.018, metal(GOLD), 0.004));
      break;
    }
    case "sky": {
      out.push(P(dome(V(sd * 0.198, 1.206, 0), 0.052, 0.036, sd), leather("#6a4326")));
      out.push(cuffAt(0.85, 0.014, leather("#6a4326"), 0.004));
      break;
    }
    case "desert": {
      out.push(P(ring(sd * 0.2, 0, 1.12, 0.036, 0.016, 0.006), metal(GOLD)));
      out.push(cuffAt(0.72, 0.012, cloth("#e8d8a8"), 0.003));
      break;
    }
    case "water": {
      for (let k = 0; k < 4; k++) {
        const p = lerpV(sh, el, 0.22 + k * 0.17);
        out.push(P(leaf(0.022, 0.055, V(p.x + sd * 0.03, p.y + 0.014, p.z), sd * Math.PI / 2, 0.95), cloth(k % 2 ? "#6ad0c8" : "#8ae0d4")));
      }
      out.push(P(dome(V(sd * 0.198, 1.208, 0), 0.052, 0.036, sd), cloth("#2c8c90")));
      break;
    }
    case "heat": out.push(P(dome(V(sd * 0.198, 1.208, 0), 0.056, 0.04, sd), cloth("#4a4440"))); out.push(cuffAt(0.9, 0.016, cloth("#f09a48"), 0.004)); break;
    default:
  }
  return out;
}

function foreParts(id: string, c: Ctx): Parts {
  const { sd } = c, A = c.arm!;
  const out: Parts = [];
  const el = A.el, wr = A.wr;
  const at = (t: number) => lerpV(el, wr, t);
  const rad = (t: number) => 0.04 - 0.008 * t;
  const cuff = (t: number, h: number, m: THREE.Material, d = 0.006) => {
    const p = at(t);
    return P(ring(p.x, p.z, p.y, rad(t) + d, h, 0.003), m);
  };
  switch (id) {
    case "iron": out.push(cuff(0.75, 0.04, metal("#4a4f58", false), 0.01), cuff(0.62, 0.012, metal("#8a919a"), 0.012)); break;
    case "fire": {
      const p = at(0.78);
      out.push(P(flare(p.x, p.z, p.y + 0.06, p.y - 0.08, 0.052, 0.062, 20), leather("#231c18")));
      out.push(cuff(0.97, 0.01, glow("#ff7a22"), 0.012));
      break;
    }
    case "jungle": {
      for (let k = 0; k < 4; k++) out.push(cuff(0.45 + k * 0.12, 0.016, cloth(k % 2 ? "#7a5a30" : "#8a6a3a"), 0.007));
      break;
    }
    case "skull": {
      const p = at(0.74);
      out.push(P(flare(p.x, p.z, p.y + 0.06, p.y - 0.08, 0.052, 0.06, 18), leather("#14101a")));
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; out.push(P(tuft(V(p.x + Math.sin(a) * 0.056, p.y - 0.062, p.z - Math.cos(a) * 0.056), V(Math.sin(a), 0.3, -Math.cos(a)), 0.018, 0.0055), metal(BONE))); }
      break;
    }
    case "heavy": {
      out.push(P(limb(el, wr, 0.18, 0.98, 0.048, 0.04), metal(STEEL, true)));
      out.push(cuff(0.12, 0.034, metal(STEEL_DK), 0.012));
      const p = at(0.95);
      out.push(P(flare(p.x, p.z, p.y + 0.02, p.y - 0.07, 0.044, 0.054, 20), metal(STEEL_LT)));
      // couter: a rolled plate at the elbow
      out.push(P(ring(el.x, el.z, el.y + 0.01, 0.045, 0.04, 0.006), metal(STEEL_DK)));
      break;
    }
    case "cliff": {
      out.push(cuff(0.92, 0.07, cloth("#ece6d2"), 0.005), cuff(0.7, 0.012, cloth("#ece6d2"), 0.004));
      break;
    }
    case "snow": {
      for (const t of [0.32, 0.64]) {
        const p = at(t);
        const g = lath([[0.001, 0.05], [0.046, 0.04], [0.058, 0.012], [0.058, -0.012], [0.046, -0.04], [0.001, -0.05]], 16);
        out.push(P(mv(g, p.x, p.y, p.z), cloth("#e4eff8")));
      }
      const p = at(1.0);
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; out.push(P(tuft(V(p.x + Math.sin(a) * 0.04, p.y + 0.0, p.z - Math.cos(a) * 0.04), V(Math.sin(a), -0.5, -Math.cos(a)), 0.034, 0.011), cloth("#f4f8fb"))); }
      break;
    }
    case "royal": {
      out.push(cuff(0.88, 0.034, cloth("#2c4ca4"), 0.008), cuff(0.97, 0.01, metal(GOLD), 0.011), cuff(0.8, 0.008, metal(GOLD), 0.011));
      break;
    }
    case "sky": {
      out.push(P(limb(el, wr, 0.62, 1.0, 0.043, 0.04), leather("#6a4326")));
      out.push(cuff(0.66, 0.01, metal("#c9a24a"), 0.008));
      break;
    }
    case "desert": {
      for (let k = 0; k < 5; k++) out.push(cuff(0.5 + k * 0.1, 0.014, cloth(k % 2 ? "#e8d8a8" : "#b6402e"), 0.006));
      break;
    }
    case "water": {
      out.push(cuff(0.92, 0.03, cloth("#8ae0d4"), 0.007));
      out.push(P(leaf(0.026, 0.085, V(el.x + sd * 0.036, el.y - 0.06, el.z), sd * Math.PI / 2, 0.9), cloth("#6ad0c8")));
      out.push(P(leaf(0.022, 0.07, V(el.x + sd * 0.034, el.y - 0.15, el.z), sd * Math.PI / 2, 0.9), cloth("#8ae0d4")));
      break;
    }
    case "heat": out.push(cuff(0.9, 0.04, cloth("#f09a48"), 0.008), cuff(0.5, 0.02, cloth("#4a4440"), 0.006)); break;
    default:
  }
  return out;
}

function thighParts(id: string, c: Ctx): Parts {
  const L = c.leg!;
  const out: Parts = [];
  const hip = L.hip, knee = L.knee;
  const at = (t: number) => lerpV(hip, knee, t);
  switch (id) {
    case "iron": out.push(P(ring(at(0.5).x, at(0.5).z, at(0.5).y, 0.066, 0.02, 0.004), metal("#4a4f58"))); break;
    case "fire": out.push(P(ring(at(0.12).x, at(0.12).z, at(0.12).y, 0.07, 0.016, 0.004), glow("#ff7a22"))); break;
    case "jungle": for (const t of [0.3, 0.55]) out.push(P(ring(at(t).x, at(t).z, at(t).y, 0.062, 0.02, 0.005), cloth("#7a5a30"))); break;
    case "skull": out.push(P(ring(at(0.35).x, at(0.35).z, at(0.35).y, 0.064, 0.026, 0.005), leather("#14101a"))); break;
    case "heavy": {
      // cuisse: a plate over the front of the thigh, tassets lames at the top
      const g = limb(hip, knee, 0.14, 0.97, 0.072, 0.055, { n: 20 });
      out.push(P(g, metal(STEEL_DK, true)));
      out.push(P(ring(at(0.04).x, at(0.04).z, at(0.04).y, 0.08, 0.045, 0.01), metal(STEEL, true)));
      out.push(P(ring(at(0.18).x, at(0.18).z, at(0.18).y, 0.078, 0.034, 0.008), metal(STEEL_DK, true)));
      break;
    }
    case "cliff": out.push(P(ring(at(0.18).x, at(0.18).z, at(0.18).y, 0.074, 0.038, 0.006), leather("#6a5a3a"))); out.push(P(ring(at(0.18).x, at(0.18).z, at(0.18).y, 0.078, 0.01, 0.004), metal("#b8c0c8"))); break;
    case "snow": out.push(P(ring(at(0.5).x, at(0.5).z, at(0.5).y, 0.066, 0.05, 0.012), cloth("#46659a"))); break;
    case "royal": out.push(P(ring(at(0.05).x, at(0.05).z, at(0.05).y, 0.078, 0.014, 0.004), metal(GOLD))); break;
    case "desert": out.push(P(ring(at(0.5).x, at(0.5).z, at(0.5).y, 0.07, 0.04, 0.012), cloth("#d8c39a"))); break;
    case "water": out.push(P(ring(at(0.4).x, at(0.4).z, at(0.4).y, 0.064, 0.016, 0.004), cloth("#8ae0d4"))); break;
    default:
  }
  return out;
}

function shinParts(id: string, c: Ctx): Parts {
  const { sd } = c, L = c.leg!;
  const out: Parts = [];
  const knee = L.knee, ank = L.ank;
  const at = (t: number) => lerpV(knee, ank, t);
  const kneePad = (m: THREE.Material, r = 0.062, h = 0.052) => {
    const g = lath([[0.001, h], [r * 0.5, h * 0.95], [r * 0.9, h * 0.6], [r, h * 0.1], [r * 0.95, -h * 0.4], [0.001, -h * 0.5]], 18);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 1, 0.8);
    return P(mv(g, knee.x, knee.y + 0.005, knee.z - 0.045), m);
  };
  const shaftR = 0.05;
  const bootRing = (y: number, r: number, h: number, m: THREE.Material, b = 0.005) => P(ring(ank.x, ank.z, y, r, h, b), m);
  switch (id) {
    case "iron": {
      // the iron boot: a heavy riveted shell over the leather shaft, a flared iron cuff, weighted band
      const shell = lath([[0.071, 0.43], [0.075, 0.415], [0.066, 0.39], [0.063, 0.3], [0.063, 0.2], [0.068, 0.1], [0.07, 0.05], [0.001, 0.045]], 22, { ripple: (th, y) => 0.0012 * Math.sin(th * 7) * sm(0.2, 0.3, y) });
      out.push(P(mv(shell, ank.x, 0, ank.z), metal("#4a4f58", false)));
      out.push(bootRing(0.405, 0.075, 0.03, metal("#6a717b"), 0.006));
      out.push(bootRing(0.26, 0.066, 0.016, metal("#6a717b"), 0.004));
      out.push(bootRing(0.12, 0.071, 0.016, metal("#6a717b"), 0.004));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const g = lath([[0.0006, 0.005], [0.0065, 0.0035], [0.0072, 0], [0.0006, -0.002]], 8);
        g.rotateZ(Math.PI / 2); g.rotateY(-a + Math.PI / 2);
        out.push(P(mv(g, ank.x + Math.sin(a) * 0.0775, 0.405, ank.z - Math.cos(a) * 0.0775), metal("#b8bfc8")));
      }
      out.push(P(limb(knee, ank, 0.0, 0.14, 0.058, 0.056), cloth("#1d2c48")));
      break;
    }
    case "fire": {
      out.push(kneePad(metal("#2c2a30", true), 0.06, 0.05));
      out.push(bootRing(0.355, 0.062, 0.022, glow("#ff7a22"), 0.004));
      out.push(P(flare(ank.x, ank.z, 0.37, 0.3, 0.056, 0.065, 20), leather("#231c18")));
      break;
    }
    case "jungle": {
      // shin wraps and a leaf fringe round the boot top
      for (let k = 0; k < 5; k++) out.push(bootRing(0.28 + k * 0.026, 0.0585, 0.014, cloth(k % 2 ? "#8a6a3a" : "#5a8a3a"), 0.004));
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        out.push(P(leaf(0.018, 0.07, V(ank.x + Math.sin(a) * 0.058, 0.39, ank.z - Math.cos(a) * 0.058), a, 0.6), cloth(k % 2 ? "#4a8a34" : "#5f9a3c")));
      }
      break;
    }
    case "skull": {
      out.push(kneePad(leather("#14101a"), 0.06, 0.05));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; out.push(P(tuft(V(ank.x + Math.sin(a) * 0.058, 0.375, ank.z - Math.cos(a) * 0.058), V(Math.sin(a), 0.7, -Math.cos(a)), 0.026, 0.007), metal(BONE))); }
      out.push(P(flare(ank.x, ank.z, 0.38, 0.32, 0.056, 0.064, 18), leather("#241a2c")));
      break;
    }
    case "heavy": {
      out.push(kneePad(metal(STEEL, true), 0.066, 0.056));
      out.push(P(limb(knee, ank, 0.14, 0.9, 0.056, 0.05, { n: 20 }), metal(STEEL_DK, true)));
      out.push(P(flare(ank.x, ank.z, 0.38, 0.3, 0.055, 0.066, 20), metal(STEEL_LT)));
      out.push(bootRing(0.2, 0.06, 0.016, metal(STEEL_LT), 0.004));
      break;
    }
    case "cliff": {
      out.push(kneePad(leather("#6a6c72"), 0.07, 0.06));
      out.push(P(limb(knee, ank, 0.2, 0.85, 0.05, 0.047), cloth("#8c7448")));
      for (let k = 0; k < 3; k++) out.push(bootRing(0.32 - k * 0.0, 0.0, 0.0, cloth("#8c7448")), bootRing(0.3 + k * 0.03, 0.0575, 0.012, cloth("#e8e2cc"), 0.003));
      break;
    }
    case "snow": {
      // thick fur boot cuff and a puffy shin
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        out.push(P(tuft(V(ank.x + Math.sin(a) * 0.056, 0.352, ank.z - Math.cos(a) * 0.056), V(Math.sin(a), 0.55, -Math.cos(a)), 0.038, 0.014), cloth("#f4f8fb")));
        out.push(P(tuft(V(ank.x + Math.sin(a) * 0.058, 0.33, ank.z - Math.cos(a) * 0.058), V(Math.sin(a), 0.2, -Math.cos(a)), 0.03, 0.013), cloth("#e6eef6")));
      }
      const g = lath([[0.001, 0.05], [0.06, 0.04], [0.07, 0.012], [0.07, -0.012], [0.06, -0.04], [0.001, -0.05]], 16);
      out.push(P(mv(g, at(0.12).x, at(0.12).y, at(0.12).z), cloth("#46659a")));
      break;
    }
    case "royal": {
      out.push(kneePad(metal(STEEL, true), 0.062, 0.05));
      out.push(P(flare(ank.x, ank.z, 0.385, 0.32, 0.056, 0.066, 20), leather("#c9a24a")));
      out.push(bootRing(0.322, 0.058, 0.008, metal("#f0d070"), 0.003));
      break;
    }
    case "sky": {
      for (const y of [0.34, 0.26, 0.18]) out.push(bootRing(y, 0.0515, 0.018, leather("#6a4326"), 0.004));
      for (const y of [0.34, 0.26, 0.18]) out.push(P(mv(lath([[0.0006, 0.006], [0.008, 0.004], [0.009, 0], [0.0006, -0.002]], 8, { sx: 1.6 }).rotateX(Math.PI / 2), ank.x, y, ank.z - 0.058), metal("#c9a24a")));
      break;
    }
    case "desert": {
      out.push(P(limb(knee, ank, 0.1, 0.92, 0.056, 0.05), cloth("#d8c39a")));
      for (let k = 0; k < 5; k++) out.push(bootRing(0.12 + k * 0.058, 0.0585, 0.016, cloth(k % 2 ? "#e8d8a8" : "#b6402e"), 0.004));
      break;
    }
    case "water": {
      for (let k = 0; k < 2; k++) out.push(P(leaf(0.026, 0.08, V(ank.x + sd * 0.052, 0.34 - k * 0.1, ank.z + 0.0), sd * Math.PI / 2, 0.9), cloth("#6ad0c8")));
      out.push(P(flare(ank.x, ank.z, 0.385, 0.32, 0.056, 0.066, 20), leather("#9adcd0")));
      break;
    }
    case "heat": out.push(kneePad(cloth("#4a4440"), 0.062, 0.05)); out.push(P(flare(ank.x, ank.z, 0.385, 0.32, 0.056, 0.066, 20), cloth("#f09a48"))); break;
    default:
  }
  return out;
}

function footParts(id: string, c: Ctx): Parts {
  const { sd } = c, L = c.leg!;
  const out: Parts = [];
  const ank = L.ank;
  const toe = (r: number, flatK: number, z0: number, z1: number, y: number, m: THREE.Material) =>
    P(sweep([V(ank.x, y, ank.z + z0), V(ank.x + sd * 0.005, y - 0.004, ank.z + (z0 + z1) / 2), V(ank.x + sd * 0.006, y - 0.012, ank.z + z1)], (t) => r - 0.012 * t * t, { segs: 10, n: 14, flat: flatK, capEnd: true, capStart: true, up: V(0, 1, 0) }), m);
  switch (id) {
    case "iron": {
      out.push(toe(0.062, 0.62, 0.04, -0.12, 0.05, metal("#4a4f58")));
      out.push(P(sweep([V(ank.x, 0.014, ank.z + 0.05), V(ank.x + sd * 0.004, 0.012, ank.z - 0.06), V(ank.x + sd * 0.006, 0.012, ank.z - 0.15)], (t) => 0.06 - 0.008 * t, { segs: 10, n: 12, flat: 0.34, capEnd: true, capStart: true, up: V(0, 1, 0) }), metal("#2c3038")));
      break;
    }
    case "heavy": {
      for (let k = 0; k < 3; k++) {
        const z = -0.03 - k * 0.035;
        out.push(P(sweep([V(ank.x - 0.05, 0.045, ank.z + z), V(ank.x, 0.074 - k * 0.004, ank.z + z), V(ank.x + 0.05, 0.045, ank.z + z)], () => 0.0125, { segs: 8, n: 8, capStart: true, capEnd: true, up: V(0, 0, 1) }), metal(k % 2 ? STEEL_DK : STEEL)));
      }
      out.push(toe(0.052, 0.62, -0.1, -0.15, 0.048, metal(STEEL)));
      break;
    }
    case "fire": out.push(toe(0.049, 0.64, -0.095, -0.14, 0.05, metal("#2c2a30"))); break;
    case "royal": out.push(toe(0.049, 0.6, -0.1, -0.142, 0.05, metal(GOLD))); break;
    default:
  }
  return out;
}

function backParts(_id: string): Parts {
  return [];
}

/* ------------------------------------------------------------------ mount */
const CACHE = new Map<string, { m: THREE.Material; g: THREE.BufferGeometry }[]>();
export type KitBody = { arms: Limb[]; legs: Leg[] };
function build(slot: Slot, id: string, i: number, B: KitBody) {
  const key = `${slot}|${id}|${i}`;
  let r = CACHE.get(key);
  if (r) return r;
  const sd = i === 0 ? -1 : 1;
  const c: Ctx = { sd, arm: B.arms[i], leg: B.legs[i] };
  const k = kitKey(id);
  const parts =
    slot === "head" ? headParts(k) : slot === "torso" ? torsoParts(k) : slot === "back" ? backParts(k) : slot === "arm" ? armParts(k, c) : slot === "fore" ? foreParts(k, c) : slot === "thigh" ? thighParts(k, c) : slot === "shin" ? shinParts(k, c) : footParts(k, c);
  r = bake(parts);
  CACHE.set(key, r);
  return r;
}

/** Mounts one slot's gear inside a joint group whose parent already applies the body's own space (head, torso squash, leg stretch). */
export function KitSlot({ slot, i = 0, B }: { slot: Slot; i?: number; B: KitBody }) {
  const id = useKitId();
  const baked = useMemo(() => (id ? build(slot, id, i, B) : []), [slot, id, i, B]);
  if (!baked.length) return null;
  return (
    <>
      {baked.map((b, k) => (
        <mesh key={k} geometry={b.g} material={b.m} castShadow />
      ))}
    </>
  );
}

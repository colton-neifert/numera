/**
 * Run 177 HULK v2 (Payton: "yuck" — the golems read as smooth teddy-bear blobs): a faceted rock-chunk kit shared by
 * every hulk / golem. A body mass is an inner CORE (faceted, jittered icosphere: glowing lava for Magmahulk, dark
 * crevice stone for the others) wrapped in a SHELL of many flat-shaded, jittered rock plates. The gaps between the
 * plates show the core, so Magmahulk gets glowing crack lines and the stone golems get dark seams between blocks.
 * Everything is flat-shaded (keepNormals) low-poly geometry merged per part, so the draw-call count is unchanged
 * (one mesh per part, one shared material). iPad: ~60 verts per plate, ~6-11k verts per hulk, built once & cached.
 */
import * as THREE from "three";
import { PBR, surf, type PbrKind } from "./foeGeo";

type G = THREE.BufferGeometry;
export type V3 = [number, number, number];

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Colour one geometry flat (with a tiny per-chunk tint) and tag its surface. */
function tint(g: G, col: string | THREE.Color, k: number, pbr: PbrKind): G {
  const c = new THREE.Color(col).multiplyScalar(k);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return surf(g, pbr);
}

/**
 * One angular rock chunk (flat-shaded, jittered icosahedron) with radii rx, ry, rz, centred on the origin.
 * detail 0 = 20 facets (plates, knuckles), 1 = 80 facets (big boulders / cores).
 */
export function chunk(rx: number, ry: number, rz: number, seed: number, jit = 0.22, detail = 0): G {
  const g = new THREE.IcosahedronGeometry(1, detail);
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const p = g.getAttribute("position");
  const r = rng(seed);
  const off = new Map<string, V3>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let o = off.get(key);
    if (!o) { o = [1 + (r() - 0.5) * 2 * jit, 1 + (r() - 0.5) * 2 * jit, 1 + (r() - 0.5) * 2 * jit]; off.set(key, o); }
    // flatten the very top/bottom a touch so plates read as slabs, not dice
    const fy = Math.abs(y) > 0.8 ? 0.82 : 1;
    p.setXYZ(i, x * rx * o[0], y * ry * o[1] * fy, z * rz * o[2]);
  }
  g.computeVertexNormals();
  g.userData.keepNormals = true;
  return g;
}

/**
 * A rock PLATE: a low, slant-walled polygon slab (top narrower than the base, faceted pyramid top), flat shaded.
 * Top facets take `top`, the slanted walls + underside take `seam` (+ its pbr): laid edge to edge, the walls between
 * neighbouring plates read as glowing lava cracks (Magmahulk) or dark crevices (stone golems).
 */
export function slab(r: number, h: number, seed: number, top: THREE.Color, seam: THREE.Color, topPbr: readonly number[], seamPbr: readonly number[], jit = 0.2): G {
  const rnd = rng(seed);
  const sides = 5 + Math.floor(rnd() * 3);
  const base = new THREE.CylinderGeometry(0.9, 1, 1, sides, 1, false);
  const g = base.toNonIndexed();
  base.dispose();
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const p = g.getAttribute("position");
  const off = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let o = off.get(key);
    if (!o) { o = [1 + (rnd() - 0.5) * 2 * jit, (rnd() - 0.5) * jit * 1.4, rnd()]; off.set(key, o); }
    const centre = Math.hypot(x, z) < 1e-4;
    const yy = centre && y > 0 ? y + 0.3 + o[1] : y + (y > 0 ? o[1] : 0);
    p.setXYZ(i, x * r * o[0], yy * h, z * r * o[0]);
  }
  g.computeVertexNormals();
  const n = g.getAttribute("normal");
  const col = new Float32Array(p.count * 3), pb = new Float32Array(p.count * 3);
  for (let t = 0; t < p.count; t += 3) {
    const isTop = n.getY(t) > 0.62;
    const c = isTop ? top : seam, q = isTop ? topPbr : seamPbr;
    for (let v = t; v < t + 3; v++) {
      col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      pb[v * 3] = q[0]!; pb[v * 3 + 1] = q[1]!; pb[v * 3 + 2] = q[2]!;
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("pbr", new THREE.BufferAttribute(pb, 3));
  g.userData.keepNormals = true;
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

/** Place a geometry: local +Y turned to `normal`, spun `spin` about it, moved to `pos`. */
export function place(g: G, pos: THREE.Vector3 | V3, normal?: THREE.Vector3, spin = 0): G {
  const P = Array.isArray(pos) ? new THREE.Vector3(...pos) : pos;
  _q.identity();
  if (normal) _q.setFromUnitVectors(UP, normal.clone().normalize());
  _q2.setFromAxisAngle(UP, spin);
  _q.multiply(_q2);
  _m.compose(P, _q, _s);
  g.applyMatrix4(_m);
  return g;
}

/** A coloured, placed chunk: the everyday building block. rot is an XYZ euler. */
export function stone(c: V3, r: V3, seed: number, col: string, opt: { rot?: V3; jit?: number; detail?: number; pbr?: PbrKind; k?: number } = {}): G {
  const g = chunk(r[0], r[1], r[2], seed, opt.jit ?? 0.2, opt.detail ?? 0);
  tint(g, col, opt.k ?? 1, opt.pbr ?? "stone");
  if (opt.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...opt.rot)));
  g.translate(c[0], c[1], c[2]);
  return g;
}

export type Ell = { c: V3; r: V3; rot?: V3 };
export type ShellOpt = {
  /** number of plates on this mass */
  n: number;
  seed: number;
  /** plate colour by world-space outward normal / surface point / random 0..1 */
  col: (n: THREE.Vector3, p: THREE.Vector3, k: number) => string;
  /** core (what shows in the seams) colour: a string or a function of the core vertex y (local to the mass) */
  core: string | ((y: number) => string);
  corePbr?: PbrKind;
  pbr?: PbrKind;
  /** plate thickness as a fraction of plate size (chunkiness) */
  thick?: number;
  /** plate size multiplier (1 = just touching; smaller = wider glowing seams) */
  cover?: number;
  jit?: number;
  /** skip plates whose unit direction u matches (leave a hole for a gem / mouth) */
  skip?: (u: THREE.Vector3) => boolean;
  /** brightness jitter per plate */
  vary?: number;
  /** colour + surface of the plates' slanted walls (the cracks). Default: the core colour, darkened, stone. */
  seam?: string;
  seamPbr?: PbrKind;
};

/**
 * A rock mass: faceted core + `n` jittered plates tiled over the ellipsoid (Fibonacci spread, sized by the local
 * area so stretched ellipsoids stay covered). Returns the geometry list (merge it into a part).
 */
export function shell(e: Ell, o: ShellOpt): G[] {
  const out: G[] = [];
  const [rx, ry, rz] = e.r;
  const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(e.rot ?? [0, 0, 0])));
  const ctr = new THREE.Vector3(...e.c);
  const rand = rng(o.seed * 7 + 3);
  // core: a lumpy faceted ellipsoid a little inside the shell
  const core = chunk(rx * 0.9, ry * 0.9, rz * 0.9, o.seed + 991, 0.07, 0);
  const cp = core.getAttribute("position");
  const ca = new Float32Array(cp.count * 3);
  const cc = new THREE.Color();
  for (let i = 0; i < cp.count; i++) {
    cc.set(typeof o.core === "string" ? o.core : o.core(cp.getY(i) / (ry || 1)));
    ca[i * 3] = cc.r; ca[i * 3 + 1] = cc.g; ca[i * 3 + 2] = cc.b;
  }
  core.setAttribute("color", new THREE.BufferAttribute(ca, 3));
  surf(core, o.corePbr ?? "stone");
  core.applyMatrix4(rot);
  core.translate(ctr.x, ctr.y, ctr.z);
  out.push(core);
  const n = o.n, golden = Math.PI * (3 - Math.sqrt(5));
  const thick = o.thick ?? 0.42, cover = o.cover ?? 0.98, vary = o.vary ?? 0.22;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, rr = Math.sqrt(1 - y * y), th = golden * i + o.seed;
    const u = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr);
    // tiny jitter so the tiling is not a visible spiral
    u.x += (rand() - 0.5) * 0.12; u.y += (rand() - 0.5) * 0.12; u.z += (rand() - 0.5) * 0.12; u.normalize();
    const uw = u.clone().applyMatrix4(rot);
    if (o.skip && o.skip(uw)) { rand(); rand(); rand(); continue; }
    const J = rx * ry * rz * Math.hypot(u.x / rx, u.y / ry, u.z / rz);
    const s = 2 * Math.sqrt(J / n) * cover * (0.85 + rand() * 0.3);
    const nrm = new THREE.Vector3(u.x / (rx * rx), u.y / (ry * ry), u.z / (rz * rz)).normalize().applyMatrix4(rot).normalize();
    const pos = new THREE.Vector3(u.x * rx, u.y * ry, u.z * rz).applyMatrix4(rot).add(ctr);
    const t = s * thick;
    pos.addScaledVector(nrm, -t * 0.35);
    const k = 1 + (rand() - 0.5) * vary;
    const top = new THREE.Color(o.col(nrm, pos, rand())).multiplyScalar(k);
    const seam = new THREE.Color(o.seam ?? (typeof o.core === "string" ? o.core : o.core(0)));
    const g = slab(s * (0.85 + rand() * 0.3), t, o.seed * 131 + i, top, seam, PBR[o.pbr ?? "stone"], PBR[o.seamPbr ?? o.corePbr ?? "stone"], o.jit ?? 0.2);
    place(g, pos, nrm, rand() * Math.PI * 2);
    out.push(g);
  }
  return out;
}

/** Pick from a palette with the plate's random k. */
export const pal = (...cols: string[]) => (k: number) => cols[Math.min(cols.length - 1, Math.floor(k * cols.length))]!;

/** A row of knuckle chunks along +X at (y, z), for fists that plant on the ground. */
export function knuckles(n: number, w: number, y: number, z: number, size: number, seed: number, col: string, pbr: PbrKind = "stone"): G[] {
  return Array.from({ length: n }, (_, i) =>
    stone([(i / Math.max(1, n - 1) - 0.5) * w, y, z], [size, size * 0.85, size * 1.05], seed + i, col, { pbr, jit: 0.25, k: 0.9 + (i % 2) * 0.15 }));
}

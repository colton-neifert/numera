/**
 * Run 177 HULK v3 (Payton on v2: "not right colors or shape" + "fists bent legs muscle"). v2 built each mass from a
 * cloud of separate floating plates, which read as loose chunks with pale gaps. v3 makes every body part ONE SOLID,
 * closed, faceted mesh: a subdivided icosahedron per muscle mass, whose surface is split into big flat rock PLATES
 * (a Voronoi cell per plate, each pressed flat onto its own tilted plane and raised a little), with the CRACKS drawn
 * as the one-triangle-wide band where two plates meet (recessed into a groove, vertex-coloured, and on Magmahulk
 * glowing lava via the shared foe material's per-vertex glow). No gaps, no smooth spheres, no tan anywhere.
 * Muscle masses (deltoids, pecs, biceps, gorilla forearms, thick thighs) overlap as solids so their bulges read
 * through the plates. Legs are modelled with a bent knee, fists with knuckles + curled fingers.
 * Same part names / pivots as v2 (body, head, armL/R, legL/R) so foePose / foeBrain are unchanged.
 * iPad: one merged mesh per part, ~14-22k verts per hulk, built once per species and cached.
 */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { merge, paint, petal, surf, PBR } from "./foeGeo";
import { rng, stone, type V3 } from "./foeRock";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type P3 = readonly [number, number, number];

/** Species surface kit. */
export type Kit = {
  /** plate colour by outward normal / point / random 0..1 */
  col: (n: THREE.Vector3, p: THREE.Vector3, k: number) => string;
  /** crack colours (random pick per crack triangle) */
  crack: string[];
  crackPbr: P3;
  /** plates per m^2 of surface */
  dens: number;
  /** target triangle edge (m): the crack width */
  edge: number;
  /** plate relief (m) */
  relief: number;
  /** how deep the crack groove sinks (m) */
  groove: number;
  /** 0 = ellipsoid masses, 1 = rounded blocks */
  box?: number;
  /** crack width (m) */
  crackW: number;
  /** ember glow colour for "hot" masses (Magmahulk fists) */
  ember?: string;
};

/** One solid muscle / rock mass: an ellipsoid (centre, radii, euler rot). */
export type Mass = { c: V3; r: V3; rot?: V3; jit?: number; cells?: number; hot?: number; flat?: number; edge?: number; crackW?: number; box?: number };

const _v = new THREE.Vector3(), _w = new THREE.Vector3();

/**
 * A solid faceted rock mass, split into flat plates with cracks between them. Closed mesh, flat shaded,
 * vertex coloured, `pbr` tagged.
 */
export function rockMass(m: Mass, kit: Kit, seed: number): G {
  const [rx, ry, rz] = m.r;
  const rmax = Math.max(rx, ry, rz);
  const edge = m.edge ?? kit.edge;
  const detail = Math.max(1, Math.min(9, Math.round((rmax * 1.1) / edge) - 1));
  let ico: G = new THREE.IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  ico = mergeVertices(ico, 1e-5);
  const pos = ico.getAttribute("position") as THREE.BufferAttribute;
  const nv = pos.count;
  const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(m.rot ?? [0, 0, 0])));
  const ctr = new THREE.Vector3(...m.c);
  const R = rng(seed * 7919 + 13);
  // plate sites on the unit sphere (Fibonacci + jitter), count by surface area
  const area = 4 * Math.PI * Math.pow((Math.pow(rx * ry, 1.6) + Math.pow(rx * rz, 1.6) + Math.pow(ry * rz, 1.6)) / 3, 1 / 1.6);
  const nc = m.cells ?? Math.max(3, Math.round(area * kit.dens));
  const golden = Math.PI * (3 - Math.sqrt(5));
  const sites: THREE.Vector3[] = [], planeN: THREE.Vector3[] = [], lift: number[] = [], tone: number[] = [];
  for (let i = 0; i < nc; i++) {
    const y = 1 - ((i + 0.5) / nc) * 2, rr = Math.sqrt(1 - y * y), th = golden * i + seed;
    const u = new THREE.Vector3(Math.cos(th) * rr + (R() - 0.5) * 0.3, y + (R() - 0.5) * 0.3, Math.sin(th) * rr + (R() - 0.5) * 0.3).normalize();
    sites.push(new THREE.Vector3(u.x * rx, u.y * ry, u.z * rz));
    // plate plane normal: the ellipsoid normal at the site, tilted a touch so neighbouring plates catch light differently
    const n = new THREE.Vector3(u.x / (rx * rx), u.y / (ry * ry), u.z / (rz * rz)).normalize();
    n.x += (R() - 0.5) * 0.18; n.y += (R() - 0.5) * 0.18; n.z += (R() - 0.5) * 0.18;
    planeN.push(n.normalize());
    lift.push((0.4 + R() * 0.6) * kit.relief);
    tone.push(R());
  }
  // per vertex: base ellipsoid point + nearest / second-nearest plate
  const cell = new Int32Array(nv), cell2 = new Int32Array(nv);
  const P = new Float32Array(nv * 3);
  const flat = m.flat ?? 0.8, jit = m.jit ?? 0.03;
  const pw = 2 + 2.2 * (m.box ?? kit.box ?? 0);
  const sn = (x: number, r: number) => Math.sign(x) * Math.pow(Math.abs(x / r), pw - 1) / r;
  const base: THREE.Vector3[] = [];
  for (let i = 0; i < nv; i++) {
    _v.fromBufferAttribute(pos, i).normalize();
    const j = 1 + (R() - 0.5) * 2 * jit;
    // superellipsoid (pw > 2): squarer, blockier rock masses instead of balls
    const q = Math.pow(Math.pow(Math.abs(_v.x), pw) + Math.pow(Math.abs(_v.y), pw) + Math.pow(Math.abs(_v.z), pw), 1 / pw);
    const p = new THREE.Vector3((_v.x / q) * rx * j, (_v.y / q) * ry * j, (_v.z / q) * rz * j);
    let best = 0, bd = Infinity, sec = 0, sd = Infinity;
    for (let c = 0; c < nc; c++) {
      const d = p.distanceToSquared(sites[c]!);
      if (d < bd) { sd = bd; sec = best; bd = d; best = c; } else if (d < sd) { sd = d; sec = c; }
    }
    cell[i] = best; cell2[i] = sec;
    base.push(p);
  }
  // crack band: every vertex on a mixed (plate-boundary) triangle is slid to sit just w/2 inside its own plate,
  // so the boundary triangles collapse into a THIN strip (the crack) whatever the mesh density, then sinks (groove)
  const idx = ico.getIndex()!;
  const edgeV = new Uint8Array(nv);
  const dir = new THREE.Vector3(), mid = new THREE.Vector3();
  // bisector distance of vertex i to the plate boundary shared with plate o
  const bis = (i: number, o: number) => {
    const s1 = sites[cell[i]!]!, s2 = sites[o]!;
    dir.subVectors(s1, s2).normalize();
    mid.addVectors(s1, s2).multiplyScalar(0.5);
    return _w.copy(base[i]!).sub(mid).dot(dir);
  };
  const near = new Float32Array(nv).fill(Infinity);
  for (let t = 0; t < idx.count; t += 3) {
    const tri = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    if (cell[tri[0]!] === cell[tri[1]!] && cell[tri[1]!] === cell[tri[2]!]) continue;
    for (const v of tri) {
      edgeV[v] = 1;
      for (const u of tri) {
        if (cell[u] === cell[v]) continue;
        const e = bis(v, cell[u]!);
        if (e < near[v]!) { near[v] = e; cell2[v] = cell[u]!; }
      }
    }
  }
  const halfW = (m.crackW ?? kit.crackW) / 2;
  for (let i = 0; i < nv; i++) {
    const p = base[i]!;
    const s1 = sites[cell[i]!]!;
    if (edgeV[i]) {
      const e = bis(i, cell2[i]!);
      p.addScaledVector(dir, halfW - e);
      // back onto the ellipsoid shell
      const f = Math.pow(Math.pow(Math.abs(p.x / rx), pw) + Math.pow(Math.abs(p.y / ry), pw) + Math.pow(Math.abs(p.z / rz), pw), 1 / pw) || 1;
      p.multiplyScalar(1 / f);
    }
    const best = cell[i]!, n = planeN[best]!;
    // pull toward the plate plane (flat facets), then raise the plate; crack edges sink into a groove
    // move only along the local surface normal (no sideways slip, so the crack strip keeps its width)
    const nu = _w.set(sn(p.x, rx), sn(p.y, ry), sn(p.z, rz)).normalize().clone();
    const off = mid.copy(p).sub(s1).dot(n);
    const rmin = Math.min(rx, ry, rz);
    const t = THREE.MathUtils.clamp(-off / Math.max(0.6, n.dot(nu)), -0.12 * rmin, 0.12 * rmin);
    p.addScaledVector(nu, t * flat + (edgeV[i] ? -kit.groove : lift[best]!));
    P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z;
  }
  // build the flat-shaded, non-indexed result
  const nt = idx.count / 3;
  const out = new Float32Array(nt * 9), col = new Float32Array(nt * 9), pb = new Float32Array(nt * 9);
  const cc = new THREE.Color(), ember = new THREE.Color(kit.ember ?? "#ff6a10");
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3(), fn = new THREE.Vector3(), fc = new THREE.Vector3();
  const crackCols = kit.crack.map((s) => new THREE.Color(s));
  const rockPbr = PBR.stone;
  const hot = m.hot ?? 0;
  for (let t = 0; t < nt; t++) {
    const ia = idx.getX(t * 3), ib = idx.getX(t * 3 + 1), ic = idx.getX(t * 3 + 2);
    a.fromArray(P, ia * 3); b.fromArray(P, ib * 3); c3.fromArray(P, ic * 3);
    const isCrack = cell[ia] !== cell[ib] || cell[ib] !== cell[ic];
    fn.subVectors(c3, b).cross(_w.subVectors(a, b)).normalize().applyMatrix4(rot);
    fc.copy(a).add(b).add(c3).multiplyScalar(1 / 3).applyMatrix4(rot).add(ctr);
    let q: P3;
    if (isCrack) {
      cc.copy(crackCols[(ia * 31 + ib * 17) % crackCols.length]!);
      q = kit.crackPbr;
    } else {
      const k = tone[cell[ia]!]!;
      cc.set(kit.col(fn, fc, k)).multiplyScalar(0.88 + ((k * 7.31) % 1) * 0.24);
      q = rockPbr;
      // hot knuckles: forward / down facing plates smoulder ember orange
      if (hot > 0) {
        const h = Math.min(1, Math.max(0, fn.z * 0.7 - fn.y * 0.5) * hot);
        if (h > 0.05) { cc.lerp(ember, h * 0.45); q = [0.9, 0, h * 0.55]; }
      }
    }
    for (let v = 0; v < 3; v++) {
      const src = v === 0 ? a : v === 1 ? b : c3;
      out[t * 9 + v * 3] = src.x; out[t * 9 + v * 3 + 1] = src.y; out[t * 9 + v * 3 + 2] = src.z;
      col[t * 9 + v * 3] = cc.r; col[t * 9 + v * 3 + 1] = cc.g; col[t * 9 + v * 3 + 2] = cc.b;
      pb[t * 9 + v * 3] = q[0]; pb[t * 9 + v * 3 + 1] = q[1]; pb[t * 9 + v * 3 + 2] = q[2];
    }
  }
  ico.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(out, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("pbr", new THREE.BufferAttribute(pb, 3));
  g.applyMatrix4(rot);
  g.translate(ctr.x, ctr.y, ctr.z);
  g.computeVertexNormals();
  g.userData.keepNormals = true;
  return g;
}

/** Ellipsoid aligned from point a to point b (a limb segment), radii [side, half-length*k, depth]. */
function seg(a: V3, b: V3, rx: number, rz: number, over = 1.15, extra: Partial<Mass> = {}): Mass {
  const dy = b[1] - a[1], dz = b[2] - a[2], dx = b[0] - a[0];
  const len = Math.hypot(dx, dy, dz);
  // rotate local -Y onto (a->b): pitch about X, then roll about Z
  const pitch = Math.atan2(dz, -dy);
  const roll = Math.atan2(dx, Math.hypot(dy, dz));
  return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [rx, (len / 2) * over, rz], rot: [-pitch, 0, roll], ...extra };
}

export type ArmSpec = {
  /** shoulder (0,0,0) -> elbow -> wrist */
  elbow: V3; wrist: V3;
  upper: [number, number]; fore: [number, number];
  /** bicep bulge size (0 = none) */
  bicep: number;
  /** fist half-size [w, h, d] (centre just below the wrist) */
  fist: V3;
  fingers: number;
  hot?: number;
};
export type LegSpec = { knee: V3; ankle: V3; thigh: [number, number]; shin: [number, number]; foot: V3; footZ: number };

/** A thick arm: deltoid lives on the body; upper arm + bicep, a big gorilla forearm, a clenched fist with knuckles. */
function arm(s: ArmSpec, kit: Kit, seed: number, side: number): G {
  const [fw, fh, fd] = s.fist;
  const w = s.wrist;
  const fc: V3 = [w[0], w[1] - fh * 0.75, w[2] + fd * 0.15];
  const masses: Mass[] = [
    seg([0, 0.05, 0], s.elbow, s.upper[0], s.upper[1]),
    seg(s.elbow, w, s.fore[0], s.fore[1], 1.12),
    // forearm bulge just below the elbow (gorilla forearms: thicker than the upper arm)
    { c: [s.elbow[0] * 0.8 + w[0] * 0.2, s.elbow[1] * 0.7 + w[1] * 0.3, s.elbow[2] * 0.7 + w[2] * 0.3 + 0.03], r: [s.fore[0] * 1.02, s.fore[0] * 1.2, s.fore[1] * 1.0], box: 0.6 },
    // fist block (palm + back of hand)
    { c: fc, r: [fw, fh, fd], jit: 0.02, flat: 0.95, hot: s.hot },
  ];
  if (s.bicep > 0) masses.push({ c: [s.elbow[0] * 0.5, s.elbow[1] * 0.48, s.elbow[2] * 0.5 + s.upper[1] * 0.45], r: [s.bicep * 0.85, s.bicep * 1.25, s.bicep] });
  // fingers: n thick curled digits across the front of the fist (proximal down-forward, tip curling under) + knuckle ridge
  const n = s.fingers;
  const fr = (fw * 2 * 0.9) / n / 2;
  for (let i = 0; i < n; i++) {
    const x = fc[0] + (i / Math.max(1, n - 1) - 0.5) * fw * 1.5;
    const k: V3 = [x, fc[1] + fh * 0.35, fc[2] + fd * 0.82];
    masses.push({ c: k, r: [fr * 1.05, fr * 0.95, fr * 0.9], cells: 1, hot: (s.hot ?? 0) * 1.3, edge: fr * 2.5, jit: 0.08 }); // knuckle
    masses.push({ ...seg([x, k[1] - fr * 0.3, k[2] + fr * 0.2], [x, fc[1] - fh * 0.75, fc[2] + fd * 0.95], fr, fr * 1.05, 1.05), cells: 1, hot: (s.hot ?? 0) * 0.5, edge: fr * 2.5, jit: 0.06 });
    masses.push({ ...seg([x, fc[1] - fh * 0.8, fc[2] + fd * 0.9], [x, fc[1] - fh * 0.95, fc[2] + fd * 0.35], fr * 0.95, fr, 1.05), cells: 1, hot: (s.hot ?? 0) * 0.5, edge: fr * 2.5, jit: 0.06 });
  }
  // thumb on the inner side, folded across
  const tx = fc[0] - side * fw * 0.95;
  masses.push({ ...seg([tx, fc[1] + fh * 0.2, fc[2] + fd * 0.1], [fc[0] - side * fw * 0.55, fc[1] - fh * 0.35, fc[2] + fd * 0.85], fr * 1.05, fr * 1.05, 1.1), cells: 1, hot: (s.hot ?? 0) * 0.5, edge: fr * 2.5, jit: 0.06 });
  return merge(masses.map((m, i) => rockMass(m, kit, seed + i * 13)));
}

/** A short thick leg with a clearly bent knee (knee forward of the hip, ankle back under it) and a blocky foot. */
function leg(s: LegSpec, kit: Kit, seed: number): G {
  const [fw, fh, fd] = s.foot;
  const masses: Mass[] = [
    seg([0, 0.04, -0.02], s.knee, s.thigh[0], s.thigh[1], 1.18),
    { c: s.knee, r: [s.thigh[0] * 0.92, s.thigh[0] * 0.9, s.thigh[1] * 0.95] }, // knee cap boulder
    seg(s.knee, s.ankle, s.shin[0], s.shin[1], 1.18),
    { c: [s.ankle[0], s.ankle[1] - fh * 0.5, s.ankle[2] + s.footZ], r: [fw, fh, fd], flat: 0.95, jit: 0.02 },
  ];
  return merge(masses.map((m, i) => rockMass(m, kit, seed + i * 13)));
}

type Body3 = {
  kit: Kit; seed: number; hipY: number; shoulder: V3; hip: V3; head: V3;
  torso: Mass[]; skull: Mass[];
  eye: { col: string; x: number; y: number; z: number; r: number };
  arm: ArmSpec; leg: LegSpec;
  extra?: { body?: G[]; head?: G[]; arm?: G[]; leg?: G[] };
};

function hulk3(b: Body3): ModelDef {
  const k = b.kit;
  const bodyG = merge([...b.torso.map((m, i) => rockMass(m, k, b.seed + i * 17)), ...(b.extra?.body ?? [])]);
  const { x: ex, y: ey, z: ez, r: er } = b.eye;
  // eyes: hot faceted glowing chunks set into the face under the brow
  const eyes = [-1, 1].map((s) => stone([s * ex, ey, ez], [er * 1.25, er * 0.8, er * 0.6], b.seed + 300 + s, b.eye.col, { pbr: "glow", jit: 0.08, rot: [0, 0, s * 0.18] }));
  const headG = merge([...b.skull.map((m, i) => rockMass(m, k, b.seed + 200 + i * 11)), ...eyes, ...(b.extra?.head ?? [])]);
  const armG = (side: number) => merge([arm(b.arm, k, b.seed + 400 + side * 50, side), ...(b.extra?.arm ?? []).map((g) => g.clone())]);
  const legG = (side: number) => merge([leg(b.leg, k, b.seed + 500 + side * 50), ...(b.extra?.leg ?? []).map((g) => g.clone())]);
  const [sx, sy, sz] = b.shoulder, [hx, hy, hz] = b.hip;
  return {
    height: b.hipY + Math.max(...b.torso.map((e) => e.c[1] + e.r[1])),
    parts: [
      { name: "body", geo: bodyG, at: [0, b.hipY, 0] },
      { name: "head", geo: headG, at: b.head, parent: "body" },
      { name: "armL", geo: armG(-1), at: [-sx, sy, sz], parent: "body" },
      { name: "armR", geo: armG(1), at: [sx, sy, sz], parent: "body" },
      { name: "legL", geo: legG(-1), at: [-hx, hy, hz], parent: "body" },
      { name: "legR", geo: legG(1), at: [hx, hy, hz], parent: "body" },
    ],
  };
}

const pal = (...cols: string[]) => (k: number) => cols[Math.min(cols.length - 1, Math.floor(k * cols.length))]!;
const S3 = (v: V3, s: number): V3 => [v[0] * s, v[1] * s, v[2] * s];
const M = (c: V3, r: V3, rot?: V3, more: Partial<Mass> = {}): Mass => ({ c, r, rot, ...more });

/** Gorilla rig (Magmahulk / Thornhulk / Mossgolem): massive deltoids + pecs + hunched back, small sunk head, long arms. */
function gorilla(kit: Kit, seed: number, s: number, hot = 0): Omit<Body3, "eye" | "kit" | "seed"> {
  const ms = (m: Mass): Mass => ({ ...m, c: S3(m.c, s), r: S3(m.r, s) });
  return {
    hipY: 0.56 * s, shoulder: S3([0.86, 1.0, 0.1], s), hip: S3([0.32, 0.04, -0.04], s), head: S3([0, 1.02, 0.5], s),
    torso: [
      M([0, 0.14, -0.04], [0.44, 0.3, 0.36]), // pelvis
      M([0, 0.46, 0.1], [0.5, 0.36, 0.42]), // belly / abs
      M([0, 0.84, 0.1], [0.68, 0.42, 0.5]), // barrel chest
      M([-0.27, 0.84, 0.42], [0.33, 0.26, 0.2], [0.15, 0.25, 0.12]), M([0.27, 0.84, 0.42], [0.33, 0.26, 0.2], [0.15, -0.25, -0.12]), // pecs
      M([-0.7, 1.06, 0.08], [0.42, 0.38, 0.42], [0, 0, 0.35]), M([0.7, 1.06, 0.08], [0.42, 0.38, 0.42], [0, 0, -0.35]), // huge deltoids
      M([0, 1.16, -0.14], [0.56, 0.32, 0.44]), // hunched traps / upper back
      M([-0.36, 1.26, 0.12], [0.28, 0.2, 0.3]), M([0.36, 1.26, 0.12], [0.28, 0.2, 0.3]), // trap humps the head sinks between
    ].map(ms),
    skull: [
      M([0, 0.02, -0.02], [0.24, 0.22, 0.24], undefined, { box: 0.2 }),
      M([0, 0.13, 0.13], [0.27, 0.075, 0.12], [0.25, 0, 0], { cells: 2, box: 0.3 }), // heavy brow ridge
      M([0, -0.1, 0.1], [0.19, 0.11, 0.15], undefined, { cells: 2, box: 0.3 }), // blunt jaw block (no mouth)
    ].map(ms),
    arm: {
      elbow: S3([0.02, -0.6, 0.02], s), wrist: S3([0, -1.1, 0.08], s),
      upper: [0.25 * s, 0.27 * s], fore: [0.3 * s, 0.31 * s], bicep: 0.21 * s,
      fist: S3([0.27, 0.17, 0.25], s), fingers: 4, hot,
    },
    leg: { knee: S3([0.04, -0.27, 0.2], s), ankle: S3([0.02, -0.5, -0.02], s), thigh: [0.29 * s, 0.3 * s], shin: [0.22 * s, 0.23 * s], foot: S3([0.25, 0.09, 0.3], s), footZ: 0.1 * s },
  };
}

/** Magmahulk (Volcanic Golem): dark maroon basalt plates split by thin glowing lava cracks, hot fists, glowing eyes. */
export function magmahulk3(): ModelDef {
  // MAGMA_FID3: charcoal basalt + THICKER lava veins + round orange eye orbs (Volcanic Golem card)
  const rock = pal("#1a1410", "#2a2018", "#12100c", "#3a2a20", "#221810");
  const kit: Kit = {
    col: (_n, _p, k) => rock(k),
    crack: ["#ffe060", "#ffc028", "#ff9010", "#ff6010", "#ff4010"],
    crackPbr: [1, 0, 1.55],
    dens: 3.4, edge: 0.1, crackW: 0.028, box: 0.55, relief: 0.024, groove: 0.02,
    ember: "#ff7010",
  };
  const g = gorilla(kit, 11, 1, 0.95);
  // round glowing eye orbs (card) layered on head
  const orbs = [-1, 1].map((s) =>
    stone([s * 0.12, 0.06, 0.28], [0.09, 0.09, 0.09], 310 + s, "#ff9020", { pbr: "glow", jit: 0.05 }));
  return hulk3({
    ...g,
    kit,
    seed: 11,
    eye: { col: "#ffb028", x: 0.12, y: 0.055, z: 0.26, r: 0.07 },
    extra: { head: orbs },
  });
}

/** Thornhulk (Plant Golem stone-leaf): Payton card — smooth brown stone plates, yellow eyes, yellow chest emblem, 3-finger fists. */
export function thornhulk3(): ModelDef {
  // Run 177 THORN_FID: card browns (tan/umber plates), soft seams — not leafy crown, not orange gem alone.
  const st = pal("#8a6a48", "#7a5a3a", "#9a7a58", "#6a4e32", "#a88860", "#735638");
  const kit: Kit = {
    col: (_n, _p, k) => st(k),
    crack: ["#4a3420", "#3a2818", "#5a4028"],
    crackPbr: PBR.stone,
    dens: 3.4,
    edge: 0.07,
    crackW: 0.018,
    relief: 0.014,
    groove: 0.014,
  };
  const s = 0.94;
  const g = gorilla(kit, 23, s);
  g.arm = { ...g.arm, fingers: 3, fist: [0.28 * s, 0.16 * s, 0.24 * s] as [number, number, number] };
  // Small stone ear/horn nubs (card).
  const nubs = [-1, 1].map((sd) => stone([sd * 0.2 * s, 0.14 * s, 0.02], [0.07, 0.1, 0.07], 70 + sd, "#7a5a3a", { detail: 1 }));
  // Yellow skull/face chest emblem (card) over a soft glow plate.
  const plate = stone([0, 0.5 * s, 0.52 * s], [0.14, 0.12, 0.05], 60, "#6a4a2a", { detail: 1 });
  const emblem = stone([0, 0.5 * s, 0.56 * s], [0.09, 0.1, 0.04], 61, "#ffd040", { pbr: "glow", detail: 1 });
  const eyeSocket = stone([0, 0.54 * s, 0.58 * s], [0.035, 0.028, 0.02], 62, "#1a1008", { detail: 1 });
  // THORN_FID2: larger yellow eyes + clearer chest emblem (Plant Golem card)
  return hulk3({
    ...g,
    kit,
    seed: 23,
    eye: { col: "#ffe050", x: 0.11 * s, y: 0.06 * s, z: 0.26 * s, r: 0.07 },
    extra: { body: [plate, emblem, eyeSocket], head: nubs },
  });
}

/** Mossgolem (Plant Golem moss): Payton card exact — bright moss plates, tan seams, red eyes, orange chest core, pointed crest. */
export function mossgolem3(): ModelDef {
  // Run 177 MOSS_FID: sample card greens (light moss + yellow-tan undertones), not dark stone.
  const moss = pal("#6aaa3a", "#5a9a32", "#7aba48", "#4e8a2c", "#8ac858");
  const under = pal("#8a6a3a", "#7a5a30", "#9a7a48", "#6a4e28");
  const kit: Kit = {
    col: (n, _p, k) => (n.y > -0.15 ? moss(k) : under(k)),
    crack: ["#5a4828", "#4a3a20", "#6a5830"],
    crackPbr: PBR.stone,
    dens: 3.6,
    edge: 0.08,
    crackW: 0.02,
    relief: 0.018,
    groove: 0.016,
  };
  const s = 0.92;
  const g = gorilla(kit, 37, s);
  // MOSS_FID2: taller pointed twin horns + leafy crest (card silhouette)
  const crest = Array.from({ length: 5 }, (_, i) => {
    const l = surf(paint(petal(0.09, 0.42, 0.16, 4), i % 2 ? "#5a9a32" : "#7aba48", 0.05, 50 + i), "fur");
    l.rotateX(-1.15);
    l.rotateZ((i - 2) * 0.28);
    l.translate((i - 2) * 0.05, 0.26, 0.02);
    return l;
  });
  const horns = [-1, 1].map((s) => {
    const h = surf(paint(petal(0.07, 0.28, 0.12, 4), "#4e8a2c", 0.04, 70 + s), "fur");
    h.rotateX(-1.4);
    h.rotateZ(s * 0.55);
    h.translate(s * 0.12, 0.32, -0.02);
    return h;
  });
  const cheekMoss = Array.from({ length: 4 }, (_, i) => {
    const sd = i < 2 ? -1 : 1;
    const l = surf(paint(petal(0.07, 0.16, 0.2, 3), "#6aaa3a", 0.05, 60 + i), "fur");
    l.rotateY(sd * 0.9);
    l.translate(sd * 0.16, -0.02 + (i % 2) * 0.06, 0.1);
    return l;
  });
  // MOSS_FID3: brighter chest core + denser cheek/shoulder moss clumps (Plant Golem card)
  const core = stone([0, 0.48 * s, 0.55 * s], [0.125, 0.13, 0.09], 61, "#ff9020", { pbr: "glow", detail: 1 });
  const coreRim = stone([0, 0.48 * s, 0.5 * s], [0.15, 0.15, 0.045], 62, "#6a4a28", { detail: 1 });
  const shoulderMoss = Array.from({ length: 6 }, (_, i) => {
    const sd = i < 3 ? -1 : 1;
    const l = surf(paint(petal(0.08, 0.2, 0.22, 3), i % 2 ? "#6aaa3a" : "#8ac858", 0.05, 80 + i), "fur");
    l.rotateY(sd * 0.7);
    l.translate(sd * (0.42 + (i % 3) * 0.04), 0.55 + (i % 3) * 0.05, 0.18 - (i % 3) * 0.04);
    return l;
  });
  return hulk3({
    ...g,
    kit,
    seed: 37,
    // MOSS_FID3: larger glowing orange-red eyes (card)
    eye: { col: "#ff4020", x: 0.11 * s, y: 0.055 * s, z: 0.26 * s, r: 0.062 },
    extra: { body: [coreRim, core, ...shoulderMoss], head: [...crest, ...horns, ...cheekMoss] },
  });
}

/** Rubblehulk (Rock Golem): one big round grey boulder body with dark seams, face set into the front, stubby limbs. */
export function rubblehulk3(): ModelDef {
  // RUBBLE_FID2: Rock Golem — darker jagged grey, chest socket void, recessed yellow eye (card)
  const grey = pal("#6a6d70", "#5a5d60", "#787b7e", "#4e5154", "#707378", "#8a8d90");
  const kit: Kit = { col: (_n, _p, k) => grey(k), crack: ["#1a1c1e", "#121416", "#2a2c2e"], crackPbr: PBR.stone, dens: 4.4, edge: 0.12, crackW: 0.038, relief: 0.032, groove: 0.03 };
  const holes = [-1, 1].map((s) => stone([s * 0.17, 0.0, 0.2], [0.09, 0.075, 0.065], 80 + s, "#0a0a0c", { jit: 0.14 }));
  // dark circular chest socket / void (card)
  const socketRim = stone([0, 0.42, 0.58], [0.16, 0.16, 0.06], 88, "#3a3c40", { detail: 1 });
  const socketVoid = stone([0, 0.42, 0.62], [0.11, 0.11, 0.08], 89, "#08080a", { detail: 1 });
  return hulk3({
    kit, seed: 47, hipY: 0.42, shoulder: [0.80, 0.62, 0.0], hip: [0.32, 0.02, 0], head: [0, 0.78, 0.48],
    torso: [M([0, 0.55, 0], [0.86, 0.74, 0.74]), M([0, 0.12, 0.02], [0.58, 0.3, 0.52]), M([-0.54, 0.82, 0.05], [0.38, 0.36, 0.42]), M([0.54, 0.82, 0.05], [0.38, 0.36, 0.42])],
    // the face is part of the boulder: a brow ledge over two dark eye holes with yellow glints
    skull: [M([0, 0.1, 0.1], [0.34, 0.12, 0.16], [0.15, 0, 0], { cells: 3 })],
    eye: { col: "#ffe040", x: 0.17, y: 0.02, z: 0.30, r: 0.036 },
    arm: { elbow: [0, -0.4, 0.02], wrist: [0, -0.76, 0.06], upper: [0.23, 0.25], fore: [0.26, 0.27], bicep: 0.18, fist: [0.26, 0.16, 0.24], fingers: 3 },
    leg: { knee: [0.02, -0.17, 0.12], ankle: [0, -0.32, -0.01], thigh: [0.25, 0.26], shin: [0.21, 0.22], foot: [0.25, 0.08, 0.28], footZ: 0.08 },
    extra: { head: holes, body: [socketRim, socketVoid] },
  });
}

/** Cairn Titan (Stone Talus): an upright humanoid of big angular grey stones, small rock head with orange eyes, ore on its back. */
export function cairntitan3(): ModelDef {
  // CAIRN_FID3: Stone Talus — bigger dark eye sockets + larger orange glow eyes (card)
  const grey = pal("#73767a", "#686b6e", "#5c5f62", "#7e8184", "#8a8d90");
  const kit: Kit = { col: (_n, _p, k) => grey(k), crack: ["#2e3032", "#282a2c", "#1e2022"], crackPbr: PBR.stone, dens: 3.2, edge: 0.12, crackW: 0.036, relief: 0.03, groove: 0.032 };
  const ore = [0, 1, 2].map((i) => stone([(i - 1) * 0.14, 1.12 + (i % 2) * 0.12, -0.46], [0.09, 0.13, 0.07], 90 + i, "#40e0ff", { pbr: "glow", rot: [0.3, 0, (i - 1) * 0.4] }));
  // brow ledge + dark sockets (card hollow eyes) then orange glow sits in eye param
  const brow = stone([0, 0.20, 0.22], [0.22, 0.07, 0.10], 94, "#5c5f62", { detail: 1 });
  const sockets = [-1, 1].map((s) => stone([s * 0.12, 0.10, 0.30], [0.09, 0.08, 0.05], 94 + s, "#1a1814", { detail: 1 }));
  const faceCore = stone([0, 0.04, 0.32], [0.05, 0.045, 0.04], 95, "#ff9a28", { pbr: "glow", detail: 1 });
  const ears = [-1, 1].map((s) => stone([s * 0.22, 0.22, -0.02], [0.07, 0.12, 0.07], 96 + s, "#686b6e", { detail: 1 }));
  return hulk3({
    kit, seed: 59, hipY: 0.95, shoulder: [0.84, 1.28, 0.0], hip: [0.34, 0.0, 0], head: [0, 1.52, 0.12],
    torso: [
      M([0, 0.1, 0], [0.50, 0.24, 0.38]), // hip stone
      M([0, 0.5, 0.02], [0.52, 0.28, 0.38], [0, 0.3, 0]), // belly stone
      M([0, 0.98, 0.04], [0.74, 0.36, 0.46], [0, -0.2, 0.05]), // chest slab — wider
      M([-0.28, 0.98, 0.36], [0.32, 0.26, 0.18]), M([0.28, 0.98, 0.36], [0.32, 0.26, 0.18]), // pec slabs
      M([-0.66, 1.26, 0], [0.38, 0.32, 0.36]), M([0.66, 1.26, 0], [0.38, 0.32, 0.36]), // shoulder stones
    ].map((m) => ({ ...m, flat: 0.9 })),
    skull: [M([0, 0.12, 0], [0.30, 0.26, 0.28], undefined, { flat: 0.9 }), M([0, 0.06, 0.22], [0.26, 0.12, 0.16], [0.25, 0, 0], { cells: 2 })], // protruding jaw
    eye: { col: "#ffb028", x: 0.12, y: 0.10, z: 0.34, r: 0.072 },
    arm: { elbow: [0, -0.58, 0.0], wrist: [0, -1.05, 0.08], upper: [0.24, 0.26], fore: [0.27, 0.28], bicep: 0.19, fist: [0.30, 0.20, 0.28], fingers: 3 },
    leg: { knee: [0.03, -0.42, 0.14], ankle: [0, -0.74, -0.02], thigh: [0.27, 0.29], shin: [0.24, 0.26], foot: [0.28, 0.1, 0.34], footZ: 0.09 },
    extra: { body: ore, head: [brow, ...sockets, faceCore, ...ears] },
  });
}

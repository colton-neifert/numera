/**
 * Run 376: waterfall meshes — irregular falling-water ribbons and a short lip shelf.
 * The Oakstead cliff itself uses the accepted 371d cliffMesh in fieldLedgeArt.
 */
import * as THREE from "three";
import { smoothByPosition, subdivideRock } from "./rockMat";

function hash01(a: number, b: number) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Several staggered, jagged ribbons of falling water. Edges break, widths pinch and bulge,
 * some strands stop short — not one even rectangle.
 */
export function curtainGeo(w: number, h: number, seed = 1, ribbons?: number) {
  const n = ribbons ?? Math.max(4, Math.min(7, Math.round(3 + w * 0.4)));
  const pos: number[] = [];
  const uv: number[] = [];
  const rows = Math.min(22, Math.max(10, Math.round(10 + h * 0.25)));
  const push = (x: number, y: number, z: number, u: number, v: number) => {
    pos.push(x, y, z);
    uv.push(u, v);
  };
  const quad = (
    x0: number, y0: number, z0: number, u0: number, v0: number,
    x1: number, y1: number, z1: number, u1: number, v1: number,
    x2: number, y2: number, z2: number, u2: number, v2: number,
    x3: number, y3: number, z3: number, u3: number, v3: number,
  ) => {
    push(x0, y0, z0, u0, v0); push(x1, y1, z1, u1, v1); push(x2, y2, z2, u2, v2);
    push(x0, y0, z0, u0, v0); push(x2, y2, z2, u2, v2); push(x3, y3, z3, u3, v3);
  };
  for (let r = 0; r < n; r++) {
    const cx = (r / Math.max(1, n - 1) - 0.5) * w * 0.7 + (hash01(r, seed + 1) - 0.5) * w * 0.1;
    const hw = w * (0.08 + hash01(r, seed + 2) * 0.15);
    const top = h * 0.5 - hash01(r, seed + 3) * h * 0.03;
    // some ribbons hang short or split before the foot
    const short = hash01(r, seed + 4) > 0.62 ? 0.12 + hash01(r, seed + 14) * 0.2 : 0.02;
    const bot = -h * 0.5 + short * h;
    const zBase = 0.04 + hash01(r, seed + 5) * 0.28;
    const bow = 0.18 + hash01(r, seed + 6) * 0.5;
    const freq = 1.1 + hash01(r, seed + 7) * 1.4;
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows;
      const t1 = (i + 1) / rows;
      const y0 = top + (bot - top) * t0;
      const y1 = top + (bot - top) * t1;
      const jag0 = 0.7 + hash01(r * 17 + i, seed) * 0.7;
      const jag1 = 0.7 + hash01(r * 17 + i + 1, seed) * 0.7;
      const pinch0 = 0.7 + 0.45 * Math.sin(t0 * Math.PI * freq) + (hash01(i, r + 20) - 0.5) * 0.25;
      const pinch1 = 0.7 + 0.45 * Math.sin(t1 * Math.PI * freq) + (hash01(i + 1, r + 20) - 0.5) * 0.25;
      const xL0 = cx - hw * jag0 * Math.max(0.35, pinch0);
      const xR0 = cx + hw * jag0 * Math.max(0.35, pinch0);
      const xL1 = cx - hw * jag1 * Math.max(0.35, pinch1);
      const xR1 = cx + hw * jag1 * Math.max(0.35, pinch1);
      const z0 = zBase + Math.sin(t0 * Math.PI) * bow + (hash01(i, r + 30) - 0.5) * 0.1;
      const z1 = zBase + Math.sin(t1 * Math.PI) * bow + (hash01(i + 1, r + 30) - 0.5) * 0.1;
      const v0 = 1 - t0;
      const v1 = 1 - t1;
      quad(xL0, y0, z0, 0, v0, xR0, y0, z0, 1, v0, xR1, y1, z1, 1, v1, xL1, y1, z1, 0, v1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Thin strands that stay closer to the rock, with a little wander. */
export function rivuletGeo(w: number, h: number, seed = 11, n = 3) {
  return curtainGeo(w * 0.55, h * (0.72 + hash01(seed, 2) * 0.12), seed + 9, n);
}

/** A short water run sitting on land, pts are world (x,y,z). */
export function runStripGeo(pts: [number, number, number][], half: number) {
  const pos: number[] = [];
  const edge: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const l0x = a[0] + nx * half, l0z = a[2] + nz * half;
    const r0x = a[0] - nx * half, r0z = a[2] - nz * half;
    const l1x = b[0] + nx * half, l1z = b[2] + nz * half;
    const r1x = b[0] - nx * half, r1z = b[2] - nz * half;
    const y0 = a[1], y1 = b[1];
    pos.push(l0x, y0, l0z, r0x, y0, r0z, r1x, y1, r1z, l0x, y0, l0z, r1x, y1, r1z, l1x, y1, l1z);
    edge.push(1, 1, 1, 1, 1, 1);
    // a thin inner strip so the middle isn't all shoreline
    const ih = half * 0.35;
    const il0x = a[0] + nx * ih, il0z = a[2] + nz * ih;
    const ir0x = a[0] - nx * ih, ir0z = a[2] - nz * ih;
    const il1x = b[0] + nx * ih, il1z = b[2] + nz * ih;
    const ir1x = b[0] - nx * ih, ir1z = b[2] - nz * ih;
    pos.push(il0x, y0 + 0.01, il0z, ir0x, y0 + 0.01, ir0z, ir1x, y1 + 0.01, ir1z, il0x, y0 + 0.01, il0z, ir1x, y1 + 0.01, ir1z, il1x, y1 + 0.01, il1z);
    edge.push(0, 0, 0, 0, 0, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.computeVertexNormals();
  return g;
}

const GRASS_TOP = new THREE.Color("#5c8a38");
const TAN = new THREE.Color("#a8875c");
const TAN2 = new THREE.Color("#8f6f48");

/**
 * A small creek with an opaque wet bed and visible water: two strips, both lifted off
 * the ground and polygon-offset so they never z-fight terrain. pts: world [x, yBed, z].
 * waterLift raises the water over the bed. Water gets vertex colours (lighter centre streaks).
 */
export function creekGeo(pts: [number, number, number][], half: number, bedHalf: number, waterLift = 0.08) {
  const mk = (h: number, lift: number, water: boolean) => {
    const pos: number[] = [];
    const col: number[] = [];
    const uv: number[] = [];
    const c = new THREE.Color();
    const deep = new THREE.Color("#2f5f86");
    const lite = new THREE.Color("#7fb2d2");
    const bed = new THREE.Color("#3a3526");
    const bed2 = new THREE.Color("#4d4630");
    let along = 0;
    const N = 4;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!, b = pts[i + 1]!;
      const dx = b[0] - a[0], dz = b[2] - a[2];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      for (let k = 0; k < N; k++) {
        const s0 = -1 + (2 * k) / N, s1 = -1 + (2 * (k + 1)) / N;
        const wob = (sv: number, t: number) => sv * h * (1 + 0.12 * Math.sin((along + t * len) * 0.9 + sv * 2));
        const P = (pt: [number, number, number], sv: number, t: number) => {
          const ww = wob(sv, t);
          return [pt[0] + nx * ww, pt[1] + lift, pt[2] + nz * ww] as const;
        };
        const q = [P(a, s0, 0), P(a, s1, 0), P(b, s1, 1), P(b, s0, 1)];
        const shade = (sv: number, t: number) => {
          const r = hash01(Math.round((along + t * len) * 2), Math.round(sv * 7 + 9));
          if (water) {
            const centre = 1 - Math.abs(sv);
            c.copy(deep).lerp(lite, Math.min(1, centre * 0.55 + (r > 0.7 ? 0.35 : 0) + (Math.abs(sv) > 0.85 ? 0.3 : 0)));
          } else c.copy(bed).lerp(bed2, r);
          return [c.r, c.g, c.b];
        };
        const cs = [shade(s0, 0), shade(s1, 0), shade(s1, 1), shade(s0, 1)];
        const us = [[s0 * 0.5 + 0.5, along], [s1 * 0.5 + 0.5, along], [s1 * 0.5 + 0.5, along + len], [s0 * 0.5 + 0.5, along + len]];
        for (const j of [0, 1, 2, 0, 2, 3]) {
          pos.push(q[j]![0], q[j]![1], q[j]![2]);
          col.push(...cs[j]!);
          uv.push(us[j]![0]!, us[j]![1]! * 0.25);
        }
      }
      along += len;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    // Strips are built facing either way; make every normal point up so lighting is right.
    const n = g.getAttribute("normal")!;
    for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return g;
  };
  return { bed: mk(bedHalf, 0, false), water: mk(half, waterLift, true) };
}

/** Opaque-enough creek water and wet bed (the river shader goes clear on shallow water over grass). */
const creekMats: { bed?: THREE.Material; water?: THREE.Material } = {};
export function creekBedMaterial() {
  return (creekMats.bed ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
export function creekWaterMaterial() {
  return (creekMats.water ??= new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    emissive: new THREE.Color("#10283a"),
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    depthWrite: false,
  }));
}

/** Water spilling over a lip: a ribbon following pts (world), uv.v runs 1 at the top to 0 at the bottom. */
export function spillGeo(pts: [number, number, number][], half: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1], pts[i + 1]![2] - pts[i]![2]);
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    const seg = Math.hypot(dx, b[1] - a[1], dz);
    const v0 = 1 - run / total, v1 = 1 - (run + seg) / total;
    const h0 = half * (1 + 0.15 * Math.sin(i * 1.7)), h1 = half * (1 + 0.15 * Math.sin((i + 1) * 1.7));
    const q = [
      [a[0] - nx * h0, a[1], a[2] - nz * h0, 0, v0],
      [a[0] + nx * h0, a[1], a[2] + nz * h0, 1, v0],
      [b[0] + nx * h1, b[1], b[2] + nz * h1, 1, v1],
      [b[0] - nx * h1, b[1], b[2] - nz * h1, 0, v1],
    ];
    for (const j of [0, 1, 2, 0, 2, 3]) {
      pos.push(q[j]![0]!, q[j]![1]!, q[j]![2]!);
      uv.push(q[j]![3]!, q[j]![4]!);
    }
    run += seg;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function lipShelfGeo(w: number, d: number, thick = 0.85) {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const NU = 8, NV = 4;
  const paint = (ny: number, rnd: number) => {
    if (ny > 0.65) tmp.copy(GRASS_TOP).lerp(TAN, rnd * 0.3);
    else tmp.copy(TAN).lerp(TAN2, rnd * 0.6);
  };
  const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const ny = e1z * e2x - e1x * e2z;
    const nx = e1y * e2z - e1z * e2y;
    const nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    paint(Math.abs(ny / len), hash01(ax * 2, cz * 2));
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };
  const xAt = (i: number) => (i / NU - 0.5) * w + (hash01(i, 3) - 0.5) * 0.35;
  const zAt = (j: number) => -d + (j / NV) * (d + 0.25) + (hash01(j, 8) - 0.5) * 0.12;
  const yTop = (i: number, j: number) => (hash01(i, j + 4) - 0.5) * 0.1;
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const x0 = xAt(i), x1 = xAt(i + 1);
      const z0 = zAt(j), z1 = zAt(j + 1);
      tri(x0, yTop(i, j), z0, x1, yTop(i + 1, j), z0, x0, yTop(i, j + 1), z1);
      tri(x1, yTop(i + 1, j), z0, x1, yTop(i + 1, j + 1), z1, x0, yTop(i, j + 1), z1);
    }
  }
  // short front and side walls so the shelf has a lip, not a paper top
  for (let i = 0; i < NU; i++) {
    const x0 = xAt(i), x1 = xAt(i + 1);
    const z = zAt(NV);
    const y0 = yTop(i, NV), y1 = yTop(i + 1, NV);
    tri(x0, y0, z, x1, y1, z, x0, -thick, z + 0.05);
    tri(x1, y1, z, x1, -thick, z + 0.05, x0, -thick, z + 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return smoothByPosition(subdivideRock(g, { amp: 0.08, freq: 0.35 }), 48);
}

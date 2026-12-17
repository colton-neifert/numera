import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 158 BUG19 (Payton): the far mountains were single smooth cones (a pink pyramid in the dusk sky). This is a
 * faceted range: a broken main peak with jagged ridgelines, two shoulder peaks, darker rock faces and a snow cap.
 * Unit size (radius 1, height 1, base at y 0); scale it. Cached per seed; vertex colours, flat shaded.
 */
const cache = new Map<string, THREE.BufferGeometry>(); // NUM-88 shape: rounded painterly peaks
function rnd(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// Run 158 BRIEF19_MOUNTAINS: smooth, high-res landforms instead of flat-shaded facets. A value-noise fbm (by
// position, so the cone's seam welds) pushes ridged spurs and gullies out of the slopes; strata bands and a
// slope test colour ledges lighter, steep faces darker, grassy feet greener and snow only where it can lie.
function hash3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
    L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}
function ridged(x: number, y: number, z: number) {
  let a = 0.5, f = 1, sum = 0;
  for (let o = 0; o < 4; o++) {
    const n = 1 - Math.abs(vnoise(x * f, y * f, z * f) * 2 - 1);
    sum += n * n * a;
    a *= 0.5;
    f *= 2.07;
  }
  return sum;
}
const GRASS = new THREE.Color("#6f7f4a");
function peak(seed: number, r: number, h: number, ox: number, oz: number, rock: THREE.Color, snow: THREE.Color, snowLine: number) {
  const g = new THREE.ConeGeometry(r, h, 40, 18);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const m = mergeVertices(g);
  g.dispose();
  const p = m.getAttribute("position");
  const so = seed * 3.17;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y + h / 2) / h; // 0 base .. 1 tip
    const rad = Math.hypot(x, z);
    if (rad < 1e-4) {
      // NUM-88: a soft rounded summit, not a needle tip.
      p.setXYZ(i, ox, h * (0.9 + (hash3(seed, 1, 2) - 0.5) * 0.03), oz);
      continue;
    }
    const nx = x / rad, nz = z / rad;
    // Concave profile: steep upper faces, a long apron at the foot.
    // NUM-88 PAINTERLY_PEAKS (Kal t1472u: sharp pointy cone mountains): rounded summits and shoulders. The upper
    // part follows a dome (sqrt) profile so the top is broad and soft, easing into the old concave apron lower down;
    // long layered ridges run down the slopes instead of jagged spikes.
    const dome = r * Math.sqrt(Math.max(0, 1 - t * t)) * 0.92;
    const cone = r * Math.pow(1 - t, 1.25) * (1 + 0.12 * (1 - t));
    const prof = Math.max(cone, dome * (0.55 + 0.45 * t) + cone * 0.35) * (t > 0.55 ? 1 : 1);
    const ridge = Math.sin(Math.atan2(nz, nx) * 3.0 + so) * 0.06 * Math.sin(t * Math.PI);
    const q = 2.2 / Math.max(r, 0.2);
    const n = ridged(nx * 1.6 + so, t * 2.4, nz * 1.6 - so);
    const d = 1 + (n - 0.45) * 0.55 * (0.35 + (1 - t) * 0.65) + (vnoise(x * q * 3 + so, y * q * 3, z * q * 3) - 0.5) * 0.12;
    const yy = y + h / 2 + (vnoise(nx * 3 + so, t * 5, nz * 3) - 0.5) * h * 0.05 * Math.sin(t * Math.PI);
    p.setXYZ(i, nx * prof * (d + ridge) + ox, yy, nz * prof * (d + ridge) + oz);
  }
  m.computeVertexNormals();
  const nrm = m.getAttribute("normal");
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const up = nrm.getY(i);
    const t = y / h;
    const band = 0.5 + 0.5 * Math.sin(t * 34 + vnoise(p.getX(i) * 0.8 + so, t * 3, p.getZ(i) * 0.8) * 5);
    c.copy(rock).multiplyScalar(0.74 + band * 0.22 + (up - 0.5) * 0.28);
    if (t < 0.2) c.lerp(GRASS, (0.2 - t) / 0.2 * Math.max(0, up));
    const sl = snowLine * (0.9 + vnoise(p.getX(i) * 1.3 + so, 0, p.getZ(i) * 1.3) * 0.2);
    // NUM-88: snow lies in soft blended patches that follow the slope, with a feathered lower edge (no sharp white cap).
    const snowPatch = 0.75 + vnoise(p.getX(i) * 2.1 + so, p.getZ(i) * 2.1 - so, t * 1.5) * 0.5;
    if (t > sl - 0.08 && up > 0.22) {
      const sk = Math.min(1, Math.max(0, (t - sl + 0.08) * 4.5)) * Math.min(1, (up - 0.22) * 2.2) * Math.min(1, snowPatch);
      c.lerp(snow, sk * 0.92);
    }
    col.set([c.r, c.g, c.b], i * 3);
  }
  m.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return m;
}
export function mountainGeo(seed: number, rockHex = "#8a94a4", snowHex = "#f2f2ee") {
  const key = `${seed}:${rockHex}:${snowHex}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rock = new THREE.Color(rockHex);
  const snow = new THREE.Color(snowHex);
  const parts = [
    peak(seed, 1, 1, 0, 0, rock, snow, 0.76),
    peak(seed + 9, 0.62, 0.68, -0.62 - rnd(seed) * 0.2, 0.12, rock, snow, 0.56),
    peak(seed + 17, 0.55, 0.56 + rnd(seed + 2) * 0.12, 0.66, -0.1, rock, snow, 0.5),
  ];
  const g = mergeGeometries(parts)!;
  cache.set(key, g);
  return g;
}

export function Mountain({ seed, r, h, position, rotation = 0, rock, snow, fog = true }: { seed: number; snow?: string; r: number; h: number; position: [number, number, number]; rotation?: number; rock?: string; fog?: boolean }) {
  const geo = useMemo(() => mountainGeo(seed, rock, snow), [seed, rock, snow]);
  return (
    <mesh geometry={geo} position={position} rotation={[0, rotation, 0]} scale={[r, h, r]}>
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0} fog={fog} />
    </mesh>
  );
}

/**
 * Run 158 BRIEF19_TERRAIN: a grassy hill as a landform that grows out of the ground (radial grid, soft shoulder
 * falloff, noise-broken outline and a couple of spurs), not a cone stump. Base ring at y 0 sinks below the field.
 */
const moundCache = new Map<string, THREE.BufferGeometry>();
export function moundGeo(seed: number, r: number, h: number, hex: string) {
  const key = `${seed}:${r}:${h}:${hex}`;
  const hit = moundCache.get(key);
  if (hit) return hit;
  const RINGS = 14, SEGS = 40;
  const pos: number[] = [];
  const col: number[] = [];
  const base = new THREE.Color(hex);
  const dark = base.clone().multiplyScalar(0.72);
  const lite = base.clone().lerp(new THREE.Color("#d8d890"), 0.18);
  const c = new THREE.Color();
  const so = seed * 1.91;
  for (let i = 0; i <= RINGS; i++) {
    for (let j = 0; j < SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2;
      const u = i / RINGS;
      const ca = Math.cos(a), sa = Math.sin(a);
      const edge = 1 + (vnoise(ca * 1.4 + so, sa * 1.4, 0.5) - 0.5) * 0.45;
      const rr = u * r * edge;
      const fall = Math.pow(Math.max(0, 1 - u * u), 1.6);
      const spur = ridged(ca * 1.2 + so, u * 1.5, sa * 1.2) * 0.35;
      const y = i === RINGS ? -2 : h * fall * (0.85 + spur) + (vnoise(ca * 4 + so, u * 4, sa * 4) - 0.5) * h * 0.06;
      pos.push(ca * rr, y, sa * rr);
      const t = y / h;
      c.copy(base).lerp(t > 0.6 ? lite : dark, Math.abs(t - 0.6) * 0.6 + (vnoise(ca * 6 + so, u * 6, sa * 6) - 0.5) * 0.25);
      col.push(c.r, c.g, c.b);
    }
  }
  pos.push(0, h * (0.86 + ridged(so, 0, so) * 0.2), 0);
  col.push(lite.r, lite.g, lite.b);
  const idx: number[] = [];
  const top = (RINGS + 1) * SEGS;
  for (let j = 0; j < SEGS; j++) idx.push(top, (j + 1) % SEGS, j);
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SEGS; j++) {
      const a = i * SEGS + j, b = i * SEGS + ((j + 1) % SEGS), cc = (i + 1) * SEGS + j, d = (i + 1) * SEGS + ((j + 1) % SEGS);
      idx.push(a, b, cc, b, d, cc);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  moundCache.set(key, g);
  return g;
}

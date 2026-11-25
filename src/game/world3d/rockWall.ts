import * as THREE from "three";

/** Deterministic 0..1 hash of a grid vertex, so neighbouring pieces share their seam heights. */
export function hash2(ix: number, iz: number) {
  const v = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export type WallRow = {
  /** z offset from the wall's centre line. */
  d: number;
  /** Share of the crest height at this row; ≤ 0 means a foot row, buried just under the ground. */
  k: number;
};

export type FacetPaint = (o: { cy: number; ny: number; rel: number; rnd: number; out: THREE.Color }) => void;

/**
 * Faceted low-poly rock wall running along x at `zc`. Each `step` column is a 3-wide vertex grid across
 * `rows`; seam vertices hash on world x, so neighbours meet. Open columns are skipped and the cut faces
 * are closed, so gaps read as gorges. Colours are per face (flat), picked by `paint`.
 */
export function rockWallGeo(o: {
  zc: number;
  x0: number;
  x1: number;
  step: number;
  rows: WallRow[];
  ground: (x: number, z: number) => number;
  crest: (x: number, base: number) => number;
  open: (x: number) => boolean;
  paint: FacetPaint;
  jitter?: number;
  seed?: number;
  /** Optional per-vertex crest share 0..1: when set, open columns are built too and carved down to the ground
   *  wherever this falls to 0 (gorges follow the real paths instead of whole columns going missing). */
  carve?: (x: number, z: number) => number;
}) {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const J = o.jitter ?? 6;
  const seed = o.seed ?? 0;
  const half = o.step * 0.5 + 1;
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    const ny = Math.abs(e1.cross(e2).normalize().y);
    const cy = (a.y + b.y + c.y) / 3;
    const g = (o.ground(a.x, a.z) + o.ground(c.x, c.z)) * 0.5;
    const rnd = hash2(Math.round(a.x * 3 + c.z) + seed, Math.round(b.z * 3 + c.x));
    o.paint({ cy, ny, rel: cy - g, rnd, out: tmp });
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };
  const vy = (x: number, z: number, r: number) => {
    const base = o.ground(x, z);
    const row = o.rows[r]!;
    if (row.k <= 0) return base - 1.5;
    const ix = Math.round(x / (o.step * 0.5)) + seed;
    const top = o.crest(x, base);
    const cv = o.carve ? o.carve(x, z) : 1;
    if (cv <= 0.01) return base - 1.5;
    const kk = row.k * cv;
    return base + (top - base) * kk + (hash2(ix, r) - 0.5) * J * kk;
  };
  for (let x = o.x0; x <= o.x1; x += o.step) {
    if (!o.carve && o.open(x)) continue;
    const xs = [x - half, x, x + half];
    const g = xs.map((vx) =>
      o.rows.map((row, r) => {
        const z = o.zc + row.d;
        const shift = row.k > 0 && vx === x ? (hash2(Math.round(x) + seed, r + 9) - 0.5) * o.step * 0.4 : 0;
        return new THREE.Vector3(vx + shift, vy(vx, z, r), z);
      }),
    );
    for (let i = 0; i < 2; i++)
      for (let r = 0; r < o.rows.length - 1; r++) {
        const a = g[i]![r]!, b = g[i + 1]![r]!, c = g[i + 1]![r + 1]!, d = g[i]![r + 1]!;
        if ((i + r) % 2) {
          tri(a, d, b);
          tri(b, d, c);
        } else {
          tri(a, d, c);
          tri(a, c, b);
        }
      }
    for (const i of [0, 2]) {
      for (let r = 0; r < o.rows.length - 1; r++) {
        const a = g[i]![r]!, d = g[i]![r + 1]!;
        const a0 = new THREE.Vector3(a.x, o.ground(a.x, a.z) - 2, a.z);
        const d0 = new THREE.Vector3(d.x, o.ground(d.x, d.z) - 2, d.z);
        if (i === 0) {
          tri(a0, d0, d);
          tri(a0, d, a);
        } else {
          tri(a0, d, d0);
          tri(a0, a, d);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * High-resolution drawing of only the visible part of the zoomed world map.
 * Everything here is prepared on the first zoom, so opening the whole map costs no extra drawing time.
 */
import { vnoise } from "./world3d/island/islandShape";
import { mapBoxProjector, mapUnproject, type MapView } from "./worldMapView";

export type DetailSource = {
  W: number;
  H: number;
  base: Uint8ClampedArray;
  coast: Uint8Array; // 0 land, 1 water, 2 river, 3 tiny pond, 4 small pond
};

export const DETAIL_MAX_PIXELS = 1_850_000;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export type RGBOut = [number, number, number];

function* edt(features: Uint8Array, value: number, W: number, H: number): Generator<void, Float32Array, void> {
  const out = new Float32Array(W * H);
  for (let n = 0; n < out.length; n++) out[n] = features[n] === value ? 0 : 1e8;
  const len = Math.max(W, H);
  const f = new Float64Array(len), d = new Float64Array(len), z = new Float64Array(len + 1);
  const v = new Int32Array(len);
  const line = (n: number, start: number, stride: number) => {
    for (let q = 0; q < n; q++) f[q] = out[start + q * stride]!;
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let p = v[k]!;
      let s = (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p);
      while (s <= z[k]! && k > 0) {
        k--;
        p = v[k]!;
        s = (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p);
      }
      k++;
      v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1]! < q) k++;
      const p = v[k]!;
      d[q] = (q - p) * (q - p) + f[p]!;
      out[start + q * stride] = d[q]!;
    }
  };
  for (let j = 0; j < H; j++) {
    line(W, j * W, 1);
    if ((j & 31) === 31) yield;
  }
  for (let i = 0; i < W; i++) {
    line(H, i, W);
    if ((i & 63) === 63) yield;
  }
  return out;
}

function* blur(a: Float32Array, W: number, H: number, passes: number): Generator<void, void, void> {
  const b = new Float32Array(a.length);
  for (let pass = 0; pass < passes; pass++) {
    for (let j = 0; j < H; j++) {
      const o = j * W;
      for (let i = 0; i < W; i++) {
        const l = a[o + (i > 0 ? i - 1 : 0)]!, r = a[o + (i < W - 1 ? i + 1 : W - 1)]!;
        b[o + i] = (l + 2 * a[o + i]! + r) * 0.25;
      }
    }
    yield;
    for (let j = 0; j < H; j++) {
      const up = (j > 0 ? j - 1 : 0) * W, dn = (j < H - 1 ? j + 1 : H - 1) * W, o = j * W;
      for (let i = 0; i < W; i++) a[o + i] = (b[up + i]! + 2 * b[o + i]! + b[dn + i]!) * 0.25;
    }
    yield;
  }
}

export type DetailTerrain = {
  W: number;
  H: number;
  /** Signed distance to the smoothed shore, in 1/256 map pixels; positive in water. */
  dist: Int16Array;
  land: Uint8ClampedArray;
  water: Uint8ClampedArray;
  ponds: Uint8Array;
};

/**
 * Pure colours at shore pixels: the original raster blends land and water there.
 * Interior pixels keep their own colour; shore pixels are recomputed so the new curved edge is sharp.
 */
export type PureColour = (i: number, j: number, water: boolean, out: RGBOut, distance: number) => void;

export function* prepareDetailTerrain(src: DetailSource, pure: PureColour): Generator<void, DetailTerrain, void> {
  const { W, H, base, coast } = src;
  const N = W * H;
  const major = new Uint8Array(N);
  const ponds = new Uint8Array(N);
  for (let n = 0; n < N; n++) {
    const k = coast[n]!;
    major[n] = k === 1 || k === 2 ? 1 : 0;
    if (k === 3) ponds[n] = 150;
    if (k === 4) ponds[n] = 255;
  }
  const toLand = yield* edt(major, 0, W, H);
  const toWater = yield* edt(major, 1, W, H);
  const sd = toLand;
  for (let n = 0; n < N; n++) {
    sd[n] = major[n] ? Math.min(40, Math.sqrt(toLand[n]!) - 0.5) : -Math.min(40, Math.sqrt(toWater[n]!) - 0.5);
  }
  yield* blur(sd, W, H, 2);

  const land = new Uint8ClampedArray(N * 4);
  const water = new Uint8ClampedArray(N * 4);
  const col: RGBOut = [0, 0, 0];

  // Extend colours across the shore so interpolating one side never picks up the other side's colour.
  const landKnown = new Uint8Array(N), waterKnown = new Uint8Array(N);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const n = j * W + i, o = n * 4;
      const d = sd[n]!;
      const isWater = major[n] === 1;
      const target = isWater ? water : land;
      const known = isWater ? waterKnown : landKnown;
      if (Math.abs(d) < 3.5 || ponds[n]) {
        pure(i, j, isWater, col, d);
        target[o] = col[0]; target[o + 1] = col[1]; target[o + 2] = col[2];
      } else {
        target[o] = base[o]!; target[o + 1] = base[o + 1]!; target[o + 2] = base[o + 2]!;
      }
      known[n] = 1;
      land[o + 3] = 255; water[o + 3] = 255;
    }
    if ((j & 15) === 15) yield;
  }

  // Fill the opposite side by propagating known colours; only a couple of cells are needed.
  for (let pass = 0; pass < 3; pass++) {
    for (const [colour, known] of [[land, landKnown], [water, waterKnown]] as const) {
      const next = new Uint8Array(known);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const n = j * W + i;
        if (known[n]) continue;
        let r = 0, g = 0, b = 0, c = 0;
        if (i > 0 && known[n - 1]) { const o = (n - 1) * 4; r += colour[o]!; g += colour[o + 1]!; b += colour[o + 2]!; c++; }
        if (i < W - 1 && known[n + 1]) { const o = (n + 1) * 4; r += colour[o]!; g += colour[o + 1]!; b += colour[o + 2]!; c++; }
        if (j > 0 && known[n - W]) { const o = (n - W) * 4; r += colour[o]!; g += colour[o + 1]!; b += colour[o + 2]!; c++; }
        if (j < H - 1 && known[n + W]) { const o = (n + W) * 4; r += colour[o]!; g += colour[o + 1]!; b += colour[o + 2]!; c++; }
        if (c) {
          const o = n * 4;
          colour[o] = r / c; colour[o + 1] = g / c; colour[o + 2] = b / c;
          next[n] = 1;
        }
      }
      known.set(next);
      yield;
    }
  }

  const dist = new Int16Array(N);
  for (let n = 0; n < N; n++) dist[n] = Math.round(clamp(sd[n]!, -100, 100) * 256);
  return { W, H, dist, land, water, ponds, };
}

export type DetailRegion = { u0: number; v0: number; width: number; height: number; scale: number };

function axis(count: number, start: number, scale: number, size: number) {
  const idx = new Int32Array(count * 4);
  const bi = new Int32Array(count * 2);
  const bw = new Float32Array(count);
  const cw = new Float32Array(count * 4);
  for (let q = 0; q < count; q++) {
    const x = start + (q + 0.5) / scale - 0.5;
    const i = Math.floor(x), t = x - i, t2 = t * t, t3 = t2 * t;
    const o = q * 4;
    for (let k = 0; k < 4; k++) idx[o + k] = clamp(i + k - 1, 0, size - 1);
    cw[o] = (1 - t) ** 3 / 6;
    cw[o + 1] = (3 * t3 - 6 * t2 + 4) / 6;
    cw[o + 2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
    cw[o + 3] = t3 / 6;
    bi[q * 2] = clamp(i, 0, size - 1);
    bi[q * 2 + 1] = clamp(i + 1, 0, size - 1);
    bw[q] = t;
  }
  return { idx, bi, bw, cw };
}

/** Paint smooth terrain. coverage is the water coverage, used later to keep land drawings off the water. */
export function* paintDetailTerrain(
  t: DetailTerrain,
  r: DetailRegion,
  pixels: Uint8ClampedArray,
  coverage: Uint8Array,
): Generator<void, void, void> {
  const { W, H } = t;
  const X = axis(r.width, r.u0, r.scale, W);
  const Y = axis(r.height, r.v0, r.scale, H);
  const s = r.scale;
  const rows = new Int32Array(4), wy = new Float32Array(4);

  // Pen widths in map pixels. Higher magnification gives a slightly finer pen stroke.
  const pen = clamp(1.15 - (s - 2) * 0.08, 0.65, 1);
  const lineAt = [0.25, 4.0, 7.2, 10.6];
  const lineHalf = [0.72 * pen, 0.34 * pen, 0.29 * pen, 0.25 * pen];
  const lineAlpha = [1, 0.58, 0.36, 0.19];
  const aa = 0.55 / s;

  for (let y = 0; y < r.height; y++) {
    const yo = y * 4;
    for (let k = 0; k < 4; k++) {
      rows[k] = Y.idx[yo + k]! * W;
      wy[k] = Y.cw[yo + k]!;
    }
    const fy = Y.bw[y]!;
    const top = Y.bi[y * 2]! * W, bot = Y.bi[y * 2 + 1]! * W;
    const v = r.v0 + (y + 0.5) / s;
    for (let x = 0; x < r.width; x++) {
      const xo = x * 4;
      const fx = X.bw[x]!;
      const a = top + X.bi[x * 2]!, b = top + X.bi[x * 2 + 1]!;
      const c = bot + X.bi[x * 2]!, d = bot + X.bi[x * 2 + 1]!;
      let dist: number;
      const da = t.dist[a]!, db = t.dist[b]!, dc = t.dist[c]!, dd = t.dist[d]!;
      // Only the area near the shore needs the more expensive smooth interpolation.
      if ((da < -1024 && db < -1024 && dc < -1024 && dd < -1024) ||
          (da > 4096 && db > 4096 && dc > 4096 && dd > 4096)) {
        dist = mix(mix(da, db, fx), mix(dc, dd, fx), fy) / 256;
      } else {
        dist = 0;
        for (let k = 0; k < 4; k++) {
          const o = rows[k]!;
          const val =
            t.dist[o + X.idx[xo]!]! * X.cw[xo]! +
            t.dist[o + X.idx[xo + 1]!]! * X.cw[xo + 1]! +
            t.dist[o + X.idx[xo + 2]!]! * X.cw[xo + 2]! +
            t.dist[o + X.idx[xo + 3]!]! * X.cw[xo + 3]!;
          dist += val * wy[k]!;
        }
        dist /= 256;
      }

      const waterA = clamp(dist * s + 0.5, 0, 1);
      const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
      const A = a * 4, B = b * 4, C = c * 4, D = d * 4;
      const L = t.land, S = t.water;
      const l0 = w0 * (1 - waterA), l1 = w1 * (1 - waterA), l2 = w2 * (1 - waterA), l3 = w3 * (1 - waterA);
      const s0 = w0 * waterA, s1 = w1 * waterA, s2 = w2 * waterA, s3 = w3 * waterA;
      let red = L[A]! * l0 + L[B]! * l1 + L[C]! * l2 + L[D]! * l3 + S[A]! * s0 + S[B]! * s1 + S[C]! * s2 + S[D]! * s3;
      let green = L[A + 1]! * l0 + L[B + 1]! * l1 + L[C + 1]! * l2 + L[D + 1]! * l3 + S[A + 1]! * s0 + S[B + 1]! * s1 + S[C + 1]! * s2 + S[D + 1]! * s3;
      let blue = L[A + 2]! * l0 + L[B + 2]! * l1 + L[C + 2]! * l2 + L[D + 2]! * l3 + S[A + 2]! * s0 + S[B + 2]! * s1 + S[C + 2]! * s2 + S[D + 2]! * s3;

      const u = r.u0 + (x + 0.5) / s;
      if (dist > -1.5 && dist < 12) {
        const wob = dist > 2 ? (vnoise(u * 0.08, v * 0.08) - 0.5) * 0.9 * smooth(2, 3.5, dist) : 0;
        const z = dist + wob;
        let ink = 0;
        for (let k = 0; k < 4; k++) {
          const half = lineHalf[k]!;
          const cover = clamp((half + aa - Math.abs(z - lineAt[k]!)) / (2 * aa), 0, 1);
          if (cover * lineAlpha[k]! > ink) ink = cover * lineAlpha[k]!;
        }
        if (ink > 0) {
          red = mix(red, 32, ink); green = mix(green, 32, ink); blue = mix(blue, 28, ink);
        }
      }

      let pondA = 0;
      const p0 = t.ponds[a]!, p1 = t.ponds[b]!, p2 = t.ponds[c]!, p3 = t.ponds[d]!;
      if (p0 || p1 || p2 || p3) {
        const p = mix(mix(p0, p1, fx), mix(p2, p3, fx), fy);
        pondA = smooth(20, 110, p);
        const amount = p < 150 ? 0.35 + 0.3 * smooth(60, 150, p) : 0.65;
        const pa = pondA * amount;
        red = mix(red, 113, pa); green = mix(green, 151, pa); blue = mix(blue, 143, pa);
      }

      const n = y * r.width + x, o = n * 4;
      pixels[o] = red; pixels[o + 1] = green; pixels[o + 2] = blue; pixels[o + 3] = 255;
      coverage[n] = Math.round(Math.max(waterA, pondA) * 255);
    }
    if ((y & 15) === 15) yield;
  }
}

const bound = (v: number, max: number) => Math.max(0, Math.min(max, v));

export function visibleDetailArea(view: MapView) {
  const { W, H } = view;
  const project = mapBoxProjector(view);
  const top = project({ x0: 0, y0: 0, x1: W, y1: 0 }).y0;
  const bottom = project({ x0: 0, y0: H, x1: W, y1: H }).y1;
  const y0 = Math.max(0, top), y1 = Math.min(view.ch, bottom);
  let u0 = W, u1 = 0, v0 = H, v1 = 0;
  for (let n = 0; n <= 16; n++) {
    const y = y0 + ((y1 - y0) * n) / 16;
    const left = mapUnproject(view, 0, y), right = mapUnproject(view, view.cw, y);
    u0 = Math.min(u0, bound(left.u, W));
    u1 = Math.max(u1, bound(right.u, W));
    v0 = Math.min(v0, bound(left.v, H));
    v1 = Math.max(v1, bound(left.v, H));
  }
  const scaleAt = (v: number) => {
    const b = project({ x0: 0, y0: v, x1: W, y1: v });
    return (b.x1 - b.x0) / W;
  };
  return { u0, u1, v0, v1, desired: Math.max(1, scaleAt(v0), scaleAt(v1)) };
}

export type VisibleDetailArea = ReturnType<typeof visibleDetailArea>;

export function detailRegionFor(v: VisibleDetailArea, W: number, H: number): DetailRegion {
  const mx = Math.max(2, (v.u1 - v.u0) * 0.08), my = Math.max(2, (v.v1 - v.v0) * 0.08);
  const u0 = Math.max(0, v.u0 - mx), v0 = Math.max(0, v.v0 - my);
  const u1 = Math.min(W, v.u1 + mx), v1 = Math.min(H, v.v1 + my);
  const w = Math.max(1, u1 - u0), h = Math.max(1, v1 - v0);
  let scale = Math.min(16, v.desired * 1.08, Math.sqrt((DETAIL_MAX_PIXELS - 10000) / (w * h)), 4096 / w, 4096 / h);
  return { u0, v0, width: Math.max(1, Math.ceil(w * scale)), height: Math.max(1, Math.ceil(h * scale)), scale };
}

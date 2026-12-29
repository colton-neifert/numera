/** NUM-187: cached, cooperative baking of the illustrated world map. */
import { fieldMapHeight, fieldMapPreviewHeight, fieldMapCoast, pathU, standingInWater, VX, VZ, VR, VILLAGE_LOTS, vWorld, TERRAIN_REV, coreKeep } from "./world3d/field";
import { CITY, CITY_R, GATES, PLAZA_R } from "./world3d/cityShape";
import { SEA_Y, islandBiome, snowW, vnoise } from "./world3d/island/islandShape";
import { ALDERHAVEN_BUILDINGS } from "./world3d/alderhavenRules";
import { drawPeak, fitPeakToLand, peakShape } from "./worldMapArt";
import { drawMeadowDetail } from "./worldMapVillage";
import { buildMapFeatureSteps, type MapFeatures, type MapPeak } from "./worldMapView";
import { MAP_BOUNDS } from "./worldMapRules";
import { makeMapCanvas, releaseMapCanvas, runMapSlice, scheduleMapTurn, type MapSteps } from "./worldMapSchedule";
import { getQuality } from "./quality";
import { useGame } from "./store";

export const MPP = 15;
const B = MAP_BOUNDS;
export const W = Math.ceil((B.x1 - B.x0) / MPP);
export const H = Math.ceil((B.z1 - B.z0) / MPP);
const HALO = 3;
const SX = (B.x1 - B.x0) / W;
const SZ = (B.z1 - B.z0) / H;
const GW = W + HALO * 2;
const GH = H + HALO * 2;
export const MAP_ART_VERSION = 2;

type Kind = 0 | 1 | 2 | 3 | 4;
type Ctx = CanvasRenderingContext2D;
export type MapQuality = "low" | "high";
type Bounds = [number, number, number, number];

export type MapIllustration = {
  x: number; y: number; z: number;
  bounds: Bounds;
  peak?: MapPeak & { fit: number };
  stamp: (g: Ctx, x: number, y: number, resolution: number, sprites: MapSprites) => void;
};

export type BakedMap = {
  key: string;
  quality: MapQuality;
  canvas: HTMLCanvasElement;
  ground: HTMLCanvasElement;
  heights: Float32Array;
  kinds: Uint8Array;
  land: Uint8Array;
  features: MapFeatures;
  trees: MapIllustration[];
  items: MapIllustration[];
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export const mpx = (x: number) => ((x - B.x0) / (B.x1 - B.x0)) * W;
export const mpz = (z: number) => ((z - B.z0) / (B.z1 - B.z0)) * H;
export const mapTerrainIndex = (i: number, j: number) => (j + HALO) * GW + i + HALO;

function sampleKind(x: number, z: number, h: number, core: boolean): Kind {
  if (h < SEA_Y + 0.05) return 3;
  if (!core) return 0;
  if (h < 70 && standingInWater(x, z)) return 2;
  if (pathU(x, z) > 0.35) return 1;
  if ((x - VX) * (x - VX) + (z - VZ) * (z - VZ) < VR * VR) return 4;
  return 0;
}

export function bakedHeight(m: Pick<BakedMap, "heights">, x: number, z: number): number {
  const fx = Math.max(0, Math.min(GW - 1, mpx(x) - 0.5 + HALO));
  const fy = Math.max(0, Math.min(GH - 1, mpz(z) - 0.5 + HALO));
  const i = Math.min(GW - 2, Math.floor(fx)), j = Math.min(GH - 2, Math.floor(fy));
  const a = fx - i, b = fy - j, n = j * GW + i, h = m.heights;
  return (h[n]! * (1 - a) + h[n + 1]! * a) * (1 - b) + (h[n + GW]! * (1 - a) + h[n + GW + 1]! * a) * b;
}

function* sampleTerrain(quality: MapQuality): MapSteps<{ heights: Float32Array; kinds: Uint8Array; biome: Float32Array }> {
  const step = quality === "high" ? 2 : 3;
  const cw = Math.ceil((GW - 1) / step) + 1;
  const ch = Math.ceil((GH - 1) / step) + 1;
  const coarse = new Float32Array(cw * ch);
  const climate = new Float32Array(cw * ch * 3);
  const core = new Uint8Array(cw * ch);
  const sea = SEA_Y + 0.05;
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      const n = j * cw + i;
      const x = B.x0 + (i * step - HALO + 0.5) * SX;
      const z = B.z0 + (j * step - HALO + 0.5) * SZ;
      const y = fieldMapHeight(x, z);
      coarse[n] = y;
      core[n] = coreKeep(x, z) > 0.01 ? 1 : 0;
      if (y >= SEA_Y - 6 || core[n]) {
        const b = islandBiome(x, z);
        climate[n * 3] = b.pine;
        climate[n * 3 + 1] = b.dry;
        climate[n * 3 + 2] = snowW(x, z);
      }
      if ((i & 63) === 63) yield;
    }
    yield;
  }
  // Fill deep-water climate from the next samples; only the shoreline blends with it.
  for (let n = 0; n < coarse.length; n++) {
    if (coarse[n]! >= SEA_Y - 6 || core[n]) continue;
    const i = n % cw, j = (n / cw) | 0;
    let found = -1;
    if (i > 0 && coarse[n - 1]! >= SEA_Y - 6) found = n - 1;
    else if (i + 1 < cw && coarse[n + 1]! >= SEA_Y - 6) found = n + 1;
    else if (j > 0 && coarse[n - cw]! >= SEA_Y - 6) found = n - cw;
    else if (j + 1 < ch && coarse[n + cw]! >= SEA_Y - 6) found = n + cw;
    if (found >= 0) {
      climate[n * 3] = climate[found * 3]!;
      climate[n * 3 + 1] = climate[found * 3 + 1]!;
      climate[n * 3 + 2] = climate[found * 3 + 2]!;
    }
    if ((n & 8191) === 8191) yield;
  }

  const heights = new Float32Array(GW * GH);
  const kinds = new Uint8Array(GW * GH);
  const biome = new Float32Array(GW * GH * 3);
  for (let j = 0; j < GH; j++) {
    const cj = Math.min(ch - 2, Math.floor(j / step));
    const fy = (j - cj * step) / step;
    for (let i = 0; i < GW; i++) {
      const ci = Math.min(cw - 2, Math.floor(i / step));
      const fx = (i - ci * step) / step;
      const a = cj * cw + ci, b = a + 1, c = a + cw, d = c + 1;
      const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
      const n = j * GW + i;
      let h = coarse[a]! * wa + coarse[b]! * wb + coarse[c]! * wc + coarse[d]! * wd;
      const x = B.x0 + (i - HALO + 0.5) * SX;
      const z = B.z0 + (j - HALO + 0.5) * SZ;
      const wetA = coarse[a]! < sea;
      const shoreline = (coarse[b]! < sea) !== wetA || (coarse[c]! < sea) !== wetA || (coarse[d]! < sea) !== wetA;
      if (shoreline && (fx !== 0 || fy !== 0)) h = fieldMapHeight(x, z);
      const allCore = core[a]! & core[b]! & core[c]! & core[d]!;
      const anyCore = core[a]! | core[b]! | core[c]! | core[d]!;
      const inCore = allCore ? true : anyCore ? coreKeep(x, z) > 0.01 : false;
      heights[n] = h;
      kinds[n] = sampleKind(x, z, h, inCore);
      if (h >= SEA_Y - 6 || inCore) {
        biome[n * 3] = climate[a * 3]! * wa + climate[b * 3]! * wb + climate[c * 3]! * wc + climate[d * 3]! * wd;
        biome[n * 3 + 1] = climate[a * 3 + 1]! * wa + climate[b * 3 + 1]! * wb + climate[c * 3 + 1]! * wc + climate[d * 3 + 1]! * wd;
        biome[n * 3 + 2] = climate[a * 3 + 2]! * wa + climate[b * 3 + 2]! * wb + climate[c * 3 + 2]! * wc + climate[d * 3 + 2]! * wd;
      }
    }
    yield;
  }
  return { heights, kinds, biome };
}

/** Small map shown immediately while the detailed one is baked. */
function simpleMap(): HTMLCanvasElement {
  const w = 76, h = 58;
  const c = makeMapCanvas(w, h);
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  const d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = B.x0 + ((i + 0.5) / w) * (B.x1 - B.x0);
    const z = B.z0 + ((j + 0.5) / h) * (B.z1 - B.z0);
    const y = fieldMapCoast(x, z) > 1.28 ? SEA_Y - 9 : fieldMapPreviewHeight(x, z);
    const o = (j * w + i) * 4;
    if (y < SEA_Y + 0.05) {
      d[o] = 45; d[o + 1] = 125; d[o + 2] = 164;
    } else {
      const sn = snowW(x, z), hi = clamp01(y / 160);
      d[o] = mix(mix(100, 180, hi), 240, sn);
      d[o + 1] = mix(mix(158, 174, hi), 246, sn);
      d[o + 2] = mix(mix(78, 150, hi), 255, sn);
    }
    d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function* blurredWater(K: Uint8Array): MapSteps<Float32Array> {
  let a = new Float32Array(GW * GH);
  let b = new Float32Array(GW * GH);
  for (let n = 0; n < a.length; n++) a[n] = K[n]! === 2 || K[n]! === 3 ? 1 : 0;
  yield;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < GH; j++) {
      const j0 = (j > 0 ? j - 1 : 0) * GW, j1 = (j < GH - 1 ? j + 1 : GH - 1) * GW, jr = j * GW;
      for (let i = 0; i < GW; i++) {
        const i0 = i > 0 ? i - 1 : 0, i1 = i < GW - 1 ? i + 1 : GW - 1;
        b[jr + i] = (a[j0 + i0]! + 2 * a[j0 + i]! + a[j0 + i1]! + 2 * a[jr + i0]! + 4 * a[jr + i]! + 2 * a[jr + i1]! + a[j1 + i0]! + 2 * a[j1 + i]! + a[j1 + i1]!) / 16;
      }
      if ((j & 3) === 3) yield;
    }
    const tmp = a; a = b; b = tmp;
  }
  return a;
}

export const mapBakeStats = { slices: 0, maxSliceMs: 0, workMs: 0, bakes: 0, stages: {} as Record<string, number> };
let stageName = "terrain";
function mark(name: string) { stageName = name; }

function* paint(quality: MapQuality, key: string): MapSteps<BakedMap> {
  mark("terrain");
  const terrain = yield* sampleTerrain(quality);
  const bakeH = terrain.heights, bakeK = terrain.kinds, biome = terrain.biome;
  mark("paint");
  const c = makeMapCanvas(W, H);
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const d = img.data;
  const Hh = bakeH!;
  const K = bakeK!;
  const WB = yield* blurredWater(K);
  const at = (i: number, j: number) => Hh[(j + HALO) * GW + (i + HALO)]!;
  const kd = (i: number, j: number) => K[(j + HALO) * GW + (i + HALO)]!;
  const land = [0, 0, 0];
  const water = [0, 0, 0];
  const landRGB = (i: number, j: number, h: number, k: number) => {
    const dx = (at(i + 2, j) - at(i - 2, j)) / (4 * SX);
    const dz = (at(i, j + 2) - at(i, j - 2)) / (4 * SZ);
    const s = Math.hypot(dx, dz);
    const rockF = sstep(0.45, 0.95, s);
    let br: number, bg: number, bb: number;
    if (h < 30) {
      const f = clamp01(h / 30);
      br = mix(94, 106, f);
      bg = mix(162, 158, f);
      bb = mix(78, 76, f);
    } else if (h < 90) {
      const f = clamp01((h - 30) / 60);
      br = mix(106, 148, f);
      bg = mix(158, 148, f);
      bb = mix(76, 92, f);
    } else {
      const f = clamp01((h - 90) / 70);
      br = mix(148, 214, f);
      bg = mix(148, 214, f);
      bb = mix(92, 218, f);
    }
    const wx = B.x0 + (i + 0.5) * SX;
    const wz = B.z0 + (j + 0.5) * SZ;
    const bi = ((j + HALO) * GW + i + HALO) * 3;
    if (biome[bi]! > 0.05) {
      const pf = Math.min(1, biome[bi]! * 0.76);
      br = mix(br, 46, pf);
      bg = mix(bg, 108, pf);
      bb = mix(bb, 52, pf);
    }
    if (biome[bi + 1]! > 0.05) {
      const df = Math.min(1, biome[bi + 1]! * 0.72);
      br = mix(br, 204, df);
      bg = mix(bg, 174, df);
      bb = mix(bb, 114, df);
    }
    const sn = biome[bi + 2]!;
    if (sn > 0.02) {
      br = mix(br, 240, sn * 0.92);
      bg = mix(bg, 248, sn * 0.92);
      bb = mix(bb, 255, sn * 0.94);
    }
    const sand = (1 - sstep(SEA_Y + 1.0, SEA_Y + 2.6, h)) * (1 - sn * 0.75);
    br = mix(br, 224, sand);
    bg = mix(bg, 206, sand);
    bb = mix(bb, 152, sand);
    if (k === 1) {
      br = mix(br, 226, 0.45);
      bg = mix(bg, 200, 0.45);
      bb = mix(bb, 144, 0.45);
    } else if (k === 4) {
      br = mix(br, 206, 0.25);
      bg = mix(bg, 184, 0.25);
      bb = mix(bb, 150, 0.25);
    }
    // NUM-187: fine texture so desert, snow, woods and grass read as ground, not flat paint.
    {
      const n1 = vnoise(wx * 0.021 + 3.1, wz * 0.021 - 1.7);
      const n2 = vnoise(wx * 0.07 - 5.3, wz * 0.07 + 2.9);
      const dry = biome[bi + 1]!;
      if (dry > 0.05) {
        // Dune ripples: wavy bands across the sand.
        const ripple = Math.sin(wz * 0.035 + Math.sin(wx * 0.006) * 3 + n1 * 2.5) * 0.5 + 0.5;
        const t = dry * (ripple - 0.5) * 0.22;
        br *= 1 + t; bg *= 1 + t; bb *= 1 + t * 0.8;
      }
      if (sn > 0.05) {
        const drift = (n1 - 0.5) * 0.16 * sn;
        br = mix(br, 196, Math.max(0, -drift) * 0.9);
        bg = mix(bg, 214, Math.max(0, -drift) * 0.9);
        bb = mix(bb, 236, Math.max(0, -drift));
        br *= 1 + Math.max(0, drift) * 0.3; bg *= 1 + Math.max(0, drift) * 0.3; bb *= 1 + Math.max(0, drift) * 0.2;
      }
      const grain = (n2 - 0.5) * 0.09 * (1 - sand) + (n1 - 0.5) * 0.06;
      br *= 1 + grain; bg *= 1 + grain; bb *= 1 + grain;
    }
    if ((wx < -1800 || wx > 2200) && k === 0 && h > SEA_Y + 2.6 && h < 100) {
      const meadow = (1 - sn) * (1 - Math.min(1, biome[bi + 1]!)) * (1 - sand);
      const patch = vnoise(wx * 0.006 + 11.4, wz * 0.007 - 4.2) - 0.5;
      const ridge = vnoise(wx * 0.014 - 3.7, wz * 0.018 + 8.1) - 0.5;
      const t = meadow * (patch * 0.16 + ridge * 0.07);
      br *= 1 + t * 1.15;
      bg *= 1 + t;
      bb *= 1 + t * 0.65;
    }
    br = mix(br, 150, rockF * (1 - sand));
    bg = mix(bg, 144, rockF * (1 - sand));
    bb = mix(bb, 136, rockF * (1 - sand));
    const nl = Math.hypot(dx, 1, dz);
    const lam = (dx * 0.5 + 0.75 + dz * 0.45) / nl / 1.007;
    const f = Math.min(1.4, Math.max(0.55, 1 + 1.6 * (lam - 0.745)));
    land[0] = br * f;
    land[1] = bg * f;
    land[2] = bb * f;
  };
  const waterRGB = (h: number, k: number, wm: number) => {
    let r: number, gg: number, b: number;
    if (k === 2) {
      r = 70;
      gg = 158;
      b = 218;
    } else {
      const depth = clamp01((SEA_Y - h) / 9);
      r = mix(92, 16, depth);
      gg = mix(202, 82, depth);
      b = mix(212, 116, depth);
    }
    const edge = 0.6 * (1 - sstep(0.55, 0.97, wm));
    water[0] = mix(r, 214, edge);
    water[1] = mix(gg, 240, edge);
    water[2] = mix(b, 246, edge);
  };
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const h = at(i, j);
      const k = kd(i, j);
      const wm = WB[(j + HALO) * GW + (i + HALO)]!;
      let r: number, gg: number, b: number;
      if (wm > 0.985) {
        waterRGB(h, k === 2 ? 2 : 3, wm);
        r = water[0]!;
        gg = water[1]!;
        b = water[2]!;
      } else if (wm < 0.015) {
        landRGB(i, j, h, k);
        r = land[0]!;
        gg = land[1]!;
        b = land[2]!;
      } else {
        const wk = k === 2 || k === 3 ? k : kd(i - 1, j) === 2 || kd(i + 1, j) === 2 || kd(i, j - 1) === 2 || kd(i, j + 1) === 2 ? 2 : 3;
        waterRGB(h, wk, wm);
        landRGB(i, j, h, k === 2 || k === 3 ? 0 : k);
        const f = sstep(0.28, 0.72, wm);
        r = mix(land[0]!, water[0]!, f);
        gg = mix(land[1]!, water[1]!, f);
        b = mix(land[2]!, water[2]!, f);
      }
      const o = (j * W + i) * 4;
      d[o] = r > 255 ? 255 : r;
      d[o + 1] = gg > 255 ? 255 : gg;
      d[o + 2] = b > 255 ? 255 : b;
      d[o + 3] = 255;
    }
    yield;
  }
  g.putImageData(img, 0, 0);
  yield;
  mark("features");
  return yield* illustrate(c, bakeH, bakeK, quality, key);
}

const mpx = (x: number) => ((x - B.x0) / (B.x1 - B.x0)) * W;
const mpz = (z: number) => ((z - B.z0) / (B.z1 - B.z0)) * H;

function drawTree(g: CanvasRenderingContext2D, px: number, py: number, kind: string, s: number, tone: number) {
  const k = 5.2 * s;
  g.fillStyle = "rgba(20, 40, 20, 0.22)";
  g.beginPath();
  g.ellipse(px + k * 0.25, py + k * 0.08, k * 0.55, k * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#5a3b22";
  g.fillRect(px - k * 0.07, py - k * 0.3, k * 0.14, k * 0.32);
  if (kind === "leaf") {
    const base = tone > 0.5 ? [92, 150, 58] : [74, 134, 52];
    g.fillStyle = `rgb(${base[0]! - 22}, ${base[1]! - 26}, ${base[2]! - 14})`;
    g.beginPath();
    g.arc(px, py - k * 0.62, k * 0.46, 0, Math.PI * 2);
    g.arc(px - k * 0.3, py - k * 0.45, k * 0.32, 0, Math.PI * 2);
    g.arc(px + k * 0.3, py - k * 0.45, k * 0.32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${base[0]! + 28}, ${base[1]! + 26}, ${base[2]! + 14})`;
    g.beginPath();
    g.arc(px - k * 0.12, py - k * 0.74, k * 0.3, 0, Math.PI * 2);
    g.fill();
  } else {
    const snowy = kind === "snowpine";
    const dark = tone > 0.5 ? [34, 86, 52] : [28, 74, 48];
    for (let t = 0; t < 3; t++) {
      const top = py - k * (1.15 - t * 0.27);
      const bot = top + k * 0.48;
      const hw = k * (0.2 + t * 0.13);
      g.fillStyle = `rgb(${dark[0]! + t * 6}, ${dark[1]! + t * 8}, ${dark[2]! + t * 4})`;
      g.beginPath();
      g.moveTo(px, top);
      g.lineTo(px + hw, bot);
      g.lineTo(px - hw, bot);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(150, 200, 120, 0.35)";
      g.beginPath();
      g.moveTo(px, top);
      g.lineTo(px - hw, bot);
      g.lineTo(px - hw * 0.55, bot);
      g.closePath();
      g.fill();
      if (snowy) {
        g.fillStyle = "rgba(240, 246, 252, 0.92)";
        g.beginPath();
        g.moveTo(px, top);
        g.lineTo(px + hw * 0.45, top + k * 0.2);
        g.lineTo(px - hw * 0.45, top + k * 0.2);
        g.closePath();
        g.fill();
      }
    }
  }
}

function drawHouse(g: CanvasRenderingContext2D, px: number, py: number, s: number, roof: string) {
  const w = 5.2 * s, hh = 3.6 * s;
  g.fillStyle = "rgba(30, 20, 10, 0.25)";
  g.fillRect(px - w * 0.4, py - 0.6, w * 1.1, 1.2);
  g.fillStyle = "#efe2c4";
  g.fillRect(px - w / 2, py - hh, w, hh);
  g.fillStyle = "rgba(90, 60, 30, 0.35)";
  g.fillRect(px + w * 0.15, py - hh, w * 0.35, hh);
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(px - w * 0.62, py - hh);
  g.lineTo(px, py - hh - hh * 0.75);
  g.lineTo(px + w * 0.62, py - hh);
  g.closePath();
  g.fill();
  g.fillStyle = "#5a3a22";
  g.fillRect(px - w * 0.1, py - hh * 0.55, w * 0.2, hh * 0.55);
}

function drawCastle(g: CanvasRenderingContext2D, px: number, py: number) {
  const w = 13, hgt = 9;
  g.fillStyle = "rgba(20, 16, 30, 0.28)";
  g.beginPath();
  g.ellipse(px + 2, py + 1, w * 0.8, 2.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#8e8a96";
  g.fillRect(px - w / 2, py - hgt * 0.55, w, hgt * 0.55);
  for (const tx of [-w / 2, w / 2]) {
    g.fillStyle = "#a29eaa";
    g.fillRect(px + tx - 2, py - hgt, 4, hgt);
    g.fillStyle = "#4b3f6b";
    g.beginPath();
    g.moveTo(px + tx - 2.6, py - hgt);
    g.lineTo(px + tx, py - hgt - 4);
    g.lineTo(px + tx + 2.6, py - hgt);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "#b0acb8";
  g.fillRect(px - 3, py - hgt * 1.05, 6, hgt * 1.05);
  g.fillStyle = "#4b3f6b";
  g.beginPath();
  g.moveTo(px - 3.8, py - hgt * 1.05);
  g.lineTo(px, py - hgt * 1.05 - 5);
  g.lineTo(px + 3.8, py - hgt * 1.05);
  g.closePath();
  g.fill();
  g.fillStyle = "#3a3040";
  g.fillRect(px - 1.2, py - 3, 2.4, 3);
}


export function drawMapCity(g: CanvasRenderingContext2D) {
  {
    // Ringhold's round wall, gates and plaza, baked so they lean back with the map.
    const cx = mpx(CITY.x), cy = mpz(CITY.z);
    const rr = CITY_R / MPP;
    g.fillStyle = "rgba(204, 192, 168, 0.75)";
    g.beginPath();
    g.arc(cx, cy, rr, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = "rgba(244, 236, 218, 0.95)";
    g.stroke();
    g.fillStyle = "rgba(120, 190, 220, 0.9)";
    g.beginPath();
    g.arc(cx, cy, Math.max(1, (PLAZA_R / MPP) * 0.5), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(70, 50, 30, 0.95)";
    for (const gt of GATES) {
      g.beginPath();
      g.arc(cx + Math.sin(gt.a) * rr, cy + Math.cos(gt.a) * rr, 1.4, 0, Math.PI * 2);
      g.fill();
    }
  }
}


type Sprite = { canvas: HTMLCanvasElement; left: number; top: number; width: number; height: number };
export type MapSprites = Map<string, Sprite>;

function stampSprite(
  g: Ctx, sprites: MapSprites, key: string, x: number, y: number, resolution: number,
  bounds: Bounds, drawArt: (g: Ctx) => void,
) {
  const res = Math.max(1, Math.min(8, Math.ceil(resolution)));
  const id = key + "@" + res;
  let sp = sprites.get(id);
  if (!sp) {
    const left = Math.floor(bounds[0]) - 1, top = Math.floor(bounds[1]) - 1;
    const width = Math.ceil(bounds[2]) + 1 - left, height = Math.ceil(bounds[3]) + 1 - top;
    const canvas = makeMapCanvas(width * res, height * res);
    const sg = canvas.getContext("2d")!;
    sg.scale(canvas.width / width, canvas.height / height);
    sg.translate(-left, -top);
    drawArt(sg);
    if (sprites.size >= 160) {
      const first = sprites.keys().next().value as string | undefined;
      if (first !== undefined) {
        releaseMapCanvas(sprites.get(first)!.canvas);
        sprites.delete(first);
      }
    }
    sp = { canvas, left, top, width, height };
    sprites.set(id, sp);
  }
  g.drawImage(sp.canvas, x + sp.left, y + sp.top, sp.width, sp.height);
}

export function clearMapSprites(sprites: MapSprites) {
  for (const s of sprites.values()) releaseMapCanvas(s.canvas);
  sprites.clear();
}

function* illustrate(c: HTMLCanvasElement, bakeH: Float32Array, bakeK: Uint8Array, quality: MapQuality, key: string): MapSteps<BakedMap> {
  const g = c.getContext("2d")!;
  const terrain = { heights: bakeH };
  const feat = yield* buildMapFeatureSteps((x, z) => bakedHeight(terrain, x, z), VILLAGE_LOTS.map((l) => vWorld(l.ox, l.oz)));
  mark("shore");
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const wet = new Uint8Array(W * H);
  const horizontal = new Uint8Array(W * H);
  const landMask = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    let last = -99;
    for (let i = 0; i < W; i++) {
      const n = j * W + i, o = n * 4;
      const water = d[o + 2]! > d[o]! + 28 && d[o + 2]! > d[o + 1]! - 10;
      wet[n] = water ? 1 : 0;
      if (!water) last = i;
      horizontal[n] = Math.min(99, i - last);
      const k = bakeK[(j + HALO) * GW + i + HALO]!;
      landMask[n] = k !== 2 && k !== 3 && !water ? 1 : 0;
    }
    last = W + 99;
    for (let i = W - 1; i >= 0; i--) {
      const n = j * W + i;
      if (!wet[n]) last = i;
      horizontal[n] = Math.min(horizontal[n]!, last - i);
    }
    if ((j & 3) === 3) yield;
  }
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const n = j * W + i;
      if (!wet[n]) continue;
      let dist = horizontal[n]!;
      for (let dj = -6; dj <= 6; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= H) continue;
        const hd = horizontal[jj * W + i]!, ad = Math.abs(dj);
        const v = ad > hd ? ad : hd;
        if (v < dist) dist = v;
      }
      if (dist < 3 || dist > 6) continue;
      const o = n * 4;
      const f = dist <= 4 ? 0.12 : 0.06;
      d[o] = d[o]! * (1 - f * 1.4);
      d[o + 1] = d[o + 1]! * (1 - f);
      d[o + 2] = d[o + 2]! * (1 - f * 0.4);
    }
    if ((j & 1) === 1) yield;
  }
  g.putImageData(img, 0, 0);
  const basePixels = new Uint8ClampedArray(d);
  const groundCanvas = makeMapCanvas(W, H);
  groundCanvas.getContext("2d")!.putImageData(img, 0, 0);
  yield;
  const ground = (i: number, j: number) => {
    const idx = (j + HALO) * GW + i + HALO;
    const x = B.x0 + (i + 0.5) * SX, z = B.z0 + (j + 0.5) * SZ;
    const h = bakeH[idx]!;
    const o = (j * W + i) * 4;
    return { x, z, h, meadow: bakeK[idx] === 0 && h > SEA_Y + 2.6 && h < 100 && basePixels[o + 1]! > basePixels[o]! + 18 && basePixels[o + 1]! > basePixels[o + 2]! + 25 };
  };
  mark("art");
  yield* drawMeadowDetail(g, W, H, landMask, ground);
  drawMapCity(g);
  yield;

  const dryAt = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y);
    return i >= 0 && j >= 0 && i < W && j < H && landMask[j * W + i] === 1;
  };
  const trees: MapIllustration[] = [];
  for (const t of feat.trees) {
    const x = mpx(t.x), y = mpz(t.z);
    if (!dryAt(x, y)) continue;
    // Six size classes keep the sprite atlas small without changing the forest's look.
    const size = Math.round(t.s * 10) / 10;
    const k = 5.2 * size;
    const bounds: Bounds = [-k * 0.65, -k * 1.2, k * 0.85, k * 0.35];
    trees.push({
      x, y, z: t.z, bounds,
      stamp: (ctx, px, py, res, sprites) => stampSprite(ctx, sprites, ["tree", t.kind, t.tone > 0.5 ? 1 : 0, size].join(":"), px, py, res,
        bounds, (sg) => drawTree(sg, 0, 0, t.kind, size, t.tone)),
    });
  }
  yield;
  const houses = feat.houses.filter((hs) => hs.town !== "oakstead").map((hs) => ({ ...hs }));
  for (const b of ALDERHAVEN_BUILDINGS) houses.push({ x: b.x, z: b.z, s: b.kind === "inn" ? 1.5 : b.kind === "snack" ? 0.75 : 1.05, roof: b.roof, town: "alderhaven" });
  const items: MapIllustration[] = [];
  for (const hs of houses) {
    const x = mpx(hs.x), y = mpz(hs.z), w = 5.2 * hs.s, hh = 3.6 * hs.s;
    if (!dryAt(x, y)) continue;
    const bounds: Bounds = [-w * 0.65, -hh * 1.8, w * 0.75, 1];
    items.push({ x, y, z: hs.z, bounds, stamp: (ctx, px, py, res, sprites) =>
      stampSprite(ctx, sprites, ["house", hs.s, hs.roof].join(":"), px, py, res, bounds, (sg) => drawHouse(sg, 0, 0, hs.s, hs.roof)) });
  }
  {
    const bounds: Bounds = [-12, -16, 16, 5];
    items.push({ x: mpx(feat.castle.x), y: mpz(feat.castle.z), z: feat.castle.z, bounds,
      stamp: (ctx, px, py, res, sprites) => stampSprite(ctx, sprites, "castle", px, py, res, bounds, (sg) => drawCastle(sg, 0, 0)) });
  }
  for (const p of feat.peaks) {
    const x = mpx(p.x), y = mpz(p.z);
    const fit = fitPeakToLand(p, (dx, dy) => dryAt(x + dx, y + dy));
    const shape = peakShape(p);
    const bounds: Bounds = [-shape.width * 0.85, -shape.height * 1.15 - 2, shape.width * 0.85, Math.max(5, shape.height * 0.45)];
    items.push({
      x, y, z: p.z,
      bounds: [bounds[0] * fit, bounds[1] * fit, bounds[2] * fit, bounds[3] * fit],
      peak: { ...p, fit },
      stamp: (ctx, px, py, res, sprites) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(fit, fit);
        if (res > 3) drawPeak(ctx, 0, 0, p);
        else stampSprite(ctx, sprites, ["peak", p.x, p.z, p.seed].join(":"), 0, 0, res, bounds, (sg) => drawPeak(sg, 0, 0, p));
        ctx.restore();
      },
    });
    yield;
  }
  items.sort((a, b) => a.z - b.z);
  const sprites: MapSprites = new Map();
  try {
    for (let n = 0; n < trees.length; n++) {
      const t = trees[n]!;
      t.stamp(g, t.x, t.y, 1, sprites);
      if ((n & 31) === 31) yield;
    }
    for (const it of items) {
      it.stamp(g, it.x, it.y, 2, sprites);
      if (it.peak) yield;
    }
  } finally {
    clearMapSprites(sprites);
  }
  yield;
  const finished = g.getImageData(0, 0, W, H);
  const fd = finished.data;
  const f32 = new Uint32Array(fd.buffer, fd.byteOffset, W * H);
  const b32 = new Uint32Array(basePixels.buffer, basePixels.byteOffset, W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const n = j * W + i;
      if (!landMask[n]) f32[n] = b32[n]!;
    }
    if ((j & 15) === 15) yield;
  }
  g.putImageData(finished, 0, 0);
  mark("done");
  return { key, quality, canvas: c, ground: groundCanvas, heights: bakeH, kinds: bakeK, land: landMask, features: feat, trees, items };
}

let currentKey = "";
let revision = 0;
let simple: HTMLCanvasElement | null = null;
const cache = new Map<string, BakedMap>();
let job: MapSteps<BakedMap> | null = null;
let cancelTurn: (() => void) | null = null;
let scheduledInteractive = false;
let foreground = false;
export let mapBakeVersion = 0;

export function mapCacheKey(version: number, quality: MapQuality) {
  return [MAP_ART_VERSION, version, quality].join(":");
}

function ensureKey() {
  const quality = getQuality();
  const key = mapCacheKey(TERRAIN_REV + revision * 100000, quality);
  if (key !== currentKey) {
    job?.return(undefined as never);
    job = null;
    for (const m of cache.values()) {
      releaseMapCanvas(m.canvas);
      releaseMapCanvas(m.ground);
    }
    cache.clear();
    currentKey = key;
    mapBakeVersion++;
  }
  return { key, quality };
}

export function invalidateWorldMap() {
  revision++;
  releaseMapCanvas(simple);
  simple = null;
  ensureKey();
}

/** Retained across closing and reopening. Only the active quality is kept, to bound iPad memory. */
export function getBakedMap(): BakedMap | null {
  return cache.get(ensureKey().key) ?? null;
}

export function getSimpleMap(): HTMLCanvasElement {
  if (!simple) simple = simpleMap();
  return simple;
}

function* tracked(inner: MapSteps<BakedMap>, key: string): MapSteps<BakedMap> {
  try {
    while (true) {
      const t = performance.now(), before = stageName;
      const r = inner.next();
      const dt = performance.now() - t;
      mapBakeStats.stages[before] = (mapBakeStats.stages[before] ?? 0) + dt;
      if (r.done) {
        cache.set(key, r.value);
        mapBakeStats.bakes++;
        mapBakeVersion++;
        return r.value;
      }
      yield;
    }
  } finally {
    inner.return(undefined as never);
  }
}

export function stepMapBake(budgetMs = 12): boolean {
  const { key, quality } = ensureKey();
  if (cache.has(key)) return true;
  if (!job) {
    mapBakeStats.slices = 0;
    mapBakeStats.maxSliceMs = 0;
    mapBakeStats.workMs = 0;
    mapBakeStats.stages = {};
    stageName = "terrain";
    job = tracked(paint(quality, key), key);
  }
  const r = runMapSlice(job!, budgetMs);
  mapBakeStats.slices++;
  mapBakeStats.workMs += r.elapsed;
  mapBakeStats.maxSliceMs = Math.max(mapBakeStats.maxSliceMs, r.elapsed);
  if (r.done) job = null;
  return r.done;
}

/** Complete immediately; only for offline rendering and tests. */
export function finishWorldMapBake(): BakedMap {
  while (!stepMapBake(1000)) { /* offline */ }
  return getBakedMap()!;
}

const listeners = new Set<() => void>();

function schedule(interactive: boolean) {
  if (getBakedMap()) return;
  if (cancelTurn) {
    if (!interactive || scheduledInteractive) return;
    cancelTurn();
  }
  scheduledInteractive = interactive;
  cancelTurn = scheduleMapTurn((budget) => {
    cancelTurn = null;
    if (!foreground && (document.visibilityState === "hidden" || useGame.getState().screen !== "overworld")) {
      if (useGame.getState().screen === "overworld") schedule(false);
      return;
    }
    if (stepMapBake(budget)) {
      for (const fn of listeners) fn();
    } else schedule(foreground);
  }, interactive);
}

export function startWorldMapBake() {
  foreground = true;
  schedule(true);
}

export function stopForegroundMapBake() {
  foreground = false;
}

/** Start baking in idle time after the overworld has loaded. */
export function prebakeWorldMap(onDone?: () => void): () => void {
  let timer = 0, cancelled = false, readySince = 0;
  const listener = () => onDone?.();
  if (onDone) listeners.add(listener);
  const check = () => {
    if (cancelled) return;
    if (useGame.getState().screen === "overworld") {
      if (!readySince) readySince = performance.now();
      if (performance.now() - readySince >= 2000 && !getBakedMap()) schedule(foreground);
    } else readySince = 0;
    timer = window.setTimeout(check, readySince && performance.now() - readySince >= 2000 ? 3000 : 1000);
  };
  timer = window.setTimeout(check, 1000);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    listeners.delete(listener);
    if (cancelTurn) cancelTurn();
    cancelTurn = null;
  };
}

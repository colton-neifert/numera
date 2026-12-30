/**
 * NUM-54 VIEW MAP (Kal's Xbox list): the full-screen world map opened by View (gamepad 8) or M.
 * The whole island is drawn from the start: a coarse bake of the terrain (same colours as the round minimap: green
 * land shaded by height, rock on steep slopes, sand at the shore, sea by depth, rivers and lakes, roads, the village
 * and Ringhold's round wall), baked once in small time slices and kept. Over it: true N / E / S / W (north = -z up),
 * the hero's yellow facing arrow, and ONLY awakened teleport stations. The baked map art includes the castle on Duskspire Isle, as Kal requested.
 * No dungeon, boss or other castle or keep markers.
 * A cursor ring (left stick / D-pad) highlights an awakened station; A travels there. Original art, iPad-safe (2D canvas).
 */
import { useEffect, useRef, useState } from "react";
import { live } from "../world3d/live";
import { fieldHeight, pathU, standingInWater, pondWetU, wildPondQ, POND, WILD_POND, FAR_POND, MIRROR_LAKE, VX, VZ, VR, VILLAGE_LOTS, vWorld } from "../world3d/field";
import { CITY, CITY_R, CITY_NAME, GATES, PLAZA_R } from "../world3d/cityShape";
import { ALDERHAVEN_SITE, NAMED_ISLANDS, SEA_Y, coastQ, coreKeep, islandBiome, islandMacro, snowW, vnoise } from "../world3d/island/islandShape";
import { drawPeak, fitPeakToLand, peakShape } from "../worldMapArt";
import { drawDottedPathRuns, drawInkRiversAndPaths, drawInkCoast, parchmentLand, parchmentWater } from "../worldMapInk";
import { mapTrails } from "../worldMapTrails";
import { drawMapRivers, nearestOnLine, prepareMapRivers, type MapRiverLine } from "../worldMapRivers";
import { BIG_LAKES } from "../world3d/bigLakeData";
import { HUSH_POOL, VEIL } from "../world3d/hidden";
import { detailRegionFor, paintDetailTerrain, prepareDetailTerrain, visibleDetailArea, type DetailRegion, type DetailTerrain, type RGBOut, type VisibleDetailArea } from "../worldMapDetail";
import { finishMapSteps, releaseMapCanvas, runMapSlice } from "../worldMapSchedule";
import { drawAgedEdges, drawMapFrame, frameBorderObstacles } from "../worldMapFrame";
import { inkHouse } from "../worldMapInkHouses";
import { drawCompassRose, drawInnSymbol, drawVolcanoSymbol } from "../worldMapSymbols";
import { drawMeadowDetail, drawOakstead, heroNearOakstead, OAKSTEAD, OAKSTEAD_HOUSES } from "../worldMapVillage";
import { buildMapFeatures, clampPan, mapFit, mapBoxProjector, mapProject, mapUnproject, type MapView } from "../worldMapView";
import { useGame } from "../store";
import { MAP_BOUNDS, mapMarkers, worldToMap } from "../worldMapRules";
import { closeWorldMap, selectMapPoint, setMapStickNavigation, subscribeWorldMap, toggleWorldMap, travelToHovered, worldMap } from "../worldMap";
import { attachMapControls, followMapCursor } from "../worldMapControls";
import { mapStations } from "../worldMapRules";
import { loadMapFonts, mapFontEpoch } from "../worldMapFonts";
import { boxesOverlap, drawLabels, placeLabels, type Box, type MapLabel, type PlacedLabel } from "../worldMapLabels";

const MPP = 15; // NUM-187: metres per baked pixel (~614 x 467) so trees, shores and ridges stay crisp when zoomed.
const B = MAP_BOUNDS;
const W = Math.ceil((B.x1 - B.x0) / MPP);
const H = Math.ceil((B.z1 - B.z0) / MPP);
const HALO = 3;
const SX = (B.x1 - B.x0) / W;
const SZ = (B.z1 - B.z0) / H;
const GW = W + HALO * 2;
const GH = H + HALO * 2;

type Kind = 0 | 1 | 2 | 3 | 4; // 0 land, 1 road, 2 river/lake, 3 sea, 4 town

let bakeH: Float32Array | null = null;
let bakeK: Uint8Array | null = null;
let bakeRow = 0;
let baked: HTMLCanvasElement | null = null;
let bakeVersion = 0;
/** Baked symbols in flat map pixels, projected whenever names are laid out. */
let bakedSymbols: Box[] = [];
let bakedTrees: Box[] = [];
let clearableBounds: Box[] = [];
let clearableIds: number[] = [];
type Decoration = { draw: () => void; box: Box; tree: number };
let decorations: Decoration[] = [];
let redrawClearings: ((removed: Set<number>) => HTMLCanvasElement) | null = null;
let clearedKey = "";
let clearedCanvas: HTMLCanvasElement | null = null;
let clearingRetry = false;
type DetailCache = DetailRegion & { canvas: HTMLCanvasElement; removed: Set<number>; requestedScale: number };
type DetailController = {
  get: (view: MapView, build: boolean) => DetailCache | null;
  needs: (view: MapView) => boolean;
  coversView: (detail: DetailCache, view: MapView) => boolean;
  update: (view: MapView) => void;
  pause: () => void;
  release: () => void;
};
let detailController: DetailController | null = null;
let detailVersion = 0;
let currentRemoved = new Set<number>();
let forceDetailPass = false;
let loadingPreview: HTMLCanvasElement | null = null;
type LabelTerrain = { width: number; land: Uint32Array; rough: Uint32Array };
let labelTerrain: LabelTerrain | null = null;

/** NUM-187: zoom / pan of the tilted map view (1 = whole map). */
export const mapView = { zoom: 1, panU: W / 2, panV: H / 2 };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

function sampleKind(x: number, z: number, h: number): Kind {
  if (h < SEA_Y + 0.05) return 3;
  if (h < 70 && standingInWater(x, z)) {
    // Ponds and lakes keep their own shape; narrow running water is drawn as a continuous line later.
    if (pondWetU(x, z) > 0.48 || wildPondQ(x, z) < 0.96) return 2;
  }
  if (pathU(x, z) > 0.35) return 1;
  if ((x - VX) * (x - VX) + (z - VZ) * (z - VZ) < VR * VR) return 4;
  return 0;
}

function bakeOneRow() {
  if (!bakeH || !bakeK) {
    bakeH = new Float32Array(GW * GH);
    bakeK = new Uint8Array(GW * GH);
  }
  const j = bakeRow;
  const z = B.z0 + (j - HALO + 0.5) * SZ;
  for (let i = 0; i < GW; i++) {
    const x = B.x0 + (i - HALO + 0.5) * SX;
    const q = coastQ(x, z);
    if (q > 1.28) {
      bakeH[j * GW + i] = SEA_Y - 9;
      bakeK[j * GW + i] = 3;
      continue;
    }
    const inCore = coreKeep(x, z) > 0.01;
    const h = inCore ? fieldHeight(x, z) : islandMacro(x, z);
    bakeH[j * GW + i] = h;
    bakeK[j * GW + i] = h < SEA_Y + 0.05 ? 3 : inCore ? sampleKind(x, z, h) : 0;
  }
  bakeRow++;
}

function blurredWater(K: Uint8Array): Float32Array {
  let a = new Float32Array(GW * GH);
  let b = new Float32Array(GW * GH);
  for (let n = 0; n < a.length; n++) a[n] = K[n]! === 2 || K[n]! === 3 ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < GH; j++) {
      const j0 = j > 0 ? j - 1 : 0, j1 = j < GH - 1 ? j + 1 : GH - 1;
      for (let i = 0; i < GW; i++) {
        const i0 = i > 0 ? i - 1 : 0, i1 = i < GW - 1 ? i + 1 : GW - 1;
        b[j * GW + i] =
          (a[j0 * GW + i0]! + 2 * a[j0 * GW + i]! + a[j0 * GW + i1]! + 2 * a[j * GW + i0]! + 4 * a[j * GW + i]! + 2 * a[j * GW + i1]! + a[j1 * GW + i0]! + 2 * a[j1 * GW + i]! + a[j1 * GW + i1]!) / 16;
      }
    }
    const tmp = a;
    a = b;
    b = tmp;
  }
  return a;
}

function paint() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const d = img.data;
  const Hh = bakeH!;
  const K = bakeK!;
  const WB = blurredWater(K);
  const at = (i: number, j: number) => Hh[(j + HALO) * GW + (i + HALO)]!;
  const kd = (i: number, j: number) => K[(j + HALO) * GW + (i + HALO)]!;
  const land = [0, 0, 0];
  const water = [0, 0, 0];
  const landRGB = (i: number, j: number, h: number, k: number) => {
    const dx = (at(i + 2, j) - at(i - 2, j)) / (4 * SX);
    const dz = (at(i, j + 2) - at(i, j - 2)) / (4 * SZ);
    const s = Math.hypot(dx, dz);
    const wx = B.x0 + (i + 0.5) * SX;
    const wz = B.z0 + (j + 0.5) * SZ;
    // NUM-187: parchment paper with soft biome washes.
    parchmentLand(wx, wz, h, s, k, land as [number, number, number]);
    const nl = Math.hypot(dx, 1, dz);
    const lam = (dx * 0.5 + 0.75 + dz * 0.45) / nl / 1.007;
    const f = Math.min(1.12, Math.max(0.84, 1 + 0.7 * (lam - 0.745)));
    land[0] = land[0]! * f;
    land[1] = land[1]! * f;
    land[2] = land[2]! * f;
  };
  const waterRGB = (h: number, k: number, wm: number) => {
    parchmentWater(h, k, water as [number, number, number]);
    void wm;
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
  }
  g.putImageData(img, 0, 0);
  illustrate(c);
  baked = c;
  bakeH = null;
  bakeK = null;
  bakeVersion++;
}

/** Bake rows until the slice runs out; paints when all rows are done. */
function bakeSlice(budgetMs: number) {
  if (baked) return;
  const t0 = performance.now();
  while (bakeRow < GH && performance.now() - t0 < budgetMs) bakeOneRow();
  if (bakeRow >= GH && !baked) paint();
}

// ---------------------------------------------------------------------------------------------------------------
// NUM-187: illustrated features painted once onto the baked map (map-pixel space, flat), then cached with it.

const mpx = (x: number) => ((x - B.x0) / (B.x1 - B.x0)) * W;
const mpz = (z: number) => ((z - B.z0) / (B.z1 - B.z0)) * H;

function drawTree(g: CanvasRenderingContext2D, px: number, py: number, kind: string, s: number, tone: number) {
  // NUM-187: ink-drawn tree clumps, like little sketched trees on an old map.
  const k = 5.4 * s;
  const ink = "rgba(44, 34, 18, 0.9)";
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";
  if (kind === "leaf") {
    const cy = py - k * 0.62, rr = k * 0.5;
    g.beginPath();
    const lobes = 7;
    for (let n = 0; n <= lobes * 4; n++) {
      const a = (n / (lobes * 4)) * Math.PI * 2;
      const bump = 1 + 0.13 * Math.cos(a * lobes);
      const x = px + Math.cos(a) * rr * bump * 1.08;
      const y = cy + Math.sin(a) * rr * bump * 0.92;
      if (n) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.fillStyle = tone > 0.5 ? "#c9cf95" : "#bcc68a";
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 0.75;
    g.stroke();
    // Trunk and a couple of inner strokes.
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px, cy + rr * 0.45);
    g.moveTo(px, cy + rr * 0.2);
    g.lineTo(px - rr * 0.35, cy - rr * 0.05);
    g.moveTo(px, cy + rr * 0.1);
    g.lineTo(px + rr * 0.32, cy - rr * 0.15);
    g.stroke();
    g.strokeStyle = "rgba(60, 46, 24, 0.45)";
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(px + rr * 0.15, cy + rr * 0.55);
    g.lineTo(px + rr * 0.55, cy + rr * 0.2);
    g.stroke();
  } else {
    const snowy = kind === "snowpine";
    const top = py - k * 1.25;
    g.beginPath();
    g.moveTo(px, top);
    g.lineTo(px + k * 0.2, top + k * 0.36);
    g.lineTo(px + k * 0.1, top + k * 0.34);
    g.lineTo(px + k * 0.32, top + k * 0.72);
    g.lineTo(px + k * 0.18, top + k * 0.68);
    g.lineTo(px + k * 0.44, py - k * 0.12);
    g.lineTo(px - k * 0.44, py - k * 0.12);
    g.lineTo(px - k * 0.18, top + k * 0.68);
    g.lineTo(px - k * 0.32, top + k * 0.72);
    g.lineTo(px - k * 0.1, top + k * 0.34);
    g.lineTo(px - k * 0.2, top + k * 0.36);
    g.closePath();
    g.fillStyle = snowy ? "#eef0ea" : tone > 0.5 ? "#b9c48a" : "#aab87e";
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 0.7;
    g.stroke();
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px, py - k * 0.12);
    // Branch strokes.
    g.moveTo(px, top + k * 0.45);
    g.lineTo(px - k * 0.16, top + k * 0.62);
    g.moveTo(px, top + k * 0.75);
    g.lineTo(px + k * 0.22, top + k * 0.95);
    g.stroke();
  }
  g.restore();
}

function drawHouse(g: CanvasRenderingContext2D, px: number, py: number, s: number, roof: string) {
  // NUM-187: tiny side-on ink houses.
  const shade = roof === "#d4942a" || roof === "#b83c48" ? "#b98a55" : undefined;
  inkHouse(g, px, py + 1.5 * s, Math.max(0.7, s * 0.95), { flip: Math.round(px) % 2 === 0, roofShade: shade, tall: s > 1.3 });
}

function drawCastle(g: CanvasRenderingContext2D, px: number, py: number) {
  // NUM-187: larger ink-drawn castle on Duskspire Isle.
  const k = 1.9;
  const ink = "rgba(40, 28, 18, 0.94)";
  g.save();
  g.translate(px, py + 4);
  g.scale(k, k);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = ink;
  g.lineWidth = 0.55;
  const tower = (x: number, w: number, top: number, roofH: number) => {
    g.fillStyle = "#e6d8b8";
    g.fillRect(x - w / 2, top, w, -top);
    g.strokeRect(x - w / 2, top, w, -top);
    // shaded side
    g.fillStyle = "rgba(110, 84, 50, 0.28)";
    g.fillRect(x + w * 0.12, top, w * 0.38, -top);
    // battlements
    g.fillStyle = "#e6d8b8";
    for (let m = 0; m < 3; m++) {
      const bx = x - w / 2 + m * (w / 3) + w * 0.04;
      g.fillRect(bx, top - 1.3, w * 0.24, 1.4);
      g.strokeRect(bx, top - 1.3, w * 0.24, 1.4);
    }
    if (roofH > 0) {
      g.fillStyle = "#6a5a86";
      g.beginPath();
      g.moveTo(x - w * 0.66, top - 1.2);
      g.lineTo(x + 0.2, top - 1.2 - roofH);
      g.lineTo(x + w * 0.66, top - 1.2);
      g.closePath();
      g.fill();
      g.stroke();
    }
    // window slit
    g.fillStyle = "#3a2a1c";
    g.fillRect(x - 0.45, top + 2.2, 0.9, 2.2);
  };
  // curtain wall
  g.fillStyle = "#e2d3b0";
  g.fillRect(-7.5, -5.2, 15, 5.2);
  g.strokeRect(-7.5, -5.2, 15, 5.2);
  g.fillStyle = "rgba(110, 84, 50, 0.25)";
  g.fillRect(2.5, -5.2, 5, 5.2);
  // gate
  g.fillStyle = "#4a3322";
  g.beginPath();
  g.moveTo(-1.4, 0);
  g.lineTo(-1.4, -2.2);
  g.arc(0, -2.2, 1.4, Math.PI, 0);
  g.lineTo(1.4, 0);
  g.closePath();
  g.fill();
  g.stroke();
  tower(-7.2, 4.2, -10.5, 4.2);
  tower(7.2, 4.2, -10.5, 4.2);
  tower(0, 5.2, -13.5, 5.4);
  // little flag
  g.beginPath();
  g.moveTo(0.2, -20);
  g.lineTo(0.2, -23);
  g.stroke();
  g.fillStyle = "#7a4f9a";
  g.beginPath();
  g.moveTo(0.2, -23);
  g.lineTo(3.2, -22.1);
  g.lineTo(0.2, -21.2);
  g.closePath();
  g.fill();
  // ground line
  g.strokeStyle = "rgba(40, 28, 18, 0.6)";
  g.beginPath();
  g.moveTo(-10.5, 0.4);
  g.lineTo(10.8, 0.4);
  g.stroke();
  g.restore();
}

function illustrate(c: HTMLCanvasElement) {
  let g = c.getContext("2d")!;
  const feat = buildMapFeatures((x, z) => (coreKeep(x, z) > 0.01 ? fieldHeight(x, z) : islandMacro(x, z)), VILLAGE_LOTS.map((l) => vWorld(l.ox, l.oz)));
  // Shoreline shading: just off the light shallow shelf, a slightly deeper band gives the coast depth.
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const src = new Uint8ClampedArray(d);
  const waterAt = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= W || j >= H) return true;
    const o = (j * W + i) * 4;
    return src[o + 2]! > src[o]! + 28 && src[o + 2]! > src[o + 1]! - 10;
  };
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      if (!waterAt(i, j)) continue;
      let dist = 99;
      for (let r = 1; r <= 6 && dist === 99; r++) {
        for (let dj = -r; dj <= r && dist === 99; dj++) {
          for (let di = -r; di <= r; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
            if (!waterAt(i + di, j + dj)) {
              dist = r;
              break;
            }
          }
        }
      }
      if (dist < 3 || dist > 6) continue;
      const o = (j * W + i) * 4;
      const f = dist <= 4 ? 0.12 : 0.06;
      d[o] = d[o]! * (1 - f * 1.4);
      d[o + 1] = d[o + 1]! * (1 - f);
      d[o + 2] = d[o + 2]! * (1 - f * 0.4);
    }
  }
  g.putImageData(img, 0, 0);
  // Every illustrated feature is kept on dry land, including the whole side-view silhouette.
  const landMask = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const idx = (j + HALO) * GW + i + HALO;
      const k = bakeK![idx]!;
      landMask[j * W + i] = k !== 2 && k !== 3 && !waterAt(i, j) ? 1 : 0;
    }
  }
  const basePixels = new Uint8ClampedArray(d);
  bakedSymbols = [];
  bakedTrees = [];
  clearableBounds = [];
  clearableIds = [];
  decorations = [];
  clearedKey = "";
  clearedCanvas = null;
  const symbol = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => {
    bakedSymbols.push({ x0: x + x0, y0: y + y0, x1: x + x1, y1: y + y1 });
  };
  const treeSymbol = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => {
    bakedTrees.push({ x0: x + x0, y0: y + y0, x1: x + x1, y1: y + y1 });
  };
  const ground = (i: number, j: number) => {
    const idx = (j + HALO) * GW + i + HALO;
    const x = B.x0 + (i + 0.5) * SX, z = B.z0 + (j + 0.5) * SZ;
    const h = bakeH![idx]!;
    const o = (j * W + i) * 4;
    return { x, z, h, meadow: bakeK![idx] === 0 && h > SEA_Y + 2.6 && h < 100 && basePixels[o + 1]! > basePixels[o]! + 18 && basePixels[o + 1]! > basePixels[o + 2]! + 25 };
  };
  for (const _ of drawMeadowDetail(g, W, H, landMask, ground)) { /* synchronous for now */ }

  const drawRinghold = () => {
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
  };
  drawRinghold();
  const bareGround = document.createElement("canvas");
  bareGround.width = W;
  bareGround.height = H;
  bareGround.getContext("2d")!.drawImage(c, 0, 0);
  for (const t of feat.trees) {
    const x = mpx(t.x), y = mpz(t.z), k = 5.4 * t.s;
    const draw = () => drawTree(g, x, y, t.kind, t.s, t.tone);
    draw();
    treeSymbol(x, y, -k * 0.62 - 0.5, -k * (t.kind === "leaf" ? 1.2 : 1.28) - 0.5, k * 0.62 + 0.5, k * 0.1 + 0.5);
    const id = clearableBounds.length;
    const box = bakedTrees[bakedTrees.length - 1]!;
    clearableBounds.push(box);
    clearableIds.push(id);
    decorations.push({ draw, box, tree: id });
  }
  const houses = feat.houses.filter((hs) => hs.town !== "oakstead").map((hs) => ({ ...hs }));
  // NUM-187: Alderhaven as a small ink village just beside its marker.
  const alder: [number, number, number][] = [[-62, -6, 1.25], [-46, 6, 1.6], [-58, 18, 1.15], [50, -10, 1.2], [66, 2, 1.3], [54, 16, 1.15]];
  for (const [dx, dz, sc] of alder) houses.push({ x: ALDERHAVEN_SITE.x + dx, z: ALDERHAVEN_SITE.z + dz, s: sc, roof: "#b98a55", town: "alderhaven" });
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  const extraItems: Decoration[] = [];
  for (const hs of houses) {
    const x = mpx(hs.x), y = mpz(hs.z), sc = Math.max(0.7, hs.s * 0.95);
    const draw = () => drawHouse(g, x, y, hs.s, hs.roof);
    items.push({ z: hs.z, draw });
    extraItems.push({ draw, box: { x0: x - 5 * sc, y0: y + 1.5 * sc - 9.5 * sc, x1: x + 5 * sc, y1: y + 1.5 * sc + sc }, tree: -1 });
  }
  {
    const draw = () => drawCastle(g, mpx(feat.castle.x), mpz(feat.castle.z));
    const x = mpx(feat.castle.x), y = mpz(feat.castle.z) + 4;
    items.push({ z: feat.castle.z, draw });
    extraItems.push({ draw, box: { x0: x - 21, y0: y - 46, x1: x + 22, y1: y + 2 }, tree: -1 });
  }
  for (const e of extraItems) bakedSymbols.push(e.box);
  const buildingDraws = new Set(extraItems.map((e) => e.draw));
  for (const p of feat.peaks) {
    const fit = fitPeakToLand(p, (dx, dy) => {
      const i = Math.floor(mpx(p.x) + dx), j = Math.floor(mpz(p.z) + dy);
      return i >= 0 && j >= 0 && i < W && j < H && landMask[j * W + i] === 1;
    });
    const draw = () => {
      g.save();
      g.translate(mpx(p.x), mpz(p.z));
      g.scale(fit, fit);
      drawPeak(g, 0, 0, p);
      g.restore();
    };
    items.push({ z: p.z, draw });
    const { width, height } = peakShape(p);
    const x = mpx(p.x), y = mpz(p.z);
    // Mountains are never erased for lettering: a name can lie over them on a faded paper patch.
    const box = { x0: x - width * fit, y0: y - height * 1.2 * fit, x1: x + width * fit, y1: y + height * 0.5 * fit };
    extraItems.push({ draw, tree: -1, box });
    // Horizontal bands leave room for names beside the sloping sides.
    for (let band = 0; band < 4; band++) {
      const t0 = band / 4, t1 = (band + 1) / 4;
      const half = width * Math.min(0.72, 0.1 + 0.62 * t1) * fit;
      bakedTrees.push({ x0: x - half, y0: y + (-height + t0 * height) * fit, x1: x + half, y1: y + (-height + t1 * height + (band === 3 ? height * 0.05 : 0)) * fit, weight: 1.2 });
      clearableIds.push(-1);
    }
  }
  items.sort((a, b) => a.z - b.z);
  for (const it of items) it.draw();
  {
    const byDraw = new Map(extraItems.map((e) => [e.draw, e]));
    for (const it of items) {
      const e = byDraw.get(it.draw);
      if (e) decorations.push(e);
    }
  }
  let detailCoast: Uint8Array = landMask;
  const detailPonds: number[] = [];
  const finished = g.getImageData(0, 0, W, H);
  const fd = finished.data;
  for (let n = 0; n < W * H; n++) {
    if (!landMask[n]) {
      const o = n * 4;
      fd[o] = basePixels[o]!;
      fd[o + 1] = basePixels[o + 1]!;
      fd[o + 2] = basePixels[o + 2]!;
      fd[o + 3] = basePixels[o + 3]!;
    }
  }
  // NUM-187: ink coast lines, drawn last so nothing covers them.
  {
    const coastLand = new Uint8Array(W * H);
    for (let n = 0; n < W * H; n++) {
      const o = n * 4;
      const water = fd[o + 2]! > fd[o]! + 10 && fd[o + 2]! >= fd[o + 1]! - 6;
      coastLand[n] = landMask[n] && !water ? 1 : 0;
    }
    drawInkRiversAndPaths(fd, bakeK!, W, H, (i, j) => (j + HALO) * GW + i + HALO);
    drawInkCoast(fd, coastLand, W, H);
    detailCoast = coastLand;

    // Tiny inland pools would otherwise be entirely covered by dark bank ink.
    // Draw these small fragments as soft blue-green ponds; keep the sea and larger lakes.
    const seen = new Uint8Array(W * H);
    for (let n = 0; n < W * H; n++) {
      if (coastLand[n] || seen[n]) continue;
      const pool = [n];
      seen[n] = 1;
      let edge = false;
      for (let q = 0; q < pool.length; q++) {
        const p = pool[q]!, x = p % W, y = Math.floor(p / W);
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const m = yy * W + xx;
          if (!coastLand[m] && !seen[m]) {
            seen[m] = 1;
            pool.push(m);
          }
        }
      }
      if (edge || pool.length > 40) continue;
      for (const p of pool) {
        detailPonds.push(pool.length <= 3 ? p * 2 : p * 2 + 1);
        const x = p % W, y = Math.floor(p / W), o = p * 4;
        let r = 0, gg = 0, b = 0, count = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const m = (yy * W + xx) * 4;
          if (landMask[yy * W + xx]) {
            r += basePixels[m]!; gg += basePixels[m + 1]!; b += basePixels[m + 2]!; count++;
          }
        }
        for (let c = 0; c < 3; c++) {
          const around = count ? [r, gg, b][c]! / count : [202, 177, 124][c]!;
          const pond = [113, 151, 143][c]!;
          const amount = pool.length <= 3 ? 0.35 : 0.65;
          fd[o + c] = mix(around, pond, amount);
        }
      }
    }
  }
  g.putImageData(finished, 0, 0);
  // Watercourses from the game code. Draw them after the coast ink so their mouths open into the sea.
  const riverKinds = bakeK!, riverHeights = bakeH!;
  const mapRivers: MapRiverLine[] = prepareMapRivers(
    (x, z) => {
      const i = Math.floor((x - B.x0) / SX), j = Math.floor((z - B.z0) / SZ);
      if (i < 0 || j < 0 || i >= W || j >= H) return true;
      const idx = (j + HALO) * GW + i + HALO;
      return riverKinds[idx] === 3 || riverHeights[idx]! < SEA_Y + 0.05;
    },
    [
      { x: POND.x, z: POND.z, r: POND.r },
      { x: WILD_POND.x, z: WILD_POND.z, r: WILD_POND.r },
      { x: FAR_POND.x, z: FAR_POND.z, r: 11 },
      { x: MIRROR_LAKE.x, z: MIRROR_LAKE.z, r: 11.4 },
      HUSH_POOL, VEIL, ...BIG_LAKES,
    ],
  );
  const riverBoxOf = (line: MapRiverLine): Box => {
    const xs = line.pts.map((p) => (p[0] - B.x0) / SX), ys = line.pts.map((p) => (p[1] - B.z0) / SZ);
    return { x0: Math.min(...xs) - 2, y0: Math.min(...ys) - 2, x1: Math.max(...xs) + 2, y1: Math.max(...ys) + 2 };
  };
  const riverHit = (box: Box) => mapRivers.some((line) => {
    if (!boxesOverlap(riverBoxOf(line), box)) return false;
    return line.pts.some(([x, z]) => {
      const u = (x - B.x0) / SX, v = (z - B.z0) / SZ;
      return u >= box.x0 - 2 && u <= box.x1 + 2 && v >= box.y0 - 2 && v <= box.y1 + 2;
    });
  });
  // Mountains are natural ground; only buildings stay above the river.
  const riverBuildings = extraItems.filter((e) => buildingDraws.has(e.draw) && riverHit(e.box));
  const riverCrossesCity = mapRivers.some((line) => nearestOnLine(line.pts, CITY.x, CITY.z).d < CITY_R + 30);
  const paintRivers = () => {
    const target = g;
    const toPx = (x: number, z: number): [number, number] => [(x - B.x0) / SX, (z - B.z0) / SZ];
    if (!riverBuildings.length && !riverCrossesCity) {
      drawMapRivers(target, mapRivers, toPx);
      return;
    }
    // Draw the water on its own layer and cut out the buildings, leaving their existing ink untouched.
    const layer = document.createElement("canvas");
    layer.width = target.canvas.width;
    layer.height = target.canvas.height;
    const masks = document.createElement("canvas");
    masks.width = layer.width;
    masks.height = layer.height;
    try {
      const lg = layer.getContext("2d")!, mg = masks.getContext("2d")!;
      const transform = target.getTransform();
      lg.setTransform(transform);
      mg.setTransform(transform);
      drawMapRivers(lg, mapRivers, toPx);
      try {
        g = mg;
        if (riverCrossesCity) {
          mg.fillStyle = "#000";
          mg.beginPath();
          mg.arc(mpx(CITY.x), mpz(CITY.z), CITY_R / MPP + 1, 0, Math.PI * 2);
          mg.fill();
        }
        for (const b of riverBuildings) b.draw();
      } finally {
        g = target;
      }
      lg.setTransform(1, 0, 0, 1, 0, 0);
      lg.globalCompositeOperation = "destination-out";
      lg.drawImage(masks, 0, 0);
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.drawImage(layer, 0, 0);
      target.restore();
    } finally {
      releaseMapCanvas(layer);
      releaseMapCanvas(masks);
    }
  };
  paintRivers();
  // NUM-187: ink symbols. Volcano replaces nothing; it stands on the Ember Peak crater.
  const bx = (x: number) => (x - B.x0) / SX;
  const bz = (z: number) => (z - B.z0) / SZ;
  const trails = mapTrails((x, z) => {
    const i = Math.floor((x - B.x0) / SX), j = Math.floor((z - B.z0) / SZ);
    return i >= 0 && j >= 0 && i < W && j < H && landMask[j * W + i] === 1;
  });
  const finishDetails = () => {
    drawVolcanoSymbol(g, bx(-960), bz(800) + 4, 1.05);
    drawInnSymbol(g, bx(ALDERHAVEN_SITE.x - 46), bz(ALDERHAVEN_SITE.z + 6) + 22, 0.9);
    drawCompassRose(g, bx(3300), bz(2700), 1);
    drawDottedPathRuns(g, trails, (x, z) => [(x - B.x0) / SX, (z - B.z0) / SZ], landMask, W, H);
  };
  finishDetails();
  symbol(bx(-960), bz(800) + 4, -15, -21, 15, -12);
  symbol(bx(-960), bz(800) + 4, -24, -12, 24, 1);
  symbol(bx(-960), bz(800) + 4, -5, -37, 8, -21);
  symbol(bx(ALDERHAVEN_SITE.x - 46), bz(ALDERHAVEN_SITE.z + 6) + 22, -8, -16, 11, 1);
  symbol(bx(3300), bz(2700), -24, -37, 24, 24);

  // Summed areas make it cheap to keep the selected names on water or on clear, flat ground.
  {
    const marks = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i, idx = (j + HALO) * GW + i + HALO;
      if (!landMask[n]) { marks[n] = 2; continue; }
      const dx = (bakeH![idx + 1]! - bakeH![idx - 1]!) / (2 * SX);
      const dz = (bakeH![idx + GW]! - bakeH![idx - GW]!) / (2 * SZ);
      if (Math.hypot(dx, dz) > 0.09 || bakeK![idx] === 1) marks[n] = 1;
    }
    for (const trail of trails) for (let k = 0; k < trail.pts.length - 1; k++) {
      if (trail.half < 0.8) continue;
      const a = trail.pts[k]!, b = trail.pts[k + 1]!;
      const ax = bx(a[0]), ay = bz(a[1]), ex = bx(b[0]), ey = bz(b[1]);
      const steps = Math.max(1, Math.ceil(Math.hypot(ex - ax, ey - ay) * 2));
      for (let q = 0; q <= steps; q++) {
        const i = Math.floor(ax + (ex - ax) * q / steps), j = Math.floor(ay + (ey - ay) * q / steps);
        if (i >= 0 && j >= 0 && i < W && j < H && marks[j * W + i] === 0) marks[j * W + i] = 1;
      }
    }
    const width = W + 1;
    const land = new Uint32Array(width * (H + 1)), rough = new Uint32Array(width * (H + 1));
    for (let j = 0; j < H; j++) {
      let rowLand = 0, rowRough = 0;
      for (let i = 0; i < W; i++) {
        const m = marks[j * W + i]!, n = (j + 1) * width + i + 1;
        if (m !== 2) rowLand++;
        if (m !== 0) rowRough++;
        land[n] = land[n - width]! + rowLand;
        rough[n] = rough[n - width]! + rowRough;
      }
    }
    labelTerrain = { width, land, rough };
  }
  const finalPixels = new Uint8ClampedArray(g.getImageData(0, 0, W, H).data);
  const preserve = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const n = j * W + i;
    if (!landMask[n]) preserve[n] = 1;
  }
  redrawClearings = (removed) => {
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const cg = out.getContext("2d")!;
    cg.drawImage(c, 0, 0);
    const cuts: Box[] = [];
    for (const i of removed) {
      const t = clearableBounds[i]!;
      cuts.push({ x0: Math.floor(t.x0 - 1), y0: Math.floor(t.y0 - 1), x1: Math.ceil(t.x1 + 1), y1: Math.ceil(t.y1 + 1) });
    }
    const active = new Uint8Array(W * H);
    for (const cut of cuts) {
      for (let j = Math.max(0, cut.y0); j < Math.min(H, cut.y1); j++)
        for (let i = Math.max(0, cut.x0); i < Math.min(W, cut.x1); i++) active[j * W + i] = 1;
    }
    const original = g;
    try {
      g = cg;
      cg.save();
      cg.beginPath();
      for (const cut of cuts) cg.rect(cut.x0, cut.y0, cut.x1 - cut.x0, cut.y1 - cut.y0);
      cg.clip();
      cg.drawImage(bareGround, 0, 0);
      for (const d of decorations) {
        if (d.tree >= 0 && removed.has(d.tree)) continue;
        if (!cuts.some((cut) => boxesOverlap(cut, d.box))) continue;
        d.draw();
      }
      paintRivers();
      finishDetails();
      cg.restore();
    } finally {
      g = original;
    }
    const img = cg.getImageData(0, 0, W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i, o = n * 4;
      if (!active[n]) continue;
      if (preserve[n]) {
        img.data[o] = finalPixels[o]!;
        img.data[o + 1] = finalPixels[o + 1]!;
        img.data[o + 2] = finalPixels[o + 2]!;
        img.data[o + 3] = finalPixels[o + 3]!;
      } else if (i > 0 && j > 0 && i < W - 1 && j < H - 1 && (!landMask[n - 1] || !landMask[n + 1] || !landMask[n - W] || !landMask[n + W])) {
        img.data[o] = img.data[o]! * 0.55 + 40 * 0.45;
        img.data[o + 1] = img.data[o + 1]! * 0.55 + 34 * 0.45;
        img.data[o + 2] = img.data[o + 2]! * 0.55 + 24 * 0.45;
      }
    }
    cg.putImageData(img, 0, 0);
    return out;
  };

  // Zoomed detail is generated lazily, leaving the initial overview unchanged.
  detailController?.release();
  {
    const heights = bakeH!, kinds = bakeK!;
    // Keep one compact coast mask so the detail can be rebuilt after the map is closed and reopened.
    const sourceCoast = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i;
      if (!detailCoast[n] || !landMask[n]) sourceCoast[n] = kinds[(j + HALO) * GW + i + HALO] === 2 ? 2 : 1;
    }
    for (const p of detailPonds) sourceCoast[p >> 1] = p & 1 ? 4 : 3;
    detailCoast = landMask;
    detailPonds.length = 0;
    const source = { base: basePixels, coast: sourceCoast };
    let terrain: DetailTerrain | null = null;
    let cache: DetailCache | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let timer: number | null = null;
    let lastView = "", movedAt = 0;
    let latest: MapView | null = null;
    let job: { it: Generator<void, void, void>; region: DetailRegion; removed: Set<number>; desired: number } | null = null;
    const visible = visibleDetailArea;
    type Visible = VisibleDetailArea;

    const sameTrees = (a: Set<number>, b: Set<number>, r: DetailRegion) => {
      if (a === b) return true;
      const area = { x0: r.u0 - 2, y0: r.v0 - 2, x1: r.u0 + r.width / r.scale + 2, y1: r.v0 + r.height / r.scale + 2 };
      for (const i of a) if (!b.has(i) && boxesOverlap(area, clearableBounds[i]!)) return false;
      for (const i of b) if (!a.has(i) && boxesOverlap(area, clearableBounds[i]!)) return false;
      return true;
    };
    const usable = (r: DetailRegion, requested: number, removed: Set<number>, v: Visible) =>
      r.u0 <= v.u0 + 0.1 && r.v0 <= v.v0 + 0.1 &&
      r.u0 + r.width / r.scale >= v.u1 - 0.1 && r.v0 + r.height / r.scale >= v.v1 - 0.1 &&
      requested >= v.desired * 0.82 && requested <= Math.max(4, v.desired * 2.6) &&
      sameTrees(removed, currentRemoved, r);
    const valid = (v: Visible) => !!cache && usable(cache, cache.requestedScale, cache.removed, v);

    const regionFor = (v: Visible): DetailRegion => detailRegionFor(v, W, H);

    function* render(region: DetailRegion, removed: Set<number>, desired: number): Generator<void, void, void> {
      if (!terrain) {
        const src = source;
        const coast = src.coast;
        const at = (i: number, j: number) => heights[(Math.max(-2, Math.min(H + 1, j)) + HALO) * GW + Math.max(-2, Math.min(W + 1, i)) + HALO]!;
        const pure = (i: number, j: number, water: boolean, out: RGBOut, distance: number) => {
          const n = j * W + i, idx = (j + HALO) * GW + i + HALO;
          const h = heights[idx]!, k = kinds[idx]!;
          if (water) {
            parchmentWater(h, k === 2 ? 2 : 3, out);
            if (k === 2) {
              out[0] = 112; out[1] = 143; out[2] = 143;
            } else {
              const f = 0.12 * sstep(2, 3.2, distance) * (1 - sstep(6, 7.5, distance));
              out[0] *= 1 - f * 1.4; out[1] *= 1 - f; out[2] *= 1 - f * 0.4;
            }
            if (k !== 2 && distance >= 3.5) {
              out[0] = src.base[n * 4]!; out[1] = src.base[n * 4 + 1]!; out[2] = src.base[n * 4 + 2]!;
            }
            return;
          }
          if (landMask[n] && distance < -2.6) {
            out[0] = src.base[n * 4]!; out[1] = src.base[n * 4 + 1]!; out[2] = src.base[n * 4 + 2]!;
            return;
          }
          const dx = (at(i + 2, j) - at(i - 2, j)) / (4 * SX);
          const dz = (at(i, j + 2) - at(i, j - 2)) / (4 * SZ);
          parchmentLand(B.x0 + (i + 0.5) * SX, B.z0 + (j + 0.5) * SZ, h, Math.hypot(dx, dz), k === 2 || k === 3 ? 0 : k, out);
          const lam = (dx * 0.5 + 0.75 + dz * 0.45) / Math.hypot(dx, 1, dz) / 1.007;
          const f = Math.min(1.12, Math.max(0.84, 1 + 0.7 * (lam - 0.745)));
          out[0] *= f; out[1] *= f; out[2] *= f;
        };
        terrain = yield* prepareDetailTerrain({ W, H, base: src.base, coast }, pure);
      }
      if (!canvas) canvas = document.createElement("canvas");
      const context = canvas.getContext("2d")!;
      const image = context.createImageData(region.width, region.height);
      const coverage = new Uint8Array(region.width * region.height);
      yield* paintDetailTerrain(terrain, region, image.data, coverage);
      yield;

      // Commit together so the visible map never contains a half-drawn detail image.
      canvas.width = region.width;
      canvas.height = region.height;
      const dg = context;
      dg.putImageData(image, 0, 0);
      dg.setTransform(region.scale, 0, 0, region.scale, -region.u0 * region.scale, -region.v0 * region.scale);
      const area: Box = {
        x0: region.u0 - 12, y0: region.v0 - 12,
        x1: region.u0 + region.width / region.scale + 12,
        y1: region.v0 + region.height / region.scale + 12,
      };
      const original = g;
      try {
        g = dg;
        drawRinghold();
        const landColours = terrain.land;
        for (const _ of drawMeadowDetail(dg, W, H, landMask, (i, j) => {
          const idx = (j + HALO) * GW + i + HALO;
          const h = heights[idx]!, q = (j * W + i) * 4;
          return {
            x: B.x0 + (i + 0.5) * SX, z: B.z0 + (j + 0.5) * SZ, h,
            meadow: kinds[idx] === 0 && h > SEA_Y + 2.6 && h < 100 &&
              landColours[q + 1]! > landColours[q]! + 18 && landColours[q + 1]! > landColours[q + 2]! + 25,
          };
        }, area)) { /* visible region only */ }
        for (const d of decorations) {
          if (d.tree >= 0 && removed.has(d.tree)) continue;
          if (boxesOverlap(area, d.box)) d.draw();
        }

        // Cut land drawings along the same smooth curve as the shoreline.
        for (let y = 0; y < region.height; y += 96) {
          const rows = Math.min(96, region.height - y);
          const start = y * region.width, end = start + rows * region.width;
          let any = false;
          for (let n = start; n < end; n++) if (coverage[n]) { any = true; break; }
          if (!any) continue;
          const part = dg.getImageData(0, y, region.width, rows);
          const pd = part.data, td = image.data;
          for (let n = start; n < end; n++) {
            const a = coverage[n]!;
            if (!a) continue;
            const o = n * 4, q = (n - start) * 4;
            if (a === 255) {
              pd[q] = td[o]!; pd[q + 1] = td[o + 1]!; pd[q + 2] = td[o + 2]!;
            } else {
              const f = a / 255;
              pd[q] = mix(pd[q]!, td[o]!, f);
              pd[q + 1] = mix(pd[q + 1]!, td[o + 1]!, f);
              pd[q + 2] = mix(pd[q + 2]!, td[o + 2]!, f);
            }
          }
          dg.putImageData(part, 0, y);
        }
        paintRivers();
        finishDetails();
      } finally {
        g = original;
      }
      cache = { ...region, canvas, removed, requestedScale: desired };
      detailVersion++;
    }

    const schedule = () => {
      if (timer === null) timer = window.setTimeout(work, 24);
    };
    const work = () => {
      timer = null;
      if (!latest || (latest.zoom ?? 1) <= 1.05) return;
      const v = visible(latest);
      if (valid(v)) {
        job?.it.return();
        job = null;
        return;
      }
      if (!job) {
        if (performance.now() - movedAt < 100) {
          schedule();
          return;
        }
        const region = regionFor(v), removed = new Set(currentRemoved);
        job = { it: render(region, removed, v.desired), region, removed, desired: v.desired };
      }
      if (runMapSlice(job.it, 10).done) job = null;
      if (job || !valid(visible(latest))) schedule();
    };

    detailController = {
      get(view, build) {
        const v = visible(view);
        if (valid(v)) return cache;
        if (build) {
          job?.it.return();
          job = null;
          finishMapSteps(render(regionFor(v), new Set(currentRemoved), v.desired));
          return cache;
        }
        return cache && sameTrees(cache.removed, currentRemoved, cache) ? cache : null;
      },
      needs: (view) => !valid(visible(view)),
      coversView(detail, view) {
        const v = visible(view);
        return detail.u0 <= v.u0 + 0.01 && detail.v0 <= v.v0 + 0.01 &&
          detail.u0 + detail.width / detail.scale >= v.u1 - 0.01 &&
          detail.v0 + detail.height / detail.scale >= v.v1 - 0.01;
      },
      update(view) {
        const key = [view.cw, view.ch, view.zoom, view.panU, view.panV].join(",");
        if (key !== lastView) {
          lastView = key;
          movedAt = performance.now();
        }
        latest = view;
        const v = visible(view);
        if (!valid(v)) {
          if (job && !usable(job.region, job.desired, job.removed, v)) {
            job.it.return();
            job = null;
          }
          schedule();
        }
      },
      pause() {
        if (timer !== null) window.clearTimeout(timer);
        timer = null;
        job?.it.return();
        job = null;
        latest = null;
        lastView = "";
      },
      release() {
        this.pause();
        cache = null;
        terrain = null;
        releaseMapCanvas(canvas);
        canvas = null;
      },
    };
  }

}

function clearedTrees(placed: PlacedLabel[], trees: Box[]): Set<number> {
  const removed = new Set<number>();
  trees.forEach((t, i) => {
    if (placed.some((p) => {
      if (p.text !== "Silverleaf Woods" && p.text !== "Sunny Dunes" && p.text !== "Hush Wood") return boxesOverlap(p.box, t);
      // Leave a visible margin around these names so neighbouring trees do not touch the letters.
      const pad = Math.max(3, p.size * (p.text === "Silverleaf Woods" ? 0.42 : 0.25));
      return t.x0 < p.box.x1 + pad && t.x1 > p.box.x0 - pad && t.y0 < p.box.y1 + pad && t.y1 > p.box.y0 - pad;
    })) removed.add(i);
  });
  return removed;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function WorldMapScreen() {
  const [, bump] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => subscribeWorldMap(() => bump((n) => n + 1)), []);
  const open = worldMap.open;

  // Warm the bake in the background once the game is running, so the first View press shows the island at once.
  useEffect(() => {
    if (baked) return;
    let id = 0;
    const step = () => {
      bakeSlice(45);
      if (baked) bump((n) => n + 1);
      else id = window.setTimeout(step, 12);
    };
    id = window.setTimeout(step, 350);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    let id = 0;
    let bakeId = 0;
    let last = "";
    // The bake runs on a timer, not on frames: headless / slow devices can be seconds between frames.
    const bakeStep = () => {
      if (baked) return;
      // Big slices: on slow devices timers only get a turn about once per (seconds-long) frame, so small slices
      // left the map on "Drawing the map…" for a long time. The world is paused while the map is open.
      bakeSlice(1500);
      if (!baked) bakeId = window.setTimeout(bakeStep, 0);
    };
    bakeStep();
    const tick = () => {
      const c = cv.current;
      if (c) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = Math.round(c.clientWidth * dpr);
        const ch = Math.round(c.clientHeight * dpr);
        if (c.width !== cw || c.height !== ch) {
          c.width = cw;
          c.height = ch;
        }
        const key = [cw, ch, bakeVersion, detailVersion, Math.round(worldMap.cx), Math.round(worldMap.cz), worldMap.hover, Math.round(live.x), Math.round(live.z), Math.round(live.yaw * 50), mapView.zoom, mapView.panU, mapView.panV, mapFontEpoch()].join(",");
        const g = c.getContext("2d");
        if (g && key !== last) {
          last = key;
          draw(g, cw, ch, dpr, true);
        }
      }
      id = window.requestAnimationFrame(tick);
    };
    tick();
    return () => {
      window.cancelAnimationFrame(id);
      window.clearTimeout(bakeId);
      detailController?.release();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const c = cv.current;
    if (!c) return;
    const getView = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      return currentMapView(c.width || Math.round(c.clientWidth * dpr), c.height || Math.round(c.clientHeight * dpr), dpr);
    };
    const setView = (view: MapView) => {
      mapView.zoom = view.zoom ?? 1;
      mapView.panU = view.panU ?? W / 2;
      mapView.panV = view.panV ?? H / 2;
    };
    mapView.zoom = 1;
    mapView.panU = W / 2;
    mapView.panV = H / 2;
    const detach = attachMapControls(c, {
      getView,
      setView,
      tap: (point, screen, view) => {
        let station: string | null = null;
        let best = 26 * view.dpr;
        for (const w of mapStations(useGame.getState().quests)) {
          const f = worldToMap(w.x, w.z);
          const p = mapProject(view, f.u * W, f.v * H);
          const d = Math.hypot(p.x - screen.x, p.y - screen.y);
          if (d <= best) {
            best = d;
            station = w.id;
          }
        }
        selectMapPoint(point.x, point.z, station);
      },
    });
    setMapStickNavigation({
      scale: () => mapView.zoom,
      moved: () => setView(followMapCursor(getView(), worldMap.cx, worldMap.cz)),
    });
    return () => {
      detach();
      setMapStickNavigation(null);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[84] flex flex-col"
      data-testid="world-map"
      data-map-hover={worldMap.hover ?? ""}
      data-map-cx={Math.round(worldMap.cx)}
      data-map-cz={Math.round(worldMap.cz)}
      data-map-baked={baked ? "1" : "0"}
      style={{
        background: "radial-gradient(ellipse at 50% 45%, #2a3d52 0%, #16243a 60%, #0c1422 100%)",
        paddingTop: "max(10px, env(safe-area-inset-top))",
        paddingBottom: "max(10px, env(safe-area-inset-bottom))",
        paddingLeft: "max(10px, env(safe-area-inset-left))",
        paddingRight: "max(10px, env(safe-area-inset-right))",
      }}
    >
      <div className="flex items-center justify-between px-3 pb-1">
        <p className="font-display text-xl text-[#f6f1e6] drop-shadow">World Map</p>
        <button
          type="button"
          className="min-h-11 rounded-full border-2 border-[#e8d39a] px-5 text-base font-semibold text-[#fff6dc]"
          style={{ background: "rgba(40,30,16,0.85)" }}
          onPointerDown={() => toggleWorldMap()}
        >
          Close
        </button>
      </div>
      <canvas ref={cv} className="block min-h-0 w-full flex-1" data-testid="world-map-canvas" />
    </div>
  );
}

const NEW_TOWN_HOUSES: [number, number, boolean][] = [
  [-29, -13, false], [-17, -14, true], [-30, 0, true], [-18, 0, false], [-7, -13, false],
];

/** Current view of the tilted map for a canvas of this size. */
function villageScale(dpr: number, cw: number, zoom: number) {
  const fit = cw / dpr < 600 ? 0.68 : 1;
  return dpr * fit * Math.min(1.65, 1 + Math.max(0, zoom - 1) * 0.22);
}

export function currentMapView(cw: number, ch: number, dpr: number): MapView {
  const pan = clampPan({ W, H, cw, ch, dpr, zoom: mapView.zoom, panU: mapView.panU, panV: mapView.panV });
  return { W, H, cw, ch, dpr, zoom: mapView.zoom, panU: pan.panU, panV: pan.panV };
}

/** Screen point (device px) -> world, through the tilted camera. */
export function screenToWorld(view: MapView, sx: number, sy: number): { x: number; z: number } {
  const { u, v } = mapUnproject(view, sx, sy);
  return { x: B.x0 + (u / W) * (B.x1 - B.x0), z: B.z0 + (v / H) * (B.z1 - B.z0) };
}

function quadPath(g: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  g.beginPath();
  g.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
  g.closePath();
}

/** Draw the flat baked map leaned back: each row of map pixels is one depth, so it is a straight scaled strip. */
function drawTiltedImage(g: CanvasRenderingContext2D, img: HTMLCanvasElement, view: MapView) {
  const rows = img.height;
  for (let j = 0; j < rows; j++) {
    const v0 = (j / rows) * H;
    const v1 = ((j + 1) / rows) * H;
    const a = mapProject(view, 0, v0);
    const b = mapProject(view, W, v0);
    const c = mapProject(view, 0, v1);
    const yTop = a.y;
    const yBot = c.y;
    if (yBot < -2 || yTop > view.ch + 2) continue;
    const hgt = yBot - yTop;
    // Overlap strips a touch so no seams show.
    g.drawImage(img, 0, (j / rows) * img.height, img.width, img.height / rows + 0.5, a.x, yTop, b.x - a.x, hgt + 0.6);
  }
}

/** Project the high-resolution visible region with the same perspective as the overview. */
function drawDetailImage(g: CanvasRenderingContext2D, detail: DetailCache, view: MapView) {
  const c = detail.canvas, scale = detail.scale;
  const project = mapBoxProjector(view);
  const u0 = detail.u0, u1 = detail.u0 + c.width / scale;
  // Find the first visible source row instead of walking over the margin above the screen.
  let sy = 0;
  const screenTop = mapUnproject(view, 0, 0).v;
  const screenBottom = mapUnproject(view, 0, view.ch).v;
  sy = Math.max(0, Math.min(c.height, Math.floor((screenTop - detail.v0) * scale) - 1));
  const end = Math.max(sy, Math.min(c.height, Math.ceil((screenBottom - detail.v0) * scale) + 1));
  while (sy < end) {
    const v0 = detail.v0 + sy / scale;
    const top = project({ x0: u0, x1: u1, y0: v0, y1: v0 });
    const next = project({ x0: u0, x1: u1, y0: v0 + 8 / scale, y1: v0 + 8 / scale });
    const perPixel = Math.max(0.001, (next.y0 - top.y0) / 8);
    const rows = Math.min(end - sy, Math.max(1, Math.floor(8 / perPixel)));
    const v1 = detail.v0 + (sy + rows) / scale;
    const bottom = project({ x0: u0, x1: u1, y0: v1, y1: v1 });
    const width = top.x1 - top.x0;
    // Crop horizontally to the screen; retain a pixel around the crop for filtering.
    const left = Math.max(0, Math.floor((( -2 - top.x0) / width) * c.width));
    const right = Math.min(c.width, Math.ceil(((view.cw + 2 - top.x0) / width) * c.width));
    if (right > left && width > 0) {
      const x0 = top.x0 + left / c.width * width;
      const x1 = top.x0 + right / c.width * width;
      g.drawImage(c, left, sy, right - left, rows, x0, top.y0, x1 - x0, bottom.y0 - top.y0 + 0.6);
    }
    sy += rows;
  }
}

export function draw(g: CanvasRenderingContext2D, cw: number, ch: number, dpr: number, interactive = false) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cw, ch);
  const view = currentMapView(cw, ch, dpr);
  void mapFit;
  const P = (x: number, z: number) => {
    const { u, v } = worldToMap(x, z);
    return mapProject(view, u * W, v * H);
  };
  const corners = [mapProject(view, 0, 0), mapProject(view, W, 0), mapProject(view, W, H), mapProject(view, 0, H)];
  const bx0 = Math.min(...corners.map((c) => c.x)), bx1 = Math.max(...corners.map((c) => c.x));
  const by0 = Math.min(...corners.map((c) => c.y)), by1 = Math.max(...corners.map((c) => c.y));
  const ox = bx0, oy = by0, dw = bx1 - bx0, dh = by1 - by0;
  // Local pixels-per-metre at the map middle (for overlay sizes).
  const mid = P((B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2);
  const midE = P((B.x0 + B.x1) / 2 + 100, (B.z0 + B.z1) / 2);
  const pxPerM = Math.hypot(midE.x - mid.x, midE.y - mid.y) / 100;

  // Frame behind the leaned map: the projected quad, pushed out a little.
  {
    const cxq = (bx0 + bx1) / 2, cyq = (by0 + by1) / 2;
    const grow = corners.map((c) => {
      const dx = c.x - cxq, dy = c.y - cyq;
      const l = Math.hypot(dx, dy) || 1;
      return { x: c.x + (dx / l) * 7 * dpr, y: c.y + (dy / l) * 7 * dpr };
    });
    g.fillStyle = "rgba(92, 62, 32, 0.9)";
    quadPath(g, grow);
    g.fill();
  }

  g.save();
  quadPath(g, corners);
  g.clip();
  g.fillStyle = "#668f8a";
  g.fillRect(0, 0, cw, ch);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  if (!baked) bakeSlice(5000);
  const usedCleared = clearedCanvas;
  const zoomed = baked !== null && (view.zoom ?? 1) > 1.05 && detailController !== null;
  let shownDetail: DetailCache | null = null;
  if (zoomed) shownDetail = detailController!.get(view, !interactive && forceDetailPass);
  else if (interactive && baked) detailController?.pause();
  if (baked && !(shownDetail && detailController!.coversView(shownDetail, view)))
    drawTiltedImage(g, clearedCanvas ?? baked, view);
  if (shownDetail) drawDetailImage(g, shownDetail, view);
  if (!baked) {
    // Show a coarse view of the terrain while the detailed illustration is prepared.
    if (!loadingPreview) {
      const pw = 92, ph = 70;
      loadingPreview = document.createElement("canvas");
      loadingPreview.width = pw;
      loadingPreview.height = ph;
      const pg = loadingPreview.getContext("2d")!;
      const img = pg.createImageData(pw, ph);
      const col: [number, number, number] = [0, 0, 0];
      for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
        const x = B.x0 + (i + 0.5) / pw * (B.x1 - B.x0);
        const z = B.z0 + (j + 0.5) / ph * (B.z1 - B.z0);
        const h = coastQ(x, z) > 1.28 ? SEA_Y - 9 : islandMacro(x, z);
        if (h < SEA_Y + 0.05) parchmentWater(h, 3, col);
        else parchmentLand(x, z, h, 0, 0, col);
        const o = (j * pw + i) * 4;
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
      pg.putImageData(img, 0, 0);
    }
    drawTiltedImage(g, loadingPreview, view);
    g.save();
    g.font = `bold ${Math.round(16 * dpr)}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const message = "Drawing the map…";
    const noticeW = Math.min(cw - 16 * dpr, g.measureText(message).width + 24 * dpr);
    const noticeH = 30 * dpr;
    const noticeY = Math.max(noticeH, Math.min(ch, by1) - 44 * dpr);
    g.fillStyle = "rgba(92, 62, 32, 0.9)";
    g.fillRect(cw / 2 - noticeW / 2, noticeY - noticeH / 2, noticeW, noticeH);
    g.fillStyle = "rgba(255,246,214,0.9)";
    g.fillText(message, cw / 2, noticeY);
    g.restore();
  }
  if (baked && loadingPreview) {
    releaseMapCanvas(loadingPreview);
    loadingPreview = null;
  }

  if (baked) drawAgedEdges(g, corners, dpr, cw);

  // NUM-187: every name is placed together at the end so labels never overlap.
  const mapLabels: MapLabel[] = [];
  const labelBlocks: Box[] = frameBorderObstacles(corners, dpr, cw, ch);

  // Ringhold's name (its wall is baked into the map art).
  {
    const c = P(CITY.x, CITY.z);
    const rr = Math.max(4 * dpr, CITY_R * pxPerM);
    mapLabels.push({ text: CITY_NAME, x: c.x, y: c.y, style: "town", r: rr + dpr, priority: 0.8, prefer: "right" });
    labelBlocks.push({ x0: c.x - rr, y0: c.y - rr * 0.7, x1: c.x + rr, y1: c.y + rr * 0.7 });
  }

  // NUM-162: Alderhaven town dot + non-spoiler regional, forest, sea & named island labels.
  {
    const ap = P(ALDERHAVEN_SITE.x, ALDERHAVEN_SITE.z);
    const ar = Math.max(4 * dpr, 92 * pxPerM);
    const wokeStations = mapMarkers(useGame.getState().quests, { x: live.x, z: live.z, yaw: live.yaw }).filter((m) => m.kind === "station");
    const wokeNames = new Set(wokeStations.map((m) => m.name));
    const labels: { text: string; x: number; z: number; kind: "region" | "sea" | "island" | "town" }[] = [
      { text: "Westland", x: -3150, z: -1180, kind: "region" },
      { text: "Eastreach", x: 3260, z: -1480, kind: "region" },
      { text: "Frostreach", x: -220, z: 1830, kind: "region" },
      { text: "The Middle Sound", x: 1930, z: 380, kind: "sea" },
      { text: "Silverleaf Woods", x: 2730, z: 510, kind: "region" },
      { text: "Pinewood", x: -1240, z: 360, kind: "region" },
      { text: "Alderhaven", x: ALDERHAVEN_SITE.x, z: ALDERHAVEN_SITE.z - 220, kind: "town" },
      { text: "New Town", x: 300, z: 460 - 125, kind: "town" },
      ...NAMED_ISLANDS.map((is) => ({ text: is.name, x: is.x, z: is.z + is.rz + 145, kind: "island" as const })),
    ];
    for (const lb of labels) {
      if (wokeNames.has(lb.text)) continue;
      if (lb.kind !== "region" && lb.kind !== "sea" && wokeStations.some((ws) => Math.hypot(ws.x - lb.x, ws.z - lb.z) < 420)) continue;
      const lp = P(lb.x, lb.z);
      const tw = 100 * dpr;
      if ((view.zoom ?? 1) > 1 && (lp.x < -tw || lp.x > cw + tw || lp.y < -40 * dpr || lp.y > ch + 40 * dpr)) continue;
      const major = ["Westland", "Eastreach", "Frostreach"].includes(lb.text);
      mapLabels.push({ text: lb.text, x: lp.x, y: lp.y, style: lb.kind === "town" ? "town" : major ? "region" : "cursive", r: lb.kind === "town" ? ar * 0.6 : 0, priority: lb.text === "The Middle Sound" ? 0.1 : major ? 4 : lb.kind === "town" ? 2 : 3 });
    }
    void ap;
  }

  if (baked) drawOakstead(g, P(OAKSTEAD.x, OAKSTEAD.z), P(live.x, live.z), dpr, cw, view.zoom ?? 1, false);

  // New Town: houses immediately west of its own marker, clear of Wind Cliff to the east.
  if (baked) {
    const nt = P(300, 460);
    const k = villageScale(dpr, cw, view.zoom ?? 1);
    NEW_TOWN_HOUSES.forEach(([x, y, tall], i) => inkHouse(g, nt.x + x * k, nt.y + y * k, k * 1.3, { flip: i % 2 === 0, tall, roofShade: i % 3 === 0 ? "#a96f45" : "#b98a55" }));
    // A drawn town marker, distinct from the teal teleport stations.
    g.save();
    g.translate(nt.x, nt.y);
    const mr = 6.5 * dpr;
    g.beginPath();
    g.arc(0, 0, mr, 0, Math.PI * 2);
    g.fillStyle = "#f3e5bd";
    g.fill();
    g.lineWidth = 1.6 * dpr;
    g.strokeStyle = "#3d2a16";
    g.stroke();
    g.beginPath();
    g.arc(0, 0, mr * 0.43, 0, Math.PI * 2);
    g.fillStyle = "#8b4e2c";
    g.fill();
    g.restore();
  }

  // Markers: awakened stations and the hero only.
  const quests = useGame.getState().quests;
  const markers = mapMarkers(quests, { x: live.x, z: live.z, yaw: live.yaw });
  for (const mk of markers) {
    if (mk.kind !== "station") continue;
    const p = P(mk.x, mk.z);
    const on = worldMap.hover === mk.id;
    const r = (on ? 11 : 8) * dpr;
    if (on) {
      g.fillStyle = "rgba(140, 255, 236, 0.35)";
      g.beginPath();
      g.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2);
      g.fill();
    }
    // A little glowing waystone: teal diamond on a dark disc.
    g.fillStyle = "rgba(10, 30, 30, 0.85)";
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 2 * dpr;
    g.strokeStyle = on ? "#ffffff" : "#bff4ea";
    g.stroke();
    g.fillStyle = on ? "#9dfff0" : "#5fd8c6";
    g.beginPath();
    g.moveTo(p.x, p.y - r * 0.62);
    g.lineTo(p.x + r * 0.45, p.y);
    g.lineTo(p.x, p.y + r * 0.62);
    g.lineTo(p.x - r * 0.45, p.y);
    g.closePath();
    g.fill();
    const natural = /wood|marsh|dunes|isle|island|cay|atoll|canyon/i.test(mk.name) || mk.name === "Pinewood";
    const style = mk.name === "Frostreach" ? "region" : natural ? "cursive" : ["Oakstead", "Alderhaven", "Sunreach", "Far Savanna"].includes(mk.name) ? "town" : "station";
    const prefer = mk.name === "Silverleaf Woods" ? "below" : mk.name === "Frost Lookout" ? "above" : mk.name === "Ember Peak" ? "above" : mk.name === "Hush Wood" ? "above" : mk.name === "Ringhold Gate" ? "right" : mk.name === "Oakstead" ? "above" : mk.name === "Wind Cliff" ? "right" : undefined;
    const crowded = ["Hush Wood", "Oakstead", "Wind Cliff", "Sunny Dunes", "Duskspire Isle", "Pinewood"].includes(mk.name);
    const priority = mk.name === "Sunny Dunes" || mk.name === "Hush Wood" ? 0.6 : mk.name === "Ringhold Gate" ? 3.5 : ["Silverleaf Woods", "Driftwood Isle", "Ferncrest Isle", "Duskspire Isle", "Rainy Marsh"].includes(mk.name) ? 0.7 : crowded ? 1 : 1.5;
    mapLabels.push({ text: mk.name, x: p.x, y: p.y, style, r: r + dpr, priority, prefer });
    labelBlocks.push({ x0: p.x - r - dpr, y0: p.y - r - dpr, x1: p.x + r + dpr, y1: p.y + r + dpr });
  }

  // Hero arrow, turned with his facing (yaw 0 faces -z = north = up; screen rotation is -yaw).
  {
    const p = P(live.x, live.z);
    const crowded = heroNearOakstead(p, P(OAKSTEAD.x, OAKSTEAD.z), dpr, cw, view.zoom ?? 1);
    const s = (crowded ? (cw / dpr < 600 ? 7 : 9) : 15) * dpr;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(-live.yaw);
    g.shadowColor = "rgba(255, 226, 90, 0.95)";
    g.shadowBlur = 6 * dpr;
    g.fillStyle = "#ffe23a";
    g.strokeStyle = "rgba(60, 36, 0, 0.95)";
    g.lineWidth = 2 * dpr;
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.65, s * 0.7);
    g.lineTo(0, s * 0.32);
    g.lineTo(-s * 0.65, s * 0.7);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.stroke();
    g.restore();
  }

  // Cursor ring.
  {
    const p = P(worldMap.cx, worldMap.cz);
    const r = 13 * dpr;
    g.lineWidth = 2.5 * dpr;
    g.strokeStyle = worldMap.hover ? "rgba(160, 255, 240, 0.98)" : "rgba(255, 255, 255, 0.85)";
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 1.2 * dpr;
    g.strokeStyle = "rgba(10, 10, 20, 0.6)";
    g.beginPath();
    g.arc(p.x, p.y, r + 2 * dpr, 0, Math.PI * 2);
    g.stroke();
  }
  // NUM-187: names in old-map lettering, placed so none overlap or leave the map.
  {
    loadMapFonts();
    const stations = markers.filter((m) => m.kind === "station");
    const treeBlocks: Box[] = [];
    {
      const nt = P(300, 460);
      const k = villageScale(dpr, cw, view.zoom ?? 1);
      const op = P(OAKSTEAD.x, OAKSTEAD.z);
      if (baked) {
        for (const [x, y, tall] of NEW_TOWN_HOUSES) {
          const hx = nt.x + x * k, hy = nt.y + y * k, hs = k * 1.3;
          labelBlocks.push({ x0: hx - 5 * hs, y0: hy - (tall ? 9.4 : 6.9) * hs, x1: hx + 5 * hs, y1: hy + hs });
        }
        labelBlocks.push({ x0: nt.x - 7.5 * dpr, y0: nt.y - 7.5 * dpr, x1: nt.x + 7.5 * dpr, y1: nt.y + 7.5 * dpr });
        if (!stations.some((m) => m.name === "New Town")) {
          mapLabels.push({
            text: "New Town", x: nt.x, y: nt.y, style: "town", r: 7.5 * dpr, priority: 0.5, prefer: "below",
          });
        }
        for (const [x, y, tall] of OAKSTEAD_HOUSES) {
          const hx = op.x + x * k, hy = op.y + (y + 6) * k, hs = k * 1.4;
          labelBlocks.push({ x0: hx - 5 * hs, y0: hy - (tall ? 9.4 : 6.9) * hs, x1: hx + 5 * hs, y1: hy + hs });
        }
        if (!stations.some((m) => m.name === "Oakstead")) {
          mapLabels.push({ text: "Oakstead", x: op.x, y: op.y, style: "town", r: 22 * dpr, priority: 1 });
        }
        const projectBox = mapBoxProjector(view);
        for (const b of bakedSymbols) {
          const box = projectBox(b);
          if (box.x1 >= 0 && box.y1 >= 0 && box.x0 <= cw && box.y0 <= ch) labelBlocks.push(box);
        }
        for (const b of bakedTrees) {
          const box: Box = projectBox(b);
          if (b.weight) box.weight = b.weight;
          treeBlocks.push(box);
        }
      }
      }
    {
      const cp = P(worldMap.cx, worldMap.cz);
      const cr = (worldMap.hover ? 21 : 15) * dpr;
      labelBlocks.push({ x0: cp.x - cr, y0: cp.y - cr, x1: cp.x + cr, y1: cp.y + cr });
    }
    const hp = P(live.x, live.z);
    const hs = (heroNearOakstead(hp, P(OAKSTEAD.x, OAKSTEAD.z), dpr, cw, view.zoom ?? 1) ? (cw / dpr < 600 ? 7 : 9) : 15) * dpr + dpr;
    labelBlocks.push({ x0: hp.x - hs, y0: hp.y - hs, x1: hp.x + hs, y1: hp.y + hs });
    const small = cw / dpr < 600;
    if (baked && labelTerrain) {
      const terrain = labelTerrain;
      // The compass letters are drawn over the map when zoomed; keep these names away from them.
      const compass: Box[] = [];
      if ((view.zoom ?? 1) > 1) {
        const pad = 16 * dpr, rr = 14 * dpr;
        const points = [
          [(corners[0]!.x + corners[1]!.x) / 2, oy - pad],
          [(corners[2]!.x + corners[3]!.x) / 2, dh + oy + pad],
          [Math.max(corners[1]!.x, corners[2]!.x) + pad, (corners[1]!.y + corners[2]!.y) / 2],
          [Math.min(corners[0]!.x, corners[3]!.x) - pad, (corners[1]!.y + corners[2]!.y) / 2],
        ];
        for (const [dx, dy] of points) {
          const x = Math.max(pad, Math.min(cw - pad, dx!)), y = Math.max(pad, Math.min(ch - pad, dy!));
          compass.push({ x0: x - rr, y0: y - rr, x1: x + rr, y1: y + rr });
        }
      }
      for (const l of mapLabels) {
        const sea = l.text === "The Middle Sound";
        if (sea) {
          l.alternatives = [
            [1920, 350, 0],
            [1900, -760, 3],
            [2110, -850, 4],
            [1700, -1050, 5],
            [1900, 1450, 9],
            [2160, 650, 6],
          ].map(([x, z, cost]) => ({ ...P(x!, z!), cost: cost! }));
        }
        const silver = l.text === "Silverleaf Woods";
        if (!sea && !silver && l.text !== "Sunny Dunes" && l.text !== "Hush Wood") continue;
        const nearby = treeBlocks.filter((t) => {
          const reach = 260 * dpr;
          return t.x1 > l.x - reach && t.x0 < l.x + reach && t.y1 > l.y - reach && t.y0 < l.y + reach;
        });
        const blocks = labelBlocks.filter((t) => {
          const reach = 260 * dpr;
          return t.x1 > l.x - reach && t.x0 < l.x + reach && t.y1 > l.y - reach && t.y0 < l.y + reach;
        });
        l.terrainCost = (box) => {
          const pad = (silver ? 7 : sea ? 0 : 3) * dpr;
          const area = { x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad };
          if (compass.some((c) => boxesOverlap(area, c))) return Infinity;
          const pts = [
            mapUnproject(view, area.x0, area.y0), mapUnproject(view, area.x1, area.y0),
            mapUnproject(view, area.x0, area.y1), mapUnproject(view, area.x1, area.y1),
          ];
          if (pts.some((p) => p.u < 0 || p.v < 0 || p.u > W || p.v > H)) return Infinity;
          const x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.u))));
          const x1 = Math.min(W, Math.ceil(Math.max(...pts.map((p) => p.u))));
          const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.v))));
          const y1 = Math.min(H, Math.ceil(Math.max(...pts.map((p) => p.v))));
          const sum = (a: Uint32Array) => a[y1 * terrain.width + x1]! - a[y0 * terrain.width + x1]! -
            a[y1 * terrain.width + x0]! + a[y0 * terrain.width + x0]!;
          if (sea) {
            // Keep the name inside the sound rather than in the northern outer sea.
            const z0 = B.z0 + y0 / H * (B.z1 - B.z0), z1 = B.z0 + y1 / H * (B.z1 - B.z0);
            const wx0 = B.x0 + x0 / W * (B.x1 - B.x0), wx1 = B.x0 + x1 / W * (B.x1 - B.x0);
            if (z0 < -1700 || z1 > 2000 || wx0 < 1050 || wx1 > 2750) return Infinity;
            return sum(terrain.land) === 0 ? 0 : Infinity;
          }
          const total = Math.max(1, (x1 - x0) * (y1 - y0));
          const dry = sum(terrain.land) / total;
          if (dry < (silver ? 0.75 : 0.98)) return Infinity;
          let cost = 0;
          for (const t of nearby) {
            if (!boxesOverlap(area, t)) continue;
            if (t.weight) {
              // Prefer to avoid mountains; woods can be cleared to make a place for Silverleaf.
              cost += silver ? 18 : 40;
              continue;
            }
            cost += silver ? 3 : 8;
          }
          for (const b of blocks) if (boxesOverlap(area, b)) cost += 15;
          cost += (1 - dry) * 300;
          cost += Math.min(100, sum(terrain.rough) / total * (silver ? 50 : 180));
          return Math.min(cost, 180);
        };
      }
    }
    const placed = placeLabels(g, mapLabels, labelBlocks, corners, dpr, small, (view.zoom ?? 1) > 1, { cw, ch }, treeBlocks);
    if (baked && redrawClearings && !clearingRetry) {
      const removed = new Set<number>();
      for (const i of clearedTrees(placed, treeBlocks)) {
        const id = clearableIds[i]!;
        if (id >= 0) removed.add(id);
      }
      const key = Array.from(removed).join(",");
      if (key !== clearedKey) {
        currentRemoved = new Set(removed);
        clearedCanvas = removed.size ? redrawClearings(removed) : null;
        clearedKey = key;
      }
      if (usedCleared !== clearedCanvas) {
        g.restore();
        clearingRetry = true;
        try {
          draw(g, cw, ch, dpr, interactive);
        } finally {
          clearingRetry = false;
        }
        return;
      }
    }
    if (zoomed && detailController) {
      if (interactive) {
        detailController.update(view);
      } else if (!forceDetailPass && (!shownDetail || detailController.needs(view))) {
        // Names decide which trees are cleared; draw the detail only with that final set.
        g.restore();
        forceDetailPass = true;
        try {
          draw(g, cw, ch, dpr, interactive);
        } finally {
          forceDetailPass = false;
        }
        return;
      }
    }
    for (const p of placed) {
      const overMountain = treeBlocks.some((t) => !!t.weight && boxesOverlap(p.box, t));
      // Sea lettering also sits on a small paper wash so dark ink remains readable.
      if (overMountain || (p.text === "The Middle Sound" && !labelTerrain) || /Isle$|Cay$|Atoll$/.test(p.text)) p.patch = true;
    }
    drawLabels(g, placed, dpr);
  }
  g.restore();

  // Hand-drawn double frame with corner ornaments.
  drawMapFrame(g, corners, dpr, cw);

  // Compass: true world directions. North = -z = up, east = +x = right.
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `bold ${Math.round(17 * dpr)}px sans-serif`;
  const dirs: [string, number, number][] = [
    ["N", (corners[0]!.x + corners[1]!.x) / 2, oy - 16 * dpr],
    ["S", (corners[2]!.x + corners[3]!.x) / 2, dh + oy + 16 * dpr],
    ["E", Math.max(corners[1]!.x, corners[2]!.x) + 16 * dpr, (corners[1]!.y + corners[2]!.y) / 2],
    ["W", Math.min(corners[0]!.x, corners[3]!.x) - 16 * dpr, (corners[0]!.y + corners[3]!.y) / 2],
  ];
  for (const [letter, dx, dy] of dirs) {
    const pad = 16 * dpr;
    const x = (view.zoom ?? 1) > 1 ? Math.max(pad, Math.min(cw - pad, dx)) : dx;
    const y = (view.zoom ?? 1) > 1 ? Math.max(pad, Math.min(ch - pad, dy)) : dy;
    g.fillStyle = "rgba(24, 18, 8, 0.78)";
    g.beginPath();
    g.arc(x, y, 12 * dpr, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = letter === "N" ? "#f6e6a0" : "#e8dcc0";
    g.fillText(letter, x, y + dpr);
  }

  // Hint line (bottom-left, small).
  const hov = worldMap.hover ? markers.find((mk) => mk.kind === "station" && mk.id === worldMap.hover) : null;
  g.font = `${Math.round(12 * dpr)}px sans-serif`;
  g.textAlign = "left";
  g.textBaseline = "bottom";
  g.fillStyle = "rgba(246, 241, 230, 0.85)";
  g.fillText(hov && hov.kind === "station" ? `A  Travel to ${hov.name}` : "Stick  Move cursor", 6 * dpr, ch - 4 * dpr);
}

export { closeWorldMap, travelToHovered };

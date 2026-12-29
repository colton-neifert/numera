/**
 * NUM-54 VIEW MAP (Kal's Xbox list): the full-screen world map opened by View (gamepad 8) or M.
 * The whole island is drawn from the start: a coarse bake of the terrain (same colours as the round minimap: green
 * land shaded by height, rock on steep slopes, sand at the shore, sea by depth, rivers and lakes, roads, the village
 * and Ringhold's round wall), baked once in small time slices and kept. Over it: true N / E / S / W (north = -z up),
 * the hero's yellow facing arrow, and ONLY awakened teleport stations. No dungeon, boss, castle or keep markers.
 * A cursor ring (left stick / D-pad) highlights an awakened station; A travels there. Original art, iPad-safe (2D canvas).
 */
import { useEffect, useRef, useState } from "react";
import { live } from "../world3d/live";
import { fieldHeight, pathU, standingInWater, VX, VZ, VR } from "../world3d/field";
import { CITY, CITY_R, CITY_NAME, GATES, PLAZA_R } from "../world3d/cityShape";
import { ALDERHAVEN_SITE, NAMED_ISLANDS, SEA_Y, coastQ, coreKeep, islandBiome, islandMacro, snowW, vnoise } from "../world3d/island/islandShape";
import { ALDERHAVEN_BUILDINGS } from "../world3d/alderhavenRules";
import { buildMapFeatures, clampPan, mapFit, mapProject, mapUnproject, type MapView } from "../worldMapView";
import { useGame } from "../store";
import { MAP_BOUNDS, mapMarkers, worldToMap } from "../worldMapRules";
import { closeWorldMap, subscribeWorldMap, toggleWorldMap, travelToHovered, worldMap } from "../worldMap";

const MPP = 15; // NUM-187: metres per baked pixel (~614 x 467) so trees, shores and ridges stay crisp when zoomed.
const B = MAP_BOUNDS;
const W = Math.ceil((B.x1 - B.x0) / MPP);
const H = Math.ceil((B.z1 - B.z0) / MPP);
const HALO = 3;
const GW = W + HALO * 2;
const GH = H + HALO * 2;

type Kind = 0 | 1 | 2 | 3 | 4; // 0 land, 1 road, 2 river/lake, 3 sea, 4 town

let bakeH: Float32Array | null = null;
let bakeK: Uint8Array | null = null;
let bakeRow = 0;
let baked: HTMLCanvasElement | null = null;
let bakeVersion = 0;

/** NUM-187: zoom / pan of the tilted map view (1 = whole map). */
export const mapView = { zoom: 1, panU: 0, panV: 0 };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

function sampleKind(x: number, z: number, h: number): Kind {
  if (h < SEA_Y + 0.05) return 3;
  if (h < 70 && standingInWater(x, z)) return 2;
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
  const z = B.z0 + (j - HALO + 0.5) * MPP;
  for (let i = 0; i < GW; i++) {
    const x = B.x0 + (i - HALO + 0.5) * MPP;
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
    const dx = (at(i + 2, j) - at(i - 2, j)) / (4 * MPP);
    const dz = (at(i, j + 2) - at(i, j - 2)) / (4 * MPP);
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
    const wx = B.x0 + (i + 0.5) * MPP;
    const wz = B.z0 + (j + 0.5) * MPP;
    const bio = islandBiome(wx, wz);
    if (bio.pine > 0.05) {
      const pf = Math.min(1, bio.pine * 0.76);
      br = mix(br, 46, pf);
      bg = mix(bg, 108, pf);
      bb = mix(bb, 52, pf);
    }
    if (bio.dry > 0.05) {
      const df = Math.min(1, bio.dry * 0.72);
      br = mix(br, 204, df);
      bg = mix(bg, 174, df);
      bb = mix(bb, 114, df);
    }
    const sn = snowW(wx, wz);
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
      const dry = bio.dry;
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

const mpx = (x: number) => (x - B.x0) / MPP;
const mpz = (z: number) => (z - B.z0) / MPP;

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

function drawPeak(g: CanvasRenderingContext2D, px: number, py: number, size: number, snow: number, volcano: boolean, seed: number) {
  const hgt = (volcano ? 32 : 27) * size;
  const wid = (volcano ? 66 : 46) * size;
  const rnd = (n: number) => {
    const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  // Ground shadow, falling to the lower right.
  g.fillStyle = "rgba(30, 30, 20, 0.2)";
  g.beginPath();
  g.ellipse(px + wid * 0.14, py + 1.5, wid * 0.6, hgt * 0.13, 0, 0, Math.PI * 2);
  g.fill();

  const topX = px + (rnd(1) - 0.5) * wid * 0.22;
  const topY = py - hgt;
  // Side-view skyline: a main summit with shoulders and crags, feet spread on the ground.
  const L: [number, number][] = [[px - wid * 0.5, py + hgt * 0.02]];
  const R: [number, number][] = [];
  const nL = 5;
  for (let k = 1; k <= nL; k++) {
    const t = k / (nL + 1);
    const bx = px - wid * 0.5 + (topX - (px - wid * 0.5)) * t;
    const by = py - hgt * Math.pow(t, 1.15);
    const jag = (k % 2 === 0 ? 1 : -0.6) * hgt * (0.05 + rnd(10 + k) * 0.07);
    L.push([bx + (rnd(20 + k) - 0.5) * wid * 0.04, by + jag]);
  }
  L.push([topX, topY]);
  const nR = 5;
  for (let k = 1; k <= nR; k++) {
    const t = 1 - k / (nR + 1);
    const bx = topX + (px + wid * 0.52 - topX) * (1 - t);
    const by = py - hgt * Math.pow(t, 1.1);
    const jag = (k % 2 === 1 ? 1 : -0.6) * hgt * (0.05 + rnd(30 + k) * 0.07);
    R.push([bx, by + jag]);
  }
  R.push([px + wid * 0.52, py + hgt * 0.02]);
  const outline = () => {
    g.beginPath();
    g.moveTo(L[0]![0], L[0]![1]);
    for (const p of L.slice(1)) g.lineTo(p[0], p[1]);
    for (const p of R) g.lineTo(p[0], p[1]);
    g.closePath();
  };
  const lit = volcano ? "#7d6058" : "#b3aa9a";
  const mid = volcano ? "#5e4640" : "#948b7d";
  const shade = volcano ? "#3e2c28" : "#665f56";
  outline();
  g.fillStyle = mid;
  g.fill();
  g.save();
  outline();
  g.clip();
  // Lit left face.
  g.fillStyle = lit;
  g.beginPath();
  g.moveTo(topX, topY);
  g.lineTo(px - wid * 0.6, py + hgt * 0.1);
  g.lineTo(px - wid * 0.6, topY - 2);
  g.closePath();
  g.fill();
  // Shaded right face, bounded by a crooked ridge falling from the summit.
  const ridge: [number, number][] = [
    [topX, topY],
    [topX + wid * 0.05, topY + hgt * 0.3],
    [topX - wid * 0.01, topY + hgt * 0.52],
    [topX + wid * 0.09, py + 2],
  ];
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(ridge[0]![0], ridge[0]![1]);
  for (const p of ridge.slice(1)) g.lineTo(p[0], p[1]);
  g.lineTo(px + wid * 0.7, py + 2);
  g.lineTo(px + wid * 0.7, topY - 2);
  g.closePath();
  g.fill();
  // Rock facets: small triangles on the lit side and darker chips on the shaded side.
  for (let f = 0; f < 7; f++) {
    const t = 0.25 + rnd(40 + f) * 0.65;
    const fx = px - wid * 0.45 * (1 - t) + (rnd(50 + f) - 0.5) * wid * 0.1;
    const fy = py - hgt * t * 0.8 + hgt * 0.1;
    const fw = wid * (0.06 + rnd(60 + f) * 0.07);
    g.fillStyle = f % 2 ? "rgba(232, 226, 212, 0.45)" : "rgba(70, 62, 52, 0.28)";
    if (volcano) g.fillStyle = f % 2 ? "rgba(170, 130, 110, 0.4)" : "rgba(20, 12, 10, 0.35)";
    g.beginPath();
    g.moveTo(fx, fy - fw * 1.3);
    g.lineTo(fx + fw, fy + fw * 0.8);
    g.lineTo(fx - fw * 0.6, fy + fw * 0.6);
    g.closePath();
    g.fill();
  }
  // Cracks running down from the ridge.
  g.strokeStyle = volcano ? "rgba(20, 10, 8, 0.5)" : "rgba(48, 42, 36, 0.5)";
  g.lineWidth = 0.7;
  for (let c = 0; c < 4; c++) {
    const sx = topX + (c - 1.5) * wid * 0.11;
    const sy = topY + hgt * (0.25 + rnd(70 + c) * 0.2);
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx + (rnd(80 + c) - 0.5) * wid * 0.08, sy + hgt * 0.18);
    g.lineTo(sx + (rnd(90 + c) - 0.5) * wid * 0.12, sy + hgt * 0.36);
    g.stroke();
  }
  if (snow > 0.15) {
    const capD = hgt * (0.32 + 0.25 * Math.min(1, snow));
    g.fillStyle = "#f5f9fd";
    g.beginPath();
    g.moveTo(topX, topY - 1);
    g.lineTo(topX - wid * 0.22, topY + capD * 0.95);
    g.lineTo(topX - wid * 0.13, topY + capD * 0.62);
    g.lineTo(topX - wid * 0.05, topY + capD * 1.2);
    g.lineTo(topX + wid * 0.04, topY + capD * 0.7);
    g.lineTo(topX + wid * 0.12, topY + capD * 1.05);
    g.lineTo(topX + wid * 0.24, topY + capD * 0.8);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(170, 192, 218, 0.9)";
    g.beginPath();
    g.moveTo(topX, topY - 1);
    g.lineTo(topX + wid * 0.04, topY + capD * 0.7);
    g.lineTo(topX + wid * 0.12, topY + capD * 1.05);
    g.lineTo(topX + wid * 0.24, topY + capD * 0.8);
    g.closePath();
    g.fill();
  }
  if (volcano) {
    g.fillStyle = "#2e1c18";
    g.beginPath();
    g.ellipse(topX, topY + hgt * 0.05, wid * 0.13, hgt * 0.05, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255, 120, 40, 0.92)";
    g.beginPath();
    g.ellipse(topX, topY + hgt * 0.05, wid * 0.075, hgt * 0.028, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(240, 100, 30, 0.75)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(topX - wid * 0.02, topY + hgt * 0.08);
    g.lineTo(topX - wid * 0.08, topY + hgt * 0.4);
    g.lineTo(topX - wid * 0.05, py - hgt * 0.1);
    g.stroke();
  }
  g.restore();
  outline();
  g.strokeStyle = "rgba(38, 30, 22, 0.6)";
  g.lineWidth = 0.9;
  g.lineJoin = "round";
  g.stroke();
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

function illustrate(c: HTMLCanvasElement) {
  const g = c.getContext("2d")!;
  const feat = buildMapFeatures((x, z) => (coreKeep(x, z) > 0.01 ? fieldHeight(x, z) : islandMacro(x, z)));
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
  for (const t of feat.trees) drawTree(g, mpx(t.x), mpz(t.z), t.kind, t.s, t.tone);
  const houses = feat.houses.map((hs) => ({ ...hs }));
  for (const b of ALDERHAVEN_BUILDINGS) houses.push({ x: b.x, z: b.z, s: b.kind === "inn" ? 1.5 : b.kind === "snack" ? 0.75 : 1.05, roof: b.roof, town: "alderhaven" });
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  for (const hs of houses) items.push({ z: hs.z, draw: () => drawHouse(g, mpx(hs.x), mpz(hs.z), hs.s, hs.roof) });
  items.push({ z: feat.castle.z, draw: () => drawCastle(g, mpx(feat.castle.x), mpz(feat.castle.z)) });
  for (const p of feat.peaks) items.push({ z: p.z, draw: () => drawPeak(g, mpx(p.x), mpz(p.z), p.size, p.snow, p.volcano, p.seed) });
  items.sort((a, b) => a.z - b.z);
  for (const it of items) it.draw();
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
        const key = [cw, ch, bakeVersion, Math.round(worldMap.cx), Math.round(worldMap.cz), worldMap.hover, Math.round(live.x), Math.round(live.z), Math.round(live.yaw * 50)].join(",");
        const g = c.getContext("2d");
        if (g && key !== last) {
          last = key;
          draw(g, cw, ch, dpr);
        }
      }
      id = window.requestAnimationFrame(tick);
    };
    tick();
    return () => {
      window.cancelAnimationFrame(id);
      window.clearTimeout(bakeId);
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

/** Current view of the tilted map for a canvas of this size. */
export function currentMapView(cw: number, ch: number, dpr: number): MapView {
  const pan = clampPan({ W, H, cw, ch, dpr, zoom: mapView.zoom, panU: mapView.panU || W / 2, panV: mapView.panV || H / 2 });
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

export function draw(g: CanvasRenderingContext2D, cw: number, ch: number, dpr: number) {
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
    g.fillStyle = "rgba(12, 20, 34, 0.9)";
    quadPath(g, grow);
    g.fill();
  }

  g.save();
  quadPath(g, corners);
  g.clip();
  g.fillStyle = "#2f6f96";
  g.fillRect(0, 0, cw, ch);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  if (!baked) bakeSlice(5000);
  if (baked) drawTiltedImage(g, baked, view);
  else {
    g.fillStyle = "#4d6b3c";
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = "rgba(255,246,214,0.9)";
    g.font = `bold ${Math.round(16 * dpr)}px sans-serif`;
    g.textAlign = "center";
    g.fillText("Drawing the map…", cw / 2, ch / 2);
  }

  // Ringhold's name (its wall is baked into the map art).
  {
    const c = P(CITY.x, CITY.z);
    const rr = Math.max(4 * dpr, CITY_R * pxPerM);
    g.font = `bold ${Math.round(12 * dpr)}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    g.lineWidth = 3 * dpr;
    g.strokeStyle = "rgba(20, 14, 4, 0.7)";
    g.strokeText(CITY_NAME, c.x + 18 * dpr, c.y + rr + 3 * dpr);
    g.fillStyle = "rgba(255, 245, 200, 0.97)";
    g.fillText(CITY_NAME, c.x + 18 * dpr, c.y + rr + 3 * dpr);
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
      { text: "Frostreach", x: -220, z: 2050, kind: "region" },
      { text: "The Middle Sound", x: 1920, z: -880, kind: "sea" },
      { text: "Silverleaf Woods", x: 3240, z: 680, kind: "region" },
      { text: "Pinewood", x: -1240, z: 360, kind: "region" },
      { text: "Alderhaven", x: ALDERHAVEN_SITE.x, z: ALDERHAVEN_SITE.z - 220, kind: "town" },
      ...NAMED_ISLANDS.map((is) => ({ text: is.name, x: is.x, z: is.z + is.rz + 145, kind: "island" as const })),
    ];
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const lb of labels) {
      if (wokeNames.has(lb.text)) continue;
      if (wokeStations.some((ws) => Math.hypot(ws.x - lb.x, ws.z - lb.z) < 420)) continue;
      const lp = P(lb.x, lb.z);
      const sz = lb.kind === "region" ? 13 : lb.kind === "sea" ? 12 : 11;
      g.font = (lb.kind === "sea" ? "italic " : "bold ") + Math.round(sz * dpr) + "px sans-serif";
      const tw = g.measureText(lb.text).width * 0.5 + 8 * dpr;
      const lx = Math.max(ox + tw, Math.min(ox + dw - tw, lp.x));
      const ly = Math.max(oy + 12 * dpr, Math.min(oy + dh - 12 * dpr, lp.y));
      g.lineWidth = 3 * dpr;
      g.strokeStyle = "rgba(10, 18, 28, 0.72)";
      g.strokeText(lb.text, lx, ly);
      g.fillStyle =
        lb.kind === "sea" ? "rgba(182, 232, 250, 0.92)" : lb.kind === "town" ? "rgba(255, 244, 196, 0.98)" : "rgba(242, 248, 240, 0.92)";
      g.fillText(lb.text, lx, ly);
    }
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
    g.font = `bold ${Math.round((on ? 14 : 12) * dpr)}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    g.lineWidth = 3 * dpr;
    g.strokeStyle = "rgba(6, 20, 20, 0.8)";
    g.strokeText(mk.name, p.x, p.y + r + 2 * dpr);
    g.fillStyle = on ? "#e8fffb" : "#d2f6ef";
    g.fillText(mk.name, p.x, p.y + r + 2 * dpr);
  }

  // Hero arrow, turned with his facing (yaw 0 faces -z = north = up; screen rotation is -yaw).
  {
    const p = P(live.x, live.z);
    const s = 15 * dpr;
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
  g.restore();

  // Frame line.
  g.lineWidth = 2 * dpr;
  g.strokeStyle = "rgba(232, 211, 154, 0.85)";
  quadPath(g, corners);
  g.stroke();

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
  for (const [letter, x, y] of dirs) {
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

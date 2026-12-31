/**
 * Run 380 HUD_MAP (Payton): a clean round map in the bottom-right corner, north up. The island is ~8 km across, so it is
 * baked in small 256 m tiles (128 x 128 px at 2 m per pixel) the first time you get near them, a few rows per timer slice
 * (6 ms), and kept. Each tile is one little canvas: green land shaded by height and slope, rock/cliff where it is steep
 * (ledge rims too), sand along the shore, sea shaded by depth, rivers and lakes blue with a light edge, roads faint, the
 * village warm. Drawing a frame is a handful of drawImage calls (the 3D world is never re-rendered for the map); it only
 * redraws when you move or turn. Over it: a soft rim light and vignette, a view cone, and a yellow arrow that turns with
 * him. Original art, no textures from any game.
 */
import { memo, useEffect, useRef } from "react";
import { live } from "../world3d/live";
import { fieldHeight, pathU, standingInWater, SNOW_AT, VX, VZ, VR } from "../world3d/field";
import { HUB_EXITS, hubSignSpot } from "../world3d/fieldHub";
import { useGame } from "../store";
import { ASH_HALL, ashHallGuideOn } from "../townKit";
import { FRIEND_HOME, FRIEND_NAME, FRIEND_QUEST_KEY } from "../world3d/bestFriendRules";
import { CITY, CITY_R, CITY_NAME, GATES, PLAZA_R } from "../world3d/cityShape";
import { ISLAND_ON, SEA_Y, coastQ, coreKeep, snowAllowed, volcanoW } from "../world3d/island/islandShape";
import { climateAt } from "../world3d/island/climate";
import { isleSledCover } from "../world3d/sledShape";

const MPP = 2; // metres per map pixel
const T = 128; // tile size in pixels (256 m)
const TM = T * MPP;
const HALO = 4; // height samples around a tile (the 12 m shading reaches 3 px past the 1 px overlap border) so shading and rock match across tile seams
const GW = T + HALO * 2;
const SPAN = 180; // metres shown across the round map
const MAX_TILES = 36;

type Kind = 0 | 1 | 2 | 3 | 4; // 0 land, 1 road, 2 river/lake, 3 sea, 4 town

interface Tile {
  tx: number;
  tz: number;
  row: number;
  h: Float32Array | null;
  k: Uint8Array | null;
  img: HTMLCanvasElement | null;
  used: number;
}
const tiles = new Map<string, Tile>();
let version = 0;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function tileFor(tx: number, tz: number, create: boolean): Tile | null {
  const key = tx + "," + tz;
  let t = tiles.get(key);
  if (!t && create) {
    t = { tx, tz, row: 0, h: null, k: null, img: null, used: 0 };
    tiles.set(key, t);
  }
  return t ?? null;
}

function sampleKind(x: number, z: number, h: number): Kind {
  if (h < SEA_Y + 0.05) return 3;
  if (h < 70 && standingInWater(x, z)) return 2;
  if (pathU(x, z) > 0.35) return 1;
  if ((x - VX) * (x - VX) + (z - VZ) * (z - VZ) < VR * VR) return 4;
  return 0;
}

/** Height and kind for one row of the tile (grid rows run -HALO .. T+HALO-1). */
function bakeRow(t: Tile) {
  if (!t.h) {
    t.h = new Float32Array(GW * GW);
    t.k = new Uint8Array(GW * GW);
  }
  const j = t.row;
  const z = t.tz * TM + (j - HALO + 0.5) * MPP;
  for (let i = 0; i < GW; i++) {
    const x = t.tx * TM + (i - HALO + 0.5) * MPP;
    let h: number;
    if (coastQ(x, z) > 1.3) h = SEA_Y - 9;
    else h = fieldHeight(x, z);
    t.h[j * GW + i] = h;
    t.k![j * GW + i] = h <= SEA_Y - 8 ? 3 : sampleKind(x, z, h);
  }
  t.row++;
}

const mix = (a: number, b: number, f: number) => a + (b - a) * f;

/** Snow cover, following the same climate and ground layers as the painted terrain. */
function mapSnow(x: number, z: number, h: number, slope: number): number {
  if (!ISLAND_ON) {
    return 1 - sstep(60, 75, Math.hypot(x - SNOW_AT.x, z - SNOW_AT.z));
  }
  const sled = isleSledCover(x, z);
  const keep = coreKeep(x, z);
  if (keep >= 1) return sled;
  let snow = 0;
  if (h > 145) {
    snow = sstep(160, 180, h) * (slope < 1.1 ? 1 : 0.3) * (1 - volcanoW(x, z)) * snowAllowed(x, z) * (1 - keep) * 0.95;
  }
  const steep = Math.min(1, Math.max(0, (slope - 0.85) * 2.4));
  const regional = climateAt(x, z).snow * (1 - steep * 0.55);
  return Math.max(snow, regional, sled);
}

/** Water mask (1 = water) blurred twice with a 3 x 3 binomial kernel, so the shoreline is a soft edge, not stair steps. */
function blurredWater(K: Uint8Array): Float32Array {
  let a = new Float32Array(GW * GW);
  let b = new Float32Array(GW * GW);
  for (let n = 0; n < a.length; n++) a[n] = K[n]! === 2 || K[n]! === 3 ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < GW; j++) {
      const j0 = j > 0 ? j - 1 : 0, j1 = j < GW - 1 ? j + 1 : GW - 1;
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

function paintTile(t: Tile) {
  const S = T + 2;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  const img = g.createImageData(S, S);
  const d = img.data;
  const H = t.h!;
  const K = t.k!;
  const WB = blurredWater(K);
  const at = (i: number, j: number) => H[(j + HALO) * GW + (i + HALO)]!;
  const kd = (i: number, j: number) => K[(j + HALO) * GW + (i + HALO)]!;
  const land = [0, 0, 0];
  const water = [0, 0, 0];
  /** Ground colour at a pixel (green / rock / sand / road / town, hillshaded). */
  const landRGB = (i: number, j: number, h: number, k: number) => {
    // slopes: 12 m baseline for shade and cliffs, 4 m for ledge rims
    const dx12 = (at(i + 3, j) - at(i - 3, j)) / (6 * MPP);
    const dz12 = (at(i, j + 3) - at(i, j - 3)) / (6 * MPP);
    const dx4 = (at(i + 1, j) - at(i - 1, j)) / (2 * MPP);
    const dz4 = (at(i, j + 1) - at(i, j - 1)) / (2 * MPP);
    const s12 = Math.hypot(dx12, dz12);
    const s4 = Math.hypot(dx4, dz4);
    const rockF = Math.max(sstep(0.5, 1.0, s12), 0.85 * sstep(0.9, 1.6, s4));
    // base ground colour by height: meadow green, drier olive, highland stone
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
    // sand along the shore
    const sand = 1 - sstep(SEA_Y + 1.0, SEA_Y + 2.6, h);
    br = mix(br, 224, sand);
    bg = mix(bg, 206, sand);
    bb = mix(bb, 152, sand);
    if (k === 1) {
      br = mix(br, 226, 0.4);
      bg = mix(bg, 200, 0.4);
      bb = mix(bb, 144, 0.4);
    } else if (k === 4) {
      br = mix(br, 206, 0.2);
      bg = mix(bg, 184, 0.2);
      bb = mix(bb, 150, 0.2);
    }
    br = mix(br, 150, rockF * (1 - sand));
    bg = mix(bg, 144, rockF * (1 - sand));
    bb = mix(bb, 136, rockF * (1 - sand));
    const x = t.tx * TM + (i + 0.5) * MPP;
    const z = t.tz * TM + (j + 0.5) * MPP;
    let snow = mapSnow(x, z, h, s4);
    if (snow > 0.02) {
      // Keep dirt roads and town ground faintly readable on the snow.
      if (k === 1) snow *= 0.65;
      else if (k === 4) snow *= 0.8;
      // Snowy shores are pale too, but thin snow gives way to beach sand.
      snow *= 1 - sand * (1 - snow);
      br = mix(br, 238, snow);
      bg = mix(bg, 243, snow);
      bb = mix(bb, 248, snow);
    }
    // hillshade, light from the north-west
    const nl = Math.hypot(dx12, 1, dz12);
    const lam = (dx12 * 0.5 + 0.75 + dz12 * 0.45) / nl / 1.007;
    const f = Math.min(1.4, Math.max(0.55, 1 + 1.6 * (lam - 0.745)));
    // Keep snow pale even on shaded slopes, with a cool blue cast in the shadows.
    const shade = mix(f, 0.82 + 0.18 * Math.min(f, 1) + Math.max(0, f - 1) * 0.1, snow);
    land[0] = br * shade;
    land[1] = bg * mix(shade, Math.min(1.05, shade + 0.04), snow * (1 - Math.min(1, shade)));
    land[2] = bb * shade;
  };
  /** Water colour: sea by depth, rivers / lakes a mid blue, lighter and foamier toward the shore (wm < 1). */
  const waterRGB = (i: number, j: number, h: number, k: number, wm: number) => {
    let r: number, gg: number, b: number;
    if (k === 2) {
      r = 70;
      gg = 158;
      b = 218;
    } else {
      const depth = clamp01((SEA_Y - h) / 9);
      r = mix(104, 28, depth);
      gg = mix(190, 86, depth);
      b = mix(208, 150, depth);
    }
    const edge = 0.6 * (1 - sstep(0.55, 0.97, wm));
    r = mix(r, 214, edge);
    gg = mix(gg, 240, edge);
    b = mix(b, 246, edge);
    const hl = 0.04 * Math.sin((i + t.tx * T) * 0.45) * Math.sin((j + t.tz * T) * 0.37);
    water[0] = r * (1 + hl);
    water[1] = gg * (1 + hl);
    water[2] = b * (1 + hl);
  };
  for (let j = -1; j <= T; j++) {
    for (let i = -1; i <= T; i++) {
      const h = at(i, j);
      const k = kd(i, j);
      const wm = WB[(j + HALO) * GW + (i + HALO)]!;
      let r: number, gg: number, b: number;
      if (wm > 0.985) {
        waterRGB(i, j, h, k === 2 ? 2 : 3, wm);
        r = water[0]!;
        gg = water[1]!;
        b = water[2]!;
      } else if (wm < 0.015) {
        landRGB(i, j, h, k);
        r = land[0]!;
        gg = land[1]!;
        b = land[2]!;
      } else {
        // Shoreline: blend the ground and water colours by the blurred mask. The kind of water comes from a nearby wet pixel.
        const wk = k === 2 || k === 3 ? k : kd(i - 1, j) === 2 || kd(i + 1, j) === 2 || kd(i, j - 1) === 2 || kd(i, j + 1) === 2 ? 2 : 3;
        waterRGB(i, j, h, wk, wm);
        landRGB(i, j, h, k === 2 || k === 3 ? 0 : k);
        const f = sstep(0.28, 0.72, wm);
        r = mix(land[0]!, water[0]!, f);
        gg = mix(land[1]!, water[1]!, f);
        b = mix(land[2]!, water[2]!, f);
      }
      const o = ((j + 1) * S + (i + 1)) * 4;
      d[o] = r > 255 ? 255 : r;
      d[o + 1] = gg > 255 ? 255 : gg;
      d[o + 2] = b > 255 ? 255 : b;
      d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  t.img = c;
  t.h = null;
  t.k = null;
  version++;
}

/** True while any tile under the current map window is not baked yet. */
function visibleMissing() {
  const half = SPAN / 2 + MPP;
  for (let tz = Math.floor((live.z - half) / TM); tz <= Math.floor((live.z + half) / TM); tz++) {
    for (let tx = Math.floor((live.x - half) / TM); tx <= Math.floor((live.x + half) / TM); tx++) {
      if (!tileFor(tx, tz, false)?.img) return true;
    }
  }
  return false;
}

/** Bake queue: nearest unbaked tile first (3 x 3 around the player), rows until the slice runs out.
 *  `minRows` guarantees progress even when one fieldHeight row is slower than the time budget (otherwise a busy
 *  frame did one row every 40 ms and a 136-row tile took several seconds, leaving a blank disc after a warp). */
function build(px: number, pz: number, budgetMs: number, minRows = 0) {
  const ctx = Math.floor(px / TM);
  const ctz = Math.floor(pz / TM);
  const t0 = performance.now();
  let rows = 0;
  while (rows < minRows || performance.now() - t0 < budgetMs) {
    let best: Tile | null = null;
    let bd = 1e9;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = tileFor(ctx + dx, ctz + dz, true)!;
        if (t.img) continue;
        // in-progress tile first, otherwise nearest to the player
        const dd = t.row > 0 ? -1 : Math.abs(dx) + Math.abs(dz);
        if (dd < bd) {
          bd = dd;
          best = t;
        }
      }
    }
    if (!best) break;
    bakeRow(best);
    rows++;
    if (best.row >= GW) paintTile(best);
    if (rows >= 48) break;
  }
  // keep the cache small: drop tiles far from the player
  if (tiles.size > MAX_TILES) {
    const far = [...tiles.values()].filter((t) => Math.abs(t.tx - ctx) > 2 || Math.abs(t.tz - ctz) > 2).sort((a, b) => Math.hypot(b.tx - ctx, b.tz - ctz) - Math.hypot(a.tx - ctx, a.tz - ctz));
    for (const t of far) {
      if (tiles.size <= MAX_TILES) break;
      tiles.delete(t.tx + "," + t.tz);
    }
  }
}

/** Screen degrees clockwise from north (yaw 0 faces −Z, north). */
const yawDeg = (yaw: number) => (-yaw * 180) / Math.PI;

/**
 * A map label that is never cut off by the rim: it is slid sideways until the whole word fits inside the circle, and
 * left out (the pin stays) when it cannot fit or would sit under the N badge.
 */
function drawLabel(g: CanvasRenderingContext2D, s: number, text: string, cx: number, cy: number, alpha: number) {
  const half = g.measureText(text).width / 2 + 2;
  const fh = parseInt(g.font.replace(/^\D*/, ""), 10) || 10;
  const R = s / 2 - 6;
  const dy = cy - s / 2;
  // the circle's half-width at the label's top and bottom edges (the narrower one decides)
  const lim = Math.min(...[dy - fh * 0.55, dy + fh * 0.55].map((yy) => (Math.abs(yy) >= R ? 0 : Math.sqrt(R * R - yy * yy))));
  if (lim < half) return;
  const lx = Math.max(s / 2 - lim + half, Math.min(s / 2 + lim - half, cx));
  // keep clear of the N badge at the top
  if (Math.abs(lx - s / 2) < half + s * 0.065 && cy - fh * 0.6 < s * 0.085 + s * 0.065) return;
  g.lineWidth = 3;
  g.strokeStyle = "rgba(20, 14, 4, 0.7)";
  g.strokeText(text, lx, cy);
  g.fillStyle = `rgba(255, 245, 200, ${alpha})`;
  g.fillText(text, lx, cy);
}

function drawMap(g: CanvasRenderingContext2D, s: number) {
  const px = live.x;
  const pz = live.z;
  const sc = s / SPAN;
  g.clearRect(0, 0, s, s);
  g.save();
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
  g.clip();
  // Unbaked tiles used to show this fill as a navy disc (it read as ocean in Oakstead while the first tiles cooked).
  // A muted meadow green is honest: land is coming, not water.
  g.fillStyle = mapSnow(px, pz, live.y, 0) > 0.5 ? "#dce3ea" : "#4d6b3c";
  g.fillRect(0, 0, s, s);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "medium";
  const half = SPAN / 2 + MPP;
  for (let tz = Math.floor((pz - half) / TM); tz <= Math.floor((pz + half) / TM); tz++) {
    for (let tx = Math.floor((px - half) / TM); tx <= Math.floor((px + half) / TM); tx++) {
      const t = tileFor(tx, tz, false);
      if (!t?.img) continue;
      t.used = performance.now();
      g.drawImage(t.img, s / 2 + (tx * TM - MPP - px) * sc, s / 2 + (tz * TM - MPP - pz) * sc, (TM + 2 * MPP) * sc, (TM + 2 * MPP) * sc);
    }
  }
  const surface = (!live.realm || live.realm === "surface") && !live.house;
  // Run 329 ROUND_CITY: Ringhold's round wall, gates and plaza.
  let cityLabel: { x: number; y: number } | null = null;
  if (surface) {
    const cx = s / 2 + (CITY.x - px) * sc;
    const cz = s / 2 + (CITY.z - pz) * sc;
    const rr = CITY_R * sc;
    if (Math.hypot(cx - s / 2, cz - s / 2) < s / 2 + rr) {
      g.fillStyle = "rgba(204, 192, 168, 0.6)";
      g.beginPath();
      g.arc(cx, cz, rr, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = Math.max(2, s * 0.02);
      g.strokeStyle = "rgba(244, 236, 218, 0.95)";
      g.stroke();
      g.fillStyle = "rgba(120, 190, 220, 0.9)";
      g.beginPath();
      g.arc(cx, cz, Math.max(1.5, PLAZA_R * sc * 0.5), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(70, 50, 30, 0.95)";
      for (const gt of GATES) {
        g.beginPath();
        g.arc(cx + Math.sin(gt.a) * rr, cz + Math.cos(gt.a) * rr, Math.max(2, s * 0.02), 0, Math.PI * 2);
        g.fill();
      }
      cityLabel = { x: cx, y: Math.max(s * 0.2, Math.min(s * 0.85, cz - rr - s * 0.05)) };
    }
  }
  // Rim light, soft vignette and a highlight from the top-left (the "little light" of the picture).
  const vg = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(6,10,18,0.38)");
  g.fillStyle = vg;
  g.fillRect(0, 0, s, s);
  const hg = g.createRadialGradient(s * 0.34, s * 0.3, 0, s * 0.34, s * 0.3, s * 0.62);
  hg.addColorStop(0, "rgba(255,246,214,0.2)");
  hg.addColorStop(1, "rgba(255,246,214,0)");
  g.fillStyle = hg;
  g.fillRect(0, 0, s, s);
  g.restore();
  g.lineWidth = Math.max(2, s * 0.014);
  g.strokeStyle = "rgba(255, 232, 160, 0.92)";
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2 - g.lineWidth / 2 - 1, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = "rgba(40, 26, 6, 0.8)";
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  // Run 177 FIELD_HUB: ridge-exit pins (short labels) when they sit inside the current map window.
  if (surface) {
    g.font = `bold ${Math.max(9, Math.round(s * 0.06))}px sans-serif`;
    for (const e of HUB_EXITS) {
      const p = hubSignSpot(e.id);
      const mx = s / 2 + (p.x - px) * sc;
      const mz = s / 2 + (p.z - pz) * sc;
      const dx = mx - s / 2, dz = mz - s / 2;
      if (dx * dx + dz * dz > (s / 2 - 8) * (s / 2 - 8)) continue;
      g.fillStyle = "rgba(255, 230, 140, 0.98)";
      g.strokeStyle = "rgba(40, 26, 6, 0.85)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(mx, mz, Math.max(2.4, s * 0.02), 0, Math.PI * 2);
      g.fill();
      g.stroke();
      const label = e.name.replace(/^The\s+/, "").split(" ")[0]!.slice(0, 6);
      drawLabel(g, s, label, mx, mz - s * 0.06, 0.95);
    }
  }
  // NUM-88: until he has the sword AND the shield, Ash's Hall is a gold pin (or a rim arrow pointing to it).
  if (surface && ashHallGuideOn(useGame.getState())) {
    const firstGoalMilo = (useGame.getState().quests?.[FRIEND_QUEST_KEY] ?? 0) === 0;
    const goalX = firstGoalMilo ? FRIEND_HOME.x : ASH_HALL.x;
    const goalZ = firstGoalMilo ? FRIEND_HOME.z : ASH_HALL.z;
    const mx = s / 2 + (goalX - px) * sc;
    const mz = s / 2 + (goalZ - pz) * sc;
    const dx = mx - s / 2, dz = mz - s / 2;
    const rim = s / 2 - 12;
    const d = Math.hypot(dx, dz);
    g.fillStyle = "#ffcf4a";
    g.strokeStyle = "rgba(40, 26, 6, 0.9)";
    g.lineWidth = 1.6;
    if (d <= rim) {
      const r = Math.max(3.2, s * 0.028);
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 ? r * 0.45 : r;
        g.lineTo(mx + Math.cos(a) * rr, mz + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.font = "bold " + Math.max(9, Math.round(s * 0.06)) + "px sans-serif";
      drawLabel(g, s, firstGoalMilo ? FRIEND_NAME : "Ash", mx, mz - s * 0.065, 0.98);
    } else {
      const ux = dx / d, uz = dz / d;
      const ax = s / 2 + ux * rim, az = s / 2 + uz * rim;
      const r = Math.max(5, s * 0.045);
      g.beginPath();
      g.moveTo(ax + ux * r, az + uz * r);
      g.lineTo(ax - uz * r * 0.6 - ux * r * 0.4, az + ux * r * 0.6 - uz * r * 0.4);
      g.lineTo(ax + uz * r * 0.6 - ux * r * 0.4, az - ux * r * 0.6 - uz * r * 0.4);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }
  if (cityLabel) {
    g.font = `bold ${Math.max(9, Math.round(s * 0.075))}px sans-serif`;
    drawLabel(g, s, CITY_NAME, cityLabel.x, cityLabel.y, 0.97);
  }
  // Run 430 HUD_CLEAN: N / E / S / W on the rim, in true world directions. The map is drawn north-up (canvas +y is
  // world +z = south, same as the old compass rose: yaw 0 faces -Z = north), so north is straight up on screen.
  // If the map is ever turned, MAP_TURN (radians, clockwise) turns the letters with it.
  {
    const MAP_TURN = 0;
    const rr = s * 0.415;
    const dirs: [string, number][] = [["N", 0], ["E", Math.PI / 2], ["S", Math.PI], ["W", -Math.PI / 2]];
    g.font = `bold ${Math.round(s * 0.072)}px sans-serif`;
    for (const [letter, a0] of dirs) {
      const a = a0 + MAP_TURN;
      const lx = s / 2 + Math.sin(a) * rr;
      const ly = s / 2 - Math.cos(a) * rr;
      g.fillStyle = "rgba(24, 18, 8, 0.72)";
      g.beginPath();
      g.arc(lx, ly, s * 0.055, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = letter === "N" ? "#f6e6a0" : "#e8dcc0";
      g.fillText(letter, lx, ly + s * 0.004);
    }
  }
  // View cone and player arrow, turned with his facing.
  g.save();
  g.translate(s / 2, s / 2);
  g.rotate((yawDeg(live.yaw) * Math.PI) / 180);
  const cr = s * 0.36;
  const cg = g.createRadialGradient(0, 0, 0, 0, 0, cr);
  cg.addColorStop(0, "rgba(255, 244, 170, 0.5)");
  cg.addColorStop(1, "rgba(255, 244, 170, 0)");
  g.fillStyle = cg;
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, cr, (-90 - 30) * (Math.PI / 180), (-90 + 30) * (Math.PI / 180));
  g.closePath();
  g.fill();
  g.shadowColor = "rgba(255, 226, 90, 0.95)";
  g.shadowBlur = s * 0.05;
  g.fillStyle = "#ffe23a";
  g.strokeStyle = "rgba(60, 36, 0, 0.95)";
  g.lineWidth = Math.max(1.5, s * 0.014);
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(0, -s * 0.1);
  g.lineTo(s * 0.065, s * 0.07);
  g.lineTo(0, s * 0.032);
  g.lineTo(-s * 0.065, s * 0.07);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.stroke();
  g.restore();
}

export const Minimap = memo(function Minimap({ show, size = 112 }: { show: boolean; size?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!show) return;
    let id = 0;
    let bakeId = 0;
    let last = "";
    // Small fixed time slices on a timer (idle callbacks can starve while the 3D view keeps the main thread busy).
    let lastX = live.x, lastZ = live.z;
    const bake = () => {
      const onSurface = !live.house && (!live.realm || live.realm === "surface");
      const missing = onSurface && visibleMissing();
      const jumped = Math.hypot(live.x - lastX, live.z - lastZ) > 80;
      lastX = live.x;
      lastZ = live.z;
      if (onSurface) {
        // After a warp, or while a visible tile is still blank: a slightly longer slice and a minimum row count
        // so Oakstead (and any other land) fills in well under a second, without a long hitch.
        const catchUp = missing || jumped;
        build(live.x, live.z, catchUp ? 12 : 6, catchUp ? 10 : 0);
      }
      bakeId = window.setTimeout(bake, missing || jumped ? 0 : 40);
    };
    bake();
    // QA hook (shots): finish every tile around the player now.
    (window as unknown as { __miniBakeNow?: () => void }).__miniBakeNow = () => build(live.x, live.z, 1e5);
    const tick = () => {
      const c = cv.current;
      const g = c?.getContext("2d");
      if (c && g) {
        const vis = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
        c.style.visibility = vis ? "visible" : "hidden";
        // Redraw only when something on the map changed: he moved half a metre, turned, or a tile finished.
        const key = `${Math.round(live.x * 2)},${Math.round(live.z * 2)},${Math.round(live.yaw * 60)},${version},${c.width},${vis ? 1 : 0}`;
        if (vis && key !== last) {
          last = key;
          drawMap(g, c.width);
        }
      }
      id = window.setTimeout(tick, 70);
    };
    tick();
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(bakeId);
    };
  }, [show]);
  if (!show) return null;
  return (
    <div
      className="relative overflow-hidden rounded-full"
      style={{ width: size, height: size, boxShadow: "0 0 0 1px rgba(30,20,6,0.75), 0 0 14px 2px rgba(255,214,120,0.38), 0 3px 8px rgba(0,0,0,0.55)" }}
      data-testid="minimap-wrap"
    >
      <canvas ref={cv} width={size * 2} height={size * 2} style={{ width: size, height: size }} className="pointer-events-none block rounded-full" data-testid="minimap" aria-hidden="true" />
    </div>
  );
});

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
import { ALDERHAVEN_SITE, NAMED_ISLANDS, SEA_Y, coastQ, coreKeep, islandBiome, islandMacro, snowW } from "../world3d/island/islandShape";
import { useGame } from "../store";
import { MAP_BOUNDS, mapMarkers, worldToMap } from "../worldMapRules";
import { closeWorldMap, subscribeWorldMap, toggleWorldMap, travelToHovered, worldMap } from "../worldMap";

const MPP = 30; // metres per baked pixel (~307 x 234; drawn smoothly). Coarse so the bake finishes in ~1-2 s, iPad-safe.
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

function draw(g: CanvasRenderingContext2D, cw: number, ch: number, dpr: number) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cw, ch);
  // Fit the whole map rectangle, keeping its aspect, with a margin for the compass letters.
  const m = 30 * dpr;
  const sc = Math.min((cw - 2 * m) / W, (ch - 2 * m) / H);
  const dw = W * sc;
  const dh = H * sc;
  const ox = (cw - dw) / 2;
  const oy = (ch - dh) / 2;
  const pxPerM = sc / MPP;
  const P = (x: number, z: number) => {
    const { u, v } = worldToMap(x, z);
    return { x: ox + u * dw, y: oy + v * dh };
  };

  // Parchment-ish frame behind the map.
  g.fillStyle = "rgba(12, 20, 34, 0.9)";
  roundRect(g, ox - 6 * dpr, oy - 6 * dpr, dw + 12 * dpr, dh + 12 * dpr, 14 * dpr);
  g.fill();

  g.save();
  roundRect(g, ox, oy, dw, dh, 10 * dpr);
  g.clip();
  g.fillStyle = "#2f6f96";
  g.fillRect(ox, oy, dw, dh);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  if (!baked) bakeSlice(5000);
  if (baked) g.drawImage(baked, ox, oy, dw, dh);
  else {
    g.fillStyle = "#4d6b3c";
    g.fillRect(ox, oy, dw, dh);
    g.fillStyle = "rgba(255,246,214,0.9)";
    g.font = `bold ${Math.round(16 * dpr)}px sans-serif`;
    g.textAlign = "center";
    g.fillText("Drawing the map…", ox + dw / 2, oy + dh / 2);
  }

  // Ringhold's round wall, gates and plaza (a village, not a spoiler).
  {
    const c = P(CITY.x, CITY.z);
    const rr = Math.max(4 * dpr, CITY_R * pxPerM);
    g.fillStyle = "rgba(204, 192, 168, 0.75)";
    g.beginPath();
    g.arc(c.x, c.y, rr, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = Math.max(1.5, 1.5 * dpr);
    g.strokeStyle = "rgba(244, 236, 218, 0.95)";
    g.stroke();
    g.fillStyle = "rgba(120, 190, 220, 0.9)";
    g.beginPath();
    g.arc(c.x, c.y, Math.max(1.5, PLAZA_R * pxPerM * 0.5), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(70, 50, 30, 0.95)";
    for (const gt of GATES) {
      g.beginPath();
      g.arc(c.x + Math.sin(gt.a) * rr, c.y + Math.cos(gt.a) * rr, Math.max(1.5, 2 * dpr), 0, Math.PI * 2);
      g.fill();
    }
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
    g.fillStyle = "rgba(224, 198, 148, 0.85)";
    g.beginPath();
    g.arc(ap.x, ap.y, ar, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = Math.max(1.2, 1.3 * dpr);
    g.strokeStyle = "rgba(255, 245, 210, 0.95)";
    g.stroke();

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
      { text: "New Town", x: 300, z: 460 - 125, kind: "town" },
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
  roundRect(g, ox, oy, dw, dh, 10 * dpr);
  g.stroke();

  // Compass: true world directions. North = -z = up, east = +x = right.
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `bold ${Math.round(17 * dpr)}px sans-serif`;
  const dirs: [string, number, number][] = [
    ["N", ox + dw / 2, oy - 16 * dpr],
    ["S", ox + dw / 2, oy + dh + 16 * dpr],
    ["E", ox + dw + 16 * dpr, oy + dh / 2],
    ["W", ox - 16 * dpr, oy + dh / 2],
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

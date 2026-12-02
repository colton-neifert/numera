/**
 * Run 394c: painted parchment art for the travel map, drawn from the real world layout.
 * One bake when the bounds change — no per-frame work, original and iPad-safe.
 */
import { POND, WILD_POND, CASTLE_FIELD, FIELD_EAST, HORN_PEAK, ECHO_GLADE, ELDER_OAK, LOOK_AT, TREE_HOME, KEEP_Z, vWorld, vPull } from "../world3d/field";
import { VX, VZ, VR } from "../world3d/village";
import { LANDS, RIVER_RUN } from "../world3d/lands";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, OUTER_R, ellipseR } from "../world3d/ridgeData";
import { CANYON_RIVER, CLIMATE_SPOTS, DUNE_POCKET, ISLE, ISLE_LOBES, LAKES, VOLCANO, WIND_CLIFF, coastQ } from "../world3d/island/islandShape";

export type MapBounds = { x0: number; x1: number; z0: number; z1: number };

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function px(b: MapBounds, w: number, x: number) {
  return ((x - b.x0) / (b.x1 - b.x0)) * w;
}
function pz(b: MapBounds, h: number, z: number) {
  return ((z - b.z0) / (b.z1 - b.z0)) * h;
}
function inView(b: MapBounds, x: number, z: number, r = 0) {
  return x + r >= b.x0 && x - r <= b.x1 && z + r >= b.z0 && z - r <= b.z1;
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  const grd = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  grd.addColorStop(0, color);
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
  g.fill();
}

function strokePoly(
  g: CanvasRenderingContext2D,
  pts: [number, number][],
  toX: (x: number) => number,
  toY: (z: number) => number,
  width: number,
  color: string,
  soft = 0,
) {
  if (pts.length < 2) return;
  if (soft > 0) {
    g.strokeStyle = color;
    g.lineWidth = width + soft;
    g.globalAlpha = 0.28;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(toX(pts[0]![0]), toY(pts[0]![1]));
    for (let i = 1; i < pts.length; i++) g.lineTo(toX(pts[i]![0]), toY(pts[i]![1]));
    g.stroke();
    g.globalAlpha = 1;
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(toX(pts[0]![0]), toY(pts[0]![1]));
  for (let i = 1; i < pts.length; i++) g.lineTo(toX(pts[i]![0]), toY(pts[i]![1]));
  g.stroke();
}

function ridgeLoop(cx: number, cz: number, rx: number, rz: number, n = 72): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = ellipseR(a, rx, rz);
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

/** Paint the illustrated map into an already-sized canvas. */
export function paintValeMap(g: CanvasRenderingContext2D, w: number, h: number, b: MapBounds) {
  const X = (x: number) => px(b, w, x);
  const Z = (z: number) => pz(b, h, z);
  const sx = w / Math.max(1, b.x1 - b.x0);
  const sz = h / Math.max(1, b.z1 - b.z0);

  // Parchment base
  const paper = g.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, "#ead7ae");
  paper.addColorStop(0.45, "#e2cc9a");
  paper.addColorStop(1, "#d7b880");
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);

  // Age stains
  for (let i = 0; i < 18; i++) {
    const u = hash(i * 3.1, 0.7);
    const v = hash(i * 5.7, 1.3);
    blob(g, u * w, v * h, 40 + u * 90, 30 + v * 70, `rgba(140, 90, 40, ${0.04 + u * 0.06})`);
  }

  // Sea / land from the real coastline (coarse sample, then a soft wash)
  const col = 110;
  const row = Math.max(60, Math.round(col * (h / w)));
  const sea: number[] = new Array(col * row);
  let anySea = false;
  let anyLand = false;
  for (let j = 0; j < row; j++) {
    const z = b.z0 + ((j + 0.5) / row) * (b.z1 - b.z0);
    for (let i = 0; i < col; i++) {
      const x = b.x0 + ((i + 0.5) / col) * (b.x1 - b.x0);
      const q = coastQ(x, z);
      const t = q <= 0.92 ? 0 : q >= 1.08 ? 1 : (q - 0.92) / 0.16;
      sea[j * col + i] = t;
      if (t > 0.5) anySea = true;
      else anyLand = true;
    }
  }
  if (anySea) {
    const img = g.createImageData(col, row);
    for (let n = 0; n < sea.length; n++) {
      const t = sea[n]!;
      // land greens vs deep teal sea, blended at the shore
      const lr = 110, lg = 142, lb = 78;
      const sr = 58, sg = 110, sb = 138;
      img.data[n * 4] = Math.round(lr + (sr - lr) * t);
      img.data[n * 4 + 1] = Math.round(lg + (sg - lg) * t);
      img.data[n * 4 + 2] = Math.round(lb + (sb - lb) * t);
      img.data[n * 4 + 3] = Math.round(t > 0.02 || anyLand ? 215 : 0);
    }
    const tmp = document.createElement("canvas");
    tmp.width = col;
    tmp.height = row;
    tmp.getContext("2d")!.putImageData(img, 0, 0);
    g.save();
    g.imageSmoothingEnabled = true;
    g.globalAlpha = 0.82;
    g.drawImage(tmp, 0, 0, w, h);
    g.restore();
  } else {
    // Inland: a soft meadow wash over the parchment
    const wash = g.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    wash.addColorStop(0, "rgba(118, 148, 78, 0.42)");
    wash.addColorStop(1, "rgba(118, 148, 78, 0.12)");
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
  }

  // Biome / land washes from the real region centres
  const lands = Object.values(LANDS);
  for (const L of lands) {
    if (!inView(b, L.x, L.z, L.r)) continue;
    const [r, gv, bl] = L.grass;
    const a = L.id === "vale" || L.id === "river" ? 0.36 : 0.4;
    blob(g, X(L.x), Z(L.z), L.r * sx, L.r * sz, `rgba(${Math.round(r * 255)},${Math.round(gv * 255)},${Math.round(bl * 255)},${a})`);
  }
  // Varied meadows in the field
  if (inView(b, CASTLE_FIELD.x, CASTLE_FIELD.z, CASTLE_FIELD.rx + 40)) {
    blob(g, X(CASTLE_FIELD.x), Z(CASTLE_FIELD.z), CASTLE_FIELD.rx * sx, CASTLE_FIELD.rz * sz, "rgba(156, 184, 78, 0.45)");
    blob(g, X(CASTLE_FIELD.x + CASTLE_FIELD.rx * 0.55), Z(CASTLE_FIELD.z), FIELD_EAST.add * sx * 1.4, 28 * sz, "rgba(176, 168, 72, 0.32)");
    blob(g, X(VX + 18), Z(VZ + 8), 36 * sx, 28 * sz, "rgba(98, 138, 58, 0.35)");
    blob(g, X(VX - 22), Z(VZ - 16), 30 * sx, 24 * sz, "rgba(184, 176, 70, 0.28)");
  }

  // Forest canopy clusters (seeded, overlapping crowns)
  const woods: { x: number; z: number; r: number; n: number; deep?: boolean }[] = [
    { x: LANDS.forest.x, z: LANDS.forest.z, r: 420, n: 64, deep: true },
    { x: CLIMATE_SPOTS.forest.x, z: CLIMATE_SPOTS.forest.z, r: 280, n: 36, deep: true },
    { x: -880, z: -860, r: 300, n: 32, deep: true },
    { x: -300, z: -1080, r: 180, n: 18 },
    { x: ECHO_GLADE.x, z: ECHO_GLADE.z, r: 70, n: 12 },
    { x: ELDER_OAK.x, z: ELDER_OAK.z, r: 46, n: 8 },
    { x: POND.x - 36, z: POND.z + 10, r: 54, n: 14 },
    { x: TREE_HOME.x - 10, z: TREE_HOME.z - 8, r: 28, n: 6 },
    { x: -560, z: 760, r: 200, n: 18, deep: true },
    { x: -1060, z: -120, r: 300, n: 28, deep: true },
  ];
  for (const W of woods) {
    if (!inView(b, W.x, W.z, W.r)) continue;
    for (let i = 0; i < W.n; i++) {
      const u = hash(W.x + i * 19.1, W.z + i * 7.3);
      const v = hash(W.z + i * 11.9, W.x + i * 3.7);
      const ang = u * Math.PI * 2;
      const rad = Math.sqrt(v) * W.r * 0.92;
      const cx = W.x + Math.cos(ang) * rad;
      const cz = W.z + Math.sin(ang) * rad;
      const cr = (8 + u * 16) * (W.deep ? 1.15 : 1);
      const colr = W.deep
        ? `rgba(${28 + Math.round(u * 30)},${70 + Math.round(v * 40)},${28 + Math.round(u * 16)},0.55)`
        : `rgba(${50 + Math.round(u * 40)},${100 + Math.round(v * 36)},${36 + Math.round(u * 18)},0.48)`;
      blob(g, X(cx), Z(cz), cr * sx * 1.15, cr * sz * 0.95, colr);
    }
  }

  // Sand / snow / volcano / mesa hints
  if (inView(b, DUNE_POCKET.x, DUNE_POCKET.z, 90)) {
    blob(g, X(DUNE_POCKET.x), Z(DUNE_POCKET.z), 70 * sx, 54 * sz, "rgba(214, 186, 120, 0.5)");
  }
  if (inView(b, CLIMATE_SPOTS.desert.x, CLIMATE_SPOTS.desert.z, CLIMATE_SPOTS.desert.rOut)) {
    blob(g, X(CLIMATE_SPOTS.desert.x), Z(CLIMATE_SPOTS.desert.z), CLIMATE_SPOTS.desert.rOut * sx, CLIMATE_SPOTS.desert.rOut * sz * 0.85, "rgba(210, 176, 96, 0.38)");
  }
  for (const S of [CLIMATE_SPOTS.snow, CLIMATE_SPOTS.snow2]) {
    if (!inView(b, S.x, S.z, S.rOut)) continue;
    blob(g, X(S.x), Z(S.z), S.rOut * sx, S.rOut * sz, "rgba(236, 240, 244, 0.5)");
  }
  if (inView(b, VOLCANO.x, VOLCANO.z, VOLCANO.r)) {
    blob(g, X(VOLCANO.x), Z(VOLCANO.z), VOLCANO.r * sx, VOLCANO.r * sz, "rgba(110, 52, 36, 0.5)");
    blob(g, X(VOLCANO.x), Z(VOLCANO.z), VOLCANO.crater * sx * 1.4, VOLCANO.crater * sz * 1.4, "rgba(200, 70, 32, 0.45)");
  }

  // Heartland ridge + outer range (hill shading)
  const drawRing = (rx: number, rz: number, widthM: number, stroke: string, fill: string) => {
    const loop = ridgeLoop(RIDGE_C.x, RIDGE_C.z, rx, rz);
    g.save();
    g.beginPath();
    g.moveTo(X(loop[0]![0]), Z(loop[0]![1]));
    for (let i = 1; i < loop.length; i++) g.lineTo(X(loop[i]![0]), Z(loop[i]![1]));
    g.closePath();
    g.strokeStyle = fill;
    g.lineWidth = Math.max(4, widthM * sx * 1.6);
    g.globalAlpha = 0.55;
    g.stroke();
    g.strokeStyle = stroke;
    g.lineWidth = Math.max(2, widthM * sx * 0.7);
    g.globalAlpha = 0.85;
    g.stroke();
    g.restore();
  };
  if (inView(b, RIDGE_C.x, RIDGE_C.z, RIDGE_RX + 30)) {
    drawRing(RIDGE_RX, RIDGE_RZ, 14, "rgba(92, 78, 58, 0.9)", "rgba(120, 108, 86, 0.55)");
  }
  if (inView(b, RIDGE_C.x, RIDGE_C.z, OUTER_R + 40)) {
    g.save();
    g.beginPath();
    g.ellipse(X(RIDGE_C.x), Z(RIDGE_C.z), OUTER_R * sx, OUTER_R * sz, 0, 0, Math.PI * 2);
    g.strokeStyle = "rgba(100, 92, 78, 0.4)";
    g.lineWidth = Math.max(3, 16 * sx);
    g.stroke();
    g.restore();
  }

  // Peak marks (hatched little ranges)
  const peaks: { x: number; z: number; s: number; ink: string }[] = [
    { x: HORN_PEAK.x, z: HORN_PEAK.z, s: 22, ink: "#6a6054" },
    { x: WIND_CLIFF.x, z: WIND_CLIFF.z, s: 26, ink: "#6a6860" },
    { x: LOOK_AT.x, z: LOOK_AT.z, s: 16, ink: "#6a6456" },
    { x: LANDS.mount.x, z: LANDS.mount.z, s: 36, ink: "#5e5a52" },
    { x: VOLCANO.x, z: VOLCANO.z, s: 34, ink: "#6a3a28" },
  ];
  for (const P of peaks) {
    if (!inView(b, P.x, P.z, P.s * 2)) continue;
    const cx = X(P.x), cy = Z(P.z), s = P.s * sx;
    g.fillStyle = P.ink;
    g.globalAlpha = 0.7;
    g.beginPath();
    g.moveTo(cx, cy - s);
    g.lineTo(cx + s * 0.85, cy + s * 0.45);
    g.lineTo(cx - s * 0.85, cy + s * 0.45);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }

  // Water: ponds, lakes, rivers, with a soft bank
  const waters: { x: number; z: number; rx: number; rz: number }[] = [
    { x: POND.x, z: POND.z, rx: POND.r * 1.15, rz: POND.r * 1.05 },
    { x: WILD_POND.x, z: WILD_POND.z, rx: WILD_POND.r, rz: WILD_POND.r * 0.9 },
    ...LAKES.map((L) => ({ x: L.x, z: L.z, rx: L.r, rz: L.r * 0.85 })),
  ];
  for (const W of waters) {
    if (!inView(b, W.x, W.z, Math.max(W.rx, W.rz) + 8)) continue;
    blob(g, X(W.x), Z(W.z), (W.rx + 6) * sx, (W.rz + 6) * sz, "rgba(190, 210, 170, 0.7)");
    const grd = g.createRadialGradient(X(W.x), Z(W.z), 0, X(W.x), Z(W.z), Math.max(W.rx * sx, W.rz * sz));
    grd.addColorStop(0, "rgba(70, 140, 190, 0.85)");
    grd.addColorStop(0.72, "rgba(64, 128, 178, 0.75)");
    grd.addColorStop(1, "rgba(170, 200, 170, 0)");
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(X(W.x), Z(W.z), W.rx * sx, W.rz * sz, 0, 0, Math.PI * 2);
    g.fill();
  }
  strokePoly(g, RIVER_RUN, X, Z, Math.max(2.4, 7 * sx), "rgba(56, 122, 176, 0.85)", Math.max(3, 10 * sx));
  strokePoly(g, CANYON_RIVER, X, Z, Math.max(2, 6 * sx), "rgba(56, 122, 176, 0.8)", Math.max(3, 9 * sx));

  // Roads / paths (same links as the travel map marks)
  const oak = vPull(VX, VZ);
  const mill = vWorld(2, -116);
  const pell = vWorld(32, -112);
  const loft = vWorld(46, -94);
  const pathInk = "rgba(150, 118, 70, 0.8)";
  const paths: [number, number][][] = [
    [[oak.x, oak.z], [0, KEEP_Z]],
    [[oak.x, oak.z], [POND.x, POND.z]],
    [[oak.x, oak.z], [mill.x, mill.z]],
    [[mill.x, mill.z], [pell.x, pell.z]],
    [[pell.x, pell.z], [loft.x, loft.z]],
  ];
  for (const P of paths) {
    strokePoly(g, P, X, Z, Math.max(1.4, 3.2 * sx), pathInk, Math.max(1, 3 * sx));
  }

  // Town ring (Oakstead)
  if (inView(b, VX, VZ, VR)) {
    g.beginPath();
    g.ellipse(X(VX), Z(VZ), VR * sx, VR * sz, 0, 0, Math.PI * 2);
    g.fillStyle = "rgba(196, 168, 120, 0.28)";
    g.fill();
    g.strokeStyle = "rgba(120, 90, 50, 0.35)";
    g.lineWidth = 1.2;
    g.stroke();
  }

  // Paper grain (fine dots)
  g.save();
  g.globalAlpha = 0.07;
  for (let i = 0; i < 420; i++) {
    const u = hash(i * 0.37, 9.1);
    const v = hash(i * 1.9, 4.4);
    g.fillStyle = u > 0.5 ? "#5a4030" : "#fff6df";
    g.fillRect(u * w, v * h, 1.2, 1.2);
  }
  g.restore();

  // Soft edge vignette
  const vig = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.42, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, "rgba(80, 50, 20, 0)");
  vig.addColorStop(1, "rgba(80, 50, 20, 0.28)");
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);
}

export type MapLabel = {
  id: string;
  x: number;
  y: number;
  text: string;
  w: number;
  h: number;
  ox: number;
  oy: number;
};

const OFFS: [number, number][] = [
  [0, -4.4],
  [0, 4.8],
  [6.8, 0],
  [-6.8, 0],
  [6.4, -3.8],
  [-6.4, -3.8],
  [6.4, 3.8],
  [-6.4, 3.8],
  [0, -8],
  [0, 8.2],
  [10, -1],
  [-10, -1],
  [9, -6.2],
  [-9, -6.2],
  [9, 6.2],
  [-9, 6.2],
];

/** Greedy label placement in 0–100 map space so names never overlap or clip the edges. */
export function placeMapLabels(items: { id: string; x: number; y: number; text: string }[], pad = 3.4, padTop = 7.2): MapLabel[] {
  const h = 3.6;
  const placed: MapLabel[] = [];
  const boxOf = (l: MapLabel) => {
    const left = l.x + l.ox - l.w / 2;
    const top = l.y + l.oy - l.h / 2;
    return { l: left, t: top, r: left + l.w, b: top + l.h };
  };
  const hits = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  const clamp = (l: MapLabel) => {
    const b = boxOf(l);
    if (b.l < pad) l.ox += pad - b.l;
    if (b.r > 100 - pad) l.ox -= b.r - (100 - pad);
    if (b.t < padTop) l.oy += padTop - b.t;
    if (b.b > 100 - pad) l.oy -= b.b - (100 - pad);
  };
  for (const it of items) {
    const lab: MapLabel = {
      id: it.id,
      x: it.x,
      y: it.y,
      text: it.text,
      w: Math.max(7, it.text.length * 0.78 + 3.4),
      h,
      ox: 0,
      oy: -4.4,
    };
    let best = lab;
    let bestN = 99;
    for (const [ox, oy] of OFFS) {
      const c = { ...lab, ox, oy };
      clamp(c);
      const bb = boxOf(c);
      let n = 0;
      for (const p of placed) if (hits(bb, boxOf(p))) n++;
      if (n === 0) {
        best = c;
        bestN = 0;
        break;
      }
      if (n < bestN) {
        best = c;
        bestN = n;
      }
    }
    placed.push(best);
  }
  return placed;
}

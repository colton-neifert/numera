/**
 * Run 394c: painted parchment art for the travel map, drawn from the real world layout.
 * One bake when the bounds change — no per-frame work, original and iPad-safe.
 */
import { POND, WILD_POND, CASTLE_FIELD, FIELD_EAST, HORN_PEAK, ECHO_GLADE, ELDER_OAK, LOOK_AT, TREE_HOME, KEEP_Z, vWorld, vPull } from "../world3d/field";
import { VX, VZ, VR } from "../world3d/village";
import { LANDS, RIVER_RUN } from "../world3d/lands";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, OUTER_R, ellipseR } from "../world3d/ridgeData";
import { CANYON_RIVER, CLIMATE_SPOTS, DUNE_POCKET, LAKES, VOLCANO, WIND_CLIFF, coastQ } from "../world3d/island/islandShape";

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

function ridgeLoop(cx: number, cz: number, rx: number, rz: number, n = 80): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = ellipseR(a, rx, rz);
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

/** Densify a polyline and push it sideways so a river meanders. */
function meander(pts: [number, number][], amp = 16, waves = 1.7): [number, number][] {
  if (pts.length < 2) return pts.slice();
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const steps = Math.max(3, Math.round(len / 16));
    const nx = -(b[1] - a[1]) / len;
    const nz = (b[0] - a[0]) / len;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const along = i + t;
      const off = Math.sin(along * waves + 0.35) * amp + Math.sin(along * waves * 2.15 + 1.1) * amp * 0.38;
      out.push([a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + nz * off]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

function strokeWidthRiver(
  g: CanvasRenderingContext2D,
  pts: [number, number][],
  toX: (x: number) => number,
  toY: (z: number) => number,
  midW: number,
) {
  if (pts.length < 2) return;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const px0 = toX(pts[Math.max(0, i - 1)]![0]);
    const py0 = toY(pts[Math.max(0, i - 1)]![1]);
    const px1 = toX(pts[Math.min(pts.length - 1, i + 1)]![0]);
    const py1 = toY(pts[Math.min(pts.length - 1, i + 1)]![1]);
    const len = Math.hypot(px1 - px0, py1 - py0) || 1;
    const half = midW * (0.62 + 0.38 * Math.sin(i * 0.55 + 0.4));
    const nx = -(py1 - py0) / len * half;
    const ny = (px1 - px0) / len * half;
    const x = toX(p[0]);
    const y = toY(p[1]);
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
  }
  const path = () => {
    g.beginPath();
    g.moveTo(left[0]![0], left[0]![1]);
    for (let i = 1; i < left.length; i++) g.lineTo(left[i]![0], left[i]![1]);
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i]![0], right[i]![1]);
    g.closePath();
  };
  path();
  g.fillStyle = "rgba(72, 80, 48, 0.7)";
  g.fill();
  // water on top, slightly narrower: stroke the center
  g.beginPath();
  g.moveTo(toX(pts[0]![0]), toY(pts[0]![1]));
  for (let i = 1; i < pts.length; i++) g.lineTo(toX(pts[i]![0]), toY(pts[i]![1]));
  g.strokeStyle = "rgba(54, 100, 122, 0.88)";
  g.lineWidth = midW * 0.95;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke();
  g.strokeStyle = "rgba(150, 184, 186, 0.32)";
  g.lineWidth = midW * 0.28;
  g.stroke();
  // bank line
  g.strokeStyle = "rgba(62, 70, 42, 0.8)";
  g.lineWidth = Math.max(1, midW * 0.16);
  g.beginPath();
  g.moveTo(left[0]![0], left[0]![1]);
  for (let i = 1; i < left.length; i++) g.lineTo(left[i]![0], left[i]![1]);
  g.stroke();
  g.beginPath();
  g.moveTo(right[0]![0], right[0]![1]);
  for (let i = 1; i < right.length; i++) g.lineTo(right[i]![0], right[i]![1]);
  g.stroke();
}

/** Deciduous crown: lobed stamp with a lit NW side, a shadowed SE side, and a dark outline. */
function drawDeciduous(g: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number) {
  if (s < 2.2) return;
  const lobes = 7 + Math.floor(seed * 5);
  const squash = 0.78 + seed * 0.2;
  const tilt = (seed - 0.5) * 0.35;
  const pts: [number, number][] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + seed * 1.3 + tilt;
    const r = s * (0.52 + 0.55 * hash(seed * 20 + i, seed * 9) + 0.12 * Math.sin(i * 1.7 + seed * 4));
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * squash]);
  }
  g.beginPath();
  const last = pts[pts.length - 1]!;
  const first = pts[0]!;
  g.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const n = pts[(i + 1) % pts.length]!;
    g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
  }
  g.closePath();
  const lit = g.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.08, x, y, s * 1.05);
  lit.addColorStop(0, `rgb(${86 + Math.round(seed * 30)},${130 + Math.round(seed * 24)},${58 + Math.round(seed * 16)})`);
  lit.addColorStop(0.55, `rgb(${52 + Math.round(seed * 22)},${96 + Math.round(seed * 20)},${40})`);
  lit.addColorStop(1, `rgb(${32 + Math.round(seed * 14)},${64 + Math.round(seed * 14)},${28})`);
  g.fillStyle = lit;
  g.fill();
  g.strokeStyle = "rgba(28, 44, 22, 0.62)";
  g.lineWidth = Math.max(0.55, s * 0.055);
  g.stroke();
}

/** Conifer: stacked wedges, lit on the left, hatched on the right. */
function drawConifer(g: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number) {
  if (s < 2.4) return;
  const h = s * (1.55 + seed * 0.25);
  const lit = `rgb(${48 + Math.round(seed * 20)},${86 + Math.round(seed * 22)},${50})`;
  const shade = `rgb(${32 + Math.round(seed * 12)},${58 + Math.round(seed * 14)},${36})`;
  for (let k = 0; k < 3; k++) {
    const top = y - h + k * h * 0.28;
    const half = s * (0.42 + k * 0.28);
    const mid = top + h * 0.38;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x + half, mid);
    g.lineTo(x - half, mid);
    g.closePath();
    const grd = g.createLinearGradient(x - half, mid, x + half, mid);
    grd.addColorStop(0, lit);
    grd.addColorStop(0.45, lit);
    grd.addColorStop(1, shade);
    g.fillStyle = grd;
    g.fill();
    g.strokeStyle = "rgba(28, 40, 24, 0.62)";
    g.lineWidth = Math.max(0.5, s * 0.05);
    g.stroke();
  }
  g.strokeStyle = "rgba(70, 52, 32, 0.7)";
  g.lineWidth = Math.max(0.7, s * 0.08);
  g.beginPath();
  g.moveTo(x, y + s * 0.05);
  g.lineTo(x, y + s * 0.35);
  g.stroke();
}

function drawHillRange(g: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string, peaks = 3) {
  if (s < 4) return;
  g.save();
  for (let i = 0; i < peaks; i++) {
    const t = peaks === 1 ? 0.5 : i / (peaks - 1);
    const cx = x + (t - 0.5) * s * 1.5;
    const h = s * (0.7 + hash(x + i, y) * 0.55 + (i === Math.floor(peaks / 2) ? 0.35 : 0));
    const half = s * (0.4 + hash(y + i, x) * 0.25);
    const base = y + s * 0.25;
    // lit left face
    g.beginPath();
    g.moveTo(cx, base - h);
    g.lineTo(cx, base);
    g.lineTo(cx - half, base);
    g.closePath();
    g.fillStyle = "rgba(168, 156, 132, 0.8)";
    g.fill();
    // shadow right face
    g.beginPath();
    g.moveTo(cx, base - h);
    g.lineTo(cx, base);
    g.lineTo(cx + half, base);
    g.closePath();
    g.fillStyle = "rgba(86, 76, 62, 0.85)";
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = Math.max(0.8, s * 0.06);
    g.beginPath();
    g.moveTo(cx - half, base);
    g.lineTo(cx, base - h);
    g.lineTo(cx + half, base);
    g.stroke();
    // hatch on the shadow face
    g.strokeStyle = "rgba(50, 42, 32, 0.45)";
    g.lineWidth = 0.7;
    const steps = Math.max(2, Math.round(s / 5));
    for (let hsh = 1; hsh <= steps; hsh++) {
      const u = hsh / (steps + 1);
      const y1 = base - h * (1 - u);
      const x1 = cx + (u * 0.15) * half;
      const x2 = cx + u * half * 0.92;
      const y2 = base - (1 - u) * 4;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
  }
  g.restore();
}

function drawCliffRing(
  g: CanvasRenderingContext2D,
  toX: (x: number) => number,
  toY: (z: number) => number,
  sx: number,
  sz: number,
  rx: number,
  rz: number,
  thick: number,
  alpha = 1,
) {
  const outer = ridgeLoop(RIDGE_C.x, RIDGE_C.z, rx + thick * 0.55, rz + thick * 0.55, 96);
  const inner = ridgeLoop(RIDGE_C.x, RIDGE_C.z, Math.max(8, rx - thick * 0.55), Math.max(8, rz - thick * 0.55), 96);
  g.save();
  g.globalAlpha = alpha;
  // outer drop shadow (SE)
  g.beginPath();
  g.moveTo(toX(outer[0]![0]) + 3, toY(outer[0]![1]) + 3);
  for (let i = 1; i < outer.length; i++) g.lineTo(toX(outer[i]![0]) + 3, toY(outer[i]![1]) + 3);
  g.strokeStyle = "rgba(60, 48, 32, 0.28)";
  g.lineWidth = Math.max(5, thick * sx * 1.1);
  g.stroke();
  // filled band
  g.beginPath();
  g.moveTo(toX(outer[0]![0]), toY(outer[0]![1]));
  for (let i = 1; i < outer.length; i++) g.lineTo(toX(outer[i]![0]), toY(outer[i]![1]));
  for (let i = inner.length - 1; i >= 0; i--) g.lineTo(toX(inner[i]![0]), toY(inner[i]![1]));
  g.closePath();
  const band = g.createLinearGradient(toX(RIDGE_C.x - rx), toY(RIDGE_C.z - rz), toX(RIDGE_C.x + rx), toY(RIDGE_C.z + rz));
  band.addColorStop(0, "rgba(150, 136, 110, 0.88)");
  band.addColorStop(0.45, "rgba(118, 104, 84, 0.9)");
  band.addColorStop(1, "rgba(82, 70, 54, 0.92)");
  g.fillStyle = band;
  g.fill();
  // dark outer cliff edge
  g.beginPath();
  g.moveTo(toX(outer[0]![0]), toY(outer[0]![1]));
  for (let i = 1; i < outer.length; i++) g.lineTo(toX(outer[i]![0]), toY(outer[i]![1]));
  g.strokeStyle = "rgba(62, 50, 36, 0.95)";
  g.lineWidth = Math.max(1.4, thick * sx * 0.28);
  g.stroke();
  // lit inner crest
  g.beginPath();
  g.moveTo(toX(inner[0]![0]), toY(inner[0]![1]));
  for (let i = 1; i < inner.length; i++) g.lineTo(toX(inner[i]![0]), toY(inner[i]![1]));
  g.strokeStyle = "rgba(210, 196, 164, 0.7)";
  g.lineWidth = Math.max(1, thick * sx * 0.18);
  g.stroke();
  // hatch ticks on the outer SE face
  g.strokeStyle = "rgba(48, 38, 28, 0.4)";
  g.lineWidth = 0.8;
  for (let i = 0; i < outer.length - 1; i += 2) {
    const a = (i / (outer.length - 1)) * Math.PI * 2;
    // outward normal
    const ox = Math.cos(a);
    const oz = Math.sin(a);
    if (ox + oz < 0.15) continue;
    const p = outer[i]!;
    g.beginPath();
    g.moveTo(toX(p[0]), toY(p[1]));
    g.lineTo(toX(p[0]) + ox * thick * sx * 0.9, toY(p[1]) + oz * thick * sz * 0.9);
    g.stroke();
  }
  g.restore();
}

function paperGrain(g: CanvasRenderingContext2D, w: number, h: number) {
  const tw = 96;
  const th = 96;
  const tile = document.createElement("canvas");
  tile.width = tw;
  tile.height = th;
  const tg = tile.getContext("2d")!;
  const img = tg.createImageData(tw, th);
  for (let i = 0; i < tw * th; i++) {
    const n = hash(i * 0.17, i * 0.41);
    const v = n > 0.55 ? 70 : 245;
    const a = n > 0.5 ? 28 : 22;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = n > 0.55 ? 52 : 240;
    img.data[i * 4 + 2] = n > 0.55 ? 32 : 220;
    img.data[i * 4 + 3] = a;
  }
  tg.putImageData(img, 0, 0);
  const pat = g.createPattern(tile, "repeat");
  if (pat) {
    g.save();
    g.globalAlpha = 0.55;
    g.fillStyle = pat;
    g.fillRect(0, 0, w, h);
    g.restore();
  }
  // faint fibers
  g.save();
  g.globalAlpha = 0.05;
  g.strokeStyle = "#5a4030";
  g.lineWidth = 0.6;
  for (let i = 0; i < 28; i++) {
    const y = hash(i * 2.2, 3) * h;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + hash(i, 1) * 8 - 4, w * 0.7, y + hash(i, 2) * 8 - 4, w, y + hash(i, 4) * 6 - 3);
    g.stroke();
  }
  g.restore();
}

/** Paint the illustrated map into an already-sized canvas. */
export function paintValeMap(g: CanvasRenderingContext2D, w: number, h: number, b: MapBounds) {
  const X = (x: number) => px(b, w, x);
  const Z = (z: number) => pz(b, h, z);
  const sx = w / Math.max(1, b.x1 - b.x0);
  const sz = h / Math.max(1, b.z1 - b.z0);
  const sp = Math.max(0.4, Math.min(1.4, Math.sqrt((sx + sz) * 0.5)));

  // Parchment base
  const paper = g.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, "#ead7ae");
  paper.addColorStop(0.45, "#e2cc9a");
  paper.addColorStop(1, "#d7b880");
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    const u = hash(i * 3.1, 0.7);
    const v = hash(i * 5.7, 1.3);
    blob(g, u * w, v * h, 40 + u * 90, 30 + v * 70, `rgba(140, 90, 40, ${0.04 + u * 0.06})`);
  }

  // Sea / land from the real coastline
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
    const wash = g.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    wash.addColorStop(0, "rgba(118, 148, 78, 0.42)");
    wash.addColorStop(1, "rgba(118, 148, 78, 0.12)");
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
  }

  // Biome washes
  for (const L of Object.values(LANDS)) {
    if (!inView(b, L.x, L.z, L.r)) continue;
    const [r, gv, bl] = L.grass;
    const a = L.id === "vale" || L.id === "river" ? 0.36 : 0.4;
    blob(g, X(L.x), Z(L.z), L.r * sx, L.r * sz, `rgba(${Math.round(r * 255)},${Math.round(gv * 255)},${Math.round(bl * 255)},${a})`);
  }
  if (inView(b, CASTLE_FIELD.x, CASTLE_FIELD.z, CASTLE_FIELD.rx + 40)) {
    blob(g, X(CASTLE_FIELD.x), Z(CASTLE_FIELD.z), CASTLE_FIELD.rx * sx, CASTLE_FIELD.rz * sz, "rgba(156, 184, 78, 0.45)");
    blob(g, X(CASTLE_FIELD.x + CASTLE_FIELD.rx * 0.55), Z(CASTLE_FIELD.z), FIELD_EAST.add * sx * 1.4, 28 * sz, "rgba(176, 168, 72, 0.32)");
    blob(g, X(VX + 18), Z(VZ + 8), 36 * sx, 28 * sz, "rgba(98, 138, 58, 0.35)");
    blob(g, X(VX - 22), Z(VZ - 16), 30 * sx, 24 * sz, "rgba(184, 176, 70, 0.28)");
  }

  // Faint rolling hills and unexplored clouds outside the vale
  const valeR = 420;
  for (let i = 0; i < 48; i++) {
    const u = hash(i * 8.1, 2.2);
    const v = hash(i * 3.7, 6.4);
    const x = b.x0 + u * (b.x1 - b.x0);
    const z = b.z0 + v * (b.z1 - b.z0);
    if (Math.hypot(x - VX, z - VZ) < valeR) continue;
    if (coastQ(x, z) > 1) continue;
    const cx = X(x);
    const cy = Z(z);
    const hs = (10 + u * 18) * sp;
    g.strokeStyle = "rgba(110, 96, 70, 0.22)";
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(cx, cy, hs, hs * 0.45, u * 0.4, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(cx, cy - hs * 0.15, hs * 0.7, hs * 0.28, u * 0.3, Math.PI, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const u = hash(i * 4.9, 11);
    const v = hash(i * 7.3, 13);
    const x = b.x0 + u * (b.x1 - b.x0);
    const z = b.z0 + v * (b.z1 - b.z0);
    if (Math.hypot(x - VX, z - VZ) < OUTER_R + 40) continue;
    blob(g, X(x), Z(z), 28 + u * 50, 16 + v * 28, "rgba(236, 230, 214, 0.28)");
  }

  // Forest canopy: stamped crowns, not soft blobs
  const woods: { x: number; z: number; r: number; n: number; deep?: boolean; pine?: boolean; faint?: boolean }[] = [
    { x: LANDS.forest.x, z: LANDS.forest.z, r: 420, n: 70, deep: true, pine: true },
    { x: CLIMATE_SPOTS.forest.x, z: CLIMATE_SPOTS.forest.z, r: 280, n: 40, deep: true, pine: true },
    { x: -880, z: -860, r: 300, n: 36, deep: true },
    { x: -300, z: -1080, r: 180, n: 20 },
    { x: ECHO_GLADE.x, z: ECHO_GLADE.z, r: 70, n: 14 },
    { x: ELDER_OAK.x, z: ELDER_OAK.z, r: 46, n: 9 },
    { x: POND.x - 36, z: POND.z + 10, r: 54, n: 18 },
    { x: TREE_HOME.x - 10, z: TREE_HOME.z - 8, r: 28, n: 8 },
    // Green Forest (the quiet crack / grove mouth): dense crowns mixed with conifers
    { x: -160, z: -70, r: 58, n: 42, deep: true, pine: true },
    { x: -148, z: -52, r: 34, n: 16, pine: true },
    { x: -560, z: 760, r: 200, n: 22, deep: true, pine: true },
    { x: -1060, z: -120, r: 300, n: 32, deep: true, pine: true },
    // faint scatter outside the vale so the parchment is not empty
    { x: 280, z: 400, r: 260, n: 16, faint: true },
    { x: -200, z: 500, r: 220, n: 14, faint: true, pine: true },
    { x: 360, z: -280, r: 200, n: 12, faint: true },
    { x: -40, z: 300, r: 160, n: 10, faint: true },
  ];
  for (const W of woods) {
    if (!inView(b, W.x, W.z, W.r)) continue;
    g.save();
    if (W.faint) g.globalAlpha = 0.55;
    for (let i = 0; i < W.n; i++) {
      const u = hash(W.x + i * 19.1, W.z + i * 7.3);
      const v = hash(W.z + i * 11.9, W.x + i * 3.7);
      const ang = u * Math.PI * 2;
      const rad = Math.sqrt(v) * W.r * 0.92;
      const cx = X(W.x + Math.cos(ang) * rad);
      const cy = Z(W.z + Math.sin(ang) * rad);
      const s = Math.max(2.8, Math.min(18, (W.faint ? 5.5 + v * 5 : 6.2 + u * 9 + v * 2) * (W.deep ? 1.08 : 1) * sp));
      const conifer = Boolean(W.pine) && u > 0.4;
      if (conifer) drawConifer(g, cx, cy, s * 0.85, v);
      else drawDeciduous(g, cx, cy, s, u);
    }
    g.restore();
  }

  // Sand / snow / volcano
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

  // Heartland ridge and outer range as shaded cliff bands
  if (inView(b, RIDGE_C.x, RIDGE_C.z, RIDGE_RX + 40)) {
    drawCliffRing(g, X, Z, sx, sz, RIDGE_RX, RIDGE_RZ, 16, 1);
  }
  if (inView(b, RIDGE_C.x, RIDGE_C.z, OUTER_R + 40)) {
    drawCliffRing(g, X, Z, sx, sz, OUTER_R, OUTER_R * (RIDGE_RZ / RIDGE_RX), 18, 0.55);
  }

  // Peaks as hatched, shaded ranges (never a bare unlabeled triangle)
  const peaks: { x: number; z: number; s: number; ink: string; n: number }[] = [
    { x: HORN_PEAK.x, z: HORN_PEAK.z, s: 22, ink: "#5a5044", n: 3 },
    { x: WIND_CLIFF.x, z: WIND_CLIFF.z, s: 26, ink: "#5a5850", n: 3 },
    { x: LOOK_AT.x, z: LOOK_AT.z, s: 14, ink: "#5a5448", n: 2 },
    { x: LANDS.mount.x, z: LANDS.mount.z, s: 36, ink: "#524e46", n: 4 },
    { x: VOLCANO.x, z: VOLCANO.z, s: 34, ink: "#6a3a28", n: 3 },
  ];
  for (const P of peaks) {
    if (!inView(b, P.x, P.z, P.s * 2)) continue;
    drawHillRange(g, X(P.x), Z(P.z), Math.max(8, P.s * sp), P.ink, P.n);
  }

  // Water: ponds with a shoreline, meandering rivers of varying width
  const waters: { x: number; z: number; rx: number; rz: number }[] = [
    { x: POND.x, z: POND.z, rx: POND.r * 1.2, rz: POND.r * 1.05 },
    { x: WILD_POND.x, z: WILD_POND.z, rx: WILD_POND.r, rz: WILD_POND.r * 0.9 },
    ...LAKES.map((L) => ({ x: L.x, z: L.z, rx: L.r, rz: L.r * 0.85 })),
  ];
  for (const W of waters) {
    if (!inView(b, W.x, W.z, Math.max(W.rx, W.rz) + 8)) continue;
    const cx = X(W.x);
    const cy = Z(W.z);
    g.beginPath();
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wob = 1 + 0.08 * Math.sin(3 * a + 0.5) + 0.05 * Math.cos(5 * a + 1.1);
      const px = cx + Math.cos(a) * W.rx * sx * wob;
      const py = cy + Math.sin(a) * W.rz * sz * wob;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    const grd = g.createRadialGradient(cx - W.rx * sx * 0.2, cy - W.rz * sz * 0.2, 0, cx, cy, Math.max(W.rx * sx, W.rz * sz));
    grd.addColorStop(0, "rgba(92, 150, 168, 0.9)");
    grd.addColorStop(0.7, "rgba(52, 108, 128, 0.88)");
    grd.addColorStop(1, "rgba(42, 86, 108, 0.85)");
    g.fillStyle = grd;
    g.fill();
    // shoreline
    g.strokeStyle = "rgba(70, 80, 46, 0.85)";
    g.lineWidth = Math.max(1.4, 2.4 * sp);
    g.stroke();
    g.strokeStyle = "rgba(200, 216, 170, 0.45)";
    g.lineWidth = Math.max(0.8, 1.2 * sp);
    g.stroke();
  }
  strokeWidthRiver(g, meander(RIVER_RUN, 18, 1.65), X, Z, Math.max(3.2, 8 * sx));
  strokeWidthRiver(g, meander(CANYON_RIVER, 14, 1.4), X, Z, Math.max(2.6, 6.5 * sx));

  // Roads / paths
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

  paperGrain(g, w, h);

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

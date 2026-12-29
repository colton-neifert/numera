/** NUM-187: illustrated side-view mountains, baked once into the flat world map. */
import type { MapPeak } from "./worldMapView";

type P = [number, number];
type Ctx = CanvasRenderingContext2D;

function rng(seed: number) {
  let s = (Math.imul(seed + 1, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTES = [
  ["#c9bea8", "#afa492", "#948b7e", "#777068", "#56514d"],
  ["#c2b49d", "#aa9a83", "#91816f", "#75695e", "#514940"],
  ["#c5c5bb", "#a9aaa4", "#8e9190", "#70767a", "#4d5359"],
  ["#cbbb9f", "#b5a184", "#9b8770", "#7d6c5d", "#554a42"],
];
const VOLCANIC = ["#967266", "#7d6058", "#664b43", "#4d3631", "#302320"];

/** Full width and height in baked map pixels. */
export function peakShape(p: MapPeak) {
  const r = rng(p.seed + 71);
  const widths = [0.76, 1.18, 0.92, 1.32, 0.84, 1.08, 0.7, 1.24];
  const w = p.volcano ? 1 : widths[Math.abs(p.seed) % widths.length]!;
  const hgt = (p.volcano ? 32 : 28) * p.size * (0.94 + r() * 0.14);
  return { width: (p.volcano ? 66 : 46) * p.size * w * (p.squeeze ?? 1), height: hgt };
}

export function drawPeak(
  g: Ctx,
  px: number,
  py: number,
  peak: MapPeak,
) {
  const { snow, volcano } = peak;
  const r = rng(peak.seed + 3);
  const shape = peakShape(peak);
  const wid = shape.width, hh = shape.height;
  const pal = volcano ? VOLCANIC : PALETTES[Math.abs(peak.seed) % PALETTES.length]!;
  // Flip some ranges so the secondary shoulders don't all fall on one side.
  const mirror = r() < 0.5 ? -1 : 1;
  const X = (x: number) => px + x * wid * mirror;
  const Y = (y: number) => py + y * hh;
  const path = (pts: P[], close = true) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
    if (close) g.closePath();
  };
  const fill = (pts: P[], color: string) => {
    path(pts);
    g.fillStyle = color;
    g.fill();
  };
  const line = (pts: P[], color: string, width = 0.7) => {
    path(pts, false);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };
  const j = (a = 0.025) => (r() - 0.5) * 2 * a;

  g.fillStyle = "rgba(30, 30, 20, 0.23)";
  g.beginPath();
  g.ellipse(px + wid * 0.1, py + 1.2, wid * 0.62, Math.max(1.8, hh * 0.13), 0, 0, Math.PI * 2);
  g.fill();

  // A lower broken crag behind the main summit.
  const back: P[] = [
    [-0.66, 0.02], [-0.48, -0.22 + j()], [-0.43, -0.2], [-0.36, -0.43 + j()],
    [-0.3, -0.4], [-0.25, -0.53 + j(0.04)], [-0.18, -0.45], [-0.08, -0.37],
    [0.12, -0.3], [0.2, 0.04],
  ];
  const backShift = r() < 0.5;
  const backPts: P[] = back.map(([x, y]) => [backShift ? -x * 0.98 : x, y]);
  if (!volcano) {
    fill(backPts, pal[2]!);
    const a = backPts[5]!;
    fill([a, backPts[6]!, backPts[7]!, backPts[8]!, backPts[9]!, [a[0] + 0.04, 0.02], [a[0] - 0.03, -0.22]], pal[3]!);
    path(backPts);
    g.strokeStyle = "rgba(45, 38, 31, 0.55)";
    g.lineWidth = 0.7;
    g.stroke();
  }

  const tx = -0.16 + r() * 0.22;
  const shoulder = 0.52 + r() * 0.2;
  let sky: P[];
  let peakIndex: number;
  if (volcano) {
    sky = [
      [-0.55, 0.03], [-0.43, -0.13], [-0.36, -0.16], [-0.31, -0.32], [-0.24, -0.38],
      [-0.2, -0.57], [-0.12, -0.68], [-0.1, -0.88], [-0.07, -0.98],
      [0.02, -0.94], [0.13, -1], [0.17, -0.81], [0.25, -0.65], [0.27, -0.51],
      [0.36, -0.4], [0.39, -0.26], [0.49, -0.17], [0.58, 0.03],
    ];
    peakIndex = 10;
  } else {
    // Uneven cliffs, ledges and a secondary summit: not a single triangular slope.
    const left: P[] = [
      [-0.56, 0.03],
      [-0.47, -0.1 + j()],
      [-0.4, -0.13 + j()],
      [-0.35, -0.31 + j(0.04)],
      [-0.29, -0.29 + j()],
      [-0.25, -0.45 + j(0.04)],
      [-0.17, -0.5 + j()],
      [-0.12, -0.72 + j(0.04)],
      [-0.065, -0.69 + j()],
      [-0.035, -0.88 + j(0.02)],
      [0, -1],
    ];
    for (const p of left) p[0] = p[0] + tx * (1 - Math.min(1, Math.abs(p[0]) / 0.56)) * (Math.abs(p[0]) < 0.56 ? 1 : 0);
    // Keep the left skyline ordered after leaning the summit.
    const right: P[] = [
      [0.045, -0.86 + j(0.03)],
      [0.075, -0.89 + j(0.02)],
      [0.105, -0.65 + j(0.03)],
      [0.15, -0.55 + j(0.03)],
      [0.19, -shoulder + 0.03],
      [0.23, -shoulder - 0.05],
      [0.275, -shoulder + 0.13],
      [0.31, -0.43 + j(0.03)],
      [0.355, -0.4 + j(0.02)],
      [0.38, -0.23 + j(0.03)],
      [0.45, -0.2 + j(0.02)],
      [0.49, -0.08 + j()],
      [0.58, 0.03],
    ];
    for (const p of right) p[0] += tx * (1 - p[0] / 0.58) * 0.8;
    sky = [...left, ...right];
    peakIndex = left.length - 1;
  }
  const base: P[] = [[0.43, 0.09], [0.28, 0.06], [0.12, 0.12], [-0.06, 0.08], [-0.22, 0.11], [-0.4, 0.05]];
  const outline = [...sky, ...base];
  const top = sky[volcano ? 8 : peakIndex]!;
  const ox = top[0];

  fill(outline, pal[1]!);
  g.save();
  path(outline);
  g.clip();

  // Main lit face west of the summit.
  fill([[ox, -1.02], [-0.8, -1.02], [-0.8, 0.2], [-0.3, 0.2], [-0.17, -0.28], [-0.08, -0.4], [ox - 0.06, -0.67]], pal[0]!);

  // Central ridge zigzags from the summit down to the foot.
  const ridge: P[] = [
    [ox, -1.02],
    [ox + 0.025, -0.82],
    [ox - 0.035, -0.69],
    [ox + 0.015, -0.57],
    [ox - 0.02, -0.42],
    [ox + 0.075, -0.27],
    [ox + 0.045, -0.14],
    [ox + 0.13, 0.2],
  ];
  fill([...ridge, [0.8, 0.2], [0.8, -1.05]], pal[2]!);
  fill([
    [ox + 0.015, -0.88], [ox + 0.09, -0.67], [ox + 0.12, -0.53], [ox + 0.09, -0.4],
    [ox + 0.18, -0.2], [ox + 0.22, 0.2], [ox + 0.13, 0.2], ...ridge.slice(1, 7).reverse(),
  ], pal[3]!);

  // Secondary summit and its own descending ridge.
  const sec = volcano ? sky[12]! : sky[peakIndex + 6]!;
  fill([
    sec, [sec[0] + 0.045, sec[1] + 0.13], ...sky.slice(volcano ? 13 : peakIndex + 7),
    [0.8, 0.2], [0.27, 0.2], [0.25, -0.16], [0.2, -0.29], [sec[0] + 0.015, -0.43],
  ], pal[4]!);
  fill([
    [sec[0], sec[1]], [sec[0] - 0.06, sec[1] + 0.14], [sec[0] - 0.035, -0.37],
    [sec[0] - 0.075, -0.23], [sec[0] - 0.02, 0.12], [0.25, 0.2], [0.25, -0.16],
    [0.2, -0.29], [sec[0] + 0.015, -0.43],
  ], pal[volcano ? 1 : 2]!);
  fill([
    [sec[0], sec[1]], [sec[0] - 0.055, sec[1] + 0.13], [sec[0] - 0.025, -0.37],
    [sec[0] + 0.005, -0.43],
  ], pal[0]!);

  // Left buttress: a smaller shoulder with a shaded face.
  const lb = sky[6]!;
  fill([lb, [lb[0] + 0.055, -0.3], [lb[0] + 0.035, -0.2], [lb[0] + 0.12, 0.2], [lb[0] - 0.02, 0.2], [lb[0] - 0.035, -0.15]], pal[2]!);
  fill([[-0.47, -0.1], [-0.35, -0.31], [-0.29, -0.29], [-0.34, -0.17], [-0.3, 0.04], [-0.43, 0.2], [-0.6, 0.2]], pal[1]!);
  fill([[-0.35, -0.31], [-0.39, -0.16], [-0.47, -0.02], [-0.5, 0.02], [-0.45, -0.13]], pal[0]!);

  // Cracks fan out from just under the peak, branching as they descend.
  const crack = volcano ? "rgba(24, 14, 12, 0.65)" : "rgba(49, 42, 36, 0.72)";
  const branches: P[][] = [
    [[ox - 0.01, -0.98], [ox - 0.06, -0.76], [ox - 0.055, -0.64], [ox - 0.13, -0.48], [ox - 0.15, -0.32], [ox - 0.23, -0.12]],
    [[ox + 0.01, -0.97], [ox + 0.07, -0.75], [ox + 0.055, -0.62], [ox + 0.12, -0.49], [ox + 0.11, -0.36], [ox + 0.2, -0.18]],
    [[ox - 0.13, -0.48], [ox - 0.21, -0.39], [ox - 0.25, -0.25], [ox - 0.34, -0.08]],
    [[ox + 0.12, -0.49], [ox + 0.07, -0.35], [ox + 0.075, -0.24]],
    [[sec[0], sec[1] + 0.04], [sec[0] + 0.06, -0.4], [sec[0] + 0.045, -0.29], [sec[0] + 0.13, -0.13], [sec[0] + 0.15, 0.02]],
    [[ox - 0.15, -0.32], [ox - 0.1, -0.2], [ox - 0.12, -0.04]],
  ];
  g.lineCap = "round";
  g.lineJoin = "miter";
  for (const b of branches) {
    const pts = b.map(([x, y], i) => (i === 0 ? [x, y] : [x + j(0.012), y + j(0.02)]) as P);
    line(pts.map(([x, y]) => [x - 0.018, y] as P), "rgba(235, 226, 204, 0.28)", 0.65);
    line(pts, crack, Math.max(0.55, Math.min(1, wid / 48)));
  }
  line(ridge, crack, 0.85);

  // Broken horizontal ledges and angular rock chips.
  for (let k = 0; k < 9; k++) {
    const y = -0.62 + r() * 0.62;
    const x = (r() - 0.5) * (0.35 + (y + 1) * 0.65);
    const w = 0.045 + r() * 0.055;
    line([[x - w, y + 0.02], [x - w * 0.2, y - 0.015], [x + w * 0.4, y], [x + w, y + 0.055]], pal[k % 2 ? 4 : 3]!, 0.65);
    line([[x - w * 0.7, y - 0.025], [x - w * 0.1, y - 0.05], [x + w * 0.45, y - 0.035]], pal[k % 3 ? 0 : 1]!, 0.6);
  }

  if (snow > 0.15) {
    const cap = 0.3 + 0.25 * Math.min(1, snow);
    const bottom: P[] = [];
    const pattern = [0.72, 1.05, 0.62, 0.88, 1.28, 0.76, 0.55, 1.12, 0.7, 0.93, 0.58, 1.18, 0.78, 0.98, 0.65];
    for (let k = 0; k < pattern.length; k++) {
      const x = -0.7 + (k / (pattern.length - 1)) * 1.4;
      bottom.push([x, -1 + cap * (pattern[k]! + j(0.16))]);
    }
    g.save();
    path([[-0.8, -1.1], [0.8, -1.1], ...bottom.slice().reverse()]);
    g.clip();
    fill([[-0.8, -1.1], [0.8, -1.1], [0.8, 0.2], [-0.8, 0.2]], "#f7f9f7");
    fill([...ridge, [0.8, 0.2], [0.8, -1.05]], "#c5d5e5");
    fill([[ox - 0.01, -1], [ox - 0.07, -0.73], [ox - 0.12, -0.6], [ox - 0.04, -0.64]], "#dce5ec");
    g.restore();
    // Detached snow caught on lower ledges.
    const ly = -1 + cap + 0.13;
    fill([[ox - 0.2, ly + 0.02], [ox - 0.13, ly - 0.05], [ox - 0.075, ly - 0.025], [ox - 0.12, ly + 0.01], [ox - 0.15, ly + 0.01], [ox - 0.17, ly + 0.06]], "#edf1ee");
    fill([[sec[0], sec[1] + 0.035], [sec[0] + 0.065, sec[1] + 0.16], [sec[0] + 0.025, sec[1] + 0.13], [sec[0] + 0.005, sec[1] + 0.2], [sec[0] - 0.045, sec[1] + 0.15]], "#eef3f3");
  }

  if (volcano) {
    fill([[-0.07, -0.98], [0.02, -0.94], [0.13, -1], [0.1, -0.88], [-0.03, -0.87]], "#2e1c18");
    line([[0.04, -0.9], [0.01, -0.72], [0.07, -0.58], [0.03, -0.43], [0.11, -0.25], [0.09, -0.1]], "rgba(240, 112, 38, 0.9)", 1.2);
  }
  g.restore();
  path(outline);
  g.strokeStyle = "rgba(38, 30, 22, 0.72)";
  g.lineWidth = 0.85;
  g.lineJoin = "miter";
  g.stroke();

  // Small foothills overlapping the front foot.
  const hills: [number, number, number][] = [[-0.43, 0.23, 0.29], [0.39, 0.25, 0.25], [0.02 + j(0.08), 0.18, 0.18]];
  for (const [cx, hw, height] of hills) {
    const by = 0.1 + r() * 0.035;
    const apex: P = [cx - hw * 0.15, by - height];
    const hill: P[] = [
      [cx - hw, by], [cx - hw * 0.65, by - height * 0.38], [cx - hw * 0.4, by - height * 0.48],
      apex, [cx + hw * 0.16, by - height * 0.77], [cx + hw * 0.3, by - height * 0.8],
      [cx + hw * 0.62, by - height * 0.35], [cx + hw, by], [cx + hw * 0.2, by + 0.045],
    ];
    fill(hill, snow > 0.65 && !volcano ? "#d9e0df" : pal[1]!);
    fill([apex, [cx - hw * 0.02, by - height * 0.48], [cx + hw * 0.13, by - height * 0.3], [cx + hw * 0.2, by + 0.045], [cx + hw, by], [cx + hw * 0.62, by - height * 0.35], [cx + hw * 0.3, by - height * 0.8], [cx + hw * 0.16, by - height * 0.77]], snow > 0.65 && !volcano ? "#9da7ac" : pal[3]!);
    path(hill);
    g.strokeStyle = "rgba(45, 38, 30, 0.55)";
    g.lineWidth = 0.6;
    g.stroke();
  }

  // Scattered angular rubble.
  for (let k = 0; k < 9; k++) {
    const side = k % 2 ? 1 : -1;
    const cx = side * (0.18 + r() * 0.49);
    const cy = 0.12 + r() * 0.13;
    const rw = Math.max(0.016, (0.65 + r() * 1.25) / wid);
    const rh = (0.65 + r() * 1.05) / hh;
    fill([[cx - rw, cy], [cx - rw * 0.45, cy - rh], [cx + rw * 0.4, cy - rh * 1.15], [cx + rw, cy + rh * 0.1], [cx + rw * 0.2, cy + rh * 0.55]], pal[1]!);
    fill([[cx + rw * 0.4, cy - rh * 1.15], [cx + rw, cy + rh * 0.1], [cx + rw * 0.2, cy + rh * 0.55], [cx - rw * 0.1, cy]], pal[4]!);
  }
}

/** Shrink a mountain only when its side-view silhouette would reach water. */
export function fitPeakToLand(p: MapPeak, dry: (dx: number, dy: number) => boolean): number {
  const { width, height } = peakShape(p);
  for (let fit = 1; fit > 0.2; fit -= 0.1) {
    let ok = true;
    // Samples follow a conservative envelope of the mountain, foothills and rubble.
    for (let row = 0; row <= 6 && ok; row++) {
      const t = row / 6;
      const y = -height + t * height * 1.25;
      const half = width * (0.12 + 0.62 * Math.min(1, t * 1.35));
      for (let col = -6; col <= 6; col++) {
        if (!dry((col / 6) * half * fit, y * fit)) {
          ok = false;
          break;
        }
      }
    }
    if (ok) return fit;
  }
  return 0.2;
}

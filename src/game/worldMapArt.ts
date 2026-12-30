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
  const ink = "rgba(46, 34, 20, 0.92)";
  const mirror = r() < 0.5 ? -1 : 1;
  const X = (x: number) => px + x * wid * mirror;
  const Y = (y: number) => py + y * hh;
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";

  // One jagged summit outline, base at y = 0, tip near y = -1.
  const summit = (cx: number, base: number, top: number, halfW: number, jag: number): P[] => {
    const pts: P[] = [];
    const n = 5;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = cx - halfW + halfW * t;
      const y = base + (top - base) * Math.pow(t, 0.85) + (k > 0 && k < n ? (r() - 0.5) * jag : 0);
      pts.push([x, y]);
      if (k > 0 && k < n && r() < 0.55) pts.push([x + halfW / n * 0.35, y + jag * (0.5 + r() * 0.6)]);
    }
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const x = cx + halfW * t;
      const y = top + (base - top) * Math.pow(t, 1.15) + (k < n ? (r() - 0.5) * jag : 0);
      pts.push([x, y]);
      if (k < n && r() < 0.5) pts.push([x + halfW / n * 0.3, y - jag * (0.3 + r() * 0.5)]);
    }
    return pts;
  };

  const trace = (pts: P[]) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
  };

  const drawOne = (pts: P[], tip: P, snowy: number, scale: number) => {
    // Paper fill hides whatever is behind, like ink on parchment.
    trace(pts);
    g.closePath();
    g.fillStyle = volcano ? "#b08a6c" : snowy > 0.35 ? "#f1efe6" : "#e3d3ab";
    g.fill();
    // Shadow side (right of the summit): light tone then hatching.
    g.save();
    trace(pts);
    g.closePath();
    g.clip();
    g.beginPath();
    g.moveTo(X(tip[0]), Y(tip[1]));
    g.lineTo(X(tip[0] + 0.08), Y(0.05));
    g.lineTo(X(1.2), Y(0.05));
    g.lineTo(X(1.2), Y(-1.4));
    g.lineTo(X(tip[0]), Y(-1.4));
    g.closePath();
    g.fillStyle = volcano ? "rgba(70, 40, 30, 0.35)" : snowy > 0.35 ? "rgba(120, 140, 160, 0.28)" : "rgba(120, 92, 56, 0.28)";
    g.fill();
    g.strokeStyle = volcano ? "rgba(50, 28, 20, 0.7)" : "rgba(52, 38, 22, 0.62)";
    g.lineWidth = 0.55 * scale;
    const step = 0.045;
    for (let x = tip[0] + 0.03; x < 1.1; x += step) {
      const lean = 0.05 + r() * 0.05;
      g.beginPath();
      g.moveTo(X(x), Y(tip[1] - 0.05));
      g.lineTo(X(x + lean), Y(0.02));
      g.stroke();
    }
    // A few shorter cross hatches low on the shadow side.
    g.lineWidth = 0.45 * scale;
    for (let y = -0.45; y < -0.02; y += 0.09) {
      g.beginPath();
      g.moveTo(X(tip[0] + 0.12), Y(y));
      g.lineTo(X(tip[0] + 0.42 + r() * 0.1), Y(y + 0.05));
      g.stroke();
    }
    g.restore();
    // Ridge lines running down from the tip.
    g.strokeStyle = "rgba(52, 38, 22, 0.75)";
    g.lineWidth = 0.6 * scale;
    const ridges: [number, number][] = [[-0.55, 0.0], [-0.25, 0.0], [0.3, 0.0]];
    for (const [ex] of ridges) {
      g.beginPath();
      g.moveTo(X(tip[0]), Y(tip[1] + 0.04));
      g.lineTo(X(tip[0] + ex * 0.45 + (r() - 0.5) * 0.05), Y(tip[1] * 0.5));
      g.lineTo(X(tip[0] + ex * 0.8), Y(-0.02));
      g.stroke();
    }
    // Snow cap: jagged white line under the tip on snowy peaks.
    if (snowy > 0.35 && !volcano) {
      g.fillStyle = "#fbfaf4";
      g.beginPath();
      g.moveTo(X(tip[0]), Y(tip[1]));
      g.lineTo(X(tip[0] + 0.13), Y(tip[1] + 0.26));
      g.lineTo(X(tip[0] + 0.06), Y(tip[1] + 0.2));
      g.lineTo(X(tip[0] + 0.01), Y(tip[1] + 0.3));
      g.lineTo(X(tip[0] - 0.06), Y(tip[1] + 0.19));
      g.lineTo(X(tip[0] - 0.12), Y(tip[1] + 0.27));
      g.closePath();
      g.fill();
    }
    // Outline.
    trace(pts);
    g.strokeStyle = ink;
    g.lineWidth = 0.95 * scale;
    g.stroke();
    // Ground line under the base.
    g.beginPath();
    g.moveTo(X(pts[0]![0] - 0.06), Y(0.02));
    g.lineTo(X(pts[pts.length - 1]![0] + 0.08), Y(0.02));
    g.strokeStyle = "rgba(46, 34, 20, 0.55)";
    g.lineWidth = 0.6 * scale;
    g.stroke();
  };

  if (volcano) {
    const pts: P[] = [[-0.6, 0.02], [-0.4, -0.3], [-0.22, -0.62], [-0.12, -0.86], [-0.07, -0.8], [0, -0.9], [0.07, -0.8], [0.13, -0.86], [0.24, -0.6], [0.42, -0.28], [0.6, 0.02]];
    drawOne(pts, [0, -0.86], 0, 1);
    g.restore();
    return;
  }

  // Back peaks first, then the main summit in front.
  const backL = summit(-0.36 - r() * 0.08, 0.0, -0.55 - r() * 0.15, 0.3, 0.07);
  const backR = summit(0.38 + r() * 0.06, 0.0, -0.48 - r() * 0.18, 0.28, 0.07);
  const tipX = -0.06 + r() * 0.12;
  const main = summit(tipX, 0.02, -0.98, 0.5, 0.06);
  let tip: P = main[0]!;
  for (const p of main) if (p[1] < tip[1]) tip = p;
  let tl: P = backL[0]!;
  for (const p of backL) if (p[1] < tl[1]) tl = p;
  let tr: P = backR[0]!;
  for (const p of backR) if (p[1] < tr[1]) tr = p;
  drawOne(backL, tl, snow, 0.85);
  drawOne(backR, tr, snow, 0.85);
  drawOne(main, tip, snow, 1);
  g.restore();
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

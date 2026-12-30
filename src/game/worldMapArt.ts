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

const INK = "rgba(44, 32, 18, 0.94)";

/** Full width and height in baked map pixels. */
export function peakShape(p: MapPeak) {
  const r = rng(p.seed + 71);
  const widths = [0.86, 1.12, 0.96, 1.22, 0.9, 1.06, 0.82, 1.16];
  const w = p.volcano ? 1 : widths[Math.abs(p.seed) % widths.length]!;
  const hgt = (p.volcano ? 32 : 30) * p.size * (0.94 + r() * 0.14);
  return { width: (p.volcano ? 66 : 50) * p.size * w * (p.squeeze ?? 1), height: hgt };
}

type Summit = { pts: P[]; tip: P; left: P[]; right: P[]; steepRight: boolean };

/**
 * One crooked mountain outline in local units: x in widths (about -0.6..0.6), y up to about -1, base at 0.
 * One side is steep and short, the other gentle and long, with shoulders, notches and bumps so it never reads as a triangle.
 */
function summitShape(r: () => number, steepRight: boolean, tall: number, halfBase: number): Summit {
  const j = () => (r() - 0.5) * 2;
  // Profiles run from the left foot up to the tip and down to the right foot. [x, y] with y 0 at the base, -1 at the top.
  // Left side gentle (long, with shoulders and bumps), right side steep (short, with a cliff notch) — or mirrored.
  const gentle: P[] = [
    [-1.0, 0.0],
    [-0.9 + j() * 0.03, -0.1 + j() * 0.03],
    [-0.8 + j() * 0.03, -0.26 + j() * 0.04],
    [-0.77 + j() * 0.02, -0.27 + j() * 0.03],
    [-0.62 + j() * 0.03, -0.46 + j() * 0.04],
    [-0.53 + j() * 0.03, -0.47 + j() * 0.03],
    [-0.4 + j() * 0.03, -0.7 + j() * 0.04],
    [-0.26 + j() * 0.02, -0.8 + j() * 0.03],
    [-0.14 + j() * 0.02, -0.9 + j() * 0.02],
  ];
  const steep: P[] = [
    [0.1 + j() * 0.02, -0.9 + j() * 0.02],
    [0.16 + j() * 0.02, -0.72 + j() * 0.03],
    [0.13 + j() * 0.02, -0.64 + j() * 0.02],
    [0.24 + j() * 0.02, -0.5 + j() * 0.04],
    [0.3 + j() * 0.02, -0.34 + j() * 0.03],
    [0.4 + j() * 0.03, -0.2 + j() * 0.03],
    [0.46 + j() * 0.02, -0.07 + j() * 0.02],
    [0.56, 0.0],
  ];
  const tip: P = [j() * 0.03, -1];
  let left: P[];
  let right: P[];
  if (steepRight) {
    left = gentle;
    right = steep;
  } else {
    left = steep.slice().reverse().map(([x, y]) => [-x, y] as P);
    right = gentle.slice().reverse().map(([x, y]) => [-x, y] as P);
  }
  const sx = halfBase / 0.78;
  const fix = (p: P): P => [p[0] * sx, p[1] * tall];
  left = left.map(fix);
  right = right.map(fix);
  const t = fix(tip);
  // Slightly blunted, uneven summit.
  const kink: P = [t[0] + (steepRight ? -1 : 1) * 0.03 * sx, t[1] + tall * 0.035];
  const pts: P[] = [...left, ...(steepRight ? [t, kink] : [kink, t]), ...right];
  return { pts, tip: t, left, right, steepRight };
}

/** Split each segment and push points sideways a little, like a pen that wobbles. */
function wobble(pts: P[], r: () => number, amp: number, closed = false): P[] {
  const out: P[] = [];
  const n = pts.length;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / 0.07));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const ph = Math.sin(t * Math.PI);
      const w = (r() - 0.5) * 2 * amp * (s === 0 ? 0.3 : 0.5 + 0.5 * ph);
      const nx = -(b[1] - a[1]) / (len || 1);
      const ny = (b[0] - a[0]) / (len || 1);
      out.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + ny * w]);
    }
  }
  if (!closed) out.push(pts[n - 1]!);
  return out;
}

export function drawPeak(g: Ctx, px: number, py: number, peak: MapPeak) {
  const { snow, volcano } = peak;
  const r = rng(peak.seed + 3);
  const shape = peakShape(peak);
  const wid = shape.width, hh = shape.height;
  const mirror = r() < 0.5 ? -1 : 1;
  const X = (x: number) => px + x * wid * mirror;
  const Y = (y: number) => py + y * hh;
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";

  const trace = (pts: P[], close: boolean) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
    if (close) g.closePath();
  };

  const drawOne = (s: Summit, snowy: number, scale: number, front: boolean) => {
    const pts = wobble(s.pts, r, 0.02);
    const snowPeak = snowy > 0.35 && !volcano;
    // Paper fill hides whatever is behind, like ink on parchment.
    trace(pts, true);
    g.fillStyle = volcano ? "#b08a6c" : snowPeak ? "#f7f6f0" : "#e6d7b0";
    g.fill();

    const shadowDir = s.steepRight ? 1 : -1;
    // Light shadow tone on the shadow side (not on snow: snow stays white with only ink lines).
    if (!snowPeak) {
      g.save();
      trace(pts, true);
      g.clip();
      g.fillStyle = volcano ? "rgba(70, 40, 30, 0.3)" : "rgba(128, 98, 60, 0.22)";
      g.beginPath();
      g.moveTo(X(s.tip[0] + shadowDir * 0.01), Y(s.tip[1]));
      g.lineTo(X(s.tip[0] + shadowDir * 0.03), Y(0.05));
      g.lineTo(X(shadowDir * 1.4), Y(0.05));
      g.lineTo(X(shadowDir * 1.4), Y(-1.4));
      g.closePath();
      g.fill();
      g.restore();
    }

    // 5-9 clear hatch strokes on the shadow side, following the slope down from the ridge.
    g.save();
    trace(pts, true);
    g.clip();
    const count = 5 + Math.floor(r() * (front ? 5 : 3));
    const shadowSide = s.steepRight ? s.right : s.left;
    const foot = shadowSide[shadowSide.length - 1]!;
    g.strokeStyle = snowPeak ? "rgba(48, 42, 34, 0.85)" : "rgba(48, 34, 18, 0.88)";
    g.lineWidth = Math.max(0.55, 0.75 * scale);
    for (let k = 0; k < count; k++) {
      const t = 0.12 + (0.82 * k) / Math.max(1, count - 1);
      // Start just inside the shadow side of the summit ridge, end lower down toward the foot.
      const sx = s.tip[0] + (foot[0] - s.tip[0]) * t * 0.55 + shadowDir * 0.015;
      const sy = s.tip[1] + (0 - s.tip[1]) * t * 0.5 + 0.03;
      const len = 0.3 + r() * 0.22 + (front ? 0.08 : 0);
      const ex = sx + (foot[0] - s.tip[0]) * 0.22 * (0.6 + r() * 0.6) + shadowDir * 0.02;
      const ey = Math.min(-0.02, sy + len);
      const mx = (sx + ex) / 2 + shadowDir * 0.012 * (r() - 0.5);
      g.beginPath();
      g.moveTo(X(sx), Y(sy));
      g.quadraticCurveTo(X(mx), Y((sy + ey) / 2), X(ex), Y(ey));
      g.stroke();
    }
    // A few short cross strokes low on the shadow side for the bigger front peak.
    if (front) {
      g.lineWidth = Math.max(0.4, 0.45 * scale);
      for (let k = 0; k < 3; k++) {
        const y = -0.34 + k * 0.1;
        const x0 = s.tip[0] + (foot[0] - s.tip[0]) * (0.45 + k * 0.08);
        g.beginPath();
        g.moveTo(X(x0), Y(y));
        g.lineTo(X(x0 + shadowDir * (0.07 + r() * 0.04)), Y(y + 0.025));
        g.stroke();
      }
    }
    g.restore();

    // One or two ridge lines from the peak, each forking partway down.
    g.strokeStyle = snowPeak ? "rgba(52, 44, 34, 0.78)" : "rgba(52, 38, 22, 0.8)";
    g.lineWidth = Math.max(0.45, 0.62 * scale);
    const litDir = -shadowDir;
    const litSide = s.steepRight ? s.left : s.right;
    const litFoot = litSide[litSide.length - 1]!;
    const ridges = front || r() < 0.6 ? 2 : 1;
    for (let q = 0; q < ridges; q++) {
      const target = q === 0 ? litFoot[0] * 0.55 + s.tip[0] * 0.45 : s.tip[0] + shadowDir * Math.abs(foot[0] - s.tip[0]) * 0.18;
      const midX = s.tip[0] + (target - s.tip[0]) * 0.5 + (r() - 0.5) * 0.03;
      const midY = s.tip[1] + (0 - s.tip[1]) * (0.42 + r() * 0.1);
      const endX = target + (r() - 0.5) * 0.04;
      const endY = -0.04 - r() * 0.08;
      g.beginPath();
      g.moveTo(X(s.tip[0]), Y(s.tip[1] + 0.03));
      g.quadraticCurveTo(X(midX + litDir * 0.01), Y((s.tip[1] + midY) / 2), X(midX), Y(midY));
      g.quadraticCurveTo(X(midX + (endX - midX) * 0.6), Y((midY + endY) / 2), X(endX), Y(endY));
      g.stroke();
      // Fork: a branch leaving the ridge and running down to the side.
      const fx = midX + (q === 0 ? litDir : shadowDir) * (0.08 + r() * 0.06);
      const fy = -0.03 - r() * 0.06;
      g.beginPath();
      g.moveTo(X(midX), Y(midY));
      g.quadraticCurveTo(X(midX + (fx - midX) * 0.3), Y(midY + (fy - midY) * 0.55), X(fx), Y(fy));
      g.stroke();
      if (q === 0 && front) {
        // A second small fork lower down.
        const gx = endX + litDir * (0.05 + r() * 0.04);
        g.beginPath();
        g.moveTo(X(midX + (endX - midX) * 0.55), Y(midY + (endY - midY) * 0.55));
        g.lineTo(X(gx), Y(-0.05));
        g.stroke();
      }
    }
    // Crevice strokes on the lit side.
    g.lineWidth = Math.max(0.4, 0.48 * scale);
    g.strokeStyle = "rgba(52, 38, 22, 0.55)";
    for (let k = 0; k < 2; k++) {
      const t = 0.35 + k * 0.25;
      const x0 = s.tip[0] + (litFoot[0] - s.tip[0]) * t;
      const y0 = s.tip[1] + (0 - s.tip[1]) * (t * 0.9);
      g.beginPath();
      g.moveTo(X(x0), Y(y0));
      g.lineTo(X(x0 + litDir * 0.03), Y(Math.min(-0.03, y0 + 0.14 + r() * 0.08)));
      g.stroke();
    }

    // Snow line: a jagged ink line under the summit on snowy peaks.
    if (snowPeak) {
      g.strokeStyle = "rgba(60, 60, 70, 0.55)";
      g.lineWidth = Math.max(0.4, 0.45 * scale);
      g.beginPath();
      const sl = s.tip[1] + 0.3;
      g.moveTo(X(s.tip[0] - 0.14), Y(sl - 0.02));
      g.lineTo(X(s.tip[0] - 0.07), Y(sl + 0.06));
      g.lineTo(X(s.tip[0] - 0.01), Y(sl - 0.03));
      g.lineTo(X(s.tip[0] + 0.06), Y(sl + 0.07));
      g.lineTo(X(s.tip[0] + 0.13), Y(sl));
      g.stroke();
    }

    // Outline: a wobbling pen line, drawn as an open stroke from foot to foot so the base stays light.
    trace(pts, false);
    g.strokeStyle = INK;
    g.lineWidth = Math.max(0.8, 1.25 * scale);
    g.stroke();
    // Ground line under the base, broken and uneven.
    const l0 = pts[0]!, l1 = pts[pts.length - 1]!;
    g.beginPath();
    g.moveTo(X(l0[0] - 0.05), Y(0.025));
    g.lineTo(X(l0[0] + (l1[0] - l0[0]) * 0.35), Y(0.03));
    g.moveTo(X(l0[0] + (l1[0] - l0[0]) * 0.55), Y(0.028));
    g.lineTo(X(l1[0] + 0.06), Y(0.02));
    g.strokeStyle = "rgba(46, 34, 20, 0.5)";
    g.lineWidth = 0.55 * scale;
    g.stroke();
  };

  if (volcano) {
    const pts: P[] = [[-0.6, 0.02], [-0.42, -0.26], [-0.3, -0.5], [-0.2, -0.66], [-0.12, -0.86], [-0.07, -0.8], [0, -0.9], [0.07, -0.8], [0.13, -0.86], [0.22, -0.62], [0.32, -0.46], [0.44, -0.24], [0.6, 0.02]];
    const s: Summit = { pts, tip: [0, -0.86], left: pts.slice(0, 5), right: pts.slice(8), steepRight: false };
    drawOne(s, 0, 1, true);
    g.restore();
    return;
  }

  // Back peaks first (small, medium), then the main summit in front.
  const steepMain = r() < 0.5;
  const backL = summitShape(r, !steepMain, 0.5 + r() * 0.16, 0.26 + r() * 0.06);
  shift(backL, -0.4 - r() * 0.08);
  const backR = summitShape(r, steepMain, 0.42 + r() * 0.2, 0.24 + r() * 0.06);
  shift(backR, 0.4 + r() * 0.08);
  const small = summitShape(r, r() < 0.5, 0.28 + r() * 0.1, 0.16 + r() * 0.04);
  shift(small, (r() < 0.5 ? -1 : 1) * (0.62 + r() * 0.08));
  const main = summitShape(r, steepMain, 0.96 + r() * 0.04, 0.46);
  const order = [small, backL, backR].sort((a, b) => a.tip[1] - b.tip[1]).reverse();
  for (const s of order) drawOne(s, snow, 0.8, false);
  drawOne(main, snow, 1, true);
  g.restore();
}

function shift(s: Summit, dx: number) {
  for (const p of s.pts) p[0] += dx;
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

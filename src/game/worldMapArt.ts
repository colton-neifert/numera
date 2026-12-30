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

type Summit = { pts: P[]; tip: P; left: P[]; right: P[]; steepRight: boolean; base: number };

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
  return { pts, tip: t, left, right, steepRight, base: 0 };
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
  const j = () => (r() - 0.5) * 2;
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";

  const trace = (pts: P[], close: boolean) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
    if (close) g.closePath();
  };

  const fade = (rgb: string, a: number, s: Summit) => {
    const grad = g.createLinearGradient(0, Y(s.tip[1] + s.base), 0, Y(s.base + 0.01));
    grad.addColorStop(0, `rgba(${rgb}, ${a})`);
    grad.addColorStop(0.46, `rgba(${rgb}, ${a})`);
    grad.addColorStop(0.68, `rgba(${rgb}, ${a * 0.84})`);
    grad.addColorStop(0.84, `rgba(${rgb}, ${a * 0.43})`);
    grad.addColorStop(0.95, `rgba(${rgb}, ${a * 0.1})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    return grad;
  };

  const drawOne = (s: Summit, snowy: number, scale: number, front: boolean) => {
    const snowPeak = snowy > 0.35 && !volcano;
    const b = s.base;
    const tall = -s.tip[1];
    // Vertical position inside this summit: 0 at its own tip, 1 at its own foot.
    const V = (f: number) => b + s.tip[1] + tall * f;
    const L = s.left, R = s.right;
    const lf = L[0]!, rf = R[R.length - 1]!;

    const rough = (side: P[], dir: number): P[] => {
      const out: P[] = [];
      for (let i = 0; i < side.length; i++) {
        const p = side[i]!;
        const end = i === 0 || i === side.length - 1;
        const upper = 1 - (p[1] - s.tip[1]) / tall;
        out.push([
          p[0] + (snowPeak && !end ? j() * 0.012 : 0),
          p[1] + b + (snowPeak && !end ? j() * 0.035 * tall : 0),
        ]);
        if (snowPeak && i < side.length - 1 && upper > 0.3) {
          const q = side[i + 1]!;
          const tooth = (i % 2 === 0 ? 1 : -0.6) * (0.02 + r() * 0.025);
          out.push([(p[0] + q[0]) / 2 + dir * tooth, (p[1] + q[1]) / 2 + b - tooth * 1.8 * tall]);
        }
      }
      return out;
    };
    const summit: P[] = snowPeak
      ? [[s.tip[0], V(0)]]
      : s.pts.slice(L.length, s.pts.length - R.length).map(([x, y]) => [x, y + b] as P);
    const pts = wobble([...rough(L, -1), ...summit, ...rough(R, 1)], r, snowPeak ? 0.008 : 0.014 * Math.max(0.5, tall));
    // Irregular lower edge, already transparent where the wash ends.
    const closed: P[] = [...pts];
    const endL = pts[0]!, endR = pts[pts.length - 1]!;
    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      closed.push([endR[0] + (endL[0] - endR[0]) * t, b - tall * (0.01 + r() * 0.05)]);
    }

    const ink = snowPeak ? "27, 24, 22" : "48, 34, 18";
    trace(closed, true);
    g.fillStyle = fade(volcano ? "176, 138, 108" : snowPeak ? "245, 238, 220" : "230, 212, 169", 1, s);
    g.fill();

    const shadowDir = s.steepRight ? 1 : -1;
    const litDir = -shadowDir;
    const shadowFoot = shadowDir > 0 ? rf : lf;
    const litFoot = shadowDir > 0 ? lf : rf;
    const tx = s.tip[0];
    // Every summit has its own ridges, measured from its own tip and feet.
    const at = (foot: P, f: number) => tx + (foot[0] - tx) * f;
    const stroke = (line: P[], alpha: number, width: number) => {
      g.strokeStyle = fade(ink, alpha, s);
      g.lineWidth = width;
      trace(line, false);
      g.stroke();
    };

    g.save();
    trace(closed, true);
    g.clip();

    const lean = 0.17 + r() * 0.22;
    const ridge1: P = [at(shadowFoot, lean * 0.65) + j() * 0.012, V(0.27 + r() * 0.08)];
    const ridge2: P = [at(shadowFoot, lean - 0.08) + j() * 0.018, V(0.55 + r() * 0.08)];
    const ridge3: P = [at(shadowFoot, lean + j() * 0.15), V(0.76 + r() * 0.18)];
    trace([[tx, V(0)], ridge1, ridge2, ridge3, [shadowFoot[0] + shadowDir * 0.3, b + 0.1], [shadowFoot[0] + shadowDir * 0.3, V(-0.1)]], true);
    g.fillStyle = snowPeak ? fade("83, 86, 88", 0.42, s) : fade(volcano ? "70, 40, 30" : "128, 94, 52", 0.27, s);
    g.fill();

    // Hatching on the shaded face; every stroke stops at a different depth.
    const count = (front ? 7 : 4) + Math.floor(r() * 3) + (snowPeak ? 2 : 0);
    for (let k = 0; k < count; k++) {
      const t = 0.12 + (0.76 * (k + r() * 0.6)) / count;
      const inner = 0.38 + r() * 0.48;
      const start = Math.min(0.78, t * (0.85 + r() * 0.15) + 0.05);
      const end = Math.min(0.68 + r() * 0.31, start + 0.17 + r() * 0.3);
      const x0 = at(shadowFoot, start * inner + 0.02);
      const x1 = x0 + (shadowFoot[0] - tx) * (0.1 + r() * 0.16);
      stroke(
        [[x0, V(start)], [(x0 + x1) / 2 + j() * 0.008, V((start + end) / 2)], [x1, V(end)]],
        snowPeak ? 0.96 : 0.88,
        Math.max(0.5, (snowPeak ? 0.9 : 0.72) * scale),
      );
      if (r() < 0.4 && end < 0.8) {
        const a2 = end + 0.05 + r() * 0.04;
        const a3 = Math.min(0.99, a2 + 0.08 + r() * 0.12);
        stroke([[x1 + shadowDir * 0.01, V(a2)], [x1 + shadowDir * (0.03 + r() * 0.03), V(a3)]], 0.7, Math.max(0.4, 0.5 * scale));
      }
    }

    const mainRidge: P[] = snowPeak
      ? [[tx, V(0.02)], [tx + (ridge1[0] - tx) * 0.55 + shadowDir * 0.015, V(0.15)], ridge1,
         [(ridge1[0] + ridge2[0]) / 2 + shadowDir * 0.02, V(0.43)], ridge2, ridge3]
      : [[tx, V(0.025)], ridge1, ridge2, ridge3];
    stroke(mainRidge, snowPeak ? 1 : 0.9, Math.max(0.5, (snowPeak ? 1.1 : 0.85) * scale));

    const litEnd: P = [at(litFoot, 0.28 + r() * 0.28), V(0.55 + r() * 0.3)];
    const litMid: P = [tx + (litEnd[0] - tx) * (0.35 + r() * 0.2), V(0.25 + r() * 0.12)];
    stroke([[tx, V(0.06)], litMid,
      [(litMid[0] + litEnd[0]) / 2 + j() * 0.012, (litMid[1] + litEnd[1]) / 2], litEnd],
      snowPeak ? 0.94 : 0.78, Math.max(0.45, (snowPeak ? 0.85 : 0.65) * scale));

    const fork: P = [ridge2[0] + (shadowFoot[0] - ridge2[0]) * (0.25 + r() * 0.3), V(0.72 + r() * 0.22)];
    stroke([ridge1, [(ridge1[0] + fork[0]) / 2, (ridge1[1] + fork[1]) / 2 - 0.02 * tall], fork],
      snowPeak ? 0.95 : 0.82, Math.max(0.45, 0.65 * scale));

    const crevices = front ? 3 : 2;
    for (let k = 0; k < crevices; k++) {
      const t = 0.56 + k * 0.13 + r() * 0.05;
      const x0 = at(litFoot, Math.min(0.9, t));
      stroke([[x0, V(t)], [x0 + litDir * (0.025 + r() * 0.045), V(Math.min(1, t + 0.1 + r() * 0.16))]],
        snowPeak ? 0.88 : 0.65, Math.max(0.4, 0.52 * scale));
    }

    // Rocky snow boundary: short, dark, broken teeth under this summit.
    if (snowPeak) {
      const line: P[] = [];
      for (let k = 0; k <= 6; k++) {
        const depth = k % 2 === 0 ? 0.23 + r() * 0.1 : 0.38 + r() * 0.13;
        const x = k < 3 ? at(lf, (3 - k) * 0.09) : at(rf, (k - 3) * 0.13);
        line.push([x, V(depth)]);
      }
      stroke(line.slice(0, 4), 0.92, Math.max(0.45, 0.65 * scale));
      stroke(line.slice(3), 0.98, Math.max(0.5, 0.75 * scale));
    }
    g.restore();

    // Open outline fades toward both feet. Nothing is drawn across the bottom.
    g.strokeStyle = fade(snowPeak ? "25, 22, 19" : "44, 32, 18", snowPeak ? 1 : 0.94, s);
    g.lineWidth = Math.max(0.75, (snowPeak ? 1.55 : 1.25) * scale);
    trace(pts, false);
    g.stroke();
  };

  if (volcano) {
    const pts: P[] = [[-0.6, 0], [-0.42, -0.26], [-0.3, -0.5], [-0.2, -0.66], [-0.12, -0.86], [-0.07, -0.8], [0, -0.9], [0.07, -0.8], [0.13, -0.86], [0.22, -0.62], [0.32, -0.46], [0.44, -0.24], [0.6, 0]];
    const s: Summit = { pts, tip: [0, -0.86], left: pts.slice(0, 5), right: pts.slice(8), steepRight: false, base: 0 };
    drawOne(s, 0, 1, true);
    g.restore();
    return;
  }

  const steepMain = r() < 0.5;
  const main = summitShape(r, steepMain, 0.92 + r() * 0.04, 0.4 + r() * 0.05);
  if (peak.foothill) {
    shift(main, 0, 0.02);
    drawOne(main, snow, 0.72, false);
    g.restore();
    return;
  }
  if (peak.solitary) {
    // Separate summits of the central range, each with one staggered shoulder.
    const shoulder = summitShape(r, !steepMain, 0.46 + r() * 0.14, 0.25);
    shift(shoulder, (r() < 0.5 ? -1 : 1) * 0.3, -0.1);
    shift(main, 0, 0.04);
    drawOne(shoulder, snow, 0.8, false);
    drawOne(main, snow, 1, true);
    g.restore();
    return;
  }
  const backL = summitShape(r, !steepMain, 0.5 + r() * 0.18, 0.25 + r() * 0.06);
  shift(backL, -0.4 - r() * 0.06, -0.08 - r() * 0.06);
  const backR = summitShape(r, r() < 0.5, 0.4 + r() * 0.22, 0.24 + r() * 0.06);
  shift(backR, 0.4 + r() * 0.06, -0.06 - r() * 0.07);
  const small = summitShape(r, r() < 0.5, 0.28 + r() * 0.12, 0.15 + r() * 0.04);
  shift(small, (r() < 0.5 ? -1 : 1) * (0.56 + r() * 0.06), 0.02);
  shift(main, 0, 0.07);
  for (const s of [backL, backR, small]) drawOne(s, snow, 0.8, false);
  drawOne(main, snow, 1, true);
  g.restore();
}

/** Move a summit together with the tip and both sides that its shading and ridges follow. */
function shift(s: Summit, dx: number, dy = 0) {
  // Give every field independent coordinates, then translate all of them.
  const move = (p: P): P => [p[0] + dx, p[1]];
  s.pts = s.pts.map(move);
  s.tip = move(s.tip);
  s.left = s.left.map(move);
  s.right = s.right.map(move);
  s.base += dy;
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

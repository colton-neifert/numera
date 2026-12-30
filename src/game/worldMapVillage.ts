/** NUM-187: readable Oakstead symbol and faint meadow detail for the world map. */
import { inkHouse } from "./worldMapInkHouses";

export const OAKSTEAD = { x: 0, z: -108 } as const;

export const OAKSTEAD_HOUSES: [number, number, string, boolean?][] = [
    [-22, -12, "#b85335"],
    [-8, -17, "#c46a3c", true],
    [8, -14, "#a94d36"],
    [23, -9, "#b85335"],
    [-17, 6, "#c46a3c"],
    [19, 8, "#a94d36"],
    [1, 3, "#b85335"],
  ];

type Point = { x: number; y: number };

/** A compact village symbol centred on the real Oakstead green; never follows or moves the player. */
export function drawOakstead(g: CanvasRenderingContext2D, p: Point, hero: Point, dpr: number, cw: number, zoom: number, withLabel = true) {
  const fit = cw / dpr < 600 ? 0.68 : 1;
  const k = dpr * fit * Math.min(1.65, 1 + Math.max(0, zoom - 1) * 0.22);

  // NUM-187: a small cluster of houses (not a ring), a bit bigger, set around the green.
  const houses = OAKSTEAD_HOUSES;
  g.save();
  // NUM-187: tiny side-on ink houses instead of the coloured ring.
  const roofs = ["#b98a55", "#a87a4a", "#c2965f"];
  houses.forEach(([x, y], n) => inkHouse(g, p.x + x * k, p.y + (y + 6) * k, k * 1.4, { flip: x > 0, roofShade: roofs[n % 3], tall: n === 1 }));

  if (!withLabel) {
    g.restore();
    return;
  }
  const font = Math.max(10, Math.round((fit < 1 ? 10 : 13) * dpr));
  g.font = `bold ${font}px sans-serif`;
  g.textBaseline = "middle";
  const tw = g.measureText("Oakstead").width;
  const candidates: Point[] = [
    { x: p.x, y: p.y - 41 * k },
    { x: p.x - 37 * k - tw / 2, y: p.y - 5 * k },
    { x: p.x + 37 * k + tw / 2, y: p.y - 5 * k },
    { x: p.x, y: p.y + 27 * k },
  ];
  const label = candidates.find((c) => Math.abs(hero.x - c.x) > tw / 2 + 15 * dpr || Math.abs(hero.y - c.y) > 19 * dpr) ?? candidates[1]!;
  g.textAlign = "center";
  g.lineWidth = 3.5 * dpr;
  g.strokeStyle = "rgba(20, 14, 4, 0.85)";
  g.strokeText("Oakstead", label.x, label.y);
  g.fillStyle = "rgba(255, 245, 200, 0.98)";
  g.fillText("Oakstead", label.x, label.y);
  g.restore();
}

export function heroNearOakstead(hero: Point, village: Point, dpr: number, cw: number, zoom: number) {
  const fit = cw / dpr < 600 ? 0.68 : 1;
  const k = dpr * fit * Math.min(1.65, 1 + Math.max(0, zoom - 1) * 0.22);
  return Math.abs(hero.x - village.x) < 38 * k + 8 * dpr && hero.y > village.y - 32 * k - 8 * dpr && hero.y < village.y + 17 * k + 10 * dpr;
}

function hash(i: number, j: number, n = 0) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j + n * 101, 668265263) ^ Math.imul(n + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Faint grass tufts and little hill marks, using the already sampled terrain. */
export function* drawMeadowDetail(
  g: CanvasRenderingContext2D,
  width: number,
  height: number,
  land: Uint8Array,
  ground: (i: number, j: number) => { x: number; z: number; h: number; meadow: boolean },
  region?: { x0: number; y0: number; x1: number; y1: number },
): Generator<void, void, void> {
  const step = 9;
  for (let j = 6; j < height - 6; j += step) {
    g.save();
    g.lineCap = "round";
    for (let i = 6; i < width - 6; i += step) {
      const x = Math.round(i + (hash(i, j, 1) - 0.5) * 7);
      const y = Math.round(j + (hash(i, j, 2) - 0.5) * 7);
      if (region && (x < region.x0 || x > region.x1 || y < region.y0 || y > region.y1)) continue;
      const q = ground(x, y);
      if (!(q.x < -1800 || q.x > 2200) || !q.meadow || !land[y * width + x]) continue;
      const a = hash(i, j, 3);
      if (a < 0.16) {
        // A low hill drawing where the surrounding ground rises.
        const l = ground(x - 4, y).h, r = ground(x + 4, y).h;
        const n = ground(x, y - 4).h, s = ground(x, y + 4).h;
        const hill = q.h - (l + r + n + s) / 4;
        if (hill > -0.15 && land[(y - 3) * width + x - 5] && land[y * width + x + 5]) {
          g.strokeStyle = "rgba(48, 91, 40, 0.30)";
          g.lineWidth = 0.85;
          g.beginPath();
          g.moveTo(x - 5, y + 1);
          g.quadraticCurveTo(x - 1, y - 3.2, x + 2, y - 1.2);
          g.quadraticCurveTo(x + 4, y - 0.2, x + 5.5, y + 1);
          g.stroke();
          g.strokeStyle = "rgba(190, 211, 133, 0.30)";
          g.beginPath();
          g.moveTo(x - 3.5, y - 0.2);
          g.quadraticCurveTo(x - 1.5, y - 2.2, x, y - 2);
          g.stroke();
          continue;
        }
      }
      if (a > 0.88) continue;
      g.fillStyle = a < 0.5 ? "rgba(43, 99, 39, 0.09)" : "rgba(185, 202, 112, 0.10)";
      g.beginPath();
      g.ellipse(x, y, 3.5, 1.7, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = a < 0.55 ? "rgba(43, 94, 37, 0.32)" : "rgba(181, 204, 119, 0.36)";
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x - 1.8, y - 1.2);
      g.lineTo(x - 0.5, y + 0.4);
      g.lineTo(x, y - 1.8);
      g.moveTo(x - 0.5, y + 0.4);
      g.lineTo(x + 1.8, y - 0.9);
      g.stroke();
      if (a > 0.35 && a < 0.65) {
        g.beginPath();
        g.moveTo(x + 2.5, y + 2.5);
        g.lineTo(x + 3.3, y + 1.2);
        g.lineTo(x + 4, y + 2.6);
        g.lineTo(x + 5, y + 1.7);
        g.stroke();
      }
    }
    g.restore();
    yield;
  }
}

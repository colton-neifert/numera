/** NUM-187: readable Oakstead symbol and faint meadow detail for the world map. */
export const OAKSTEAD = { x: 0, z: -108 } as const;

type Point = { x: number; y: number };

function cottage(g: CanvasRenderingContext2D, x: number, y: number, s: number, roof: string) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = "round";
  g.lineWidth = 0.9;
  g.strokeStyle = "#493322";
  g.fillStyle = "rgba(30,25,15,0.3)";
  g.beginPath();
  g.ellipse(1, 0.6, 6.5, 1.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f5e6c2";
  g.fillRect(-4.5, -6, 9, 6);
  g.strokeRect(-4.5, -6, 9, 6);
  g.fillStyle = "#d8c29b";
  g.fillRect(2.2, -5.5, 1.8, 5);
  g.fillStyle = "#68452d";
  g.fillRect(-1.2, -3.6, 2.4, 3.6);
  g.fillStyle = "#8b7056";
  g.fillRect(2.2, -11.5, 1.8, 4);
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(-6, -5.6);
  g.lineTo(0, -11.5);
  g.lineTo(6, -5.6);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

/** A compact village symbol centred on the real Oakstead green; never follows or moves the player. */
export function drawOakstead(g: CanvasRenderingContext2D, p: Point, hero: Point, dpr: number, cw: number, zoom: number, withLabel = true) {
  const fit = cw / dpr < 600 ? 0.68 : 1;
  const k = dpr * fit * Math.min(1.65, 1 + Math.max(0, zoom - 1) * 0.22);

  // Keep the houses spread around the village centre so an overlapping player arrow leaves houses visible.
  const houses: [number, number, string][] = [
    [-9, -15, "#b85335"],
    [8, -16, "#c46a3c"],
    [-25, -5, "#a94d36"],
    [25, -5, "#b85335"],
    [-24, 12, "#c46a3c"],
    [24, 12, "#a94d36"],
  ];
  g.save();
  g.fillStyle = "rgba(214, 190, 137, 0.55)";
  g.beginPath();
  g.ellipse(p.x, p.y, 34 * k, 16 * k, 0, 0, Math.PI * 2);
  g.fill();

  for (const [x, y, roof] of houses) cottage(g, p.x + x * k, p.y + y * k, k * 0.95, roof);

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
): Generator<void, void, void> {
  const step = 9;
  for (let j = 6; j < height - 6; j += step) {
    g.save();
    g.lineCap = "round";
    for (let i = 6; i < width - 6; i += step) {
      const x = Math.round(i + (hash(i, j, 1) - 0.5) * 7);
      const y = Math.round(j + (hash(i, j, 2) - 0.5) * 7);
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

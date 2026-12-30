/**
 * NUM-187: old-map lettering and label placement for the world map.
 * Regions, seas and islands are written in cursive; towns and stations in small serif capitals.
 * Every label is ink with a soft parchment edge, and labels try below, above, right and left of their spot
 * so none overlap each other or leave the map.
 */
import { MAP_CAPS, MAP_CURSIVE, mapFontsReady } from "./worldMapFonts";

export type LabelStyle = "cursive" | "town" | "station";

export type MapLabel = {
  text: string;
  /** Anchor on screen (device px). */
  x: number;
  y: number;
  style: LabelStyle;
  /** Radius of the marker at the anchor, if any (device px). */
  r?: number;
  /** Lower goes first and keeps its favourite spot. */
  priority?: number;
};

export type Box = { x0: number; y0: number; x1: number; y1: number };

const INK = "rgba(52, 36, 18, 0.96)";
const INK_SEA = "rgba(40, 34, 24, 0.96)";
const PARCHMENT = "rgba(238, 224, 186, 0.92)";

export function labelFont(style: LabelStyle, size: number) {
  const ok = mapFontsReady();
  if (style === "cursive") return ok ? `${Math.round(size * 1.55)}px "${MAP_CURSIVE}", cursive` : `italic ${Math.round(size * 1.15)}px serif`;
  return ok ? `${Math.round(size)}px "${MAP_CAPS}", serif` : `bold ${Math.round(size * 0.9)}px serif`;
}

export function labelSize(style: LabelStyle, dpr: number, small: boolean) {
  if (style === "cursive") return (small ? 15 : 19) * dpr;
  if (style === "town") return (small ? 10 : 12.5) * dpr;
  return (small ? 9.5 : 11.5) * dpr;
}

function overlaps(a: Box, b: Box, pad = 0) {
  return a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
}

function overlapArea(a: Box, b: Box) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Is a screen point inside the projected map quad? */
function inQuad(px: number, py: number, q: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const a = q[i]!, b = q[j]!;
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function boxInQuad(b: Box, q: { x: number; y: number }[], zoomed: boolean) {
  if (zoomed) return true; // zoomed in, the map runs past the screen; labels may sit near the screen edge
  const m = 2;
  return (
    inQuad(b.x0 - m, b.y0 - m, q) && inQuad(b.x1 + m, b.y0 - m, q) && inQuad(b.x0 - m, b.y1 + m, q) && inQuad(b.x1 + m, b.y1 + m, q)
  );
}

export type PlacedLabel = MapLabel & { lx: number; ly: number; box: Box; size: number };

/**
 * Place labels. `obstacles` are things labels should not cover (station markers, the hero arrow, reserved spots).
 * `quad` is the projected map outline; `screen` is the canvas size.
 */
export function placeLabels(
  g: CanvasRenderingContext2D,
  labels: MapLabel[],
  obstacles: Box[],
  quad: { x: number; y: number }[],
  dpr: number,
  small: boolean,
  zoomed: boolean,
  screen: { cw: number; ch: number },
): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const taken: Box[] = [...obstacles];
  const order = labels.map((l, i) => ({ l, i })).sort((a, b) => (a.l.priority ?? 5) - (b.l.priority ?? 5) || a.i - b.i);
  for (const { l } of order) {
    const size = labelSize(l.style, dpr, small);
    g.font = labelFont(l.style, size);
    const tw = g.measureText(l.text).width;
    const asc = l.style === "cursive" ? size * 1.05 : size * 0.78;
    const desc = l.style === "cursive" ? size * 0.55 : size * 0.22;
    const r = l.r ?? 0;
    const gap = 3 * dpr;
    const half = tw / 2;
    const cands: { x: number; y: number }[] = [
      { x: l.x, y: l.y + r + gap + asc }, // below
      { x: l.x, y: l.y - r - gap - desc }, // above
      { x: l.x + r + gap + half, y: l.y + (asc - desc) * 0.35 }, // right
      { x: l.x - r - gap - half, y: l.y + (asc - desc) * 0.35 }, // left
      { x: l.x + r + gap * 0.5 + half * 0.8, y: l.y - r - gap - desc }, // above right
      { x: l.x - r - gap * 0.5 - half * 0.8, y: l.y - r - gap - desc }, // above left
      { x: l.x + r + gap * 0.5 + half * 0.8, y: l.y + r + gap + asc }, // below right
      { x: l.x - r - gap * 0.5 - half * 0.8, y: l.y + r + gap + asc }, // below left
    ];
    let best: { x: number; y: number; box: Box; score: number } | null = null;
    for (let ci = 0; ci < cands.length; ci++) {
      const c = cands[ci]!;
      const box: Box = { x0: c.x - half - 2 * dpr, y0: c.y - asc, x1: c.x + half + 2 * dpr, y1: c.y + desc };
      let score = ci * 0.5;
      for (const t of taken) score += overlapArea(box, t) / (dpr * dpr) * 2;
      const offMap = !boxInQuad(box, quad, zoomed);
      const offScreen = box.x0 < 2 || box.y0 < 2 || box.x1 > screen.cw - 2 || box.y1 > screen.ch - 2;
      if (offMap) score += 4000;
      if (offScreen) score += 6000;
      if (!best || score < best.score) best = { x: c.x, y: c.y, box, score };
      if (score < 1) break;
    }
    const b = best!;
    placed.push({ ...l, lx: b.x, ly: b.y, box: b.box, size });
    taken.push(b.box);
  }
  return placed;
}

/** Draw placed labels in ink with a soft parchment edge. */
export function drawLabels(g: CanvasRenderingContext2D, placed: PlacedLabel[], dpr: number, sea?: (text: string) => boolean) {
  g.save();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.lineJoin = "round";
  for (const p of placed) {
    g.font = labelFont(p.style, p.size);
    // Soft parchment halo: a few widening strokes of parchment, fading outward.
    const halo: [number, number][] = [
      [7.5, 0.22],
      [5.5, 0.38],
      [3.6, 0.7],
    ];
    for (const [w, a] of halo) {
      g.lineWidth = w * dpr * (p.style === "cursive" ? 1 : 0.85);
      g.strokeStyle = PARCHMENT.replace("0.92", String(a));
      g.strokeText(p.text, p.lx, p.ly);
    }
    g.fillStyle = sea?.(p.text) ? INK_SEA : INK;
    g.fillText(p.text, p.lx, p.ly);
  }
  g.restore();
}

export function boxesOverlap(a: Box, b: Box) {
  return overlaps(a, b);
}

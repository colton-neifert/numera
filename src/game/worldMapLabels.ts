/**
 * NUM-187: old-map lettering and label placement for the world map.
 * Lands and natural places are written in cursive; towns and stations in upright serif capitals.
 */
import { MAP_CAPS, MAP_CURSIVE, mapFontsReady } from "./worldMapFonts";

export type LabelStyle = "region" | "cursive" | "town" | "station";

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
  prefer?: "below" | "above" | "left" | "right" | "center";
};

export type Box = { x0: number; y0: number; x1: number; y1: number };

const INK = "rgba(48, 31, 14, 0.98)";
const INK_SEA = "rgba(40, 34, 24, 0.96)";
const PARCHMENT = "rgba(238, 224, 186, 0.92)";

function script(style: LabelStyle) {
  return style === "cursive" || style === "region";
}

export function labelFont(style: LabelStyle, size: number) {
  const ok = mapFontsReady();
  if (script(style)) {
    const fontSize = Math.round(size * (style === "region" ? 1.65 : 1.5));
    return ok ? String(fontSize) + ' "' + MAP_CURSIVE + '", cursive' : "italic " + Math.round(size * 1.15) + "px serif";
  }
  return ok ? String(Math.round(size)) + ' "' + MAP_CAPS + '", serif' : "bold " + Math.round(size * 0.9) + "px serif";
}

export function labelSize(style: LabelStyle, dpr: number, small: boolean) {
  if (style === "region") return (small ? 18 : 25) * dpr;
  if (style === "cursive") return (small ? 13 : 15.5) * dpr;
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
  if (zoomed) return true;
  const m = 8;
  return (
    inQuad(b.x0 - m, b.y0 - m, q) && inQuad(b.x1 + m, b.y0 - m, q) && inQuad(b.x0 - m, b.y1 + m, q) && inQuad(b.x1 + m, b.y1 + m, q)
  );
}

export type PlacedLabel = MapLabel & { lx: number; ly: number; box: Box; size: number; angle: number; curve: number };

/** Split cursive names into whole words so joined letters stay joined along a gentle curve. */
function glyphs(g: CanvasRenderingContext2D, text: string, curve: number) {
  const parts = curve ? text.split(" ") : [text];
  const width = g.measureText(text).width;
  let prefix = "";
  return parts.map((part) => {
    const start = prefix ? g.measureText(prefix + " ").width : 0;
    const w = g.measureText(part).width;
    prefix += (prefix ? " " : "") + part;
    const x = start + w / 2 - width / 2;
    const u = width ? x / Math.max(1, width / 2) : 0;
    return { part, x, y: curve * u * u, angle: curve && width ? Math.atan((4 * curve * u) / width) : 0 };
  });
}

/**
 * Place labels. Obstacles are station markers, village houses, the hero and other symbols.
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
  g.save();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const placed: PlacedLabel[] = [];
  const taken: Box[] = [...obstacles];
  const order = labels.map((l, i) => ({ l, i })).sort((a, b) => (a.l.priority ?? 5) - (b.l.priority ?? 5) || a.i - b.i);
  for (const { l } of order) {
    const baseSize = labelSize(l.style, dpr, small);
    let seed = 0;
    for (let i = 0; i < l.text.length; i++) seed = (seed * 31 + l.text.charCodeAt(i)) >>> 0;
    const dir = seed % 2 === 0 ? 1 : -1;
    const angle = l.style === "region" ? dir * 0.085 : l.style === "cursive" ? dir * 0.065 : 0;
    let best: { x: number; y: number; box: Box; score: number; size: number; curve: number } | null = null;
    const scales = l.style === "region" ? [1, 0.9, 0.8] : [1, 0.88, 0.76];

    for (let si = 0; si < scales.length; si++) {
      const size = baseSize * scales[si]!;
      g.font = labelFont(l.style, size);
      const m = g.measureText(l.text);
      // Cursive swashes can extend beyond the advance width on either side.
      const tw = Math.max(m.width, 2 * Math.max(m.actualBoundingBoxLeft ?? 0, m.actualBoundingBoxRight ?? 0)) + 5 * dpr;
      const curve = l.style === "region" ? -size * 0.16 : 0;
      const asc = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : size * 0.8;
      const desc = Number.isFinite(m.actualBoundingBoxDescent) ? Math.max(0, m.actualBoundingBoxDescent) : size * 0.22;
      const bend = Math.max(Math.abs(curve), script(l.style) && l.text.includes(" ") ? size * 0.09 : 0);
      const top = -asc - bend - 3 * dpr;
      const bottom = bend + desc + 3 * dpr;
      const offset = (top + bottom) / 2;
      const halfW = tw / 2 + 2 * dpr;
      const halfH = (bottom - top) / 2;
      const ex = Math.abs(Math.cos(angle)) * halfW + Math.abs(Math.sin(angle)) * halfH;
      const ey = Math.abs(Math.sin(angle)) * halfW + Math.abs(Math.cos(angle)) * halfH;
      const r = l.r ?? 0;
      type Side = "below" | "above" | "left" | "right" | "center" | "diag";
      const cands: { cx: number; cy: number; side: Side; cost: number }[] = [];
      const preferred = l.prefer ?? (l.style === "region" && r === 0 ? "center" : "below");

      if (preferred === "center") {
        cands.push({ cx: l.x, cy: l.y, side: "center", cost: 0 });
      }
      for (let ring = 0; ring < 5; ring++) {
        const gap = (4 + ring * 12) * dpr;
        const ringCost = ring * 9;
        const add = (cx: number, cy: number, side: Side, cost = 0) => {
          const pref = side === preferred ? -3 : 0;
          cands.push({ cx: l.x + cx, cy: l.y + cy, side, cost: ringCost + cost + pref + 3 });
        };
        add(0, r + gap + ey, "below");
        add(0, -r - gap - ey, "above", 1);
        add(r + gap + ex, 0, "right", 2);
        add(-r - gap - ex, 0, "left", 2);
        for (const sy of [1, -1]) {
          for (const sx of [1, -1]) {
            add(sx * (r * 0.7 + gap + ex * 0.72), sy * (r * 0.7 + gap + ey), "diag", 4);
            add(sx * (r + gap + ex), sy * (r * 0.5 + ey * 0.8), "diag", 5);
          }
        }
      }

      for (const c of cands) {
        const cx = c.cx, cy = c.cy;
        const x = cx + Math.sin(angle) * offset;
        const y = cy - Math.cos(angle) * offset;
        const box: Box = { x0: cx - ex, y0: cy - ey, x1: cx + ex, y1: cy + ey };
        let score = c.cost + si * 18;
        for (const t of taken) {
          if (overlaps(box, t, dpr)) score += 10000 + overlapArea(box, t) / (dpr * dpr) * 4;
        }
        if (!boxInQuad(box, quad, zoomed)) score += 30000;
        if (box.x0 < 2 || box.y0 < 2 || box.x1 > screen.cw - 2 || box.y1 > screen.ch - 2) score += 30000;
        if (!best || score < best.score) best = { x, y, box, score, size, curve };
      }
      if (best && best.score < 100) break;
    }
    const b = best!;
    placed.push({ ...l, lx: b.x, ly: b.y, box: b.box, size: b.size, angle, curve: b.curve });
    taken.push(b.box);
  }

  // Search farther for any label still blocked, rather than covering another name or symbol.
  for (const p of placed) {
    const others = [...obstacles, ...placed.filter((q) => q !== p).map((q) => q.box)];
    if (!others.some((o) => overlaps(p.box, o, dpr))) continue;
    const w = p.box.x1 - p.box.x0, h = p.box.y1 - p.box.y0;
    const cx0 = (p.box.x0 + p.box.x1) / 2, cy0 = (p.box.y0 + p.box.y1) / 2;
    let found = false;
    for (let radius = 8; radius <= 240 && !found; radius += 8) {
      for (let k = 0; k < 32; k++) {
        const a = (k / 32) * Math.PI * 2;
        const cx = p.x + Math.cos(a) * (radius * dpr + w / 2);
        const cy = p.y + Math.sin(a) * (radius * dpr + h / 2);
        const box = { x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
        if (!boxInQuad(box, quad, zoomed) || box.x0 < 2 || box.y0 < 2 || box.x1 > screen.cw - 2 || box.y1 > screen.ch - 2) continue;
        if (others.some((o) => overlaps(box, o, dpr))) continue;
        p.lx += cx - cx0;
        p.ly += cy - cy0;
        p.box = box;
        found = true;
        break;
      }
    }
  }
  g.restore();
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
    const hand = script(p.style);
    const parts = glyphs(g, p.text, hand && p.text.includes(" ") ? (p.curve || (p.angle < 0 ? -1 : 1) * p.size * 0.09) : 0);
    const paint = (mode: "halo" | "ink") => {
      for (const part of parts) {
        g.save();
        g.translate(p.lx, p.ly);
        g.rotate(p.angle);
        g.translate(part.x, part.y);
        g.rotate(part.angle);
        if (mode === "halo") g.strokeText(part.part, 0, 0);
        else {
          const ink = sea?.(p.text) ? INK_SEA : INK;
          if (hand) {
            // Give the fine cursive enough weight to read as pen ink at map size.
            g.strokeStyle = ink;
            g.lineWidth = (p.style === "region" ? 0.65 : 0.45) * dpr;
            g.strokeText(part.part, 0, 0);
          }
          g.fillStyle = ink;
          g.fillText(part.part, 0, 0);
        }
        g.restore();
      }
    };
    const halo: [number, number][] = [
      [5.5, 0.25],
      [3.8, 0.48],
      [2.4, 0.78],
    ];
    for (const [w, a] of halo) {
      g.lineWidth = w * dpr;
      g.strokeStyle = PARCHMENT.replace("0.92", String(a));
      paint("halo");
    }
    paint("ink");
  }
  g.restore();
}

export function boxesOverlap(a: Box, b: Box) {
  return overlaps(a, b);
}

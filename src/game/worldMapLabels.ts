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
  /** Own symbol that the name sits beside. */
  anchor?: Box;
  /** Terrain-specific cost; Infinity means the name cannot go here. */
  terrainCost?: (box: Box) => number;
  alternatives?: { x: number; y: number; cost: number }[];
};

export type Box = { x0: number; y0: number; x1: number; y1: number; weight?: number };

const INK = "rgba(40, 25, 10, 1)";
const INK_SEA = "rgba(40, 34, 24, 0.96)";
const PARCHMENT = "rgba(238, 224, 186, 0.92)";

function script(style: LabelStyle) {
  return style === "cursive" || style === "region";
}

export function labelFont(style: LabelStyle, size: number) {
  const ok = mapFontsReady();
  if (script(style)) {
    const fontSize = Math.round(size * (style === "region" ? 1.65 : 1.5));
    return ok ? String(fontSize) + 'px "' + MAP_CURSIVE + '", cursive' : "italic " + Math.round(size * 1.15) + "px serif";
  }
  return ok ? String(Math.round(size)) + 'px "' + MAP_CAPS + '", serif' : "bold " + Math.round(size * 0.9) + "px serif";
}

export function labelSize(style: LabelStyle, dpr: number, small: boolean) {
  if (style === "region") return (small ? 18 : 25) * dpr;
  if (style === "cursive") return (small ? 14 : 17) * dpr;
  if (style === "town") return (small ? 11.5 : 15.5) * dpr;
  return (small ? 11 : 15) * dpr;
}

function overlaps(a: Box, b: Box, pad = 0) {
  return a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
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
  const m = zoomed ? 0 : 12;
  // When zoomed, a map edge still must not cut through a name if that edge is on screen.
  if (zoomed) {
    const inside = (x: number, y: number) => inQuad(x, y, q);
    return inside(b.x0, b.y0) && inside(b.x1, b.y0) && inside(b.x0, b.y1) && inside(b.x1, b.y1);
  }
  return (
    inQuad(b.x0 - m, b.y0 - m, q) && inQuad(b.x1 + m, b.y0 - m, q) && inQuad(b.x0 - m, b.y1 + m, q) && inQuad(b.x1 + m, b.y1 + m, q)
  );
}

type Part = { part: string; x: number; y: number; angle: number };
export type PlacedLabel = MapLabel & { patch?: boolean; lx: number; ly: number; box: Box; size: number; angle: number; curve: number; parts?: Part[] };

/** Split cursive names into whole words so joined letters stay joined along a gentle curve. */
function glyphs(g: CanvasRenderingContext2D, text: string, curve: number, stacked = false, size = 14): Part[] {
  const words = text.split(" ");
  if (stacked && words.length > 1) {
    const split = Math.ceil(words.length / 2);
    const lines = [words.slice(0, split).join(" "), words.slice(split).join(" ")];
    const lineH = size;
    return lines.map((part, i) => ({ part, x: 0, y: (i - 0.5) * lineH, angle: 0 }));
  }
  const parts = curve ? words : [text];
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

type Grid = { hit: (b: Box) => number };

/** Spatial buckets with exact rectangle checks. */
function makeGrid(boxes: Box[], cw: number, ch: number, dpr: number, countArea = false): Grid {
  const cell = Math.max(24, 32 * dpr);
  const w = Math.max(1, Math.ceil(cw / cell)), h = Math.max(1, Math.ceil(ch / cell));
  const buckets: number[][] = Array.from({ length: w * h }, () => []);
  const clampX = (x: number) => Math.max(0, Math.min(w - 1, Math.floor(x / cell)));
  const clampY = (y: number) => Math.max(0, Math.min(h - 1, Math.floor(y / cell)));
  boxes.forEach((b, i) => {
    if (b.x1 < 0 || b.y1 < 0 || b.x0 > cw || b.y0 > ch) return;
    for (let y = clampY(b.y0); y <= clampY(b.y1); y++)
      for (let x = clampX(b.x0); x <= clampX(b.x1); x++) buckets[y * w + x]!.push(i);
  });
  const seen = new Uint32Array(boxes.length);
  let stamp = 0;
  return {
    hit(b: Box) {
      stamp++;
      let area = 0;
      for (let y = clampY(b.y0); y <= clampY(b.y1); y++) {
        for (let x = clampX(b.x0); x <= clampX(b.x1); x++) {
          const ids = buckets[y * w + x]!;
          for (let j = 0; j < ids.length; j++) {
            const i = ids[j]!;
            if (seen[i] === stamp) continue;
            seen[i] = stamp;
            const o = boxes[i]!;
            if (overlaps(b, o)) {
              if (!countArea) return 1;
              area += (Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0)) * (Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0)) * (o.weight ?? 1);
            }
          }
        }
      }
      return area / (dpr * dpr * 30);
    },
  };
}

function distanceToBox(x: number, y: number, b: Box) {
  return Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
}

type Candidate = PlacedLabel & { score: number };

/**
 * Place labels beside their own markers. Trees may be cleared locally when clearable is set;
 * every other marker and symbol is a hard obstacle.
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
  trees: Box[] = [],
): PlacedLabel[] {
  g.save();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const hard = makeGrid(obstacles, screen.cw, screen.ch, dpr);
  const woods = makeGrid(trees, screen.cw, screen.ch, dpr, true);
  const anchored = labels.filter((l) => (l.r ?? 0) > 0 || l.anchor);
  const cache = new Map<MapLabel, Candidate[]>();

  const candidates = (l: MapLabel): Candidate[] => {
    const cached = cache.get(l);
    if (cached) return cached;
    const out: Candidate[] = [];
    // On wide maps, keep lettering large enough when the whole picture is viewed smaller.
    const wide = small ? 1 : Math.max(1, Math.min(1.06, screen.cw / dpr / 1530));
    const baseSize = labelSize(l.style, dpr, small) * (l.style === "region" ? 1 : wide);
    let seed = 0;
    for (let i = 0; i < l.text.length; i++) seed = (seed * 31 + l.text.charCodeAt(i)) >>> 0;
    const dir = seed % 2 === 0 ? 1 : -1;
    const originalAngle = l.style === "region" ? dir * 0.085 : l.style === "cursive" ? dir * 0.065 : 0;
    const regional = !(l.r ?? 0) && !l.anchor;
    const scales = l.text === "The Middle Sound" ? [1, 0.94, 0.88, 0.8, 0.72] : l.terrainCost ? [1, 0.94, 0.88, 0.8] : [1, 0.94, 0.88];
    const r = l.r ?? 0;
    const a: Box = l.anchor ?? { x0: l.x - r, x1: l.x + r, y0: l.y - r, y1: l.y + r };

    for (let si = 0; si < scales.length; si++) {
      const size = baseSize * scales[si]! * (l.text === "The Middle Sound" ? 1.12 : 1);
      g.font = labelFont(l.style, size);
      const compact = ["The Middle Sound", "Silverleaf Woods"].includes(l.text);
        const stacks: (boolean | "words")[] = l.text.includes(" ") ? (l.text === "The Middle Sound" && l.terrainCost ? [true, false, "words"] : compact ? [true, false] : [false, true]) : [false];
      for (const stacked of stacks) {
        // Flat lettering is a compact alternative when the original slope does not fit.
        const angles = l.text === "The Middle Sound" && l.terrainCost
              ? (stacked === true ? [0, -0.28, 0.28] : [0])
              : originalAngle ? (stacked ? [0] : [originalAngle, 0]) : [0];
        for (const angle of angles) {
          const curve = stacked ? 0 : l.style === "region" ? -size * 0.16 : script(l.style) && l.text.includes(" ") ? dir * size * 0.09 : 0;
          const lineHeight = size * (script(l.style) ? 1.35 : 1.2);
          const parts: Part[] = stacked === "words"
            ? l.text.split(" ").map((part, i) => ({ part, x: 0, y: (i - 1) * size * 1.2, angle: 0 }))
            : glyphs(g, l.text, curve, stacked === true, l.text === "The Middle Sound" && l.terrainCost ? size * 1.12 : lineHeight);
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (const p of parts) {
            const m = g.measureText(p.part);
            const half = m.width / 2;
            const left = -(Number.isFinite(m.actualBoundingBoxLeft) ? Math.max(half, m.actualBoundingBoxLeft) : half);
            const right = Number.isFinite(m.actualBoundingBoxRight) ? Math.max(half, m.actualBoundingBoxRight) : half;
            const asc = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : size;
            const desc = Number.isFinite(m.actualBoundingBoxDescent) ? Math.max(0, m.actualBoundingBoxDescent) : size * 0.25;
            for (const [u, v] of [[left, -asc], [right, -asc], [left, desc], [right, desc]] as const) {
              const px = p.x + Math.cos(p.angle) * u - Math.sin(p.angle) * v;
              const py = p.y + Math.sin(p.angle) * u + Math.cos(p.angle) * v;
              const rx = Math.cos(angle) * px - Math.sin(angle) * py;
              const ry = Math.sin(angle) * px + Math.cos(angle) * py;
              x0 = Math.min(x0, rx); x1 = Math.max(x1, rx);
              y0 = Math.min(y0, ry); y1 = Math.max(y1, ry);
            }
          }
          const pad = 2 * dpr;
          const ex = (x1 - x0) / 2 + pad, ey = (y1 - y0) / 2 + pad;
          const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
          const preferred = l.prefer ?? (regional ? "center" : "below");
          const shapeCost = si * 14 + (stacked === "words" ? 4 : 0) + (l.text === "Silverleaf Woods" && !stacked ? 12 : 0) + (!stacked && l.text === "The Middle Sound" ? 2 : 0) + (stacked && !compact ? 5 : 0) + (angle !== originalAngle && !stacked ? 3 : 0) + (l.text === "The Middle Sound" && angle ? 4 : 0);
          const add = (cx: number, cy: number, side: string, cost: number) => {
            const box = { x0: cx - ex, y0: cy - ey, x1: cx + ex, y1: cy + ey };
            if (box.x0 < 2 || box.y0 < 2 || box.x1 > screen.cw - 2 || box.y1 > screen.ch - 2) return;
            if (!boxInQuad(box, quad, zoomed) || hard.hit(box)) return;
            let score = shapeCost + cost + (side === preferred ? 0 : 3);
            if (l.prefer && side === preferred && ["Sunny Dunes", "New Town", "Ringhold Gate", "Hush Wood"].includes(l.text)) score -= 14;
            if (l.terrainCost) {
              const terrain = l.terrainCost(box);
              if (!Number.isFinite(terrain)) return;
              score += terrain;
            }
            if ((l.text === "Frost Lookout" || l.text === "Ember Peak") && side === preferred) score -= 12;
            const treeHits = woods.hit(box);
            score += Math.min(treeHits * 0.65, 18);
            if (!regional) {
              const own = distanceToBox(l.x, l.y, box);
              const ownAnchor = Math.hypot(
                Math.max(a.x0 - box.x1, box.x0 - a.x1, 0),
                Math.max(a.y0 - box.y1, box.y0 - a.y1, 0),
              );
              // Reject positions that are far from the named place.
              if (ownAnchor > 25 * dpr || own > (l.anchor ? 58 : 58) * dpr) return;
              // Favour the nearest available spot; terrain can be softened by a paper patch.
              score += Math.max(0, ownAnchor / dpr - 3) * 0.8;
              for (const o of anchored) {
                if (o === l) continue;
                const other = distanceToBox(o.x, o.y, box);
                if (other + 2 * dpr < own) score += 12 + Math.min(30, (own - other) / dpr);
                // Keep the centre of the writing closer to its own place.
                const dcOwn = Math.hypot(cx - l.x, (cy - l.y) * 1.15);
                const dcOther = Math.hypot(cx - o.x, (cy - o.y) * 1.15);
                if (dcOther < dcOwn) score += 8;
              }
            }
            out.push({ ...l, lx: cx - mx, ly: cy - my, box, size, angle, curve, parts, score });
          };

          if (regional) {
            add(l.x, l.y, "center", 0);
            const sound = l.text === "The Middle Sound";
            if (sound && l.alternatives) {
              for (const p of l.alternatives) {
                const step = Math.max(8 * dpr, 1);
                for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
                  add(p.x + dx * step, p.y + dy * step, "center", p.cost + Math.hypot(dx, dy) * 1.5);
                }
              }
              continue;
            }
            for (let ring = 1; ring <= (sound ? (l.terrainCost ? 12 : 2) : 7); ring++) {
              const radius = ring * (sound ? 10 : 14) * dpr;
              for (let k = 0; k < 16; k++) {
                const t = k / 16 * Math.PI * 2;
                add(l.x + Math.cos(t) * radius * 1.4, l.y + Math.sin(t) * radius, "center", ring * 2.5);
              }
            }
            continue;
          }

          const midX = (a.x0 + a.x1) / 2, midY = (a.y0 + a.y1) / 2;
          const aw = (a.x1 - a.x0) / 2, ah = (a.y1 - a.y0) / 2;
          for (const gap0 of [2.5, 8, 15]) {
            const gap = gap0 * dpr;
            const gc = (gap0 - 2.5) * 0.85;
            for (const shift of [0, -0.3, 0.3, -0.6, 0.6, -0.85, 0.85]) {
              const off = shift * ex;
              const sc = Math.abs(shift) * 7;
              add(midX + off, a.y1 + gap + ey, "below", gc + sc);
              add(midX + off, a.y0 - gap - ey, "above", gc + sc + 0.7);
            }
            for (const shift of [0, -0.55, 0.55, -1, 1]) {
              const off = shift * Math.max(ey, ah) * 0.8;
              const sc = Math.abs(shift) * 4;
              add(a.x1 + gap + ex, midY + off, "right", gc + sc + 1.5);
              add(a.x0 - gap - ex, midY + off, "left", gc + sc + 1.5);
            }
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
              add(midX + sx * (aw + gap + ex * 0.55), midY + sy * (ah + gap + ey * 0.65), "diag", gc + 6);
            }
            if (l.anchor) {
              add(l.x, l.y + r + gap + ey, "below", gc);
              add(l.x, l.y - r - gap - ey, "above", gc);
            }
          }
        }
      }
    }
    out.sort((p, q) => p.score - q.score);
    // Always prefer clear ground over clearing trees, when a nearby clear spot exists.
    cache.set(l, out);
    return out;
  };

  type Entry = { l: MapLabel; p: Candidate | null };
  const order = labels.map((l, i) => ({ l, i })).sort((a, b) => (a.l.priority ?? 5) - (b.l.priority ?? 5) || a.i - b.i).map((v) => v.l);

  const solve = (list: MapLabel[]): Entry[] => {
    const entries: Entry[] = list.map((l) => ({ l, p: null }));
    const free = (c: Candidate, ignore?: Entry, ignore2?: Entry) => {
      for (const e of entries) {
        if (!e.p || e === ignore || e === ignore2) continue;
        if (overlaps(c.box, e.p.box, dpr)) return false;
      }
      return true;
    };
    // Choose a clear candidate unless clearing trees gives a much better nearby position.
    const choose = (e: Entry, ignore?: Entry) => {
      let best: Candidate | null = null;
      for (const c of candidates(e.l)) {
        if (!free(c, e, ignore)) continue;
        if (!best) best = c;
        break;
      }
      return best;
    };
    for (const e of entries) e.p = choose(e);

    // A blocked name may move one earlier name to another nearby spot.
    for (const e of entries) {
      if (e.p) continue;
      let best: { c: Candidate; other: Entry; replacement: Candidate; cost: number } | null = null;
      for (const c of candidates(e.l)) {
        const conflicts = entries.filter((o) => o !== e && o.p && overlaps(c.box, o.p.box, dpr));
        if (conflicts.length !== 1) continue;
        const other = conflicts[0]!;
        for (const replacement of candidates(other.l)) {
          if (overlaps(replacement.box, c.box, dpr)) continue;
          if (!free(replacement, e, other)) continue;
          const cost = c.score + replacement.score - other.p!.score;
          if (!best || cost < best.cost) best = { c, other, replacement, cost };
          break;
        }
        if (best && best.cost < 35) break;
      }
      if (best) {
        e.p = best.c;
        best.other.p = best.replacement;
      }
    }
    return entries;
  };

  let result = solve(order);
  const gate = order.find((l) => l.text === "Ringhold Gate");
  const oak = order.find((l) => l.text === "Oakstead");
  if (!zoomed && gate && oak) {
    const crowd = result.filter((e) => e.l !== gate && Math.hypot(e.l.x - oak.x, e.l.y - oak.y) < 180 * dpr);
    const gateEntry = result.find((e) => e.l === gate);
    if (!gateEntry?.p || crowd.some((e) => !e.p)) {
      result = solve(order.filter((l) => l !== gate));
    }
  }
  g.restore();
  return result.flatMap((e) => e.p ? [e.p] : []);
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
    const parts = p.parts ?? glyphs(g, p.text, hand && p.text.includes(" ") ? (p.curve || (p.angle < 0 ? -1 : 1) * p.size * 0.09) : 0);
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
          if (!hand) {
            g.strokeStyle = ink;
            g.lineWidth = 0.42 * dpr;
            g.strokeText(part.part, 0, 0);
          }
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
    if (p.patch) {
      const cx = (p.box.x0 + p.box.x1) / 2, cy = (p.box.y0 + p.box.y1) / 2;
      const rx = (p.box.x1 - p.box.x0) * 0.57 + 5 * dpr;
      const ry = (p.box.y1 - p.box.y0) * 0.62 + 5 * dpr;
      g.save();
      g.translate(cx, cy);
      g.scale(rx, ry);
      const wash = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      wash.addColorStop(0, "rgba(244, 229, 190, 0.88)");
      wash.addColorStop(0.58, "rgba(244, 229, 190, 0.80)");
      wash.addColorStop(0.82, "rgba(240, 223, 181, 0.43)");
      wash.addColorStop(1, "rgba(240, 223, 181, 0)");
      g.fillStyle = wash;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    const halo: [number, number][] = [
      [4.2, 0.25],
      [3.0, 0.48],
      [2.0, 0.78],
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

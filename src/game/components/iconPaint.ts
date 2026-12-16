/**
 * NUM-76 BACKPACK_ICONS (Kal, Dec 16: "Make the pictures in the backpack look better").
 * Small painter's helpers for the original illustrated Backpack / Quick-Select icons (itemIcons76.ts).
 * Pure strings, no DOM: every icon is plain SVG markup on a 96x96 viewBox, so it stays crisp at any size
 * and light on the iPad. Gradients get per-icon ids (see withIconPrefix) so icons never share a paint server.
 */

export const INK = "#1b130c";
export const GOLD = "#e0b23c";
export const GOLD_HI = "#ffe9a0";
export const GOLD_DK = "#8a6414";
export const WOOD = "#8a5a30";
export const WOOD_HI = "#c8955a";
export const WOOD_DK = "#4e3018";
export const STEEL = "#b8c4d0";
export const STEEL_HI = "#f2f7fb";
export const STEEL_DK = "#5e6a78";

export const n = (v: number) => (Math.round(v * 10) / 10).toString();

/** Dark cartoon outline around a shape (drawn under the fill when used as a group outline). */
export const ol = (w = 2.4, c = INK) => ` stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

export const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
export const poly = (pts: string, fill: string, extra = "") => `<polygon points="${pts}" fill="${fill}"${extra}/>`;
export const circle = (cx: number, cy: number, r: number, fill: string, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${extra}/>`;
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = "") =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${extra}/>`;
export const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0, extra = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${rx ? ` rx="${n(rx)}"` : ""} fill="${fill}"${extra}/>`;
export const line = (d: string, stroke: string, w: number, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

/** A stroked line with a dark outline behind it. */
export const oline = (d: string, stroke: string, w: number, ow = 2.2) =>
  line(d, INK, w + ow * 2) + line(d, stroke, w);

/** Group with a transform. */
export const g = (transform: string, inner: string, extra = "") => `<g transform="${transform}"${extra}>${inner}</g>`;
/** Rotate around (cx, cy). */
export const rot = (deg: number, cx: number, cy: number, inner: string) => g(`rotate(${n(deg)} ${n(cx)} ${n(cy)})`, inner);

/** Soft glossy highlight blob. */
export const gloss = (cx: number, cy: number, rx: number, ry: number, deg = -30, o = 0.75, c = "#ffffff") =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${c}" opacity="${o}" transform="rotate(${n(deg)} ${n(cx)} ${n(cy)})"/>`;

/** Four-point sparkle. */
export const sparkle = (cx: number, cy: number, r: number, c = "#fffbe8", o = 1) =>
  `<path d="M${n(cx)} ${n(cy - r)} Q${n(cx + r * 0.18)} ${n(cy - r * 0.18)} ${n(cx + r)} ${n(cy)} Q${n(cx + r * 0.18)} ${n(cy + r * 0.18)} ${n(cx)} ${n(cy + r)} Q${n(cx - r * 0.18)} ${n(cy + r * 0.18)} ${n(cx - r)} ${n(cy)} Q${n(cx - r * 0.18)} ${n(cy - r * 0.18)} ${n(cx)} ${n(cy - r)} Z" fill="${c}"${o < 1 ? ` opacity="${o}"` : ""}/>`;

/** Soft ground shadow under an item. */
export const shadow = (cx = 48, cy = 84, rx = 26, ry = 5) => ellipse(cx, cy, rx, ry, "#000000", ` opacity="0.28"`);

let gradSeq = 0;
/** Linear gradient def; returns [defs, fill-ref]. Coordinates are objectBoundingBox fractions. */
export function lin(stops: [number, string, number?][], dir: "v" | "h" | "d" = "v"): [string, string] {
  const id = `L${gradSeq++}`;
  const xy = dir === "v" ? `x1="0" y1="0" x2="0" y2="1"` : dir === "h" ? `x1="0" y1="0" x2="1" y2="0"` : `x1="0" y1="0" x2="1" y2="1"`;
  const s = stops.map(([o, c, a]) => `<stop offset="${o}"${a != null ? ` stop-opacity="${a}"` : ""} stop-color="${c}"/>`).join("");
  return [`<linearGradient id="${id}" ${xy}>${s}</linearGradient>`, `url(#${id})`];
}
/** Radial gradient def (cx, cy, r in fractions). */
export function rad(stops: [number, string, number?][], cx = 0.38, cy = 0.32, r = 0.7): [string, string] {
  const id = `R${gradSeq++}`;
  const s = stops.map(([o, c, a]) => `<stop offset="${o}"${a != null ? ` stop-opacity="${a}"` : ""} stop-color="${c}"/>`).join("");
  return [`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${s}</radialGradient>`, `url(#${id})`];
}

/**
 * Prefix every gradient id (and its url(#..) uses) in an icon's markup, so two icons on one page never share an id
 * and a later icon cannot repaint an earlier one.
 */
export function withIconPrefix(id: string, markup: string): string {
  const p = "i76_" + id.replace(/[^a-zA-Z0-9_]/g, "_") + "_";
  return markup.replace(/id="([LR]\d+)"/g, `id="${p}$1"`).replace(/url\(#([LR]\d+)\)/g, `url(#${p}$1)`);
}

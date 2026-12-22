/**
 * NUM-76 BACKPACK_ICONS (Kal, Dec 16: "Make the pictures in the backpack look better").
 * Original, illustrated item pictures for the Backpack and the D-pad Quick-Select: shaded bodies (soft gradients),
 * glossy highlights, dark cartoon outlines and distinct silhouettes. Gear weapons (enemy weapons, legendaries, bows)
 * each get their own picture instead of sharing the plain sword / axe / bow. No Zelda / BotW symbols.
 * Plain SVG strings on a 96x96 viewBox (crisp at any size, no textures, iPad-safe).
 */
import { ALL_GEAR, type Gear } from "../heroGear";
import { HERO_OUTFITS } from "../heroOutfits";
import { MIX_DEFS } from "../mixes";
import {
  GOLD, GOLD_DK, GOLD_HI, INK, STEEL, STEEL_DK, STEEL_HI, WOOD, WOOD_DK, WOOD_HI,
  circle, ellipse, g, gloss, lin, line, ol, path, poly, rad, rect, rot, shadow, sparkle, withIconPrefix,
} from "./iconPaint";

export type IconArt = { bg: string; draw: string };

const BG = "#2a2218";
const S = ol(2.4);

type BladeOpts = {
  len?: number; w?: number; dark: string; mid: string; light: string;
  tip?: "point" | "round" | "slant"; curve?: number; guard?: string; guardW?: number; grip?: string; pommel?: string;
  full?: string; serrated?: boolean;
};

/** Straight (or curved) sword blade from y=62 up, with guard, grip and pommel. */
function swordShape(o: BladeOpts): string {
  const len = o.len ?? 52, w = o.w ?? 6, top = 62 - len, c = o.curve ?? 0;
  let blade: string;
  if (o.tip === "round") blade = `M${48 - w} 62 L${48 - w + c} ${top + w} Q${48 + c} ${top - w * 0.6} ${48 + w + c} ${top + w} L${48 + w} 62 Z`;
  else if (o.tip === "slant") blade = `M${48 - w} 62 L${48 - w + c} ${top + 6} L${48 + w + c} ${top} L${48 + w} 62 Z`;
  else blade = `M${48 - w} 62 L${48 - w + c * 0.6} ${top + 12} L${48 + c} ${top} L${48 + w + c * 0.6} ${top + 12} L${48 + w} 62 Z`;
  const [bg, bfill] = lin([[0, o.light], [0.45, o.mid], [1, o.dark]], "h");
  let out = `<defs>${bg}</defs>`;
  out += path(blade, bfill, S);
  out += path(`M${48 - w + 1.4} 60 L${48 - w + 1.4 + c * 0.6} ${top + 13} L${48 + c - w * 0.25} ${top + 5} L${48 - w * 0.2} 60 Z`, o.light, ` opacity="0.9"`);
  out += path(`M${48 + w - 1.6} 60 L${48 + w - 1.6 + c * 0.6} ${top + 13} L${48 + c + w * 0.35} ${top + 7} L${48 + w * 0.45} 60 Z`, o.dark, ` opacity="0.55"`);
  if (o.full) out += `<path d="M48 59 L${48 + c * 0.5} ${top + 14}" fill="none" stroke="${o.full}" stroke-width="1.4" opacity="0.8"/>`;
  if (o.serrated) for (let y = top + 16; y < 58; y += 6) out += poly(`${48 + w},${y} ${48 + w + 3.5},${y + 3} ${48 + w},${y + 5}`, o.mid, ol(1.2));
  const gw = o.guardW ?? 15;
  if (o.guard !== "none") {
    const gc = o.guard ?? GOLD;
    const [gg, gf] = lin([[0, GOLD_HI], [0.5, gc], [1, GOLD_DK]]);
    out += `<defs>${gg}</defs>` + path(`M${48 - gw} 61 Q48 64 ${48 + gw} 61 L${48 + gw - 1} 67 Q48 69 ${48 - gw + 1} 67 Z`, gf, S);
  }
  const grip = o.grip ?? "#6a3f22";
  out += rect(44.5, 67, 7, 17, grip, 2, S);
  for (const y of [71, 76, 81]) out += `<path d="M45 ${y} L51.5 ${y + 2}" stroke="#2e1a0c" stroke-width="1.3"/>`;
  out += circle(48, 87, 4.2, o.pommel ?? GOLD, S);
  out += gloss(46.6, 85.6, 1.6, 1.1, -30, 0.7);
  return out;
}

const tilt = (inner: string, deg = 32, s = 1) => g(`translate(48 50) rotate(${deg}) scale(${s}) translate(-48 -50)`, inner);

const ICONS: Record<string, IconArt> = {};
const add = (id: string, draw: string, bg = BG) => {
  ICONS[id] = { bg, draw: withIconPrefix(id, draw) };
};

add("sword", shadow() + tilt(swordShape({ dark: "#6d7a88", mid: STEEL, light: STEEL_HI, full: "#7f8c9a" })));
add("fire", shadow() + tilt(swordShape({ dark: "#8a2410", mid: "#e0561e", light: "#ffc070", guard: "#d8a030", full: "#ffdca0" }) +
  path("M40 56 Q36 44 42 38 Q41 46 45 42 Q44 30 50 24 Q50 34 54 30 Q58 40 54 52 Q52 58 46 58 Z", "#ff7a1e", ` opacity="0.92"`) +
  path("M44 56 Q42 48 46 44 Q46 50 49 46 Q51 40 52 46 Q53 52 49 57 Z", "#ffe27a")), "#2a1610");
add("ice", shadow() + tilt(swordShape({ dark: "#2f6f9e", mid: "#7cc4ea", light: "#eaf8ff", guard: "#b8d8ea", grip: "#2a4a6a", full: "#ffffff" }) +
  poly("38,40 44,36 42,44", "#d8f4ff", ol(1)) + poly("58,46 64,44 60,52", "#c4ecff", ol(1)) + poly("37,52 43,50 40,57", "#bfe8ff", ol(1))), "#141c26");
add("shiny", shadow(48, 84, 24, 5) + tilt(swordShape({ dark: "#5aa8dc", mid: "#bfe8ff", light: "#ffffff", guard: "#f0d060", grip: "#2a3a5a", pommel: "#bfe8ff" })) +
  sparkle(70, 20, 6) + sparkle(26, 40, 4) + sparkle(66, 58, 3.5), "#18202c");
add("nightfall", shadow() + tilt(swordShape({ len: 56, w: 9, dark: "#1e1a2a", mid: "#4a4260", light: "#a890e0", guard: "#5a4a72", grip: "#141218", pommel: "#8a5ad8", full: "#8a5ad8", guardW: 20 }), 32, 0.96) +
  sparkle(24, 22, 3.5, "#c8a8ff", 0.9), "#1a1622");
add("knife", (() => {
  const k = (dx: number, deg: number) => g(`translate(${48 + dx} 50) rotate(${deg}) translate(-48 -50)`, swordShape({ len: 40, w: 4.5, dark: "#6d7a88", mid: STEEL, light: STEEL_HI, guard: GOLD, guardW: 8 }));
  return shadow(48, 86, 28, 4) + k(-16, -22) + k(16, 22) + k(0, 0);
})());
add("axe", (() => {
  const [hg, hf] = lin([[0, WOOD_HI], [0.5, WOOD], [1, WOOD_DK]], "h");
  const [bg, bf] = lin([[0, STEEL_HI], [0.5, STEEL], [1, STEEL_DK]], "d");
  return shadow() + `<defs>${hg}${bg}</defs>` + rot(-28, 48, 50,
    rect(44, 12, 8, 76, hf, 3, S) + `<path d="M46 30 L46 80" stroke="${WOOD_HI}" stroke-width="1.6" opacity="0.7"/>` +
    path("M50 16 Q74 10 84 18 Q80 34 84 48 Q72 54 50 46 Z", bf, S) +
    `<path d="M79 19 Q82 33 79 47" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.8"/>` +
    rect(41, 80, 14, 6, GOLD, 2, S));
})());
export const ITEM_ICONS_76 = ICONS;
export const gearIconId = (id: string) => "gear-" + id;
export const GEAR_ICON_IDS = ALL_GEAR.map((x) => gearIconId(x.id));
type _G = Gear;

// ================================================================ gear weapons

type Pal = { dark: string; mid: string; light: string };
const P_STEEL: Pal = { dark: "#5e6a78", mid: "#b8c4d0", light: "#f2f7fb" };
const P_IRON: Pal = { dark: "#3a3e46", mid: "#6e7682", light: "#b4bcc6" };
const P_RUST: Pal = { dark: "#5e3418", mid: "#9a5a2c", light: "#c98a52" };
const P_BONE: Pal = { dark: "#a89878", mid: "#e6dcc0", light: "#fffaf0" };
const P_WOODP: Pal = { dark: WOOD_DK, mid: WOOD, light: WOOD_HI };
const P_LEAF: Pal = { dark: "#2f6a22", mid: "#62a83a", light: "#b4e07a" };
const P_EMBER: Pal = { dark: "#6a1e0c", mid: "#c8481a", light: "#ff9a4a" };
const P_SAND: Pal = { dark: "#8a6428", mid: "#d8b060", light: "#f8e2a0" };
const P_ICE: Pal = { dark: "#2f6f9e", mid: "#8ccdf0", light: "#eaf8ff" };
const P_GOLD: Pal = { dark: GOLD_DK, mid: GOLD, light: GOLD_HI };

const stk = (d: string, c: string, w: number, extra = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

/** Handle from y0 (top) to y1 (bottom). */
function handle(y0: number, y1: number, w = 7, c = WOOD, wrap?: string): string {
  let s = rect(48 - w / 2, y0, w, y1 - y0, c, 2, S);
  s += stk(`M${48 - w / 2 + 1.6} ${y0 + 3} L${48 - w / 2 + 1.6} ${y1 - 3}`, "#ffffff", 1.3, ` opacity="0.28"`);
  if (wrap) for (let y = y1 - 16; y < y1 - 3; y += 4) s += stk(`M${48 - w / 2} ${y} L${48 + w / 2} ${y + 2}`, wrap, 1.4);
  return s;
}

function grad(p: Pal, dir: "v" | "h" | "d" = "d"): [string, string] {
  return lin([[0, p.light], [0.5, p.mid], [1, p.dark]], dir);
}

function club(o: { p: Pal; bark?: string; knobs?: string; icy?: boolean; bone?: boolean; leaves?: boolean }): string {
  const [gd, f] = grad(o.p);
  let s = `<defs>${gd}</defs>`;
  s += handle(56, 90, 6.5, o.bone ? "#c8b890" : WOOD, "#3a2414");
  s += path("M40 58 Q36 40 40 24 Q42 12 48 10 Q54 12 56 24 Q60 40 56 58 Q52 62 48 62 Q44 62 40 58 Z", f, S);
  s += gloss(44, 26, 2.6, 7, 8, 0.45);
  if (o.bark) for (const [x, y] of [[46, 22], [50, 34], [45, 44], [51, 50]] as const) s += stk(`M${x} ${y} q2 3 0 6`, o.bark, 1.3, ` opacity="0.8"`);
  if (o.knobs) for (const [x, y] of [[39, 30], [57, 26], [38, 46], [58, 42], [48, 9]] as const) s += circle(x, y, 3.2, o.knobs, ol(1.4));
  if (o.icy) {
    s += path("M40 30 Q44 26 48 30 Q52 25 56 30 L56 40 Q52 36 48 40 Q44 36 40 40 Z", "#dff6ff", ` opacity="0.85"`);
    s += poly("42,14 45,4 48,14", "#eaf8ff", ol(1.2)) + poly("49,13 52,2 55,13", "#d8f4ff", ol(1.2));
  }
  if (o.bone) {
    s += ellipse(43, 12, 6, 4.5, o.p.mid, S) + ellipse(53, 12, 6, 4.5, o.p.mid, S);
    s += path("M40 52 L34 44 L42 48 Z", "#fffaf0", ol(1.4)) + path("M56 52 L62 44 L54 48 Z", "#fffaf0", ol(1.4));
  }
  if (o.leaves) {
    s += path("M48 12 Q40 2 30 6 Q36 14 48 12 Z", "#6fbf45", ol(1.4)) + path("M48 12 Q56 0 66 4 Q60 14 48 12 Z", "#8fd45a", ol(1.4));
    s += path("M41 40 Q34 36 32 30 Q40 32 43 38 Z", "#6fbf45", ol(1.2));
    s += circle(52, 46, 2.2, "#e8486a", ol(1));
  }
  return s;
}

function hammer(o: { p: Pal; hw?: number; hh?: number; band?: string; flame?: boolean; roots?: boolean; scrap?: boolean; icy?: boolean; glow?: string }): string {
  const hw = o.hw ?? 40, hh = o.hh ?? 24, top = 10;
  const [gd, f] = grad(o.p, "v");
  let s = `<defs>${gd}</defs>`;
  if (o.glow) s += ellipse(48, top + hh / 2, hw * 0.8, hh * 1.1, o.glow, ` opacity="0.28"`);
  s += handle(top + hh - 4, 90, 7, WOOD, "#3a2414");
  s += rect(48 - hw / 2, top, hw, hh, f, 5, S);
  s += rect(48 - hw / 2 + 3, top + 3, hw - 6, 4, o.p.light, 2, ` opacity="0.7"`);
  s += rect(48 - hw / 2 + 2, top + hh - 6, hw - 4, 4, o.p.dark, 2, ` opacity="0.55"`);
  if (o.band) s += rect(44, top - 1, 8, hh + 2, o.band, 1.5, ol(1.6));
  if (o.scrap) {
    s += circle(36, top + 12, 2, "#c9b070", ol(1)) + circle(60, top + 12, 2, "#c9b070", ol(1));
    s += stk(`M32 ${top + 18} l6 -3 l4 3`, "#5e3418", 1.4);
  }
  if (o.roots) {
    s += stk(`M30 ${top + 6} Q40 ${top + 14} 34 ${top + hh - 2}`, "#5a3a1e", 2.4) + stk(`M66 ${top + 4} Q56 ${top + 12} 62 ${top + hh}`, "#5a3a1e", 2.4);
    s += stk(`M42 ${top + hh} q-2 6 -6 8`, "#6a4a28", 2) + stk(`M54 ${top + hh} q3 6 6 9`, "#6a4a28", 2);
    s += path("M62 8 Q70 0 76 4 Q70 10 62 8 Z", "#6fbf45", ol(1.2));
  }
  if (o.flame) {
    s += path(`M${48 - hw / 2 + 2} ${top + 2} Q${48 - hw / 2 - 2} ${top - 8} ${48 - hw / 4} ${top - 6} Q${48 - hw / 4} ${top - 14} ${48} ${top - 16} Q${48 + 2} ${top - 8} ${48 + hw / 4} ${top - 10} Q${48 + hw / 2 + 2} ${top - 6} ${48 + hw / 2 - 2} ${top + 2} Z`, "#ff7a1e", ol(1.4));
    s += path(`M42 ${top + 1} Q44 ${top - 8} 48 ${top - 10} Q52 ${top - 6} 54 ${top + 1} Z`, "#ffe27a");
  }
  if (o.icy) {
    s += poly(`${48 - hw / 2 + 4},${top} ${48 - hw / 2 + 8},${top - 9} ${48 - hw / 2 + 12},${top}`, "#eaf8ff", ol(1.2));
    s += poly(`${48 + hw / 2 - 14},${top} ${48 + hw / 2 - 9},${top - 11} ${48 + hw / 2 - 5},${top}`, "#d8f4ff", ol(1.2));
    s += stk(`M${48 - hw / 2 + 6} ${top + 14} l6 -4 l3 5 l6 -3`, "#eaf8ff", 1.4, ` opacity="0.9"`);
  }
  return s;
}

function maulRam(): string {
  const [gd, f] = grad(P_IRON, "v");
  let s = `<defs>${gd}</defs>` + handle(40, 90, 7, WOOD, "#3a2414");
  s += rect(24, 12, 48, 30, f, 8, S);
  s += rect(28, 15, 40, 4, P_IRON.light, 2, ` opacity="0.6"`);
  for (const x of [32, 48, 64]) s += poly(`${x - 4},13 ${x},3 ${x + 4},13`, "#c8d0d8", ol(1.4)) + poly(`${x - 4},41 ${x},51 ${x + 4},41`, "#a8b0ba", ol(1.4));
  s += poly("25,22 16,27 25,32", "#c8d0d8", ol(1.4)) + poly("71,22 80,27 71,32", "#c8d0d8", ol(1.4));
  s += rect(24, 24, 48, 5, "#8a5a2c", 0, ` opacity="0.55"`);
  return s;
}

function axeHead(o: { p: Pal; double?: boolean; gear?: boolean; charred?: boolean; handleC?: string }): string {
  const [gd, f] = grad(o.p);
  let s = `<defs>${gd}</defs>` + handle(12, 90, 7, o.handleC ?? WOOD, "#3a2414");
  s += path("M51 16 Q72 10 84 18 Q79 33 84 48 Q70 54 51 46 Z", f, S);
  s += stk("M79 19 Q82 33 79 47", "#ffffff", 2.6, ` opacity="0.75"`);
  if (o.double) {
    s += path("M45 16 Q24 10 12 18 Q17 33 12 48 Q26 54 45 46 Z", f, S);
    s += stk("M17 19 Q14 33 17 47", "#ffffff", 2.6, ` opacity="0.75"`);
  }
  if (o.gear) {
    let teeth = "";
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      teeth += rect(48 + Math.cos(a) * 9 - 2.5, 32 + Math.sin(a) * 9 - 2.5, 5, 5, "#8a6a30", 1, ` transform="rotate(${(i * 45).toFixed(0)} ${(48 + Math.cos(a) * 9).toFixed(1)} ${(32 + Math.sin(a) * 9).toFixed(1)})"`);
    }
    s += teeth + circle(48, 32, 8.5, "#b8903c", ol(1.6)) + circle(48, 32, 3.2, "#3a2a14", ol(1.2));
    s += gloss(45.5, 29.5, 2, 1.4, -30, 0.6);
  }
  if (o.charred) {
    s += path("M51 40 Q66 50 84 44 Q70 54 51 46 Z", "#1a1410", ` opacity="0.8"`);
    s += stk("M60 22 l4 8 l-3 6", "#ff7a2a", 1.6) + circle(70, 36, 1.6, "#ff9a3a");
  }
  return s;
}

function spear(o: { p: Pal; head?: "leaf" | "barb" | "bone" | "pike"; shaft?: string; thorns?: boolean; flame?: boolean; icy?: boolean; banner?: string; pennant?: string }): string {
  const [gd, f] = grad(o.p);
  const shaft = o.shaft ?? WOOD;
  let s = `<defs>${gd}</defs>`;
  s += rect(45.5, 30, 5, 62, shaft, 2, S);
  s += stk("M47 36 L47 88", "#ffffff", 1.1, ` opacity="0.25"`);
  const h = o.head ?? "leaf";
  if (h === "leaf") s += path("M48 4 Q60 18 55 34 L41 34 Q36 18 48 4 Z", f, S);
  if (h === "pike") s += path("M48 2 L55 30 L52 36 L44 36 L41 30 Z", f, S);
  if (h === "barb") s += path("M48 3 L57 24 L52 22 L54 34 L42 34 L44 22 L39 24 Z", f, S);
  if (h === "bone") {
    s += path("M48 2 L56 26 L52 24 L53 36 L43 36 L44 24 L40 26 Z", f, S);
    s += stk("M45 30 L45 10", "#ffffff", 1.4, ` opacity="0.6"`);
  }
  s += gloss(45.5, 20, 1.6, 6, 6, 0.6);
  s += rect(43, 34, 10, 5, "#6a4a28", 1, ol(1.4));
  if (o.thorns) for (const [y, d] of [[46, 1], [56, -1], [66, 1], [76, -1]] as const) s += path(`M${48 + d * 2.5} ${y} l${d * 8} -5 l${-d * 3} 7 Z`, "#4a6a2a", ol(1.2));
  if (o.flame) {
    s += path("M40 30 Q34 18 42 12 Q40 20 45 16 Q44 4 50 0 Q52 10 57 8 Q62 18 56 30 Z", "#ff7a1e", ` opacity="0.9"`);
    s += path("M44 28 Q43 20 48 14 Q52 20 52 28 Z", "#ffe27a");
  }
  if (o.icy) {
    s += poly("40,30 36,20 43,25", "#dff6ff", ol(1)) + poly("56,30 60,20 53,25", "#dff6ff", ol(1));
    s += stk("M48 8 L48 30", "#ffffff", 1.4, ` opacity="0.8"`);
  }
  if (o.banner) s += path(`M51 40 L70 44 L64 50 L70 56 L51 58 Z`, o.banner, ol(1.4));
  if (o.pennant) s += path(`M51 40 L72 46 L51 54 Z`, o.pennant, ol(1.4));
  return s;
}

function halberd(): string {
  const [gd, f] = grad(P_STEEL);
  let s = `<defs>${gd}</defs>` + rect(45.5, 22, 5, 70, "#5a3a22", 2, S);
  s += path("M48 2 L54 20 L42 20 Z", f, S);
  s += path("M51 22 Q72 18 80 30 Q66 34 51 40 Z", f, S);
  s += path("M45 24 L34 30 L45 36 Z", "#c8a040", ol(1.6));
  s += stk("M74 26 Q70 30 73 33", "#ffffff", 1.8, ` opacity="0.7"`);
  s += rect(43, 40, 10, 4, GOLD, 1, ol(1.2));
  return s;
}

function whip(o: { c: string; hi: string; flame?: boolean; leaves?: boolean; scorpion?: boolean }): string {
  const d = "M34 86 Q30 60 44 50 Q62 38 56 24 Q50 12 38 18 Q32 24 38 30";
  let s = stk(d, INK, 9) + stk(d, o.c, 5.4) + stk(d, o.hi, 1.6, ` opacity="0.7"`);
  s += g("rotate(-28 34 80)", rect(29, 70, 9, 22, "#5a3a22", 3, S) + rect(29, 74, 9, 3, GOLD) + rect(29, 84, 9, 3, GOLD));
  if (o.leaves) for (const [x, y, a] of [[36, 62, -40], [46, 46, 30], [57, 34, -20], [44, 20, 60]] as const) s += path("M0 0 Q6 -5 12 0 Q6 5 0 0 Z", "#6fbf45", ol(1.1) + ` transform="translate(${x} ${y}) rotate(${a})"`);
  if (o.flame) {
    s += path("M36 32 Q26 22 34 10 Q36 18 40 12 Q44 2 48 8 Q46 18 44 26 Q42 32 36 32 Z", "#ff7a1e", ol(1.3));
    s += path("M37 28 Q36 20 40 16 Q42 22 40 28 Z", "#ffe27a");
  }
  if (o.scorpion) {
    s += circle(38, 28, 5, "#8a4a22", ol(1.4));
    s += path("M36 24 Q30 14 38 8 L40 14 L36 18 Z", "#c8843a", ol(1.2));
    s += path("M34 30 Q26 34 28 40", "none", ` stroke="${INK}" stroke-width="3.4"`) + stk("M34 30 Q26 34 28 40", "#8a4a22", 1.6);
  }
  return s;
}

function mace(o: { p: Pal; clock?: boolean; glow?: string }): string {
  const [gd, f] = rad([[0, o.p.light], [0.55, o.p.mid], [1, o.p.dark]]);
  let s = `<defs>${gd}</defs>`;
  if (o.glow) s += circle(48, 30, 30, o.glow, ` opacity="0.25"`);
  s += handle(40, 90, 7, "#3a3040", "#c8a040");
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const x1 = 48 + Math.cos(a) * 14, y1 = 30 + Math.sin(a) * 14, x2 = 48 + Math.cos(a) * 24, y2 = 30 + Math.sin(a) * 24;
    const px = -Math.sin(a) * 4, py = Math.cos(a) * 4;
    s += poly(`${(x1 + px).toFixed(1)},${(y1 + py).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)} ${(x1 - px).toFixed(1)},${(y1 - py).toFixed(1)}`, o.p.mid, ol(1.5));
  }
  s += circle(48, 30, 15, f, S);
  if (o.clock) {
    s += circle(48, 30, 10, "#fff4d0", ol(1.4));
    s += stk("M48 30 L48 23.5", "#3a2a14", 1.8) + stk("M48 30 L53 32", "#3a2a14", 1.8);
    s += circle(48, 30, 1.4, "#3a2a14");
  } else {
    s += circle(48, 30, 5, "#b47aff", ol(1.2)) + gloss(43, 24, 3.5, 2.2, -30, 0.6);
  }
  return s;
}

function dagger(o: { p: Pal; icy?: boolean; shadow?: boolean; glow?: string }): string {
  let s = "";
  if (o.glow) s += ellipse(48, 40, 22, 36, o.glow, ` opacity="0.3"`);
  s += swordShape({ len: 38, w: o.icy ? 6 : 5, dark: o.p.dark, mid: o.p.mid, light: o.p.light, guard: o.shadow ? "#6a4a8a" : GOLD, guardW: 11, grip: o.shadow ? "#241830" : "#3a2a20", pommel: o.shadow ? "#b47aff" : GOLD });
  if (o.icy) s += poly("42,40 36,36 42,46", "#eaf8ff", ol(1)) + poly("54,30 60,26 54,36", "#dff6ff", ol(1));
  if (o.shadow) s += sparkle(60, 22, 4, "#d8b8ff", 0.9) + sparkle(36, 40, 3, "#d8b8ff", 0.8);
  return s;
}

function cleaver(): string {
  const [gd, f] = grad(P_RUST, "h");
  let s = `<defs>${gd}</defs>`;
  s += path("M36 8 L64 10 L62 56 L38 58 Z", f, S);
  s += path("M38 54 L62 52 L62 56 L38 58 Z", "#d8dde2", ` opacity="0.85"`);
  s += circle(58, 16, 2.2, "#2a2218", ol(1));
  s += circle(44, 24, 2.4, "#5e3418", ` opacity="0.8"`) + circle(52, 38, 3, "#6a3a1a", ` opacity="0.7"`) + circle(43, 44, 1.8, "#5e3418", ` opacity="0.8"`);
  s += rect(44, 58, 8, 30, "#4a3018", 2, S);
  for (const y of [64, 71, 78]) s += stk(`M44.5 ${y} L51.5 ${y + 2}`, "#8a6238", 1.4);
  return s;
}

function scimitar(o: { p: Pal; guard?: string; grip?: string }): string {
  const [gd, f] = grad(o.p, "h");
  let s = `<defs>${gd}</defs>`;
  s += path("M40 62 Q36 36 50 18 Q62 8 72 6 Q60 16 56 30 Q52 46 52 62 Z", f, S);
  s += stk("M43 58 Q41 36 52 20 Q60 12 68 8", o.p.light, 1.8, ` opacity="0.85"`);
  const gc = o.guard ?? GOLD;
  s += path("M32 61 Q46 65 62 61 L61 67 Q46 70 33 67 Z", gc, S);
  s += rect(43, 67, 7, 16, o.grip ?? "#6a3f22", 2, S);
  s += circle(46.5, 86, 4, gc, S);
  return s;
}

function hookBlade(): string {
  const [gd, f] = grad(P_STEEL, "h");
  let s = `<defs>${gd}</defs>`;
  s += path("M42 62 L42 30 Q42 10 58 8 Q70 8 70 20 Q70 28 62 28 Q66 22 62 17 Q52 14 51 30 L51 62 Z", f, S);
  s += stk("M45 58 L45 30 Q45 14 57 12", STEEL_HI, 1.6, ` opacity="0.85"`);
  s += path("M33 61 Q46 64 60 61 L59 67 Q46 69 34 67 Z", "#b8903c", S);
  s += rect(43.5, 67, 7, 17, "#5a2a1a", 2, S);
  s += circle(47, 87, 4, "#b8903c", S);
  return s;
}

function branchStaff(): string {
  // Lifebringer: a living staff with leaves and a glowing heart-fruit
  let s = circle(48, 22, 22, "#7dff7a", ` opacity="0.25"`);
  s += stk("M48 92 Q44 70 50 52 Q54 38 48 26", INK, 10) + stk("M48 92 Q44 70 50 52 Q54 38 48 26", "#7a5430", 6);
  s += stk("M47 60 Q38 54 34 46", INK, 6.4) + stk("M47 60 Q38 54 34 46", "#7a5430", 3);
  s += path("M34 46 Q24 40 26 32 Q36 34 34 46 Z", "#6fbf45", ol(1.3)) + path("M50 50 Q62 46 64 38 Q54 38 50 50 Z", "#8fd45a", ol(1.3));
  s += path("M48 26 Q40 12 30 16 Q36 26 48 26 Z", "#6fbf45", ol(1.3)) + path("M48 26 Q58 10 68 14 Q62 26 48 26 Z", "#8fd45a", ol(1.3));
  s += path("M48 12 C44 6 36 8 38 15 C39 19 44 22 48 26 C52 22 57 19 58 15 C60 8 52 6 48 12 Z", "#ff5a7a", ol(1.5));
  s += gloss(43.5, 13, 2, 1.4, -30, 0.8);
  return s;
}

// ---- bows (NUM-84, Kal t1447u/t1448u: every bow and weapon picture must look different)
/** Outlined limb stroke (dark cartoon outline + fill). */
const limbO = (d: string, c: string, w: number) => stk(d, INK, w + 4.6) + stk(d, c, w);
const STRING = "#f4ecd8";

/** Starter bow: simple rustic light-wood short bow, round C curve, leather wrap, twine-tied tips. */
function starterBow84(): string {
  const [gd, f] = lin([[0, "#f2cf94"], [0.5, "#d8a464"], [1, "#9a6a34"]], "h");
  const limb = "M50 22 Q16 48 50 74";
  let s = `<defs>${gd}</defs>`;
  s += limbO(limb, f, 6.2);
  s += stk("M46 30 Q27 48 46 66", "#ffe6b4", 1.5, ` opacity="0.7"`);
  // wood grain knots
  s += ellipse(33, 36, 1.6, 2.4, "#a8743a", ` opacity="0.7"`) + ellipse(33, 60, 1.6, 2.4, "#a8743a", ` opacity="0.7"`);
  s += stk("M50 22 L50 74", STRING, 1.6);
  // leather wrap with cross lacing
  s += rect(44, 40, 11, 16, "#8a5a34", 2.4, ol(1.6));
  for (const y of [43, 48, 53]) s += stk(`M45 ${y} L54 ${y + 3}`, "#4a2c16", 1.3);
  // twine ties at the tips
  s += stk("M46 26 L54 24", "#efe0b8", 2) + stk("M46 70 L54 72", "#efe0b8", 2);
  return s;
}

/** Hunter Bow: chunky dark rugged wood, pale bone/antler tips, red-and-tan grip wrap, one feathered arrow. */
function hunterBow84(): string {
  const [gd, f] = lin([[0, "#7a4a26"], [0.5, "#4e2e16"], [1, "#2a180a"]], "h");
  const limb = "M44 16 Q10 48 44 80";
  let s = `<defs>${gd}</defs>`;
  s += limbO(limb, f, 8.4);
  // rugged bark notches
  for (const [x, y] of [[22, 30], [17, 48], [22, 66]] as const) s += stk(`M${x - 3} ${y - 2} L${x + 3} ${y + 2}`, "#2a180a", 1.6);
  s += stk("M44 16 L44 80", STRING, 1.6);
  // antler tips: forked bone points
  const antler = (top: boolean) => {
    const k = top ? 1 : -1, ty = top ? 16 : 80;
    return g(`translate(0 ${top ? 0 : 96}) scale(1 ${k})`,
      path("M40 18 L36 6 L40 9 L43 2 L45 9 L50 5 L47 18 Z", "#efe4c8", ol(1.5)) +
      stk("M43 16 L43 6", "#c8b890", 1.1));
  };
  s += antler(true) + antler(false);
  // arrow with red fletching
  s += stk("M40 48 L72 48", "#b98a52", 2.4) + poly("72,44 80,48 72,52", "#d8dde4", ol(1));
  s += path("M42 48 L36 43 L40 48 L36 53 Z", "#c8402a", ol(1));
  // red wrap with tan bands
  s += rect(37, 39, 12, 18, "#b8302a", 2.4, ol(1.6));
  s += rect(37, 42, 12, 2.6, "#e0c08a") + rect(37, 51, 12, 2.6, "#e0c08a");
  return s;
}

/** Ranger Bow: green leaf-shaped forest limbs, carved leaf veins, leaf sprouts at the tips. */
function rangerBow84(): string {
  const [gd, f] = lin([[0, "#a8dc6a"], [0.5, "#5aa03a"], [1, "#2c5a1c"]], "h");
  let s = `<defs>${gd}</defs>`;
  // two leaf-shaped limbs meeting at the grip
  const top = "M40 48 Q14 40 22 22 Q26 10 40 6 Q34 20 44 34 Q46 42 40 48 Z";
  const bot = "M40 48 Q14 56 22 74 Q26 86 40 90 Q34 76 44 62 Q46 54 40 48 Z";
  s += path(top, f, S) + path(bot, f, S);
  s += stk("M38 44 Q24 34 36 12", "#d8f8a0", 1.4, ` opacity="0.8"`) + stk("M38 52 Q24 62 36 84", "#d8f8a0", 1.4, ` opacity="0.8"`);
  s += stk("M31 30 L24 28 M33 24 L28 20", "#2c5a1c", 1.1) + stk("M31 66 L24 68 M33 72 L28 76", "#2c5a1c", 1.1);
  s += stk("M40 6 L40 90", STRING, 1.6);
  // leaf sprouts at tips
  s += path("M40 6 Q34 0 42 0 Q46 2 40 6 Z", "#b8ec70", ol(1.2)) + path("M40 6 Q48 0 50 4 Q46 8 40 6 Z", "#8fd050", ol(1.2));
  s += path("M40 90 Q34 96 42 96 Q46 94 40 90 Z", "#b8ec70", ol(1.2)) + path("M40 90 Q48 96 50 92 Q46 88 40 90 Z", "#8fd050", ol(1.2));
  // grip: woven vine
  s += rect(35, 41, 11, 14, "#6a4a24", 2.4, ol(1.6));
  s += stk("M36 44 L45 47 M36 49 L45 52", "#9ad46a", 1.4);
  // small leaf on the grip
  s += path("M46 48 Q54 42 58 46 Q52 52 46 48 Z", "#7cc44a", ol(1.1));
  return s;
}

/** Longbow: extra-tall slender, nearly straight yew longbow, brass end-caps, gold grip ring, one long arrow. */
function longbow84(): string {
  const [gd, f] = lin([[0, "#f0c890"], [0.5, "#c08848"], [1, "#7a5024"]], "h");
  const limb = "M56 3 Q36 48 56 93";
  let s = `<defs>${gd}</defs>`;
  s += limbO(limb, f, 4.4);
  s += stk("M53 10 Q40 48 53 86", "#fbe2b0", 1.1, ` opacity="0.7"`);
  s += stk("M56 3 L56 93", STRING, 1.4);
  // brass end caps
  s += rect(51, 1, 9, 6, "#d8a83a", 1.6, ol(1.3)) + rect(51, 89, 9, 6, "#d8a83a", 1.6, ol(1.3));
  s += stk("M53 3 L57 3", "#fff0b0", 1.2) + stk("M53 91 L57 91", "#fff0b0", 1.2);
  // long arrow
  s += stk("M50 48 L80 48", "#c8a070", 2) + poly("80,45 87,48 80,51", "#e8eef4", ol(0.9));
  s += path("M52 48 L47 44.5 L50 48 L47 51.5 Z", "#3a7a3a", ol(0.9));
  // gold grip ring
  s += rect(42, 38, 9, 20, "#7a4a26", 2, ol(1.5));
  s += ellipse(46.5, 48, 7, 4.2, "none", ` stroke="${INK}" stroke-width="4.4"`) + ellipse(46.5, 48, 7, 4.2, "none", ` stroke="${GOLD}" stroke-width="2.4"`);
  return s;
}

/** Eagle Bow: golden-brown recurve, white/gold feathered wing tips, three white-fletched arrows. */
function eagleBow84(): string {
  const [gd, f] = lin([[0, "#f0c070"], [0.5, "#b8762e"], [1, "#6a3e14"]], "h");
  // recurve: tips curl back toward the string side
  const limb = "M52 12 Q40 16 38 24 Q16 46 38 72 Q40 80 52 84";
  let s = `<defs>${gd}</defs>`;
  s += limbO(limb, f, 6.6);
  s += stk("M52 12 L52 84", STRING, 1.6);
  // wing feathers at tips
  const wing = (top: boolean) => g(top ? "" : "translate(0 96) scale(1 -1)",
    path("M52 12 Q44 4 34 2 Q40 8 38 12 Z", "#fffaf0", ol(1.3)) +
    path("M52 12 Q50 2 42 -2 Q46 6 46 12 Z", "#f4ead0", ol(1.3)) +
    path("M52 12 Q58 4 62 0 Q60 10 55 14 Z", "#ffe08a", ol(1.3)) +
    circle(52, 13, 2.6, GOLD, ol(1.2)));
  s += wing(true) + wing(false);
  // three arrows with white fletching
  for (const dy of [-8, 0, 8]) {
    s += stk(`M46 ${48 + dy} L74 ${48 + dy}`, "#a8743a", 2.2);
    s += poly(`74,${45 + dy} 81,${48 + dy} 74,${51 + dy}`, "#e8eef4", ol(0.9));
    s += path(`M48 ${48 + dy} L43 ${45 + dy} L46 ${48 + dy} L43 ${51 + dy} Z`, "#fffaf0", ol(0.9));
  }
  s += rect(46, 41, 10, 14, "#6a3a1a", 2.2, ol(1.6));
  s += stk("M47 45 L55 47 M47 50 L55 52", GOLD, 1.2);
  return s;
}

/** Swift Bow: sleek teal/emerald wind-curved bow with wind-swirl tail ribbons. */
function swiftBow84(): string {
  const [gd, f] = lin([[0, "#9af0d0"], [0.45, "#22b89a"], [1, "#0c5a52"]], "h");
  // asymmetric wind-swept curve: top swept back, belly pushed forward-left
  const limb = "M46 6 Q22 10 26 26 Q8 44 24 66 Q30 80 50 90";
  let s = `<defs>${gd}</defs>`;
  // wind ribbons streaming from the lower tip and grip
  s += path("M50 90 Q62 94 70 88 Q78 82 86 86 Q78 90 74 94 Q64 98 52 94 Z", "#b8f4e0", ol(1.3));
  s += path("M46 6 Q58 2 66 8 Q72 12 80 8", "none", ` stroke="${INK}" stroke-width="5" stroke-linecap="round"`) +
    stk("M46 6 Q58 2 66 8 Q72 12 80 8", "#d8fff0", 2.4);
  s += stk("M40 58 Q56 66 66 60 Q74 56 82 62 Q72 64 66 70 Q54 72 44 64", "#7fe8cc", 2.6);
  s += limbO(limb, f, 5.6);
  s += stk("M42 12 Q26 18 26 30", "#e0fff4", 1.4, ` opacity="0.8"`);
  s += stk("M46 6 L50 90", STRING, 1.6);
  // wind swirl emblem on the grip
  s += ellipse(34, 48, 6, 8, "#0e6a5e", ol(1.6));
  s += stk("M31 50 Q36 52 37 47 Q37 44 34 45", "#d8fff0", 1.5);
  // sleek arrow with teal fletching
  s += stk("M36 48 L72 48", "#d8fff0", 1.8) + poly("72,45 80,48 72,51", "#eafff8", ol(0.9));
  s += path("M38 48 L33 44 L36 48 L33 52 Z", "#22b89a", ol(0.9));
  return s;
}

/** Sky Bow: bright sky-blue and silver, cloud-curved (bumpy) limbs, little cloud and wing flourishes. */
function skyBow84(): string {
  const [gd, f] = lin([[0, "#e8f8ff"], [0.45, "#5ab8f0"], [1, "#1e5aa0"]], "h");
  let s = `<defs>${gd}</defs>`;
  s += ellipse(46, 48, 34, 44, "#8fd8ff", ` opacity="0.2"`);
  // cloud-bumped outer edge
  const limb = "M50 12 C40 8 32 14 34 20 C24 20 22 30 28 34 C16 40 16 56 28 62 C22 66 24 76 34 76 C32 82 40 88 50 84";
  s += limbO(limb, f, 6.4);
  s += stk("M50 12 L50 84", "#f4fbff", 1.6);
  // silver tips
  s += circle(50, 12, 3.4, "#e8eef6", ol(1.3)) + circle(50, 84, 3.4, "#e8eef6", ol(1.3));
  s += gloss(49, 11, 1.4, 1, -30, 0.9);
  // little wing flourish at the grip, pointing right
  s += path("M52 44 Q62 36 74 38 Q66 42 70 44 Q62 44 66 47 Q58 46 54 50 Z", "#f4fbff", ol(1.3));
  s += path("M52 52 Q62 60 74 58 Q66 54 70 52 Q62 52 66 49 Q58 50 54 46 Z", "#d8ecfa", ol(1.3));
  // small cloud puff near the lower limb
  s += path("M62 74 Q60 68 66 68 Q68 63 74 66 Q80 65 80 71 Q84 72 82 76 L62 76 Z", "#ffffff", ol(1.2));
  s += rect(45, 41, 10, 14, "#dfe8f2", 2.2, ol(1.6));
  s += stk("M46 45 L54 47 M46 50 L54 52", "#5ab8f0", 1.2);
  return s;
}

/** Starforged Bow: deep cosmic indigo/violet crescent (filled moon shape), golden star tips, starry aura. */
function starforgedBow84(): string {
  const [gd, f] = lin([[0, "#8a6ad8"], [0.5, "#4a2e8a"], [1, "#1e1248"]], "h");
  let s = `<defs>${gd}</defs>`;
  s += ellipse(44, 48, 36, 44, "#a880ff", ` opacity="0.22"`);
  // crescent moon body
  const moon = "M50 6 Q4 48 50 90 Q26 70 26 48 Q26 26 50 6 Z";
  s += path(moon, f, S);
  s += stk("M46 12 Q14 48 46 84", "#c8b0ff", 1.6, ` opacity="0.55"`);
  // tiny stars set into the crescent
  s += sparkle(24, 36, 2.6, "#fff4c8") + sparkle(20, 56, 2.2, "#ffffff") + sparkle(30, 68, 2, "#fff4c8");
  s += stk("M50 6 L50 90", "#f0e8ff", 1.6);
  // golden star tips
  const star = (cx: number, cy: number, r: number) => {
    let p = "";
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
      p += `${i ? " " : ""}${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
    }
    return poly(p, GOLD_HI, ol(1.3));
  };
  s += star(50, 7, 6.5) + star(50, 89, 6.5);
  // starry aura
  s += sparkle(72, 22, 6, "#f0dcff") + sparkle(80, 62, 4.5, "#fff4c8") + sparkle(64, 78, 3.2, "#ffffff", 0.9) + sparkle(70, 44, 2.6, "#ffffff", 0.8);
  // star gem grip
  s += circle(34, 48, 5.5, "#2a1a5a", ol(1.6)) + sparkle(34, 48, 4, GOLD_HI);
  return s;
}

/** Inferno Bow: flame-orange recurve with licking flame tips and fire along the limbs. */
function infernoBow84(): string {
  const [gd, f] = lin([[0, "#ffb050"], [0.5, "#e04a1a"], [1, "#6a1a08"]], "h");
  const limb = "M44 14 Q32 18 32 26 Q14 46 32 70 Q32 78 44 82";
  let s = `<defs>${gd}</defs>`;
  s += ellipse(44, 48, 34, 44, "#ff6a2a", ` opacity="0.2"`);
  // big flames at the tips
  s += path("M44 16 Q34 8 40 -2 Q42 6 47 2 Q52 -4 54 4 Q60 0 58 10 Q54 18 46 18 Z", "#ff7a1e", ol(1.3));
  s += path("M44 80 Q34 88 40 98 Q42 90 47 94 Q52 100 54 92 Q60 96 58 86 Q54 78 46 78 Z", "#ff7a1e", ol(1.3));
  s += path("M45 14 Q42 8 46 4 Q49 9 50 6 Q52 12 48 16 Z", "#ffe27a") + path("M45 82 Q42 88 46 92 Q49 87 50 90 Q52 84 48 80 Z", "#ffe27a");
  s += limbO(limb, f, 7);
  // flames licking off the belly
  s += path("M24 34 Q14 30 16 20 Q20 26 22 22 Q28 28 27 36 Z", "#ff9a2a", ol(1.1)) + path("M24 62 Q14 66 16 76 Q20 70 22 74 Q28 68 27 60 Z", "#ff9a2a", ol(1.1));
  s += stk("M44 14 L44 82", STRING, 1.6);
  // fiery arrow
  s += stk("M38 48 L70 48", "#3a2a24", 2.2) + path("M70 43 Q80 46 82 48 Q80 50 70 53 Z", "#ffb040", ol(1));
  s += rect(37, 40, 11, 16, "#2e1e1a", 2.2, ol(1.6));
  s += stk("M38 44 L47 46 M38 50 L47 52", "#ff8a3a", 1.2);
  return s;
}

/** Desert Bow: sandy-gold bone recurve made of two curved horns, blue wraps, turquoise beads. */
function desertBow84(): string {
  const [gd, f] = lin([[0, "#fff2c8"], [0.5, "#e0c080"], [1, "#9a7438"]], "h");
  let s = `<defs>${gd}</defs>`;
  // horn shapes: thick at the grip, tapering to curled tips
  const top = "M40 48 Q18 44 18 28 Q20 14 34 6 Q30 2 26 4 Q12 12 12 30 Q14 48 40 54 Z";
  const bot = "M40 48 Q18 52 18 68 Q20 82 34 90 Q30 94 26 92 Q12 84 12 66 Q14 48 40 42 Z";
  s += path(top, f, S) + path(bot, f, S);
  // bone ridges
  s += stk("M20 26 Q24 18 30 12", "#fff8e0", 1.4, ` opacity="0.8"`) + stk("M20 70 Q24 78 30 84", "#fff8e0", 1.4, ` opacity="0.8"`);
  s += stk("M34 6 L34 90", STRING, 1.6);
  // turquoise beads at the horn tips
  s += circle(31, 5, 3.2, "#2ab0c8", ol(1.3)) + circle(31, 91, 3.2, "#2ab0c8", ol(1.3));
  s += gloss(30, 4, 1.2, 0.9, -30, 0.9);
  // blue wraps
  s += rect(34, 39, 12, 18, "#2a6ab0", 2.2, ol(1.6));
  s += stk("M35 43 L45 46 M35 49 L45 52", "#f0dca0", 1.3);
  // hanging turquoise charm
  s += stk("M46 56 L50 64", "#8a5a2a", 1.2) + circle(50, 67, 3, "#2ab0c8", ol(1.2));
  return s;
}

/** Tusk Blade: broad curved ivory tusk blade with a jagged bone notch and a leather-wrapped grip. */
function tuskBlade84(): string {
  const [gd, f] = lin([[0, "#fffdf4"], [0.5, "#ece0c0"], [1, "#a89878"]], "h");
  let s = `<defs>${gd}</defs>`;
  // broad tusk: wide root at the bottom, curving to a point at the top right
  const tusk = "M34 64 Q28 40 40 22 Q50 8 68 6 Q58 18 56 32 Q54 46 56 64 Z";
  s += path(tusk, f, S);
  s += stk("M38 58 Q34 40 44 24 Q50 16 60 11", "#ffffff", 2, ` opacity="0.8"`);
  s += stk("M52 60 Q50 44 53 32", "#b8a888", 1.6, ` opacity="0.7"`);
  // jagged bone notches on the inner edge
  s += poly("55,28 47,30 55,35 48,39 54,44", "#fffdf4", ol(1.2));
  // bone root collar
  s += path("M32 62 L58 62 L56 68 L34 68 Z", "#c8b890", ol(1.6));
  // leather-wrapped grip
  s += path("M36 68 L54 68 L52 88 L38 88 Z", "#6a4226", ol(1.8));
  for (const y of [72, 77, 82]) s += stk(`M37 ${y} L53 ${y + 2}`, "#3a2212", 1.4);
  s += rect(37, 87, 16, 5, "#d8c8a0", 2, ol(1.5));
  return s;
}

/** Knight Sword: classic polished steel straight broadsword, wide royal blue-and-gold crossguard. */
function knightSword84(): string {
  const [bg, bfill] = lin([[0, "#ffffff"], [0.45, "#c8d4e0"], [1, "#6a7686"]], "h");
  let s = `<defs>${bg}</defs>`;
  // broad straight blade with a fuller
  s += path("M40 62 L40 20 L48 8 L56 20 L56 62 Z", bfill, S);
  s += path("M42 60 L42 21 L46 15 L45 60 Z", "#ffffff", ` opacity="0.85"`);
  s += rect(46.8, 22, 2.4, 36, "#7a8696", 1.2, ` opacity="0.8"`);
  // royal blue crossguard with gold curled ends
  s += path("M26 60 Q48 64 70 60 L70 67 Q48 71 26 67 Z", "#2448a8", S);
  s += stk("M29 63.5 Q48 67 67 63.5", "#5a80e0", 1.4);
  s += circle(26, 63.5, 4, GOLD, ol(1.5)) + circle(70, 63.5, 4, GOLD, ol(1.5));
  // blue grip with gold bands
  s += rect(44.5, 68, 7, 16, "#1e3a8a", 2, ol(1.6));
  s += rect(44.5, 72, 7, 1.8, GOLD) + rect(44.5, 78, 7, 1.8, GOLD);
  // gold round pommel with a blue gem
  s += circle(48, 87, 4.6, GOLD, S) + circle(48, 87, 2, "#3a6ae0", ol(0.9));
  return s;
}

/** NUM-104: Crimson Tri-Bow — a deep crimson recurve bow, dark leather grip, pale tips, three fanned crimson arrows. */
function crimsonTriBow104(): string {
  const [gd, f] = grad({ dark: "#5a0a10", mid: "#c81e2a", light: "#ff7a6a" });
  let s = `<defs>${gd}</defs>`;
  s += shadow(48, 90, 24, 3.2);
  // recurve limbs: belly curves out, tips flick back toward the string
  s += path("M40 6 Q30 12 34 22 Q30 34 36 46 Q38 50 36 54 Q30 66 34 78 Q30 88 40 94 L45 91 Q37 86 40 77 Q36 66 42 55 Q44 50 42 45 Q36 34 40 23 Q37 14 45 9 Z", f, S);
  s += stk("M39 14 Q34 24 40 34 Q42 42 39 48", "#ff8a78", 1.4, ` opacity="0.7"`);
  s += stk("M39 86 Q34 76 40 66 Q42 58 39 52", "#ff8a78", 1.4, ` opacity="0.55"`);
  // pale horn tips
  s += ellipse(42.5, 7.5, 3.4, 2.2, "#f2e2c0", `${ol(1.1)} transform="rotate(-20 42.5 7.5)"`);
  s += ellipse(42.5, 92.5, 3.4, 2.2, "#f2e2c0", `${ol(1.1)} transform="rotate(20 42.5 92.5)"`);
  // bowstring
  s += stk("M43 8 L43 92", "#f4efe0", 1.3, ` opacity="0.9"`);
  // dark leather grip
  s += rect(35.5, 43, 8.5, 14, "#2e1a14", 2, ol(1.4));
  s += stk("M36.5 47 L43 46 M36.5 50.5 L43 49.5 M36.5 54 L43 53", "#6a4030", 1);
  // three fanned arrows
  for (const [dy, rot] of [[-9, -12], [0, 0], [9, 12]] as [number, number][]) {
    s += g(`rotate(${rot} 46 50)`, stk(`M46 ${50 + dy} L84 ${50 + dy}`, "#8a4a2a", 2) +
      poly(`84,${47 + dy} 91,${50 + dy} 84,${53 + dy}`, "#ff4a4a", ol(1)) +
      poly(`46,${50 + dy} 51,${46.5 + dy} 53,${50 + dy} 51,${53.5 + dy}`, "#ffd0c0", ol(0.9)));
  }
  return s;
}

/** NUM-97: Giant Glowing Sword — wide radiant golden greatsword with luminous core, winged crossguard & sparkles. */
function giantGlowingSword97(): string {
  const [gd, f] = grad({ dark: "#b87a14", mid: "#ffd84a", light: "#fffbe0" });
  let s = "<defs>" + gd + "</defs>";
  s += path("M48 4 L60 19 L58 63 L38 63 L36 19 Z", "#fff49e", " opacity=\"0.45\"");
  s += poly("48,6 57,19 55.5,63 40.5,63 39,19", f, S);
  s += poly("48,10 52,20 51,58 45,58 44,20", "#fffce6", " opacity=\"0.9\"");
  s += path("M27 62 Q36 58 48 61 Q60 58 69 62 L65 68 Q56 65 48 67 Q40 65 31 68 Z", "#f6c22e", S);
  s += circle(48, 64, 3.6, "#fffbe0", ol(1.1));
  s += rect(44.2, 67, 7.6, 17, "#5a3216", 2, ol(1.5));
  s += rect(44.2, 71, 7.6, 2, "#ffd84a") + rect(44.2, 77, 7.6, 2, "#ffd84a");
  s += circle(48, 87, 5, "#ffe45a", S) + circle(48, 87, 2.3, "#ffffff");
  s += sparkle(30, 24, 5, "#fff7b0") + sparkle(67, 34, 4.5, "#fff7b0") + sparkle(34, 48, 3.5, "#ffe45a");
  return s;
}

/** NUM-96: rare Fallen Stick — a slim gnarled twig with bark lines, two snapped-off side twigs and a pale broken tip. */
function fallenStick96(): string {
  const [gd, f] = grad(P_WOODP);
  let s = `<defs>${gd}</defs>`;
  s += shadow(48, 88, 16, 3.2);
  s += path("M44.5 88 Q43.5 64 45.5 42 Q46.5 22 50 8 Q54.5 21 53 43 Q52.5 66 52 88 Q48.3 90.5 44.5 88 Z", f, S);
  s += stk("M47 80 Q46 60 48 40 Q48.8 26 50.6 14", P_WOODP.light, 1.5, ` opacity="0.6"`);
  for (const d of ["M46 70 q2.5 2 4.5 0", "M46.5 52 q2.5 2 4.5 0", "M47.5 32 q2 1.8 3.6 0"]) s += stk(d, P_WOODP.dark, 1.2, ` opacity="0.75"`);
  s += ellipse(49.5, 61, 1.8, 2.4, P_WOODP.dark, ol(1));
  s += path("M52 50 L64 40 L67.5 42.5 L54 55 Z", P_WOODP.mid, S);
  s += ellipse(66, 41.2, 2.2, 1.6, "#e8cfa0", `${ol(1.1)} transform="rotate(-38 66 41.2)"`);
  s += path("M46 34 L35 26 L33 29 L45 39 Z", "#785130", S);
  s += ellipse(34, 27.5, 1.9, 1.4, "#e8cfa0", `${ol(1.1)} transform="rotate(40 34 27.5)"`);
  s += path("M49.4 10.5 L50 8 L52.6 12.5 L51.5 14 L49.8 13 Z", "#e8cfa0", ol(1.1));
  s += path("M52.5 74 Q60 72 62 66 Q55 67 52.5 74 Z", "#b88a3a", ol(1.2));
  return s;
}

function gearDraw(x: Gear): { draw: string; bg: string } {
  let d = "";
  let bg = BG;
  const glowBg = (c: string) => {
    bg = "#221a26";
    return circle(48, 46, 40, c, ` opacity="0.22"`);
  };
  switch (x.id) {
    // rustbacks
    case "rusty_cleaver": d = cleaver(); break;
    case "scrap_hammer": d = hammer({ p: P_IRON, scrap: true, band: "#8a5a2c" }); break;
    case "tusk_club": d = club({ p: P_WOODP, bone: true, knobs: "#efe6d0" }); break;
    case "iron_spiked_ram": d = maulRam(); break;
    case "gear_axe": d = axeHead({ p: P_IRON, gear: true }); break;
    case "bone_harpoon": d = spear({ p: P_BONE, head: "bone", shaft: "#d8ccb0" }); break;
    // thornkin
    case "living_branch": d = club({ p: { dark: "#4a3018", mid: "#7a5530", light: "#a8804a" }, bark: "#3a2410", leaves: true }); break;
    case "thorn_spear": d = spear({ p: P_LEAF, thorns: true, shaft: "#6a7a3a" }); break;
    case "root_hammer": d = hammer({ p: { dark: "#3e2a16", mid: "#6e4c2a", light: "#9a7444" }, roots: true }); break;
    case "vine_whip": d = whip({ c: "#4f8a32", hi: "#9ad46a", leaves: true }); break;
    case "leafblade": d = swordShape({ dark: "#2f6a22", mid: "#6cb842", light: "#c8f090", guard: "#8a6a30", full: "#e4ffb0", w: 7 }); bg = "#1c2616"; break;
    // cinderjaw
    case "ember_blade": d = swordShape({ dark: "#6a1e0c", mid: "#d8501e", light: "#ffb060", guard: "#3a2a24", full: "#ffd28a" }) +
      path("M41 50 Q37 42 42 36 Q44 42 47 34 Q52 42 50 50 Z", "#ff8a2a", ` opacity="0.85"`); bg = "#2a1610"; break;
    case "fire_spear": d = spear({ p: P_EMBER, flame: true, shaft: "#3a2a24" }); bg = "#2a1610"; break;
    case "charred_axe": d = axeHead({ p: { dark: "#1e1a18", mid: "#4a403a", light: "#7a6a60" }, charred: true, handleC: "#2e241e" }); break;
    case "flame_whip": d = whip({ c: "#c8481a", hi: "#ffb060", flame: true }); bg = "#2a1610"; break;
    case "blazing_hammer": d = hammer({ p: { dark: "#3a1a10", mid: "#7a3020", light: "#c8603a" }, flame: true, band: "#ff9a3a", hw: 44 }); bg = "#2a1610"; break;
    case "inferno_bow": d = infernoBow84(); bg = "#2a1610"; break;
    // dunejackal
    case "sand_scimitar": d = scimitar({ p: P_SAND }); break;
    case "hook_blade": d = hookBlade(); break;
    case "raider_spear": d = spear({ p: P_STEEL, head: "pike", banner: "#c8402a" }); break;
    case "scorpion_whip": d = whip({ c: "#8a5a2a", hi: "#d8a860", scorpion: true }); break;
    case "desert_bow": d = desertBow84(); break;
    case "bandit_dagger": d = dagger({ p: P_STEEL }); break;
    // frostmaw
    case "ice_fang": d = dagger({ p: P_ICE, icy: true }); bg = "#141c26"; break;
    case "glacier_hammer": d = hammer({ p: P_ICE, icy: true }); bg = "#141c26"; break;
    case "frost_spear": d = spear({ p: P_ICE, head: "pike", icy: true, shaft: "#4a6a8a" }); bg = "#141c26"; break;
    case "frozen_club": d = club({ p: { dark: "#3a5a7a", mid: "#7aa8cc", light: "#d8f0ff" }, icy: true }); bg = "#141c26"; break;
    case "tusk_blade": d = tuskBlade84(); bg = "#141c26"; break;
    // hollowknight
    case "knight_sword": d = knightSword84(); break;
    case "lance": d = spear({ p: P_STEEL, head: "pike", shaft: "#d8d0c0", pennant: "#3a5ac8" }) + poly("40,38 56,38 48,46", "#c8d0d8", ol(1.4)); break;
    case "royal_halberd": d = halberd(); break;
    case "holy_blade": d = swordShape({ dark: "#b8903c", mid: "#f0d878", light: "#fff6c8", guard: "#f4f0e0", grip: "#f4f0e0", full: "#ffffff" }) +
      sparkle(60, 18, 4.5) + sparkle(36, 36, 3.5); bg = "#26221a"; break;
    case "soul_mace": d = mace({ p: { dark: "#2a2236", mid: "#5a4a72", light: "#a898c8" }, glow: "#b47aff" }); bg = "#1c1826"; break;
    // legendaries
    case "zephyr_blade": d = glowBg("#7fe0ff") + swordShape({ dark: "#4a90b8", mid: "#a8e4f8", light: "#f0fcff", guard: "#e8f4f8", full: "#ffffff" }) +
      stk("M34 50 Q26 44 32 38 Q38 34 36 40", "#bff0ff", 2.2) + stk("M62 36 Q72 32 68 24 Q62 22 64 28", "#bff0ff", 2.2) + stk("M30 64 Q22 62 24 56", "#bff0ff", 2); break;
    case "frostheart": d = glowBg("#9fdcff") + swordShape({ dark: "#2f6f9e", mid: "#8ccdf0", light: "#eaf8ff", guard: "#c8ecff", grip: "#2a4a6a", full: "#ffffff" }) +
      path("M48 60 C46 56 41 57 42 61 C42.5 63 46 65 48 67 C50 65 53.5 63 54 61 C55 57 50 56 48 60 Z", "#bfeeff", ol(1.2)) +
      poly("38,32 33,28 38,38", "#eaf8ff", ol(1)) + poly("58,24 64,20 58,30", "#eaf8ff", ol(1)); break;
    case "flameheart": d = glowBg("#ff7a2a") + swordShape({ dark: "#8a2410", mid: "#f0602a", light: "#ffc890", guard: "#ffd060", full: "#ffe6b0" }) +
      path("M40 44 Q34 32 42 24 Q41 32 46 28 Q45 16 52 12 Q51 22 57 20 Q60 32 54 44 Z", "#ff7a1e", ` opacity="0.9"`) +
      path("M44 42 Q43 34 48 28 Q52 34 51 42 Z", "#ffe27a"); break;
    case "thunderbrand": d = glowBg("#ffe45a") + swordShape({ dark: "#8a7a30", mid: "#e8d060", light: "#fff8c8", guard: "#5a6a8a", grip: "#2a3050", full: "#ffffff" }) +
      poly("60,10 50,30 57,30 46,50 66,26 58,26 68,10", "#fff27a", ol(1.4)); break;
    case "earthshaker": d = glowBg("#d8a05a") + hammer({ p: { dark: "#4a3a2a", mid: "#8a7050", light: "#c8b090" }, hw: 46, hh: 28, band: "#d8a05a" }) +
      stk("M14 84 L26 78 L32 86 L40 80", "#d8a05a", 2) + stk("M60 82 L68 88 L76 80 L84 84", "#d8a05a", 2); break;
    case "lifebringer": d = glowBg("#7dff7a") + branchStaff(); break;
    case "timekeeper": d = glowBg("#ffd27a") + mace({ p: P_GOLD, clock: true }); break;
    case "shadowfang": d = glowBg("#b47aff") + dagger({ p: { dark: "#1c1428", mid: "#4a3866", light: "#9a80c8" }, shadow: true }); break;
    case "dragons_bane": d = glowBg("#ff4a3a") + scimitar({ p: { dark: "#6a1010", mid: "#d83a2a", light: "#ffb090" }, guard: "#f0c040", grip: "#2a1a1a" }) +
      path("M62 6 Q70 0 76 6 Q70 8 68 12 Z", "#ffd060", ol(1.2)) + sparkle(30, 30, 4, "#ffd0a0"); break;
    // bows
    case "hunter_bow": d = hunterBow84(); break;
    case "ranger_bow": d = rangerBow84(); break;
    case "eagle_bow": d = eagleBow84(); break;
    case "swift_bow": d = swiftBow84(); break;
    case "longbow": d = longbow84(); break;
    case "sky_bow": d = skyBow84(); bg = "#141c2a"; break;
    case "starforged_bow": d = starforgedBow84(); bg = "#1c1628"; break;
    // NUM-96: the rare Fallen Stick is a thin wooden twig, not a steel sword
    case "fallen_stick": d = fallenStick96(); break;
    // NUM-104: the Crimson Tri-Bow dropped by the disguised Malverak travelers
    case "crimson_tri_bow": d = crimsonTriBow104(); bg = "#26121a"; break;
    // NUM-97: Farmer Barnaby's Golden Corn Maze prize — Giant Glowing Sword
    case "giant_glowing_sword": d = glowBg("#ffe45a") + giantGlowingSword97(); bg = "#2a2210"; break;
    default:
      d = x.kind === "bow" ? starterBow84() : x.heavy ? axeHead({ p: P_STEEL }) : swordShape({ dark: "#6d7a88", mid: STEEL, light: STEEL_HI });
  }
  const heavyish = x.kind === "bow" || ["lifebringer"].includes(x.id);
  void heavyish;
  const upright = x.kind === "bow" || x.type === "spear" || x.type === "halberd" || x.type === "whip" || x.type === "hammer" || x.type === "maul" || x.type === "axe" || x.type === "club" || x.type === "mace" || x.type === "cleaver";
  const body = upright ? g(`translate(48 50) rotate(${x.type === "spear" || x.type === "halberd" || x.type === "whip" ? 18 : x.kind === "bow" ? 0 : -22}) translate(-48 -50)`, d) : tilt(d, x.type === "dagger" ? 36 : 32);
  return { draw: shadow() + body, bg };
}

for (const x of ALL_GEAR) {
  const r = gearDraw(x);
  add(gearIconId(x.id), r.draw, r.bg);
}

// ================================================================ shields, bows, tools

function shieldWood(): string {
  const [rg, rf] = rad([[0, "#e0b878"], [0.6, "#c08a48"], [1, "#7a4e22"]], 0.38, 0.3, 0.75);
  let s = `<defs>${rg}</defs>` + shadow(48, 86, 28, 4);
  s += circle(48, 48, 38, "#5a3a1e", S);
  s += circle(48, 48, 32, rf, ol(1.6));
  // planks
  for (const x of [32, 48, 64]) s += stk(`M${x} ${48 - Math.sqrt(32 * 32 - (x - 48) ** 2) + 2} L${x} ${48 + Math.sqrt(32 * 32 - (x - 48) ** 2) - 2}`, "#8a5a2a", 1.4, ` opacity="0.7"`);
  // iron rim studs
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    s += circle(48 + Math.cos(a) * 35, 48 + Math.sin(a) * 35, 2.4, "#c8d0d8", ol(1.1));
  }
  s += circle(48, 48, 35, "none", ` stroke="#8a9098" stroke-width="2.2" opacity="0.6"`);
  // iron boss
  const [bg2, bf] = rad([[0, "#f2f7fb"], [0.5, "#a8b4c0"], [1, "#4e5a68"]]);
  s += `<defs>${bg2}</defs>` + circle(48, 48, 11, bf, S) + gloss(44.5, 44.5, 3.2, 2.2, -30, 0.8);
  // painted oak leaf (original mark)
  s += path("M48 22 Q54 26 52 30 Q58 30 56 35 Q50 36 48 32 Q46 36 40 35 Q38 30 44 30 Q42 26 48 22 Z", "#3f7a2e", ol(1.2));
  s += path("M48 66 Q53 70 48 76 Q43 70 48 66 Z", "#3f7a2e", ol(1.2));
  s += gloss(32, 30, 7, 3.5, -40, 0.35);
  return s;
}

function shieldSteel(): string {
  const [rg, rf] = lin([[0, "#f4f8fc"], [0.45, "#b4c0cc"], [1, "#5a6674"]], "d");
  let s = `<defs>${rg}</defs>` + shadow(48, 88, 26, 4);
  const kite = "M48 8 L80 18 Q82 52 48 88 Q14 52 16 18 Z";
  s += path(kite, "#3a424c", S);
  s += path("M48 13 L75 21 Q77 51 48 82 Q19 51 21 21 Z", rf, ol(1.4));
  s += path("M48 13 L48 82 Q19 51 21 21 Z", "#ffffff", ` opacity="0.16"`);
  s += stk("M48 16 L48 80", "#4e5a68", 2.4, ` opacity="0.8"`);
  s += stk("M24 36 L72 36", "#4e5a68", 2.4, ` opacity="0.8"`);
  for (const [x, y] of [[24, 22], [72, 22], [48, 14], [27, 50], [69, 50], [48, 76]] as const) s += circle(x, y, 2.2, "#e8eef4", ol(1));
  const [bg2, bf] = rad([[0, "#fff6c8"], [0.5, GOLD], [1, GOLD_DK]]);
  s += `<defs>${bg2}</defs>` + circle(48, 36, 8, bf, S) + sparkle(48, 36, 4.5, "#fffbe0");
  s += gloss(34, 26, 6, 2.6, -35, 0.55);
  return s;
}

/** NUM-5: Sapphire's Dragon-Scale Shield: blue overlapping scales, silver-blue rim, crystal boss. */
function shieldDragon(): string {
  const [rg, rf] = lin([[0, "#7fd0ff"], [0.5, "#2a6ad0"], [1, "#0c2a64"]], "d");
  let s = "<defs>" + rg + "</defs>" + shadow(48, 88, 26, 4);
  s += path("M48 8 L80 16 Q82 54 48 88 Q14 54 16 16 Z", "#9fc4e0", S);
  s += path("M48 13 L75 20 Q77 52 48 82 Q19 52 21 20 Z", rf, ol(1.4));
  for (let row = 0; row < 6; row++) {
    const y = 22 + row * 10;
    for (let c = -3; c <= 3; c++) {
      const x = 48 + c * 9 + (row % 2 ? 4.5 : 0);
      const span = 26 - row * 3.2;
      if (Math.abs(x - 48) > span) continue;
      s += path("M" + (x - 5) + " " + y + " Q" + (x - 5) + " " + (y + 7) + " " + x + " " + (y + 8) + " Q" + (x + 5) + " " + (y + 7) + " " + (x + 5) + " " + y, "none", ' stroke="#bfe8ff" stroke-width="1.3" opacity="0.7"');
    }
  }
  s += circle(48, 40, 7, "#7fe6ff", S) + sparkle(48, 40, 4, "#ffffff");
  s += gloss(34, 26, 6, 2.6, -35, 0.55);
  return s;
}

function heroBow(): string {
  return shadow(48, 88, 22, 4) + starterBow84();
}

function arrowBundle(fire = false): string {
  const one = (dx: number, deg: number) => g(`translate(${48 + dx} 50) rotate(${deg}) translate(-48 -50)`,
    rect(46, 18, 4, 62, "#b98a52", 1.5, ol(1.6)) +
    (fire
      ? path("M48 4 Q56 12 53 20 L43 20 Q40 12 48 4 Z", "#ff7a1e", ol(1.4)) + path("M48 9 Q52 14 50 19 L46 19 Q44 14 48 9 Z", "#ffe27a")
      : path("M48 4 L55 18 L48 15 L41 18 Z", "#d8e0ea", ol(1.4)) + path("M48 6 L48 15 L43.5 16.5 Z", "#ffffff", ` opacity="0.7"`)) +
    path("M46 62 L38 74 L46 72 Z", fire ? "#ffb060" : "#e8483a", ol(1.2)) + path("M50 62 L58 74 L50 72 Z", fire ? "#ffd27a" : "#f4efe0", ol(1.2)) +
    path("M46 70 L40 82 L46 79 Z", fire ? "#ffb060" : "#e8483a", ol(1.2)) + path("M50 70 L56 82 L50 79 Z", fire ? "#ffd27a" : "#f4efe0", ol(1.2)));
  return shadow(48, 88, 24, 4) + one(-13, -16) + one(13, 16) + one(0, 0) +
    path("M32 50 Q48 56 64 50 L63 60 Q48 66 33 60 Z", "#6a3f22", ol(1.8)) + stk("M36 56 Q48 61 60 56", "#c8955a", 1.4);
}

function slingshot(): string {
  const [gd, f] = lin([[0, WOOD_HI], [0.5, WOOD], [1, WOOD_DK]], "h");
  let s = `<defs>${gd}</defs>` + shadow(48, 90, 18, 4);
  s += path("M43 92 L53 92 L52 54 L44 54 Z", f, S);
  s += path("M45 56 Q40 40 24 16 L32 10 Q46 34 49 50 Z", f, S);
  s += path("M51 56 Q56 40 72 16 L64 10 Q50 34 47 50 Z", f, S);
  s += stk("M28 14 Q36 30 42 44", "#ffffff", 1.4, ` opacity="0.3"`);
  s += stk("M28 13 L42 32", "#3a2414", 3.2) + stk("M28 13 L42 32", "#d8a050", 1.6);
  s += stk("M68 13 L54 32", "#3a2414", 3.2) + stk("M68 13 L54 32", "#d8a050", 1.6);
  s += path("M38 30 L58 30 L56 44 L40 44 Z", "#7a4a26", S);
  s += gloss(48, 36, 6, 2.5, 0, 0.25);
  s += rect(43, 80, 10, 4, "#c8402a", 1, ol(1.2));
  return s;
}

function boomerang(): string {
  const gr = lin([[0, "#f0c890"], [0.5, "#c08a4a"], [1, "#6e4622"]], "d");
  // a wide V: two flat wooden wings meeting at a rounded elbow
  let s = "<defs>" + gr[0] + "</defs>" + shadow(48, 88, 30, 4);
  s += g("translate(10 -4) rotate(-12 48 50)",
    path("M14 26 Q20 20 28 24 L64 42 Q70 46 66 52 L40 86 Q34 92 28 86 Q26 82 30 76 L52 50 L22 38 Q12 34 14 26 Z", gr[1], S) +
    stk("M20 27 L60 45", "#fff0c8", 2.2, ' opacity="0.65"') +
    stk("M24 30 L30 33", "#c8402a", 3.6) + stk("M34 82 L38 77", "#3a7ac8", 3.6) +
    circle(60, 48, 2.2, "#5a3a1e", ' opacity="0.7"'));
  return s;
}

function bombRound(): string {
  const [gd, f] = rad([[0, "#6a6a66"], [0.45, "#33332f"], [1, "#101010"]], 0.35, 0.3, 0.75);
  let s = `<defs>${gd}</defs>` + shadow(46, 86, 26, 4);
  s += circle(46, 54, 30, f, S);
  s += gloss(36, 42, 8, 5, -35, 0.45);
  s += rect(39, 18, 14, 9, "#8a7040", 2, S);
  s += stk("M52 20 Q62 14 66 8", "#c8a070", 3.4);
  s += circle(67, 7, 5, "#ff9a2a", ` opacity="0.5"`) + sparkle(67, 7, 6, "#ffe9a0") ;
  s += path("M30 62 Q46 70 62 62 L60 68 Q46 75 32 68 Z", "#c8a040", ` opacity="0.0"`);
  return s;
}

function bombSquare(): string {
  const [gd, f] = lin([[0, "#4a4a48"], [0.5, "#2a2a28"], [1, "#101010"]], "d");
  let s = `<defs>${gd}</defs>` + shadow(48, 88, 26, 4);
  s += rect(20, 26, 56, 56, f, 6, S);
  s += rect(20, 48, 56, 8, GOLD, 0, ol(1.2)) + rect(44, 26, 8, 56, GOLD, 0, ol(1.2));
  for (const [x, y] of [[27, 33], [69, 33], [27, 75], [69, 75]] as const) s += circle(x, y, 3, "#e0b23c", ol(1.2));
  s += stk("M48 26 L48 16", "#c8a070", 3) + sparkle(48, 12, 6, "#ffe9a0");
  s += gloss(30, 36, 5, 2.5, -30, 0.3);
  return s;
}

add("shield", shieldWood());
add("shieldSteel", shieldSteel(), "#1c2028");
add("shieldDragon", shieldDragon(), "#101c30");
add("bow", heroBow());
add("arrows", arrowBundle(false));
add("fireArrows", arrowBundle(true), "#2a1610");
add("sling", slingshot());
add("boom", boomerang());
add("bomb", bombRound());
add("bombSquare", bombSquare());


// ================================================================ NUM-76 part 2: food, materials, bottles, outfits, key items

/** Shaded shape: a path filled with a soft radial gradient and outlined. */
function blob(d: string, l: string, m: string, dk: string, cx = 0.36, cy = 0.3): string {
  const gr = rad([[0, l], [0.55, m], [1, dk]], cx, cy, 0.78);
  return "<defs>" + gr[0] + "</defs>" + path(d, gr[1], S);
}
function ball(cx: number, cy: number, r: number, l: string, m: string, dk: string): string {
  const gr = rad([[0, l], [0.55, m], [1, dk]]);
  return "<defs>" + gr[0] + "</defs>" + circle(cx, cy, r, gr[1], S) + gloss(cx - r * 0.38, cy - r * 0.4, r * 0.3, r * 0.17, -35, 0.7);
}
const steam = (x: number, y: number) =>
  stk("M" + x + " " + y + " q-4 -6 0 -11 q4 -5 0 -11", "#fff6e6", 2.6, ' opacity="0.65"') +
  stk("M" + (x + 12) + " " + (y + 2) + " q-4 -6 0 -11 q4 -5 0 -10", "#fff6e6", 2.2, ' opacity="0.5"');
const plate = (cy = 74) => ellipse(48, cy, 36, 10, "#e9e1cf", S) + ellipse(48, cy - 1.5, 27, 6, "#f8f3e6") + ellipse(48, cy + 1, 27, 5, "#d6ccb6", ' opacity="0.5"');

const APPLE = "M48 32 Q34 20 22 34 Q14 50 24 70 Q34 86 48 80 Q62 86 72 70 Q82 50 74 34 Q62 20 48 32 Z";
function apple(baked = false): string {
  let s = shadow(48, 86, 24, 4);
  if (baked) s += plate(78);
  s += blob(APPLE, baked ? "#f0a060" : "#ff9a8a", baked ? "#b8501e" : "#d8283a", baked ? "#5a200c" : "#7a1018");
  s += stk("M48 32 Q47 24 50 16", "#5a3a1e", 3.4);
  if (!baked) s += path("M50 22 Q60 12 70 16 Q62 26 50 22 Z", "#5fb040", ol(1.4)) + stk("M52 21 Q60 17 66 17", "#a8e070", 1.2);
  s += gloss(32, 44, 6, 10, 20, baked ? 0.35 : 0.6);
  if (baked) s += path("M36 40 Q40 36 44 40", "none", ' stroke="#ffd8a0" stroke-width="2" opacity="0.8"') + circle(58, 52, 2, "#ffd080", ' opacity="0.8"') + steam(40, 20);
  return s;
}
function mushroom(): string {
  let s = shadow(48, 86, 22, 4);
  s += blob("M40 54 Q38 72 36 82 Q48 88 60 82 Q58 72 56 54 Z", "#fffaf0", "#efe4cc", "#b8a888");
  s += blob("M14 54 Q14 22 48 18 Q82 22 82 54 Q70 60 48 58 Q26 60 14 54 Z", "#ff8a7a", "#d8283a", "#7a1018");
  s += ellipse(30, 38, 6, 4.5, "#fff6ea", ol(1.2)) + ellipse(52, 30, 7, 5, "#fff6ea", ol(1.2)) + ellipse(68, 44, 5, 4, "#fff6ea", ol(1.2)) + ellipse(44, 48, 4, 3, "#fff6ea", ol(1.1));
  s += gloss(28, 30, 8, 3.5, -25, 0.45);
  return s;
}
function fish(cooked = false): string {
  let s = shadow(48, 84, 30, 4);
  if (cooked) s += plate(76);
  const body = "M14 50 Q30 28 56 32 Q70 34 76 44 L90 32 Q88 50 90 66 L76 56 Q68 68 52 68 Q28 70 14 50 Z";
  s += cooked ? blob(body, "#ffd890", "#d0883a", "#6a3a12") : blob(body, "#d8f4ff", "#5aa8c8", "#22546e");
  if (!cooked) {
    s += path("M40 34 Q48 24 58 32 Z", "#3a7a9a", ol(1.4));
    s += stk("M30 58 Q46 64 62 58", "#eaf8ff", 2, ' opacity="0.7"');
    for (const x of [40, 50, 60]) s += stk("M" + x + " 40 q-3 6 0 12", "#2a6a8a", 1.3, ' opacity="0.55"');
  } else {
    for (const x of [36, 48, 60]) s += stk("M" + x + " 38 L" + (x - 6) + " 62", "#5a2a0c", 3, ' opacity="0.75"');
    s += steam(40, 26);
  }
  s += circle(26, 46, 4.4, "#ffffff", ol(1.2)) + circle(27, 46, 2, INK);
  s += gloss(36, 38, 8, 3, -15, 0.45);
  return s;
}
function banana(roast = false): string {
  let s = shadow(48, 84, 28, 4);
  if (roast) s += plate(78);
  const d = "M18 30 Q22 66 52 72 Q74 74 84 60 Q70 62 56 58 Q34 50 28 26 Z";
  s += roast ? blob(d, "#f0b060", "#a8601e", "#4a2208") : blob(d, "#fff4a0", "#f2c83a", "#a8781a");
  s += rect(15, 22, 10, 8, roast ? "#3a2210" : "#6a8a2a", 2, ol(1.6));
  s += stk("M26 34 Q32 56 54 64", roast ? "#ffd890" : "#fffbe0", 2, ' opacity="0.75"');
  if (roast) s += stk("M40 56 l4 -6 M52 62 l3 -6 M62 64 l2 -6", "#2a1406", 2.4) + steam(44, 28);
  else s += circle(84, 60, 2.6, "#5a3a1a", ol(1));
  return s;
}
function flower(): string {
  let s = shadow(48, 88, 18, 4);
  s += stk("M48 50 Q46 70 48 88", INK, 6.4) + stk("M48 50 Q46 70 48 88", "#4f9a38", 3);
  s += path("M47 72 Q34 64 28 70 Q36 80 47 76 Z", "#5fb040", ol(1.3));
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * Math.PI / 180;
    const x = 48 + Math.cos(a) * 14, y = 34 + Math.sin(a) * 14;
    s += g("rotate(" + (i * 72) + " " + x.toFixed(1) + " " + y.toFixed(1) + ")", blob("M" + x.toFixed(1) + " " + (y - 11).toFixed(1) + " q11 6 0 22 q-11 -16 0 -22 Z", "#ffe0f0", "#ff8cc4", "#c03a7a", 0.4, 0.2));
  }
  s += ball(48, 34, 7, "#fff6b0", "#f0c030", "#a87810");
  return s;
}
const HEART = "M48 30 C42 16 18 16 18 38 C18 56 36 68 48 82 C60 68 78 56 78 38 C78 16 54 16 48 30 Z";
function heartfruit(): string {
  return circle(48, 50, 38, "#ff5a8a", ' opacity="0.2"') + shadow(48, 88, 22, 4) + blob(HEART, "#ffb0c8", "#e02a5a", "#7a0a2a") +
    path("M48 30 Q46 20 52 12", "none", ' stroke="#4a6a2a" stroke-width="3.4" stroke-linecap="round"') + path("M51 16 Q60 8 68 12 Q60 20 51 16 Z", "#5fb040", ol(1.3)) +
    gloss(32, 34, 6, 9, 30, 0.6) + sparkle(70, 24, 5) + sparkle(24, 64, 3.5);
}
function meat(roast = false): string {
  let s = shadow(48, 86, 28, 4);
  if (roast) s += plate(78);
  s += g("rotate(-30 48 50)",
    rect(56, 44, 26, 9, "#f4ecd8", 4, S) + circle(84, 44, 6, "#f4ecd8", S) + circle(84, 54, 6, "#f4ecd8", S) +
    (roast ? blob("M14 48 Q14 26 36 26 Q58 26 62 48 Q58 70 36 70 Q14 70 14 48 Z", "#e8a060", "#a8501e", "#4a1a08")
      : blob("M14 48 Q14 26 36 26 Q58 26 62 48 Q58 70 36 70 Q14 70 14 48 Z", "#ffb0a8", "#e05a5a", "#8a1a24")) +
    (roast ? stk("M24 40 l18 -6 M22 52 l22 -7 M28 62 l16 -5", "#5a2208", 2.6, ' opacity="0.7"') : stk("M24 42 Q34 36 44 42 M22 54 Q34 48 48 54", "#ffd0c8", 2, ' opacity="0.7"')) +
    gloss(26, 36, 7, 3.5, -10, 0.5));
  if (roast) s += steam(30, 24);
  return s;
}
function egg(): string {
  return shadow(48, 86, 18, 4) + blob("M48 14 Q72 16 72 52 Q72 82 48 82 Q24 82 24 52 Q24 16 48 14 Z", "#ffffff", "#f4ead4", "#b8a888") +
    circle(56, 60, 2, "#d8c8a8", ' opacity="0.7"') + circle(40, 66, 1.6, "#d8c8a8", ' opacity="0.7"') + gloss(38, 34, 5, 10, 20, 0.85);
}
function friedEgg(): string {
  return shadow(48, 84, 32, 5) + blob("M16 52 Q12 30 34 28 Q44 16 62 24 Q84 26 82 48 Q86 68 64 72 Q48 82 32 72 Q14 70 16 52 Z", "#ffffff", "#f8f4ea", "#d0c8b6") +
    ball(46, 48, 13, "#fff0a0", "#f8b020", "#b86a08") + steam(60, 26);
}
function skewer(): string {
  let s = shadow(48, 86, 26, 4);
  s += g("rotate(35 48 50)", stk("M48 4 L48 92", INK, 6) + stk("M48 4 L48 92", "#d8b070", 3) +
    [22, 44, 66].map((y) => blob("M34 " + y + " Q34 " + (y - 14) + " 48 " + (y - 14) + " Q62 " + (y - 14) + " 62 " + y + " Q48 " + (y + 4) + " 34 " + y + " Z", "#ff9a6a", "#c8401e", "#5a1808") +
      rect(43, y, 10, 7, "#f0e0c0", 2, ol(1.4)) + circle(42, y - 7, 2, "#ffe8d0")).join(""));
  return s + steam(66, 20);
}
function cup(tea: string): string {
  let s = shadow(48, 86, 26, 4) + ellipse(48, 80, 30, 7, "#e9e1cf", S);
  s += path("M68 46 Q84 46 80 60 Q76 68 66 64", "none", ' stroke="' + INK + '" stroke-width="7"') + stk("M68 46 Q84 46 80 60 Q76 68 66 64", "#f4ecd8", 3.4);
  s += blob("M22 40 L74 40 Q72 70 60 78 L36 78 Q24 70 22 40 Z", "#ffffff", "#ece4d2", "#a8a08c");
  s += ellipse(48, 41, 26, 5.5, tea, ol(1.6)) + ellipse(44, 40, 10, 2, "#ffffff", ' opacity="0.35"');
  s += path("M30 56 Q36 50 42 56 Q36 62 30 56 Z", "#ff8cc4", ol(1.1));
  return s + steam(40, 30);
}
function pot(): string {
  let s = shadow(48, 88, 30, 4);
  s += blob("M14 44 L82 44 Q80 76 64 84 L32 84 Q16 76 14 44 Z", "#7a7a80", "#3e3e44", "#141418");
  s += ellipse(48, 44, 34, 8, "#2a2a2e", S) + ellipse(48, 45, 29, 6, "#c86a2a") + circle(38, 44, 4, "#f0b040", ol(1)) + circle(56, 46, 3.5, "#8ac04a", ol(1)) + circle(48, 42, 3, "#e8d0a0", ol(1));
  s += rect(8, 46, 9, 5, "#3e3e44", 2, S) + rect(79, 46, 9, 5, "#3e3e44", 2, S);
  s += gloss(26, 58, 4, 9, 10, 0.35);
  return s + steam(38, 30);
}
function bottleArt(liquid: string | null, cork = "#c8955a", tall = false, label?: string): string {
  const top = tall ? 14 : 22;
  let s = shadow(48, 88, 20, 4);
  const body = "M40 " + (top + 10) + " L56 " + (top + 10) + " L56 " + (top + 20) + " Q72 " + (top + 28) + " 70 52 L70 80 Q70 86 64 86 L32 86 Q26 86 26 80 L26 52 Q24 " + (top + 28) + " 40 " + (top + 20) + " Z";
  s += path(body, "#cfe6f0", S + ' fill-opacity="0.55"');
  if (liquid) {
    const gr = lin([[0, "#ffffff", 0.5], [0.3, liquid], [1, liquid]], "v");
    s += "<defs>" + gr[0] + "</defs>" + path("M28 52 L68 52 L68 80 Q68 84 64 84 L32 84 Q28 84 28 80 Z", gr[1]);
    s += ellipse(48, 52, 20, 3, "#ffffff", ' opacity="0.35"');
  }
  s += path(body, "none", S);
  s += rect(39, top, 18, 11, cork, 2.5, S) + stk("M42 " + (top + 3) + " L54 " + (top + 3), "#ffe0b0", 1.4, ' opacity="0.7"');
  s += stk("M32 56 L32 78", "#ffffff", 3.4, ' opacity="0.7"') + stk("M36 " + (top + 26) + " Q34 " + (top + 30) + " 33 50", "#ffffff", 2, ' opacity="0.6"');
  if (label) s += rect(36, 60, 24, 14, label, 2, ol(1.3)) + stk("M40 66 L56 66", "#5a3a1e", 1.4, ' opacity="0.7"');
  return s;
}

// ---- mixed dishes: a bowl of fresh pieces (raw) or a golden pie / stew dish (cooked), in the recipe's colours
function mixDish(colors: string[], cooked: boolean, salt: number): string {
  const shade = (c: string) => {
    const v = parseInt(c.slice(1), 16);
    const f = (k: number, m: number) => Math.max(0, Math.min(255, Math.round(((v >> k) & 255) * m)));
    const h = (m: number) => "#" + [16, 8, 0].map((k) => f(k, m).toString(16).padStart(2, "0")).join("");
    return [h(1.35), c, h(0.5)];
  };
  let s = shadow(48, 86, 34, 5);
  if (!cooked) {
    s += blob("M10 50 L86 50 Q84 78 60 84 L36 84 Q12 78 10 50 Z", "#ffffff", "#d8e8f0", "#7a98a8");
    s += stk("M16 62 Q48 72 80 62", "#3a7ac8", 2.2, ' opacity="0.6"');
    const spots = [[30, 46], [48, 42], [64, 46], [38, 52], [56, 52], [46, 36], [70, 52], [24, 52]];
    spots.forEach(([x, y], i) => {
      const c = colors[(i + salt) % colors.length]!;
      const p = shade(c);
      s += ball(x!, y!, 7.5 - (i % 3), p[0]!, p[1]!, p[2]!);
    });
    s += path("M60 32 Q66 24 74 26 Q68 34 60 32 Z", "#5fb040", ol(1.2));
    s += ellipse(48, 50, 38, 6, "none", S);
  } else {
    s += blob("M12 52 L84 52 L78 80 Q48 88 18 80 Z", "#d8a070", "#9a5a2a", "#4a2408");
    s += blob("M12 52 Q48 30 84 52 Q48 64 12 52 Z", "#ffe0a0", "#e0a048", "#8a5418");
    const spots = [[32, 50], [48, 46], [64, 50], [42, 54], [56, 54]];
    spots.forEach(([x, y], i) => {
      const c = colors[(i + salt) % colors.length]!;
      const p = shade(c);
      s += ball(x!, y!, 4.5, p[0]!, p[1]!, p[2]!);
    });
    s += stk("M22 50 Q48 36 74 50", "#fff0c8", 2.4, ' opacity="0.75"') + stk("M30 46 L36 56 M46 42 L50 56 M62 46 L58 56", "#b0702a", 2.2, ' opacity="0.8"');
    s += steam(36, 30);
  }
  return s;
}

// ---- materials
function bone(): string {
  const d = "M24 26 Q14 18 18 28 Q8 32 18 38 L58 70 Q54 80 64 78 Q70 88 74 78 Q86 78 78 70 Q86 62 76 62 L36 30 Q38 20 30 22 Q28 16 24 26 Z";
  return shadow(48, 86, 28, 4) + blob(d, "#ffffff", "#ece2c8", "#a8987a") + stk("M28 34 L66 68", "#ffffff", 2, ' opacity="0.7"') + circle(68, 72, 1.8, "#c8b890");
}
function horn(): string {
  let s = shadow(48, 86, 26, 4);
  s += blob("M22 80 Q20 50 40 32 Q58 16 78 12 Q66 26 60 42 Q50 62 44 82 Q32 88 22 80 Z", "#fff6e0", "#c8a878", "#5a3e22");
  for (const [x, y] of [[30, 66], [38, 52], [48, 40], [60, 28]] as const) s += stk("M" + (x - 6) + " " + (y + 2) + " Q" + x + " " + (y + 6) + " " + (x + 8) + " " + (y - 2), "#6a4a28", 1.6, ' opacity="0.6"');
  return s + stk("M30 76 Q30 52 46 38", "#ffffff", 2, ' opacity="0.5"');
}
function tooth(): string {
  return shadow(48, 86, 18, 4) + blob("M30 18 Q48 10 66 18 Q68 34 60 50 Q54 66 48 86 Q42 66 36 50 Q28 34 30 18 Z", "#ffffff", "#efe8d8", "#a8a090") +
    path("M30 18 Q48 10 66 18 Q60 26 48 24 Q36 26 30 18 Z", "#d8c8a8", ol(1.4)) + stk("M40 30 Q42 50 47 72", "#ffffff", 2.4, ' opacity="0.8"');
}
function scaleArt(): string {
  return shadow(48, 86, 22, 4) + blob("M48 10 Q76 20 76 46 Q74 72 48 86 Q22 72 20 46 Q20 20 48 10 Z", "#d0ffd8", "#3aaa78", "#0e4a3a") +
    stk("M48 16 L48 80", "#0e4a3a", 2, ' opacity="0.6"') + stk("M30 34 Q48 44 66 34 M28 52 Q48 62 68 52", "#9af0c8", 1.8, ' opacity="0.6"') +
    gloss(36, 28, 5, 10, 20, 0.6) + sparkle(64, 24, 4, "#ffffff", 0.9);
}
function woodBundle(): string {
  let s = shadow(48, 86, 34, 5);
  const log = (y: number, x0: number) => {
    const gr = lin([[0, "#c8955a"], [0.5, "#8a5a30"], [1, "#3e2410"]], "v");
    return "<defs>" + gr[0] + "</defs>" + rect(x0, y - 9, 62, 18, gr[1], 8, S) + ellipse(x0 + 62, y, 8, 9, "#e8c890", S) +
      circle(x0 + 62, y, 5, "none", ' stroke="#a8784a" stroke-width="1.4"') + circle(x0 + 62, y, 2, "#a8784a");
  };
  s += log(66, 12) + log(48, 20) + log(30, 10);
  s += stk("M38 20 L38 76", INK, 6) + stk("M38 20 L38 76", "#d8b060", 3);
  return s;
}
function rockArt(): string {
  return shadow(48, 84, 32, 5) + blob("M14 64 Q12 40 30 28 Q48 16 68 26 Q86 36 84 60 Q78 78 52 80 Q24 80 14 64 Z", "#d8d2c8", "#8a847a", "#3a3630") +
    stk("M40 36 l6 10 l-4 8 M62 50 l-8 6", "#4a4640", 1.8, ' opacity="0.7"') + gloss(34, 38, 9, 4, -25, 0.45) + circle(66, 66, 2.4, "#6a645a", ' opacity="0.6"');
}
function glimmerStar(): string {
  const P = (cx: number, cy: number, R: number, r: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 - (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? R : r;
      pts.push((cx + Math.cos(a) * rr).toFixed(1) + "," + (cy - Math.sin(a) * rr).toFixed(1));
    }
    return pts.join(" ");
  };
  const gr = lin([[0, "#ffe6a8"], [0.5, "#f2a33c"], [1, "#c9741a"]], "v");
  let s = "<defs>" + gr[0] + "</defs>" + shadow(48, 86, 26, 4);
  s += poly(P(48, 48, 42, 14), "#a85a10", S);
  s += poly(P(48, 48, 38, 12.5), gr[1]);
  s += poly(P(48, 48, 24, 8), "#ffd27a", ' opacity="0.7"');
  s += poly(P(42, 40, 11, 3.2), "#fff8e4", ' opacity="0.85"');
  return s + sparkle(74, 18, 5) + sparkle(20, 72, 3.5, "#ffffff", 0.8);
}

function gem(l: string, m: string, dk: string, hex = false): string {
  let s = shadow(48, 88, 18, 4);
  if (hex) {
    s += poly("48,8 72,26 72,70 48,88 24,70 24,26", dk, S);
    s += poly("48,16 64,30 64,66 48,80 32,66 32,30", m);
    s += poly("48,8 72,26 64,30 48,16", l) + poly("24,26 48,8 48,16 32,30", "#ffffff", ' opacity="0.55"');
    s += poly("32,30 48,16 48,80 32,66", l, ' opacity="0.55"');
  } else {
    s += poly("48,10 76,40 48,88 20,40", dk, S);
    s += poly("48,10 62,40 48,88", m) + poly("48,10 34,40 48,88", l, ' opacity="0.85"');
    s += poly("20,40 34,40 48,10", "#ffffff", ' opacity="0.45"') + poly("34,40 62,40 48,52", "#ffffff", ' opacity="0.35"');
  }
  return s + sparkle(36, 30, 5) + sparkle(62, 64, 3, "#ffffff", 0.8);
}

// ---- key items and gear
function keyArt(): string {
  const gr = lin([[0, GOLD_HI], [0.5, GOLD], [1, GOLD_DK]], "d");
  let s = "<defs>" + gr[0] + "</defs>" + shadow(48, 86, 26, 4);
  s += g("rotate(-35 48 50)", circle(48, 22, 14, gr[1], S) + circle(48, 22, 6, "#2a2218", ol(1.6)) + rect(44, 34, 8, 50, gr[1], 2, S) +
    rect(52, 64, 12, 6, gr[1], 1, S) + rect(52, 74, 9, 6, gr[1], 1, S) + gloss(42, 16, 4, 2, -30, 0.8) + stk("M46 40 L46 80", "#fff6c8", 1.4, ' opacity="0.7"'));
  return s;
}
function compassArt(): string {
  let s = shadow(48, 88, 26, 4) + ball(48, 52, 32, GOLD_HI, GOLD, GOLD_DK);
  s += rect(42, 12, 12, 10, GOLD, 3, S) + circle(48, 52, 24, "#fff8e8", ol(1.8));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s += stk("M" + (48 + Math.cos(a) * 19).toFixed(1) + " " + (52 + Math.sin(a) * 19).toFixed(1) + " L" + (48 + Math.cos(a) * 22).toFixed(1) + " " + (52 + Math.sin(a) * 22).toFixed(1), "#8a6a3a", 1.6); }
  s += poly("48,32 54,52 48,52", "#e0382a", ol(1.1)) + poly("48,32 42,52 48,52", "#ff6a5a", ol(1.1)) + poly("48,72 54,52 42,52", "#d8d8e0", ol(1.1));
  return s + circle(48, 52, 3, GOLD, ol(1.1)) + gloss(36, 40, 7, 3.5, -35, 0.5);
}
function mapArt(secret = false): string {
  let s = shadow(48, 88, 34, 4);
  s += blob("M10 22 L34 14 L60 22 L86 14 L86 76 L60 84 L34 76 L10 84 Z", "#fff4d0", "#e4cc94", "#a88a50");
  s += path("M34 14 L60 22 L60 84 L34 76 Z", "#c8aa70", ' opacity="0.45"');
  s += stk("M18 66 Q28 50 40 54 Q52 58 58 44", "#8a5a30", 2, ' stroke-dasharray="3 3"');
  s += path("M18 30 Q28 26 30 36 Q22 42 18 30 Z", "#5fa050", ol(1)) + path("M64 30 Q76 26 78 40 Q66 44 64 30 Z", "#7ab8d8", ol(1));
  if (secret) s += circle(66, 58, 9, "none", ' stroke="#2a6a9a" stroke-width="3.4"') + circle(66, 58, 3, "#2a6a9a");
  else s += stk("M54 40 l8 8 M62 40 l-8 8", "#c83a2a", 3);
  return s;
}
function staffArt(): string {
  let s = circle(48, 20, 18, "#b8f08a", ' opacity="0.3"') + shadow(48, 90, 14, 3);
  s += g("rotate(14 48 50)", rect(44.5, 24, 7, 68, WOOD, 3, S) + stk("M46.5 28 L46.5 88", WOOD_HI, 1.4, ' opacity="0.6"') +
    stk("M48 28 Q30 16 38 6 Q50 2 58 12 Q60 22 50 26", INK, 8) + stk("M48 28 Q30 16 38 6 Q50 2 58 12 Q60 22 50 26", "#7a5430", 4.4) +
    rect(43, 44, 10, 5, GOLD, 1.5, ol(1.2)) + rect(43, 66, 10, 5, GOLD, 1.5, ol(1.2)) + ball(48, 16, 7, "#f0ffd8", "#8ad85a", "#2a7a2a"));
  return s + sparkle(70, 14, 4, "#e8ffd0") + sparkle(26, 30, 3, "#e8ffd0");
}
function crownArt(): string {
  const gr = lin([[0, GOLD_HI], [0.5, GOLD], [1, GOLD_DK]], "v");
  return "<defs>" + gr[0] + "</defs>" + shadow(48, 84, 30, 4) +
    path("M14 72 L14 34 L30 50 L48 22 L66 50 L82 34 L82 72 Z", gr[1], S) + rect(12, 66, 72, 12, GOLD, 3, S) +
    circle(14, 32, 4, GOLD_HI, ol(1.3)) + circle(48, 20, 4.4, GOLD_HI, ol(1.3)) + circle(82, 32, 4, GOLD_HI, ol(1.3)) +
    ball(30, 72, 4, "#ffa0a0", "#d02a2a", "#6a0a0a") + ball(48, 72, 4.6, "#a0c8ff", "#2a62d0", "#0a2a6a") + ball(66, 72, 4, "#a0ffb8", "#2aa84a", "#0a5a1a") +
    stk("M22 46 L22 64", "#fff6c8", 2.4, ' opacity="0.6"') + sparkle(64, 34, 4);
}
function skullMask(): string {
  return shadow(48, 88, 24, 4) + blob("M20 46 C20 18 76 18 76 46 C76 62 68 76 48 80 C28 76 20 62 20 46 Z", "#ffffff", "#ece2cc", "#9a8e78") +
    ellipse(36, 50, 8, 9, "#1a1420", ol(1.4)) + ellipse(60, 50, 8, 9, "#1a1420", ol(1.4)) + circle(37, 48, 2, "#b47aff") + circle(61, 48, 2, "#b47aff") +
    path("M48 58 L44 66 L52 66 Z", "#2a2028") + stk("M36 72 L60 72", "#2a2028", 2) + stk("M40 70 L40 75 M46 70 L46 76 M52 70 L52 76 M58 70 L58 75", "#2a2028", 1.4) +
    gloss(32, 32, 8, 4, -25, 0.55);
}
// NUM-116: the hero's Harp icon (was the Reed Flute).
function fluteArt(): string {
  const gr = lin([[0, "#e0aa62"], [0.5, "#b07a3c"], [1, "#6a4218"]], "v");
  let s = "<defs>" + gr[0] + "</defs>" + shadow(48, 88, 32, 4);
  s += path("M22 80 L34 82 L40 18 L24 16 Z", gr[1], S);
  s += stk("M29 74 L33 22", "#f0c888", 2, ' opacity="0.6"');
  s += path("M32 20 Q46 2 74 12 Q84 17 78 27 L71 24 Q75 18 62 13 Q46 10 39 24 Z", gr[1], S);
  s += path("M72 15 L81 17 L76 82 L67 82 Z", gr[1], S);
  s += circle(76, 14, 5.5, "#e8bc6a", S);
  s += path("M18 78 L80 81 L79 89 L17 86 Z", "#8a5828", S);
  for (const [x0, y0, x1] of [[43, 19, 42], [50, 16, 49], [57, 15, 56], [64, 17, 63], [70, 21, 69]] as const) s += stk("M" + x0 + " " + y0 + " L" + x1 + " 80", STRING, 1.8);
  s += ball(86, 40, 3.4, "#ffd6e2", "#ffb3c7", "#c0607a") + stk("M89 38 L89 26", "#ffb3c7", 2);
  return s;
}
function whistleArt(): string {
  let s = circle(66, 30, 16, "#fff27a", ' opacity="0.25"') + shadow(44, 84, 26, 4);
  s += blob("M14 52 Q14 36 30 36 L68 36 Q78 36 78 46 L78 58 Q78 68 68 68 L30 68 Q14 68 14 52 Z", "#d8a864", "#8a5a2a", "#3a2410");
  s += rect(56, 44, 12, 6, "#2a1a0c", 2) + circle(24, 52, 4, "#3a2410", ol(1)) + stk("M28 42 L66 42", "#ffe0b0", 1.6, ' opacity="0.6"');
  s += stk("M14 52 Q6 58 10 66", "#c8402a", 2.4);
  return s + ball(66, 26, 4, "#ffffc8", "#ffe84a", "#c8a010") + ball(78, 18, 2.6, "#ffffc8", "#ffe84a", "#c8a010") + ball(56, 16, 2.2, "#ffffc8", "#ffe84a", "#c8a010");
}
function lanternArt(): string {
  let s = circle(48, 52, 34, "#ffb040", ' opacity="0.22"') + shadow(48, 88, 22, 4);
  s += stk("M36 18 Q48 2 60 18", INK, 5) + stk("M36 18 Q48 2 60 18", "#6a6a70", 2.4);
  s += rect(30, 16, 36, 10, "#4a4a52", 3, S) + rect(30, 74, 36, 10, "#4a4a52", 3, S);
  const gr = rad([[0, "#fff8d0"], [0.45, "#ffc040"], [1, "#c86a10"]], 0.5, 0.55, 0.6);
  s += "<defs>" + gr[0] + "</defs>" + rect(32, 26, 32, 48, gr[1], 4, S);
  s += path("M48 40 Q56 52 48 62 Q40 52 48 40 Z", "#ffffff", ' opacity="0.85"');
  s += stk("M42 26 L42 74 M54 26 L54 74", "#4a4a52", 2.6);
  return s;
}
function flippersArt(): string {
  const one = (dx: number, deg: number) => g("translate(" + (48 + dx) + " 50) rotate(" + deg + ") translate(-48 -50)",
    blob("M40 14 Q48 10 56 14 L58 40 Q72 62 70 82 Q60 88 48 84 Q36 88 26 82 Q24 62 38 40 Z", "#a8f0ff", "#28a8c8", "#0a4a6a") +
    stk("M40 52 L36 80 M48 52 L48 82 M56 52 L60 80", "#0a5a7a", 1.8, ' opacity="0.6"') + gloss(42, 26, 3, 8, 0, 0.55));
  return shadow(48, 88, 32, 4) + one(-14, -14) + one(14, 14);
}
function gogglesArt(): string {
  let s = shadow(48, 84, 32, 4);
  s += stk("M10 46 Q48 30 86 46", INK, 9) + stk("M10 46 Q48 30 86 46", "#6a4a2a", 5);
  s += circle(32, 52, 16, "#5a5a62", S) + circle(64, 52, 16, "#5a5a62", S) + rect(44, 48, 8, 6, "#5a5a62", 2, ol(1.4));
  s += ball(32, 52, 11, "#d0ffe0", "#3ac878", "#0a5a3a") + ball(64, 52, 11, "#d0ffe0", "#3ac878", "#0a5a3a");
  return s;
}
function clockArt(): string {
  let s = shadow(48, 88, 24, 4);
  s += circle(30, 22, 8, GOLD, S) + circle(66, 22, 8, GOLD, S) + rect(44, 12, 8, 8, GOLD, 2, S);
  s += ball(48, 52, 30, GOLD_HI, GOLD, GOLD_DK) + circle(48, 52, 23, "#fff8e8", ol(1.8));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += circle(48 + Math.cos(a) * 19, 52 + Math.sin(a) * 19, i % 3 ? 1.1 : 1.9, "#5a4020"); }
  s += stk("M48 52 L48 37", INK, 3) + stk("M48 52 L59 57", INK, 2.4) + circle(48, 52, 2.6, "#c83a2a", ol(1));
  return s + stk("M48 84 L40 92 M48 84 L56 92", "#8a6414", 3) + gloss(36, 40, 6, 3, -35, 0.5);
}
function poleArt(): string {
  let s = shadow(48, 88, 30, 4);
  s += stk("M16 86 Q40 46 76 10", INK, 7) + stk("M16 86 Q40 46 76 10", "#b8844a", 3.6) + stk("M16 86 L26 70", INK, 8) + stk("M16 86 L26 70", "#4a6a3a", 5);
  s += circle(34, 66, 4, "#9a9aa2", ol(1.4)) + stk("M76 10 L76 60", "#efe8d8", 1.2) + stk("M76 60 q0 10 -6 8", "#c8d0d8", 1.8);
  return s + ball(76, 50, 5, "#ffb0a0", "#e0382a", "#6a0a0a");
}
function tunicArt(t: string, sash: string, pants: string, boots: string): string {
  const mk = (c: string) => {
    const v = parseInt(c.slice(1), 16);
    const h = (m: number) => "#" + [16, 8, 0].map((k) => Math.max(0, Math.min(255, Math.round(((v >> k) & 255) * m))).toString(16).padStart(2, "0")).join("");
    return [h(1.45), c, h(0.5)] as const;
  };
  const T = mk(t), P = mk(pants), B = mk(boots);
  let s = shadow(48, 90, 24, 4);
  s += blob("M34 62 L46 62 L46 84 L34 84 Z", P[0], P[1], P[2]) + blob("M50 62 L62 62 L62 84 L50 84 Z", P[0], P[1], P[2]);
  s += blob("M30 80 L46 80 L46 90 L28 90 Q26 84 30 80 Z", B[0], B[1], B[2]) + blob("M50 80 L66 80 Q70 84 68 90 L50 90 Z", B[0], B[1], B[2]);
  s += blob("M30 14 L42 10 Q48 18 54 10 L66 14 L84 30 L74 42 L66 36 L68 66 L28 66 L30 36 L22 42 L12 30 Z", T[0], T[1], T[2]);
  s += path("M42 10 Q48 18 54 10 L52 22 Q48 26 44 22 Z", sash, ol(1.3));
  s += rect(28, 50, 40, 7, sash, 1.5, ol(1.4)) + rect(44, 49, 8, 9, GOLD, 1.5, ol(1.3));
  s += stk("M36 22 L34 46", "#ffffff", 2.4, ' opacity="0.35"');
  return s;
}

add("apple", apple());
add("bakedApple", apple(true));
add("mushroom", mushroom());
add("fish", fish());
add("cooked", fish(true));
add("banana", banana());
add("roastBanana", banana(true));
add("flower", flower());
add("heartfruit", heartfruit(), "#2a1820");
add("meat", meat());
add("roastMeat", meat(true));
add("egg", egg());
add("friedEgg", friedEgg());
add("skewer", skewer());
add("flowerTea", cup("#d88a4a"));
add("stew", pot());
add("milk", bottleArt("#fbf8f0", "#c8955a", false, "#7ab8d8"));
add("bottleTea", bottleArt("#c87a2a", "#c8955a"));
add("emptyDrinkBottle", bottleArt(null, "#c8955a"));
add("bottle", bottleArt("#e0382a", "#8a5a30", true));
add("tonic", bottleArt("#f0c040", "#8a5a30", true, "#f4ecd8") + sparkle(66, 30, 4.5));
MIX_DEFS.forEach((d, i) => add(d.id, mixDish(d.colors, d.cooked, i)));
// ---- NUM-124: new creature parts (cartoony, not gory)
function gutsArt(): string {
  let s = shadow(48, 86, 30, 4);
  const d = "M16 70 Q14 50 30 50 Q46 50 46 38 Q46 26 32 26 M16 70 Q30 80 50 72 Q70 64 66 48 Q62 34 78 30";
  s += stk(d, INK, 17);
  s += stk(d, "#8a3fa8", 13);
  s += stk(d, "#c77ade", 8, ' opacity="0.9"');
  s += stk("M20 66 Q22 56 30 55", "#f0c8ff", 2.4, ' opacity="0.8"');
  s += stk("M52 70 Q62 64 62 54", "#f0c8ff", 2.2, ' opacity="0.7"');
  return s;
}
function clawArt(): string {
  return shadow(48, 86, 24, 4) + blob("M28 84 Q18 70 24 52 Q32 26 70 12 Q60 30 62 44 Q64 60 50 74 Q40 84 28 84 Z", "#8a7464", "#4a3a30", "#1e1612") +
    stk("M34 74 Q36 50 58 26", "#c8b4a0", 2.2, ' opacity="0.6"');
}
function featherArt(): string {
  let s = shadow(48, 86, 22, 4);
  s += blob("M30 82 Q22 56 36 34 Q48 16 72 12 Q70 36 60 54 Q50 72 36 84 Z", "#bcd2f4", "#5d7fb8", "#243a66");
  s += stk("M24 90 Q34 76 46 56 Q58 36 70 16", "#e8f0ff", 2.6);
  for (const [x, y, dx, dy] of [[40, 66, -10, -2], [46, 56, 12, 2], [52, 46, -11, -3], [57, 37, 11, 1]] as const)
    s += stk("M" + x + " " + y + " l" + dx + " " + dy, "#2c467a", 1.5, ' opacity="0.55"');
  return s;
}
function shellArt(): string {
  let s = shadow(48, 86, 28, 4);
  s += blob("M14 70 Q14 26 48 22 Q82 26 82 70 Z", "#f4b070", "#c8703a", "#6a3010");
  s += stk("M48 24 L48 70 M30 30 Q26 50 28 70 M66 30 Q70 50 68 70", "#6a3010", 2, ' opacity="0.6"');
  s += rect(12, 68, 72, 8, "#8a4418", 3, S);
  return s + gloss(34, 38, 8, 4, -25, 0.6);
}
function stingerArt(): string {
  return shadow(48, 86, 20, 4) + blob("M30 66 Q28 84 48 84 Q68 84 66 66 Q64 54 48 54 Q32 54 30 66 Z", "#ffe79a", "#d8a430", "#7a5410") +
    blob("M40 58 Q44 36 56 22 Q70 10 78 8 Q70 18 64 30 Q58 44 56 58 Z", "#fff2c0", "#e0b040", "#7a5410") +
    gloss(40, 68, 5, 3, -30, 0.7);
}
function jellyArt(): string {
  let s = shadow(48, 86, 30, 4);
  s += blob("M16 74 Q12 56 24 44 Q30 24 48 24 Q68 22 74 44 Q86 56 80 74 Q66 84 48 82 Q30 84 16 74 Z", "#d8fbff", "#62c8d8", "#1e6a80");
  s += ellipse(40, 52, 4, 5, "#1a3a48") + ellipse(58, 52, 4, 5, "#1a3a48");
  s += circle(41.5, 50, 1.5, "#ffffff") + circle(59.5, 50, 1.5, "#ffffff");
  s += stk("M42 64 Q49 69 56 64", "#1a3a48", 2);
  return s + gloss(34, 36, 7, 4, -30, 0.7);
}
function tuskArt(): string {
  return shadow(48, 86, 26, 4) + blob("M18 84 Q14 60 28 42 Q44 22 80 10 Q66 30 62 46 Q56 68 40 82 Q28 90 18 84 Z", "#ffffff", "#f0e6cc", "#a8987a") +
    stk("M28 76 Q32 56 46 40", "#ffffff", 2.6, ' opacity="0.8"') + stk("M40 78 Q46 62 54 50", "#b8a888", 1.6, ' opacity="0.5"');
}
function silkArt(): string {
  let s = shadow(48, 86, 30, 4);
  s += blob("M14 50 Q14 30 48 28 Q82 30 82 50 Q82 70 48 72 Q14 70 14 50 Z", "#ffffff", "#e6e2f0", "#8a86a0");
  s += stk("M34 30 Q28 50 34 70 M48 28 Q44 50 48 72 M62 30 Q68 50 62 70", "#9a96b0", 2, ' opacity="0.7"');
  s += stk("M82 44 Q90 40 92 30", "#d8d4e8", 1.8);
  return s + gloss(32, 38, 8, 3, -15, 0.7);
}

add("bone", bone());
add("horn", horn());
add("tooth", tooth());
add("scale", scaleArt());
add("guts", gutsArt());
add("claw", clawArt());
add("feather", featherArt());
add("shell", shellArt());
add("stinger", stingerArt());
add("jelly", jellyArt());
add("tusk", tuskArt());
add("silk", silkArt());
add("wood", woodBundle());
add("rock", rockArt());
// NUM-129: a glimmer is a four-point amber sparkle star (it used to be a green six-sided gem).
add("rupee", glimmerStar());
add("emerald", gem("#ffd8a0", "#f07a1a", "#7a2a08"), "#241a12");
add("ruby", gem("#ffb0b0", "#d02a2a", "#5a0a0a"), "#241818");
add("sapphire", gem("#b8dcff", "#2a6ad0", "#0a1e5a"), "#141824");
add("key", keyArt());
add("compass", compassArt());
add("map", mapArt());
add("secretMap", mapArt(true));
add("staff", staffArt(), "#1c2418");
add("crown", crownArt());
add("secretSkull", skullMask(), "#241f2e");
add("flute", fluteArt());
add("whistle", whistleArt(), "#1c2418");
add("lantern", lanternArt());
add("flippers", flippersArt());
add("goggles", gogglesArt());
add("freeze", clockArt());
add("pole", poleArt());
add("tunic", tunicArt("#3f8a3a", "#6a4a2a", "#5a4a32", "#5a3a22"));
add("waterSuit", tunicArt("#2a9a9a", "#1a5a6a", "#1e6a7a", "#1a3a4a"), "#142024");
add("heatSuit", tunicArt("#c8301e", "#5a2a1a", "#8a2a1a", "#3a2a24"), "#2a1610");
for (const o of HERO_OUTFITS) add("outfit-" + o.id, tunicArt(o.tunic, o.sash, o.pants, o.boots));


// ---------------------------------------------------------------- NUM-8 FORAGE: wild foods and materials
function morel(): string {
  let s = shadow(48, 88, 20, 4);
  s += blob("M40 62 Q38 76 37 86 Q48 90 59 86 Q58 76 56 62 Z", "#fff6e2", "#e8d6b0", "#a8906a");
  s += blob("M30 64 Q26 40 36 22 Q44 10 48 10 Q52 10 60 22 Q70 40 66 64 Q48 70 30 64 Z", "#ffe7a0", "#d9a23a", "#7a4e12");
  for (const [x, y, w, h] of [[38, 28, 5, 6], [50, 22, 5, 6], [44, 38, 6, 6], [56, 36, 5, 7], [36, 48, 6, 6], [50, 50, 6, 7], [60, 52, 4, 6], [42, 58, 5, 4]] as const)
    s += ellipse(x, y, w, h, "#6a400e", ' opacity="0.75"') + ellipse(x - 1, y - 1, w * 0.55, h * 0.5, "#a8701e", ' opacity="0.8"');
  s += gloss(38, 30, 4, 9, 15, 0.5);
  return s;
}
function glowshroom(): string {
  let s = circle(48, 50, 40, "#5ad8ff", ' opacity="0.16"') + circle(48, 44, 28, "#a8f0ff", ' opacity="0.14"') + shadow(48, 88, 18, 4);
  s += blob("M44 50 Q42 70 40 86 Q48 90 56 86 Q54 70 52 50 Z", "#f0fcff", "#bfe4ee", "#6a9aa8");
  s += blob("M20 52 Q22 26 48 22 Q74 26 76 52 Q62 46 48 48 Q34 46 20 52 Z", "#d8fbff", "#3cc8f0", "#0e4a7a");
  for (const [x, y] of [[34, 38], [48, 31], [62, 39], [42, 44], [56, 45]] as const) s += circle(x, y, 2.6, "#f4ffb8", ' opacity="0.95"');
  s += sparkle(74, 22, 4, "#e8fbff") + sparkle(22, 70, 3, "#e8fbff");
  return s;
}
function puffball(): string {
  let s = shadow(48, 86, 26, 5);
  s += blob("M18 66 Q14 36 48 30 Q82 36 78 66 Q70 82 48 82 Q26 82 18 66 Z", "#ffffff", "#f1ece0", "#a89e88");
  s += ellipse(62, 70, 9, 6, "#e2d8c2", ' opacity="0.8"') + circle(30, 58, 1.8, "#c8bca4") + circle(44, 46, 1.6, "#c8bca4") + circle(58, 52, 1.8, "#c8bca4") + circle(66, 42, 1.4, "#c8bca4") + circle(38, 68, 1.5, "#c8bca4");
  s += path("M22 80 Q30 74 36 82 Z M60 82 Q68 74 76 80 Z", "#5fb040", ol(1.3));
  s += gloss(34, 42, 9, 5, -25, 0.8);
  return s;
}
function berries(l: string, m: string, dk: string, leaf: string, frost: boolean): string {
  let s = shadow(48, 86, 28, 5);
  s += path("M18 52 Q30 30 48 44 Q38 58 18 52 Z", leaf, ol(1.4)) + path("M78 50 Q66 28 50 42 Q60 56 78 50 Z", leaf, ol(1.4));
  s += stk("M48 44 Q48 30 54 20", "#6a4a22", 3);
  for (const [x, y, r] of [[36, 62, 11], [58, 62, 11], [47, 74, 11], [47, 52, 10], [30, 76, 8], [66, 76, 8]] as const) s += ball(x, y, r, l, m, dk);
  if (frost) s += sparkle(70, 30, 5, "#ffffff") + sparkle(26, 40, 3.5, "#ffffff") + stk("M30 58 l3 -3 M54 58 l3 -3 M44 70 l3 -3", "#ffffff", 1.6, ' opacity="0.85"');
  return s;
}
function honeycomb(): string {
  let s = shadow(48, 86, 28, 5);
  const hex = (cx: number, cy: number, r: number) => {
    const p: string[] = [];
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; p.push((cx + Math.cos(a) * r).toFixed(1) + "," + (cy + Math.sin(a) * r).toFixed(1)); }
    return p.join(" ");
  };
  s += blob("M16 40 Q20 22 48 20 Q78 22 82 42 Q84 70 60 80 Q36 84 20 70 Q12 56 16 40 Z", "#ffe48a", "#f0a81c", "#8a520a");
  for (const [x, y] of [[34, 36], [50, 36], [66, 38], [26, 52], [42, 52], [58, 52], [72, 54], [34, 68], [50, 68], [64, 68]] as const)
    s += poly(hex(x, y, 7), "#c87810", ol(1.4)) + poly(hex(x - 0.8, y - 0.8, 4.2), "#ffcf4a", ' opacity="0.9"');
  s += path("M60 78 Q62 88 58 92 Q54 88 56 80 Z", "#f4b028", ol(1.2));
  s += gloss(30, 30, 8, 3.5, -20, 0.7);
  return s;
}
function sunblossom(): string {
  let s = shadow(48, 88, 18, 4);
  s += stk("M48 54 Q50 72 47 88", INK, 6.4) + stk("M48 54 Q50 72 47 88", "#4f9a38", 3);
  s += path("M49 74 Q62 64 70 70 Q62 80 49 78 Z", "#5fb040", ol(1.3));
  for (let i = 0; i < 12; i++) {
    const a = (i * 30) * Math.PI / 180;
    s += rot(i * 30, 48, 36, path("M48 36 Q43 22 48 10 Q53 22 48 36 Z", i % 2 ? "#ffd23a" : "#ffb21c", ol(1.2)));

  }
  s += ball(48, 36, 10, "#c8803a", "#8a4a14", "#3a1a04");
  for (const [x, y] of [[45, 33], [51, 35], [47, 39], [52, 30]] as const) s += circle(x, y, 1.2, "#ffd890", ' opacity="0.8"');
  return s;
}
function skybell(): string {
  let s = shadow(48, 88, 18, 4);
  s += stk("M40 88 Q38 50 50 22 Q60 14 72 20", INK, 6) + stk("M40 88 Q38 50 50 22 Q60 14 72 20", "#4f9a38", 2.8);
  s += path("M39 70 Q26 62 22 70 Q30 78 39 74 Z", "#5fb040", ol(1.3));
  const bell = (x: number, y: number, k: number) =>
    stk("M" + x + " " + (y - 10) + " l0 6", "#4f9a38", 2) +
    blob("M" + (x - 9) + " " + (y + 10) + " Q" + (x - 9) + " " + (y - 6) + " " + x + " " + (y - 6) + " Q" + (x + 9) + " " + (y - 6) + " " + (x + 9) + " " + (y + 10) + " L" + (x + 5) + " " + (y + 7) + " L" + x + " " + (y + 11) + " L" + (x - 5) + " " + (y + 7) + " Z", "#d8e8ff", k ? "#5a7ef0" : "#4a64d8", "#1a2a7a");
  s += bell(70, 34, 0) + bell(52, 36, 1) + bell(42, 52, 0);
  s += sparkle(26, 30, 3.5, "#dfe8ff");
  return s;
}
function mint(): string {
  let s = shadow(48, 88, 22, 4);
  s += stk("M48 88 L48 26", INK, 6) + stk("M48 88 L48 26", "#3f8a3a", 2.8);
  const leaf = (y: number, side: 1 | -1, w: number) => {
    const x2 = 48 + side * w;
    return blob("M48 " + y + " Q" + (48 + side * w * 0.5) + " " + (y - 14) + " " + x2 + " " + (y - 6) + " Q" + (48 + side * w * 0.7) + " " + (y + 8) + " 48 " + y + " Z", "#c8f8a0", "#4cc04a", "#1e6a28") +
      stk("M48 " + y + " Q" + (48 + side * w * 0.5) + " " + (y - 5) + " " + (x2 - side * 4) + " " + (y - 6), "#e8ffd0", 1.2, ' opacity="0.8"');
  };
  s += leaf(80, -1, 30) + leaf(80, 1, 30) + leaf(62, -1, 26) + leaf(62, 1, 26) + leaf(44, -1, 20) + leaf(44, 1, 20) + leaf(30, -1, 12) + leaf(30, 1, 12);
  s += sparkle(74, 24, 3.5, "#e8fff0");
  return s;
}
function acorn(): string {
  let s = shadow(48, 86, 20, 4);
  s += blob("M30 46 Q28 72 48 84 Q68 72 66 46 Z", "#f2b878", "#b8682a", "#5a2a0a");
  s += blob("M24 48 Q24 28 48 26 Q72 28 72 48 Q48 54 24 48 Z", "#d8b27a", "#8a6234", "#3a240c");
  for (const x of [32, 40, 48, 56, 64]) s += stk("M" + x + " 32 l-3 14", "#3a240c", 1.3, ' opacity="0.6"');
  s += stk("M48 27 Q50 18 56 14", "#4a2e12", 4);
  s += gloss(38, 60, 4, 9, 10, 0.55);
  return s;
}
function pinecone(): string {
  let s = shadow(48, 88, 20, 4);
  s += blob("M48 12 Q70 26 68 54 Q66 78 48 86 Q30 78 28 54 Q26 26 48 12 Z", "#c89a5a", "#8a5a2a", "#3a2008");
  for (let r = 0; r < 6; r++) {
    const y = 22 + r * 11, half = 8 + Math.sin((r + 1) / 7 * Math.PI) * 10;
    for (let c = -1; c <= 1; c++) {
      const x = 48 + c * half * 0.9;
      s += path("M" + (x - 7).toFixed(1) + " " + y + " Q" + x.toFixed(1) + " " + (y + 10) + " " + (x + 7).toFixed(1) + " " + y + " Q" + x.toFixed(1) + " " + (y + 4) + " " + (x - 7).toFixed(1) + " " + y + " Z", "#b07a3a", ol(1.2)) +
        stk("M" + (x - 4).toFixed(1) + " " + (y + 2) + " Q" + x.toFixed(1) + " " + (y + 6) + " " + (x + 4).toFixed(1) + " " + (y + 2), "#e8c088", 1.1, ' opacity="0.7"');
    }
  }
  s += stk("M48 12 L48 6", "#5a3a1a", 3);
  return s;
}
add("morel", morel());
add("glowshroom", glowshroom(), "#14202a");
add("puffball", puffball());
add("wildberry", berries("#ffb0c0", "#d8203a", "#6a0a18", "#5fb040", false));
add("frostberry", berries("#e8faff", "#5ab0f0", "#123a7a", "#7ab8a0", true), "#141c26");
add("honeycomb", honeycomb());
add("sunblossom", sunblossom());
add("skybell", skybell(), "#181c2a");
add("mint", mint(), "#142418");
add("acorn", acorn());
function firefly(): string {
  let s = shadow(48, 86, 18, 4);
  s += circle(50, 66, 22, "#d8ff5a", ' opacity="0.18"') + circle(50, 66, 14, "#eaff7a", ' opacity="0.28"');
  s += path("M40 44 Q22 36 20 56 Q30 62 42 54 Z", "#dff4ff", ol(1.4) + ' opacity="0.8"');
  s += path("M56 44 Q76 34 78 54 Q66 62 54 54 Z", "#dff4ff", ol(1.4) + ' opacity="0.8"');
  s += blob("M48 30 Q60 32 58 46 Q56 56 48 58 Q40 56 38 46 Q36 32 48 30 Z", "#6a4a2a", "#3e2a16", "#1e1208");
  s += blob("M50 56 Q60 58 58 72 Q56 82 50 82 Q44 82 42 72 Q40 58 50 56 Z", "#f6ff8a", "#d8f040", "#7a8a10");
  s += circle(50, 69, 5, "#ffffff", ' opacity="0.75"');
  s += circle(45, 30, 2.6, "#1e1208") + circle(51, 30, 2.6, "#1e1208");
  s += stk("M44 26 Q40 18 36 16", "#2a1a0a", 1.6) + stk("M52 26 Q56 18 60 16", "#2a1a0a", 1.6);
  s += sparkle(24, 26, 5) + sparkle(74, 76, 4.5) + sparkle(72, 20, 3.5);
  return s;
}
add("pinecone", pinecone());
add("firefly", firefly(), "#101a12");

// ---------------------------------------------------------------- NUM-106 COOKING: the 12 new wild foods
function chanterelle(): string {
  let s = shadow(48, 88, 24, 4);
  s += blob("M40 50 Q36 70 32 84 Q48 89 64 84 Q60 70 56 50 Z", "#ffe6a0", "#f0b840", "#9a6410");
  s += blob("M14 44 Q18 22 48 20 Q78 22 82 44 Q70 40 64 50 Q56 44 48 52 Q40 44 32 50 Q26 40 14 44 Z", "#ffe08a", "#f2b632", "#8a5a0c");
  for (const x of [36, 44, 52, 60]) s += stk("M" + x + " 56 Q" + (x - 2) + " 70 " + (x - 4) + " 82", "#c8881c", 1.3, ' opacity="0.7"');
  s += gloss(34, 30, 8, 4, -15, 0.6);
  return s;
}
function sunberry(): string {
  let s = shadow(48, 86, 26, 5);
  s += path("M22 40 Q36 22 48 36 Q38 48 22 40 Z", "#6ab83a", ol(1.4)) + path("M74 38 Q60 20 50 34 Q60 46 74 38 Z", "#6ab83a", ol(1.4));
  s += stk("M48 36 Q48 24 54 16", "#6a4a22", 3);
  for (const [x, y, r] of [[34, 58, 12], [60, 56, 12], [47, 74, 12]] as const) s += ball(x, y, r, "#ffe08a", "#ffb02a", "#a85a06");
  s += sparkle(76, 22, 5, "#fff2b0");
  return s;
}
function swiftMint(): string {
  let s = shadow(48, 88, 20, 4);
  s += stk("M48 88 Q46 60 50 30", INK, 6) + stk("M48 88 Q46 60 50 30", "#3fa87a", 2.8);
  const leaf = (x: number, y: number, side: 1 | -1, w: number) => {
    const x2 = x + side * w;
    return blob("M" + x + " " + y + " Q" + (x + side * w * 0.5) + " " + (y - 16) + " " + x2 + " " + (y - 8) + " Q" + (x + side * w * 0.7) + " " + (y + 8) + " " + x + " " + y + " Z", "#d8ffe8", "#7cf0b0", "#1f8a5a") +
      stk("M" + x + " " + y + " Q" + (x + side * w * 0.5) + " " + (y - 6) + " " + (x2 - side * 4) + " " + (y - 8), "#f0fff6", 1.2, ' opacity="0.85"');
  };
  s += leaf(48, 78, -1, 28) + leaf(48, 78, 1, 28) + leaf(47, 60, -1, 24) + leaf(48, 60, 1, 24) + leaf(49, 44, -1, 16) + leaf(50, 32, 1, 12);
  s += stk("M14 40 L30 40 M10 52 L24 52 M16 64 L28 64", "#bfffe0", 2.4, ' opacity="0.9"');
  s += sparkle(72, 20, 4, "#e8fff4");
  return s;
}
function honeyroot(): string {
  let s = shadow(48, 88, 20, 4);
  s += path("M44 30 Q36 14 24 12 Q30 26 42 34 Z", "#7cc04a", ol(1.4)) + path("M52 30 Q60 12 74 12 Q68 26 54 34 Z", "#6ab03a", ol(1.4));
  s += blob("M36 30 Q34 56 40 76 Q44 88 48 88 Q52 88 56 76 Q62 56 60 30 Q48 26 36 30 Z", "#ffd890", "#e0a050", "#8a5420");
  s += stk("M40 46 Q48 49 56 46 M41 60 Q48 63 55 60 M43 72 Q48 74 53 72", "#a86a28", 1.4, ' opacity="0.7"');
  s += gloss(42, 40, 3, 9, 6, 0.55);
  return s;
}
function emberPepper(): string {
  let s = shadow(48, 86, 22, 4);
  s += blob("M50 26 Q46 14 38 12 Q40 22 46 30 Z", "#6ab03a", "#3f8a2a", "#1e4a14");
  s += blob("M34 30 Q62 26 68 40 Q72 56 62 72 Q54 86 40 84 Q30 82 34 72 Q46 76 52 64 Q58 50 50 40 Q42 34 34 30 Z", "#ff9a70", "#f0401c", "#7a1408");
  s += gloss(58, 42, 3, 8, 15, 0.6);
  s += path("M20 70 Q14 58 22 48 Q22 56 28 58 Q30 50 34 46 Q36 58 32 68 Q28 76 20 70 Z", "#ffd24a", ol(1.3)) + path("M23 68 Q20 60 25 55 Q27 62 29 64 Q29 69 23 68 Z", "#ff7a1c");
  return s;
}
function meadowTruffle(): string {
  let s = shadow(48, 86, 26, 5);
  s += blob("M18 58 Q14 34 36 26 Q46 16 60 26 Q82 30 80 54 Q82 74 62 80 Q44 86 28 76 Q16 72 18 58 Z", "#9a7050", "#5a3a26", "#241208");
  for (const [x, y] of [[34, 44], [50, 36], [62, 48], [42, 58], [56, 64], [30, 62], [68, 62]] as const) s += circle(x, y, 3, "#3a2214") + circle(x - 0.8, y - 0.8, 1.3, "#b8906a", ' opacity="0.7"');
  s += path("M70 24 C68 18 60 18 60 25 C60 30 66 34 70 38 C74 34 80 30 80 25 C80 18 72 18 70 24 Z", "#ffd23a", ol(1.4, "#8a5a00"));
  return s;
}
function frostPlum(): string {
  let s = shadow(48, 86, 22, 4);
  s += stk("M50 30 Q52 18 60 12", "#5a3a1a", 3.4);
  s += path("M56 20 Q70 12 80 20 Q68 30 56 22 Z", "#8ac0a8", ol(1.3));
  s += blob("M48 28 Q22 30 20 56 Q20 82 48 84 Q76 82 76 56 Q74 30 48 28 Z", "#d8c8ff", "#8a6ad8", "#3a2470");
  s += stk("M48 30 Q44 56 48 82", "#5a3a9a", 1.6, ' opacity="0.6"');
  s += gloss(34, 44, 5, 10, 15, 0.6);
  s += sparkle(74, 40, 4.5, "#ffffff") + sparkle(24, 72, 3, "#ffffff");
  return s;
}
function riverTrout(): string {
  let s = shadow(48, 84, 32, 4);
  s += blob("M78 50 L92 34 Q94 50 92 66 Z", "#f0b8c0", "#c87a8a", "#6a2a3a");
  s += blob("M10 50 Q24 28 50 28 Q72 30 80 50 Q72 70 50 72 Q24 72 10 50 Z", "#ffe0e4", "#d88a9a", "#7a3a4a");
  s += path("M16 52 Q40 62 76 54 Q60 72 40 70 Q22 66 16 52 Z", "#f6ece0", ' opacity="0.75"');
  s += path("M40 30 Q50 18 60 30 Z", "#c87a8a", ol(1.3));
  s += stk("M22 50 Q48 52 74 50", "#f2a8b8", 2.2, ' opacity="0.9"');
  for (const [x, y] of [[36, 40], [46, 38], [56, 40], [42, 46], [52, 46], [62, 44]] as const) s += circle(x, y, 1.8, "#3a1a22");
  s += circle(22, 46, 3.4, "#ffffff", ol(1)) + circle(22, 46, 1.8, "#1b130c");
  return s;
}
function cloudberry(): string {
  let s = shadow(48, 86, 24, 5);
  s += path("M20 44 Q34 26 48 40 Q36 52 20 44 Z", "#8ab84a", ol(1.4));
  const d = [[36, 50], [48, 44], [60, 50], [32, 62], [44, 58], [56, 58], [66, 62], [38, 72], [50, 70], [60, 72], [48, 80]] as const;
  for (const [x, y] of d) s += ball(x, y, 7.5, "#fff0c8", "#ffc46a", "#c07a1a");
  return s;
}
function sweetAcorn(): string {
  let s = shadow(48, 88, 20, 4);
  s += blob("M32 46 Q30 74 48 86 Q66 74 64 46 Z", "#ffd9a0", "#d89a50", "#7a4a18");
  s += blob("M26 48 Q26 30 48 28 Q70 30 70 48 Q48 54 26 48 Z", "#e8c890", "#a8703a", "#4a2a0c");
  for (const x of [34, 42, 50, 58, 64]) s += stk("M" + x + " 33 l-3 14", "#4a2a0c", 1.2, ' opacity="0.55"');
  s += stk("M48 29 Q50 20 56 16", "#4a2e12", 4);
  s += gloss(40, 62, 4, 8, 10, 0.6);
  s += sparkle(70, 62, 5, "#fff2b0") + sparkle(28, 72, 3.5, "#fff2b0");
  return s;
}
function hearthPumpkin(): string {
  let s = shadow(48, 86, 30, 5);
  s += blob("M48 30 Q52 18 60 14 Q60 24 54 32 Z", "#7a9a3a", "#4a6a22", "#24380e");
  s += stk("M48 32 Q46 20 52 14", "#6a7a2a", 4);
  s += blob("M30 34 Q8 40 12 62 Q14 82 34 82 Q48 86 62 82 Q82 82 84 62 Q88 40 66 34 Q48 30 30 34 Z", "#ffc070", "#f08a1c", "#8a3e06");
  s += stk("M34 36 Q26 58 34 80 M62 36 Q70 58 62 80 M48 33 L48 83", "#b85a0a", 1.8, ' opacity="0.7"');
  s += gloss(26, 48, 4, 9, 15, 0.55);
  return s;
}
function wildSage(): string {
  let s = shadow(48, 88, 20, 4);
  s += stk("M48 88 Q48 60 48 34", "#7a8a6a", 3);
  const leaf = (y: number, side: 1 | -1, len: number) => {
    const x2 = 48 + side * len * 0.55, y2 = y - len * 0.85;
    return blob("M48 " + y + " Q" + (x2 + side * 8) + " " + (y - len * 0.3) + " " + x2.toFixed(1) + " " + y2.toFixed(1) + " Q" + (x2 - side * 12) + " " + (y - len * 0.55) + " 48 " + y + " Z", "#d8e8cc", "#9ab88a", "#4a6a44") +
      stk("M48 " + y + " L" + x2.toFixed(1) + " " + y2.toFixed(1), "#eef6e6", 1.1, ' opacity="0.75"');
  };
  s += leaf(84, -1, 30) + leaf(84, 1, 30) + leaf(66, -1, 28) + leaf(66, 1, 28) + leaf(50, -1, 22) + leaf(50, 1, 22);
  s += blob("M48 36 Q40 26 48 14 Q56 26 48 36 Z", "#d8e8cc", "#9ab88a", "#4a6a44");
  return s;
}
add("chanterelle", chanterelle());
add("sunberry", sunberry());
add("swiftMint", swiftMint(), "#142418");
add("honeyroot", honeyroot());
add("emberPepper", emberPepper());
add("meadowTruffle", meadowTruffle());
add("frostPlum", frostPlum(), "#161426");
add("riverTrout", riverTrout(), "#14202a");
add("cloudberry", cloudberry());
add("sweetAcorn", sweetAcorn());
add("hearthPumpkin", hearthPumpkin());
add("wildSage", wildSage());

/**
 * The picture a Backpack square shows for an entry id. Gear entries ("gear-<id>") already have their own pictures;
 * a couple of entries borrow one; the carried steel shield shows the steel kite shield.
 */
export function packArtId(id: string, steelShield = false, dragonShield = false): string {
  if (id === "shield" && dragonShield) return "shieldDragon";
  if (id === "mixer") return "stew";
  if (id === "drinkBottle") return "emptyDrinkBottle";
  if (id === "shield" && steelShield) return "shieldSteel";
  return id;
}
/** Quick-Select picture for a melee blade (BladeId). */
export function bladeArtId(b: string): string {
  return b === "steel" ? "sword" : b;
}

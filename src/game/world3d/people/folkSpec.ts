/**
 * Run 422 FOLK_RIG (Payton, 2026-12-07: villagers "should look MUCH closer to me", "every one should look like they're
 * from the same world"): pure per-villager picks for the hero-style villager builder (folkRig.tsx). No React, no
 * three: unit-testable. Every villager gets a stable figure (height, build, legs, head), a hairstyle, an outfit
 * and maybe a hat, all from their look and id, so the village is varied but nobody is a clone of the hero.
 */
import { idHash } from "../npcBody";

export type FolkHair = "short" | "wavy" | "messy" | "parted" | "spiky" | "long" | "braid" | "pony" | "bun" | "bald" | "curly";
export type FolkHat = "straw" | "felt" | "cap" | "beret" | "feather" | "hood" | "helm" | "wizard" | "kerchief" | "bonnet";
export type FolkTop = "shirt" | "vest" | "overalls" | "dress" | "pinafore" | "apron" | "robe" | "coat" | "cloak" | "cape" | "sweater" | "tunic" | "smock" | "suspenders" | "guard";

export type FolkSpecIn = {
  tunic: string; sash?: string; cap?: string; hair: string; skin: string; boots: string; pants: string;
  longHair?: boolean; elder?: boolean; build?: "tall" | "stocky" | "slim" | "heavy"; beard?: boolean; beardLong?: boolean;
  size?: number; wide?: number; stars?: boolean; shirt?: string; kit?: string; shawl?: string; prop?: string; kerchief?: string;
  scarf?: string; glasses?: boolean; mustache?: boolean; hat?: string; hairStyle?: string; apron?: string; face?: string; brows?: string;
  legwear?: string; stoop?: number; bushyBrows?: boolean;
};

export type FolkSpec = {
  key: string;
  kid: boolean;
  fem: boolean;
  elder: boolean;
  skin: string;
  hair: string;
  brow: string;
  hairStyle: FolkHair;
  hat: FolkHat | null;
  hatCol: string;
  hatBand: string;
  top: FolkTop;
  shirt: string;
  outer: string;
  pants: string;
  boots: string;
  shoes: boolean;
  belt: string;
  sash: string | null;
  apron: string | null;
  shawl: string | null;
  scarf: string | null;
  beard: "none" | "short" | "full" | "long";
  mustache: boolean;
  glasses: boolean;
  satchel: boolean;
  pouch: boolean;
  ribbon: string | null;
  stars: boolean;
  /** Shoulder/torso width, depth, belly bulge, leg length, limb thickness, head size and width, whole-body scale. */
  widthK: number;
  depthK: number;
  belly: number;
  legK: number;
  limbK: number;
  headK: number;
  headW: number;
  scale: number;
  /** Relaxed idle: inward arm hang per side (rad), extra elbow bend per side, weight shift (hip roll), head tilt, sway phase and size. */
  armIn: [number, number];
  elbow: [number, number];
  shift: number;
  tilt: number;
  yawOff: number;
  swayPh: number;
  swayAmp: number;
};

const HASH = (id: string, salt: string) => idHash(`${id}:${salt}`);
const pick = <T,>(arr: readonly T[], h: number) => arr[h % arr.length]!;

const SHORT: FolkHair[] = ["short", "wavy", "messy", "parted", "spiky", "curly"];
const LONG: FolkHair[] = ["long", "braid", "pony", "bun"];
const KIDS: FolkHair[] = ["messy", "parted", "spiky", "short"];

function mapHair(s: string | undefined): FolkHair | null {
  if (!s) return null;
  const k = s.toLowerCase();
  if (k.includes("braid")) return "braid";
  if (k.includes("pony") || k.includes("tail")) return "pony";
  if (k.includes("bun") || k.includes("updo")) return "bun";
  if (k.includes("long") || k.includes("flow")) return "long";
  if (k.includes("bald")) return "bald";
  if (k.includes("curl")) return "curly";
  if (k.includes("spik")) return "spiky";
  if (k.includes("mess")) return "messy";
  if (k.includes("wav")) return "wavy";
  if (k.includes("part")) return "parted";
  if (k.includes("short") || k.includes("crop")) return "short";
  return null;
}

function mapHat(h: string | undefined): { kind: FolkHat; col?: string } | null {
  if (!h || h === "none") return null;
  if (h.startsWith("#")) return { kind: "felt", col: h };
  if (h.startsWith("cap:")) return { kind: "cap", col: h.slice(4) };
  switch (h) {
    case "straw": return { kind: "straw" };
    case "wide": return { kind: "felt" };
    case "beret": return { kind: "beret" };
    case "green": return { kind: "feather", col: "#3a5a38" };
    case "hood": return { kind: "hood" };
    case "helm": return { kind: "helm" };
    case "wizard": return { kind: "wizard" };
    case "cap": return { kind: "cap" };
  }
  return { kind: "cap" };
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.replace("#", "").slice(0, 6).padEnd(6, "0"), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

const HAT_COLS = ["#8a3a2c", "#3a5a78", "#5a6a3a", "#7a4a8a", "#a8742c", "#4a4a52", "#2f6a62", "#6a4a2c"];
const BOOT_COLS = ["#5a3a22", "#3a2a1c", "#6a4a2c", "#2e2620", "#7a5634"];
const BELT_COLS = ["#3a2616", "#5a3a22", "#4a3020", "#2a1e16"];

/**
 * The villager's stable look. `role` and `hairStyle`/`hat` come from roleStyle (Run 318 variety), so the same
 * villager keeps their haircut and hat; explicit look fields win.
 */
export function folkSpec(look: FolkSpecIn, id: string | undefined, kid: boolean, role: string, hairStyle?: string, hat?: string): FolkSpec {
  const sid = id ?? `${look.tunic}${look.hair}${look.skin}`;
  const h = (s: string) => HASH(sid, s);
  const kit = look.kit ?? "";
  const fem = Boolean(look.longHair) || kit === "dress" || kit === "pinafore";
  const elder = Boolean(look.elder);
  // Hair: explicit or Run 318 pick, mapped onto the sculpted styles here.
  let hs = mapHair(hairStyle ?? look.hairStyle) ?? (kid ? pick(KIDS, h("hair")) : fem ? pick(LONG, h("hair")) : pick(SHORT, h("hair")));
  if (elder && !fem && h("bald") % 3 === 0) hs = "bald";
  if (fem && !["long", "braid", "pony", "bun", "curly"].includes(hs)) hs = pick(LONG, h("hair"));
  // Hats: explicit (look.hat / cap / kerchief) or the Run 318 role pick.
  let hatK = mapHat(hat ?? look.hat);
  if (!hatK && look.cap && look.cap !== "none") hatK = { kind: "cap", col: look.cap };
  if (look.kerchief) hatK = { kind: "kerchief", col: look.kerchief };
  if (kit === "cloak" && !hatK && h("hood") % 2 === 0) hatK = { kind: "hood" };
  if (fem && !hatK && !kid && h("bonnet") % 5 === 0) hatK = { kind: "bonnet", col: pick(["#e8dcc4", "#c8d0dc", "#d8b8a8"], h("bcol")) };
  const hatCol = hatK?.col ?? (hatK?.kind === "straw" ? "#d8b464" : hatK?.kind === "hood" ? look.tunic : hatK?.kind === "helm" ? "#8a9098" : hatK?.kind === "beret" ? pick(["#5a3a22", "#3a3a5a", "#6a2a2a"], h("beret")) : hatK?.kind === "wizard" ? look.tunic : pick(HAT_COLS, h("hatc")));
  const hatBand = hatK?.kind === "straw" ? pick(["#3d7a48", "#8a3a28", "#3a4a7a"], h("band")) : shade(hatCol, -0.35);
  // Outfit.
  const topMap: Record<string, FolkTop> = {
    apron: "apron", overalls: "overalls", vest: "vest", robe: "robe", cloak: "cloak", guard: "guard", pinafore: "pinafore", dress: "dress",
    scholar: "robe", coat: "coat", smock: "smock", sweater: "sweater", cape: "cape", tunic: "tunic", suspenders: "suspenders",
  };
  let top: FolkTop = topMap[kit] ?? (fem ? "dress" : pick(["shirt", "vest", "tunic", "suspenders", "shirt"] as const, h("top")));
  if (kid && top === "robe") top = "tunic";
  let shirt = look.shirt && look.shirt !== look.tunic ? look.shirt : top === "dress" || top === "pinafore" || top === "robe" ? look.tunic : pick(["#e8dcc4", "#d8ccb0", "#e4e0d4", "#c8b898"], h("shirt"));
  // A pale apron over a pale shirt reads as one white slab: give aproned villagers a coloured shirt.
  if (top === "apron" || top === "pinafore" || look.apron) { const lum = (c: string) => { const n = parseInt(c.slice(1, 7), 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }; if (lum(shirt) > 0.72) shirt = top !== "pinafore" ? pick(["#7a8aa4", "#a07a58", "#6f8a6a", "#a8707a"], h("ashirt")) : shirt; }
  const outer = look.tunic;
  const pants = look.pants && look.pants !== "#3a5a88" ? look.pants : pick(["#4a3a2c", "#3a3a40", "#5a4a32", "#2e3450", "#4a4a2e"], h("pants"));
  const shoes = fem ? h("shoes") % 2 === 0 : h("shoes") % 4 === 0;
  const beard: FolkSpec["beard"] = look.beardLong ? "long" : look.beard ? (h("beard") % 2 ? "full" : "short") : "none";
  // Figure: Run 324 SAME_WORLD builds kept (tall = long legs, slim = thin, stocky/heavy = broad), hero proportions.
  const b = look.build;
  const j = (s: string, a: number) => ((h(s) % 1000) / 1000 - 0.5) * a;
  let widthK = 1 + j("w", 0.08), depthK = 1 + j("d", 0.06), belly = 0, legK = 1.04 + j("l", 0.08), limbK = 1 + j("lm", 0.08);
  let scale = 1.02 + j("s", 0.06);
  if (b === "tall") { legK = 1.04 + j("l2", 0.04); scale += 0.0; limbK *= 0.96; }
  else if (b === "slim") { widthK *= 0.9; depthK *= 0.9; limbK *= 0.86; legK += 0.02; }
  else if (b === "stocky") { widthK *= 1.12; depthK *= 1.08; limbK *= 1.12; legK = 0.96 + j("l3", 0.04); scale -= 0.02; }
  else if (b === "heavy") { widthK *= 1.14; depthK *= 1.18; belly = 0.05 + (h("belly") % 3) * 0.012; limbK *= 1.14; legK = 0.98; }
  if (fem) { widthK *= 0.9; limbK *= 0.9; scale *= 0.96; }
  if (elder) { scale *= 0.97; legK -= 0.03; }
  widthK *= look.wide ?? 1;
  depthK *= look.wide ?? 1;
  scale *= look.size ?? 1;
  // Nobody towers over the hero: whole-body height (scale plus the longer legs) stays within ~1.1x of him (kids excluded).
  const big = (look.size ?? 1) >= 1.2;
  if (big) { widthK = Math.min(widthK, 1.16); depthK = Math.min(depthK, 1.12); belly = Math.min(belly, 0.03); limbK = Math.min(limbK, 1.08); } // Mossbeard-style giants keep their authored size
  if (!kid && !big) scale = Math.min(scale, 1.1 / (1 + 0.5 * Math.max(0, legK - 1)));
  // Guards: helm adds ~4%, so keep the body at ~1.03x and the legs short, total ~1.08x the hero.
  if (top === "guard") { legK = Math.min(legK, 0.98); scale = Math.min(scale, 1.03); }
  let headK = 1 + j("hk", 0.05), headW = 1 + j("hw", 0.07);
  if (look.face === "broad" || look.face === "square") headW += 0.06;
  if (look.face === "long" || look.face === "fine") headW -= 0.05;
  if (look.face === "round") headW += 0.04;
  // Run 430 TODDLERS (Payton 12/9: "kids should look like toddlers, not ten-year-olds"): little ones are ~0.6x an
  // adult, with a big round head, short stubby legs, a round little body and chubby arms.
  // NUM-248 (Kal 12/30): the village kids looked "like 2 years too young". Age them up ~2 years from the toddler
  // build: a bit taller, a slightly smaller head, longer legs, less chubby limbs, almost no belly. Still clearly kids.
  if (kid) { scale = 0.66 + j("ks", 0.04); headK = 1.38; headW *= 1.02; legK = 0.78; widthK *= 1.02; depthK *= 1.04; limbK *= 1.12; belly = 0.012; }
  const brow = elder || look.bushyBrows ? shade(look.hair, 0.1) : shade(look.hair, -0.25);
  const satchel = role === "scholar" || (role === "villager" && h("satchel") % 6 === 0);
  const pouch = role === "shopkeeper" || role === "farmer" || h("pouch") % 4 === 0;
  const ribbon = kid && fem ? pick(["#c84a5a", "#4a7ac8", "#e0b030"], h("rib")) : null;
  const scarf = look.scarf ?? (role === "farmer" && h("bandana") % 2 === 0 ? pick(["#b03a2e", "#3a5a8a", "#c8a040"], h("bcol2")) : null);
  const spec: Omit<FolkSpec, "key"> = {
    kid, fem, elder, skin: look.skin, hair: look.hair, brow, hairStyle: hs, hat: hatK?.kind ?? null, hatCol, hatBand,
    top, shirt, outer, pants, boots: look.boots && look.boots !== "#5a3a22" ? look.boots : pick(BOOT_COLS, h("boot")), shoes,
    belt: pick(BELT_COLS, h("belt")), sash: look.sash && (top === "robe" || top === "tunic" || top === "smock") ? look.sash : null,
    apron: look.apron ?? (top === "apron" || top === "pinafore" ? "#ece6d6" : null), shawl: look.shawl ?? null, scarf,
    beard, mustache: Boolean(look.mustache) || (beard !== "none" && beard !== "long"), glasses: Boolean(look.glasses), satchel, pouch, ribbon,
    stars: Boolean(look.stars), widthK, depthK, belly, legK, limbK, headK, headW, scale,
    // Run 422d: wide / round builds hang their arms FURTHER OUT (less inward), so the sleeves clear the belly instead of
    // sinking into the tunic and leaving only the shoulder tops poking out like little wings.
    armIn: [Math.max(0.02, 0.2 + (h("ai0") % 100) / 100 * 0.1 - Math.max(0, widthK - 1) * 0.6 - belly * 2), Math.max(0.02, 0.2 + (h("ai1") % 100) / 100 * 0.1 - Math.max(0, widthK - 1) * 0.6 - belly * 2)],
    elbow: [0.08 + (h("eb0") % 100) / 100 * 0.18, 0.08 + (h("eb1") % 100) / 100 * 0.18],
    shift: j("sh", 0.08), tilt: j("tl", 0.16), yawOff: j("yw", 0.16), swayPh: (h("ph") % 628) / 100, swayAmp: 0.6 + (h("sa") % 100) / 100 * 0.8,
  };
  return { ...spec, key: JSON.stringify(spec) };
}

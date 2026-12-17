export type EyeShape = "round" | "narrow" | "wide" | "sharp";
export type MouthId = "none" | "line" | "smile" | "frown" | "cat" | "bolt" | "o" | "grin";
export type BrowId = "none" | "neutral" | "mad" | "sad" | "worried" | "raised";
export type NoseId = "pointy" | "round" | "line";
export type LashId = "none" | "short" | "long" | "curly" | "thick" | "star";

/**
 * Old ids (parted … pony) stay valid so every save from before the Character Customizer loads unchanged.
 * NUM-45 Run 547 CUSTOMIZER adds real 3D styles: swept, curly, crop, lowpony (boys) and twins, bob (girls).
 */
export type HairStyleId =
  | "parted"
  | "wavy"
  | "fluffy"
  | "spiky"
  | "short"
  | "messy"
  | "bowl"
  | "long"
  | "braid"
  | "pony"
  | "swept"
  | "curly"
  | "crop"
  | "lowpony"
  | "twins"
  | "bob";

export type HeroLookPick = {
  hair: string;
  skin: string;
  eyes: string;
  eyeShape: EyeShape;
  lashes: LashId;
  mouth: MouthId;
  nose: NoseId;
  brows: BrowId;
  blush: string;
  blushAmt: number;
  tunic: string;
  pants: string;
  boots: string;
  cap: string;
  hairStyle: HairStyleId;
  /** Run 547 CUSTOMIZER: cute freckles across the cheeks and nose. */
  freckles: boolean;
  /** Run 547 CUSTOMIZER: soft warm cheek blush on the hero's face (the official looks keep it off). */
  blushOn: boolean;
  /** NUM-93 (Kal t1496u): Leg Height slider, a subtle 0.90–1.10 leg-length scale (1 = as designed). */
  legH: number;
};

/** Official boy hero — Run 177 HERO_FID (Payton concept): blond messy bangs, moderately sized BROWN almond eyes, forest tunic, dark trousers, cream shirt, brown boots. */
export const BOY_LOOK: HeroLookPick = {
  hair: "#d5ae6d",
  skin: "#e8b898",
  eyes: "#4a2e18",
  eyeShape: "sharp",
  lashes: "none",
  mouth: "cat",
  nose: "pointy",
  brows: "neutral",
  blush: "#e89088",
  blushAmt: 0.12,
  tunic: "#4e5c36", /* Run 177 HERO_BODY: olive forest tunic */
  pants: "#3b2a20", /* Run 177 HERO_BODY: dark brown trousers */
  boots: "#5a3a22",
  cap: "",
  hairStyle: "parted",
  freckles: false,
  blushOn: false,
  legH: 1,
};

/** Official girl hero from the character sheet — dirty-blond braid, no hat, blue tunic, rust scarf. */
export const GIRL_LOOK: HeroLookPick = {
  hair: "#c8b070",
  skin: "#e8b898",
  eyes: "#6a3a18",
  eyeShape: "wide",
  lashes: "long",
  mouth: "cat",
  nose: "round",
  brows: "neutral",
  blush: "#c45c58",
  blushAmt: 0.48,
  tunic: "#2f8aa0",
  pants: "#efe6d4",
  boots: "#6a4228",
  cap: "",
  hairStyle: "braid",
  freckles: false,
  blushOn: false,
  legH: 1,
};

export const DEFAULT_LOOK: HeroLookPick = { ...BOY_LOOK };

/** NUM-93: Leg Height slider range (subtle: never a stilt or a stump). */
export const LEG_H_MIN = 0.9;
export const LEG_H_MAX = 1.1;
export function clampLegH(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(LEG_H_MIN, Math.min(LEG_H_MAX, v)) : 1;
}

export function lookForGender(g: "boy" | "girl"): HeroLookPick {
  return g === "girl" ? { ...GIRL_LOOK } : { ...BOY_LOOK };
}

export const HAIR_STYLES: { id: HairStyleId; name: string }[] = [
  { id: "parted", name: "Center part" },
  { id: "wavy", name: "Wavy" },
  { id: "fluffy", name: "Fluffy" },
  { id: "spiky", name: "Spiky" },
  { id: "short", name: "Short" },
  { id: "messy", name: "Messy" },
  { id: "bowl", name: "Bowl" },
  { id: "long", name: "Long" },
  { id: "braid", name: "Braid" },
  { id: "pony", name: "Pony" },
  { id: "swept", name: "Side swept" },
  { id: "curly", name: "Curly" },
  { id: "crop", name: "Short crop" },
  { id: "lowpony", name: "Low ponytail" },
  { id: "twins", name: "Twin braids" },
  { id: "bob", name: "Cute bob" },
];

/** Run 547 CUSTOMIZER (Kal): five real 3D hair shapes for boys and five for girls (not colour swaps). */
export const BOY_HAIRS: { id: HairStyleId; name: string }[] = [
  { id: "parted", name: "Hero spikes" },
  { id: "swept", name: "Side swept" },
  { id: "curly", name: "Curly" },
  { id: "crop", name: "Short crop" },
  { id: "lowpony", name: "Low ponytail" },
];
export const GIRL_HAIRS: { id: HairStyleId; name: string }[] = [
  { id: "braid", name: "Braid" },
  { id: "twins", name: "Twin braids" },
  { id: "long", name: "Long flowing" },
  { id: "pony", name: "High ponytail" },
  { id: "bob", name: "Cute bob" },
];
export function hairsFor(g: "boy" | "girl") {
  return g === "girl" ? GIRL_HAIRS : BOY_HAIRS;
}

/** Run 547 CUSTOMIZER: the four eye shapes the hero can wear (ids shared with old saves). */
export const HERO_EYE_SHAPES: { id: EyeShape; name: string }[] = [
  { id: "sharp", name: "Classic" },
  { id: "wide", name: "Bright" },
  { id: "narrow", name: "Calm" },
  { id: "round", name: "Sparkly" },
];

/** Run 547 CUSTOMIZER palettes (official default colours included so they show as picked). */
export const CUSTOM_OPTS = {
  hair: [
    { name: "Golden blond", hex: "#d5ae6d" },
    { name: "Honey", hex: "#c8b070" },
    { name: "Chestnut", hex: "#8a4a26" },
    { name: "Dark brown", hex: "#4a2e1a" },
    { name: "Black", hex: "#1a1410" },
    { name: "Ginger", hex: "#c4622a" },
    { name: "Auburn", hex: "#8a3220" },
    { name: "Strawberry", hex: "#d88a6a" },
    { name: "Silver", hex: "#c8ccd2" },
  ],
  eyes: [
    { name: "Dark brown", hex: "#4a2e18" },
    { name: "Warm brown", hex: "#6a3a18" },
    { name: "Hazel", hex: "#a8742a" },
    { name: "Emerald", hex: "#2e8a4a" },
    { name: "Dark blue", hex: "#24345e" },
    { name: "Sky blue", hex: "#4a90d0" },
    { name: "Violet", hex: "#7a4ab0" },
  ],
  tunic: [
    { name: "Olive", hex: "#4e5c36" },
    { name: "Forest green", hex: "#2f7a38" },
    { name: "Royal blue", hex: "#2f4fa8" },
    { name: "Crimson", hex: "#a82838" },
    { name: "Amber gold", hex: "#d49a2a" },
    { name: "Teal", hex: "#2f8aa0" },
    { name: "Lavender", hex: "#9a82c8" },
    { name: "Rose", hex: "#d0647e" },
    { name: "Charcoal", hex: "#3a3a42" },
  ],
  skin: [
    { name: "Fair", hex: "#f4d2b8" },
    { name: "Light", hex: "#f0c8a8" },
    { name: "Tan", hex: "#e8b898" },
    { name: "Warm", hex: "#c48a62" },
    { name: "Brown", hex: "#9a6440" },
    { name: "Deep", hex: "#6a4028" },
  ],
} as const;

/**
 * Run 547: Player 2's own default look (chestnut low ponytail, dark blue eyes, teal tunic, like the old P2 buddy),
 * so two players never start as twins.
 */
export const P2_LOOK: HeroLookPick = {
  ...BOY_LOOK,
  hair: "#8a4a26",
  skin: "#f0c8a8",
  eyes: "#24345e",
  eyeShape: "round",
  tunic: "#2f8aa0",
  pants: "#4a3a5c",
  boots: "#5a3b22",
  hairStyle: "lowpony",
  freckles: true,
};

/** Player 2's look, nudged so it never matches Player 1's tunic or hair (same colour and style). */
export function distinctP2Look(p1: HeroLookPick, p2: HeroLookPick): HeroLookPick {
  const out = { ...p2 };
  const tunics = CUSTOM_OPTS.tunic.map((o) => o.hex as string);
  if (out.tunic.toLowerCase() === p1.tunic.toLowerCase()) {
    out.tunic = tunics.find((t) => t.toLowerCase() !== p1.tunic.toLowerCase() && t !== "#4e5c36") ?? "#2f8aa0";
  }
  if (out.hair.toLowerCase() === p1.hair.toLowerCase() && out.hairStyle === p1.hairStyle) {
    const hairs = CUSTOM_OPTS.hair.map((o) => o.hex as string);
    out.hair = hairs.find((h) => h.toLowerCase() !== p1.hair.toLowerCase()) ?? "#8a4a26";
  }
  return out;
}

export const EYE_SHAPES: { id: EyeShape; name: string }[] = [
  { id: "round", name: "Round" },
  { id: "narrow", name: "Narrow" },
  { id: "wide", name: "Wide" },
  { id: "sharp", name: "Sharp" },
];

export const LASHES: { id: LashId; name: string }[] = [
  { id: "none", name: "None" },
  { id: "short", name: "Short" },
  { id: "long", name: "Long" },
  { id: "curly", name: "Curly" },
  { id: "thick", name: "Thick" },
  { id: "star", name: "Winged" },
];

export const NOSES: { id: NoseId; name: string }[] = [
  { id: "pointy", name: "Pointy" },
  { id: "round", name: "Rounded" },
  { id: "line", name: "Line" },
];

export const MOUTHS: { id: MouthId; name: string }[] = [
  { id: "cat", name: "Pikachu" },
  { id: "bolt", name: "Bolt" },
  { id: "smile", name: "Smile" },
  { id: "grin", name: "Grin" },
  { id: "line", name: "Line" },
  { id: "o", name: "O" },
  { id: "frown", name: "Frown" },
  { id: "none", name: "No mouth" },
];

export const BROWS: { id: BrowId; name: string }[] = [
  { id: "neutral", name: "Neutral" },
  { id: "mad", name: "Mad" },
  { id: "sad", name: "Sad" },
  { id: "worried", name: "Worried" },
  { id: "raised", name: "Raised" },
  { id: "none", name: "None" },
];

export const LOOK_OPTS = {
  hair: [
    { name: "Dirty blond", hex: "#c6a24e" },
    { name: "Honey", hex: "#c8b070" },
    { name: "Sheet brown", hex: "#5c3a22" },
    { name: "Gold", hex: "#d4b05a" },
    { name: "Brown", hex: "#6a4228" },
    { name: "Black", hex: "#1a1410" },
    { name: "Red", hex: "#a83a28" },
    { name: "White", hex: "#e8e0d4" },
  ],
  skin: [
    { name: "Fair", hex: "#f0c8a8" },
    { name: "Tan", hex: "#e8b898" },
    { name: "Warm", hex: "#c48a62" },
    { name: "Deep", hex: "#8a5a38" },
    { name: "Dark", hex: "#5a3824" },
  ],
  eyes: [
    { name: "Brown", hex: "#6a3a18" },
    { name: "Hazel", hex: "#8a5a22" },
    { name: "Green", hex: "#3d7a38" },
    { name: "Blue", hex: "#3a6ab0" },
    { name: "Gold", hex: "#c49a38" },
    { name: "Gray", hex: "#6a7a88" },
  ],
  tunic: [
    { name: "Boy green", hex: "#2f7a38" },
    { name: "Girl teal", hex: "#2f8aa0" },
    { name: "Blue", hex: "#3a6a88" },
    { name: "Red", hex: "#a83c38" },
    { name: "Purple", hex: "#6a4a78" },
    { name: "White", hex: "#e8e0d0" },
  ],
  pants: [
    { name: "Jeans", hex: "#2e5694" },
    { name: "Cream", hex: "#efe6d4" },
    { name: "Slate", hex: "#3a4a58" },
    { name: "Brown", hex: "#6a4a30" },
    { name: "Navy", hex: "#2a3a58" },
    { name: "Gray", hex: "#6a6864" },
  ],
  boots: [
    { name: "Brown", hex: "#5a3a22" },
    { name: "Black", hex: "#1a1410" },
    { name: "Saddle", hex: "#6a4228" },
    { name: "Tan", hex: "#8a6a40" },
  ],
  blush: [
    { name: "Peach", hex: "#c45c48" },
    { name: "Pink", hex: "#b04060" },
    { name: "Rose", hex: "#8a2438" },
    { name: "Coral", hex: "#a83828" },
    { name: "None", hex: "" },
  ],
} as const;

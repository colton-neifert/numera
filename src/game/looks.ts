export type EyeShape = "round" | "narrow" | "wide" | "sharp";
export type MouthId = "none" | "line" | "smile" | "frown" | "cat" | "bolt" | "o" | "grin";
export type BrowId = "none" | "neutral" | "mad" | "sad" | "worried" | "raised";
export type NoseId = "pointy" | "round" | "line";
export type LashId = "none" | "short" | "long" | "curly" | "thick" | "star";

export type HairStyleId = "parted" | "wavy" | "fluffy" | "spiky" | "short" | "messy" | "bowl" | "long" | "braid" | "pony";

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
};

export const DEFAULT_LOOK: HeroLookPick = { ...BOY_LOOK };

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
];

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

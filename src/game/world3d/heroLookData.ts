/**
 * NUM-248: HumanLook + HERO_LOOK live in their own import-free module so modules caught in an import cycle with
 * actors.tsx (freeNpcLife, villageFirewood) can read HERO_LOOK at load time without hitting its TDZ
 * ("Cannot access 'HERO_LOOK' before initialization", which crashed the local /charlab).
 */
export type HumanLook = {
  /** Run 161 SHIRT_OFF: boy hero with the tunic off (skin torso, no skirt/collar/sleeves). */
  bare?: boolean;
  tunic: string;
  sash: string;
  cap?: string;
  hair: string;
  skin: string;
  boots: string;
  pants: string;
  longHair?: boolean;
  eyes?: string;
  eyeShape?: string;
  lashes?: string;
  mouth?: string;
  nose?: string;
  /** Named skull: broad, long, deep, round, square, fine. */
  face?: "broad" | "long" | "deep" | "round" | "square" | "fine";
  brows?: string;
  blush?: string;
  blushAmt?: number;
  stoop?: number;
  elder?: boolean;
  /** Body silhouette: height / width, not just shirt colour. */
  build?: "tall" | "stocky" | "slim" | "heavy";
  beard?: boolean;
  /** Long hanging wizard beard (Mossbeard). */
  beardLong?: boolean;
  /** Soft white brow clouds (Mossbeard). */
  bushyBrows?: boolean;
  /** Run 220: extra whole-body size for a few NPCs (Mossbeard ~1.25). */
  size?: number;
  /** Extra width on top of build (Mossbeard's chubby look). */
  wide?: number;
  /** Little stars on a robe or wizard hat. */
  stars?: boolean;
  shirt?: string;
  /** Run 46: villager wears `pants` as given (villagers otherwise share the blue trousers). */
  pantsOwn?: boolean;
  /** Run 293 LEGWEAR: a named preset from people/legwear.ts (Payton's pants sheet). */
  legwear?: string;
  apron?: string;
  hairStyle?: string;
  /** Run 547 CUSTOMIZER (hero): freckles and the cheek-blush toggle. */
  freckles?: boolean;
  blushOn?: boolean;
  kit?: "apron" | "overalls" | "vest" | "robe" | "cloak" | "guard" | "pinafore" | "dress" | "scholar" | "coat" | "smock" | "sweater" | "cape" | "tunic" | "suspenders";
  /** A draped shoulder shawl (Gran). */
  shawl?: string;
  prop?: "lamb" | "flowers" | "pitchfork" | "flute" | "bread" | "net" | "scroll" | "veggies" | "herbs" | "cloth" | "spear" | "book" | "can" | "hammer" | "stick" | "basket";
  kerchief?: string;
  scarf?: string;
  glasses?: boolean;
  mustache?: boolean;
  hat?: string;
};

export const HERO_LOOK: HumanLook = {
  // Run 177 HERO_FID (Payton concept): matte earth palette sampled from concept render — brown eyes, forest tunic, dark trousers, cream shirt, brown cloak kit.
  tunic: "#3a6a32",
  sash: "#b8963a",
  hair: "#d5ae6d",
  skin: "#e8b898",
  boots: "#5a3a22",
  pants: "#3b2a20", /* Run 177 HERO_BODY: dark brown trousers */
  shirt: "#e8dcc4", /* Run 177 HERO_BODY: cream sleeves */
  mouth: "cat",
  brows: "neutral",
  eyes: "#4a2e18",
  eyeShape: "keen",
  nose: "hero",
  blush: "#e8a090",
  blushAmt: 0.06,
  hairStyle: "parted", // maps to center-part bangs for hero
};

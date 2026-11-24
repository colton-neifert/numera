/**
 * Run 293 LEGWEAR (Payton's "Pants & Legwear" sheet, numera-feedback/style-sheets/pants-legwear.png): swappable
 * legwear presets for villagers (and the hero later). Every entry has a belt, fabric folds and worn cloth; the cut
 * says how the leg is built. A look can name one (look.legwear); otherwise villagers keep their own trousers.
 */
export type LegCut = "trousers" | "baggy" | "knickers" | "shorts" | "kilt" | "skirt";

export type LegwearPreset = {
  label: string;
  cut: LegCut;
  color: string;
  /** Belt leather colour. */
  belt: string;
  /** Side-to-side fullness of the leg (1 = fitted). */
  full: number;
  /** Gathered band at the bottom (drawstring or tuck into boots). */
  gather?: string;
  /** Buckled strap round the shin. */
  shinStrap?: string;
  /** Turned-up cuff band colour (shorts). */
  cuff?: string;
  /** Trim along a skirt hem. */
  trim?: string;
  /** Pleat count round a kilt or skirt. */
  pleats?: number;
};

export const LEGWEAR_PRESETS = {
  /** Top row, 1st: brown work trousers with a belt (the hero's pick). */
  brownWork: { label: "Brown work trousers", cut: "trousers", color: "#6a4428", belt: "#3a2616", full: 1.08 },
  /** 2nd: dark navy baggy trousers, gold drawstring, tucked into ankle boots. */
  navyBaggy: { label: "Navy baggy trousers", cut: "baggy", color: "#2e3450", belt: "#3a2616", full: 1.22, gather: "#c9a24a" },
  /** 3rd: tan puffy knickers into brown boots. */
  tanKnickers: { label: "Tan puffy knickers", cut: "knickers", color: "#b48a54", belt: "#4a2e1a", full: 1.26, gather: "#8a6a3e" },
  /** 4th: dark olive straight trousers. */
  oliveStraight: { label: "Olive trousers", cut: "trousers", color: "#4a4a2e", belt: "#3a2616", full: 1.0 },
  /** 5th: gray-tan trousers with a buckled strap at the shin. */
  greyStrap: { label: "Gray-tan strapped trousers", cut: "trousers", color: "#8a826e", belt: "#4a2e1a", full: 1.04, shinStrap: "#5a3a22" },
  /** 6th: light khaki straight trousers. */
  khakiStraight: { label: "Khaki trousers", cut: "trousers", color: "#b8a882", belt: "#5a3a22", full: 1.02 },
  /** Bottom row: teal-blue cuffed shorts. */
  tealShorts: { label: "Teal cuffed shorts", cut: "shorts", color: "#3a6a7a", belt: "#4a2e1a", full: 1.1, cuff: "#2e5664" },
  /** Short tan pleated kilt-skirt with a belt. */
  tanKilt: { label: "Tan pleated kilt", cut: "kilt", color: "#b0905a", belt: "#4a2e1a", full: 1, pleats: 16 },
  /** Purple pleated skirt with gold trim. */
  purpleSkirt: { label: "Purple pleated skirt", cut: "skirt", color: "#5a3470", belt: "#3a2616", full: 1, pleats: 18, trim: "#c9a24a" },
} satisfies Record<string, LegwearPreset>;
export type LegwearName = keyof typeof LEGWEAR_PRESETS;

export function legwearFor(name: string | undefined): LegwearPreset | undefined {
  return name && name in LEGWEAR_PRESETS ? LEGWEAR_PRESETS[name as LegwearName] : undefined;
}

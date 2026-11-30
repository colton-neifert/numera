// Run 358 HOUSE_STYLES: every town-kit house gets its own interior style (pure data; house.tsx RoomShell reads it).
export type InteriorStyleId = "wood" | "brick" | "drywall" | "stone" | "whitewash" | "timber" | "panel" | "clay";
export type InteriorStyle = {
  id: InteriorStyleId;
  label: string;
  /** Wall box tint, and the optional texture (public/game/world/*.jpg) or procedural brick/planks. */
  wall: string;
  tex: "brick" | "plaster" | "stone" | "planks" | null;
  /** Wainscot panel / rail / base colours (RoomTrim326). */
  plank: string;
  rail: string;
  base: string;
  /** Floor tint over the plank texture, and rug colour. */
  floor: string;
  rug: string;
  curtain: string;
};
export const INTERIOR_STYLES: Record<InteriorStyleId, InteriorStyle> = {
  wood: { id: "wood", label: "wood", wall: "#8a6a48", tex: "planks", plank: "#7a5632", rail: "#6a4a28", base: "#4e3420", floor: "#ffffff", rug: "#8a3a2e", curtain: "#8a2e2a" },
  brick: { id: "brick", label: "brick", wall: "#c98a6a", tex: "brick", plank: "#5a3d24", rail: "#3e2816", base: "#2f2016", floor: "#b8a898", rug: "#2e4a6a", curtain: "#3a5a78" },
  drywall: { id: "drywall", label: "drywall", wall: "#e8e0d0", tex: null, plank: "#d2c8b4", rail: "#f4efe4", base: "#9a8a72", floor: "#e0d2b8", rug: "#4a7a5a", curtain: "#c8a24a" },
  stone: { id: "stone", label: "stone", wall: "#a8a8a0", tex: "stone", plank: "#6a6860", rail: "#4a4a44", base: "#3a3a36", floor: "#9a9a96", rug: "#6a2a3a", curtain: "#5a3a6a" },
  whitewash: { id: "whitewash", label: "whitewash", wall: "#f2eee4", tex: "plaster", plank: "#8aa0b0", rail: "#5a7a8a", base: "#46606e", floor: "#d8c8a8", rug: "#c25a4a", curtain: "#4a7a98" },
  timber: { id: "timber", label: "timber", wall: "#d8c8a0", tex: "plaster", plank: "#6a4a2a", rail: "#4a3018", base: "#3a2412", floor: "#c8a878", rug: "#7a3a2a", curtain: "#7a4a2a" },
  panel: { id: "panel", label: "panelled", wall: "#6a4a34", tex: "planks", plank: "#4a2e1e", rail: "#c9a227", base: "#2e1c12", floor: "#8a6a50", rug: "#5a2a4a", curtain: "#6a2a4a" },
  clay: { id: "clay", label: "clay plaster", wall: "#d8a878", tex: "plaster", plank: "#a0603a", rail: "#7a4426", base: "#5a3018", floor: "#c89870", rug: "#3a6a6a", curtain: "#8a4a2a" },
};
export const INTERIOR_STYLE_IDS = Object.keys(INTERIOR_STYLES) as InteriorStyleId[];
const ORDER: InteriorStyleId[] = ["brick", "drywall", "wood", "stone", "whitewash", "timber", "panel", "clay"];
function hash(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Style for a house id: deterministic; neighbouring ring houses never share (the last digits step through the table). */
export function interiorStyleIdOf(id: string): InteriorStyleId {
  const m = /^ring-([a-z])(\d+)$/.exec(id);
  if (m) {
    const band = m[1]!.charCodeAt(0) - 97;
    return ORDER[(Number(m[2]) * 3 + band * 5 + (hash(id) % 2)) % ORDER.length]!;
  }
  return ORDER[hash(id) % ORDER.length]!;
}
export const interiorStyleOf = (id: string): InteriorStyle => INTERIOR_STYLES[interiorStyleIdOf(id)];

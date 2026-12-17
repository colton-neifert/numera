/**
 * Run 536 TERRACE_STAIRS (NUM-8): the terraced village houses (Oakstead hill, Hearth town, Oddwick, the quiet street,
 * the Market horseshoe and the old Hearth terraces west of the green) all had the same wooden plank stairs with posts
 * and rails. Each flight now has its own biome-matched build: timber planks on log stringers, split-log steps,
 * weathered fieldstone blocks, mossy flagstone slabs, warm sandstone blocks or cool slate slabs with stone cheeks.
 * PURE DATA (no three.js) so node tests can load it.
 */
export type StairStyle = "timber" | "logs" | "fieldstone" | "mossflag" | "sandstone" | "slate";

export const STAIR_STYLES: StairStyle[] = ["timber", "logs", "fieldstone", "mossflag", "sandstone", "slate"];

/** Oakstead hill, by house id (oakHill.ts LOTS order). */
export const OAK_STAIR_STYLE: Record<string, StairStyle> = {
  farm: "timber",
  shop: "fieldstone",
  oak0: "mossflag",
  ash: "logs",
  home: "sandstone",
  cabin: "timber",
  oak1: "fieldstone",
};

/** Far hill towns, by cottage index. */
export const HILL_STAIR_STYLE: Record<"village" | "magic" | "haunt", StairStyle[]> = {
  village: ["logs", "fieldstone", "timber"],
  magic: ["sandstone", "mossflag", "slate"],
  haunt: ["mossflag", "slate", "fieldstone"],
};

/** Market horseshoe, by house index (12 houses round the square): neighbours never share a build. */
export const MKT_STAIR_STYLE: StairStyle[] = [
  "sandstone",
  "timber",
  "fieldstone",
  "logs",
  "mossflag",
  "sandstone",
  "slate",
  "timber",
  "fieldstone",
  "mossflag",
  "logs",
  "slate",
];

/** Old Hearth terraces west of the green (terraces.tsx), by flight: lower run, middle run, way down, wall stair. */
export const HEARTH_STAIR_STYLE: StairStyle[] = ["fieldstone", "mossflag", "timber", "slate"];

export function isWoodStyle(s: StairStyle) {
  return s === "timber" || s === "logs";
}

/**
 * Run 293 CLOAKS (Payton's cloak sheet, numera-feedback/style-sheets/cloaks.png): hooded, knee-length cloaks with
 * toggles or clasps, heavy folds and worn edges. Presets for villagers' outerwear and a future hero option.
 */
export type CloakPreset = {
  label: string;
  color: string;
  /** Lining / inner shade. */
  lining: string;
  /** Hood up or down at rest. */
  hood: "up" | "down";
  /** Fur trim on the hood rim or collar. */
  fur?: string;
  /** Front fastening. */
  fasten: "toggles" | "clasp";
  /** Metal or horn colour of the fastening. */
  fastenColor: string;
  /** Hem height as a share of the leg (0.5 ≈ knee). */
  hem: number;
};

export const CLOAK_PRESETS = {
  greenWool: { label: "Green wool cloak", color: "#4a6a2e", lining: "#3a5224", hood: "up", fasten: "toggles", fastenColor: "#8a6a3e", hem: 0.5 },
  rustRed: { label: "Rust red cloak", color: "#8a3a22", lining: "#6a2a18", hood: "up", fasten: "clasp", fastenColor: "#b08a4a", hem: 0.52 },
  blue: { label: "Blue cloak", color: "#3a5a8a", lining: "#2a4268", hood: "up", fasten: "clasp", fastenColor: "#c9a24a", hem: 0.5 },
  brownFur: { label: "Brown cloak, fur hood", color: "#7a5432", lining: "#5a3c22", hood: "up", fur: "#4a3828", fasten: "toggles", fastenColor: "#3a2616", hem: 0.55 },
  darkRedFur: { label: "Dark red cloak, fur collar", color: "#5e1e1a", lining: "#3e1210", hood: "down", fur: "#2e2420", fasten: "clasp", fastenColor: "#a08a5a", hem: 0.48 },
} satisfies Record<string, CloakPreset>;
export type CloakName = keyof typeof CLOAK_PRESETS;

export function cloakFor(name: string | undefined): CloakPreset | undefined {
  return name && name in CLOAK_PRESETS ? CLOAK_PRESETS[name as CloakName] : undefined;
}

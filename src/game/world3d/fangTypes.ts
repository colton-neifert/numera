/** Run 176 FANG_24: Payton's 24 regional Fang types (original wolf variants; concept sheet not on disk). */

export const FANG_TYPES = [
  "forest",
  "fire",
  "ice",
  "shadow",
  "golden",
  "stone",
  "poison",
  "desert",
  "water",
  "wind",
  "lightning",
  "crystal",
  "armored",
  "spiked",
  "mini",
  "giant",
  "winged",
  "stealth",
  "horned",
  "aqua",
  "berserker",
  "camouflage",
  "spectral",
  "cursed",
] as const;

export type FangTypeId = (typeof FANG_TYPES)[number];

export type FangCoat = {
  fur: string;
  belly: string;
  dark: string;
  shade: string;
  snout: string;
  paw: string;
  eye: string;
  scaled: false;
};

export type FangTrait = {
  id: FangTypeId;
  label: string;
  coat: FangCoat;
  /** Multiplier on the base N64Foe wolf scale. */
  scale: number;
  horns?: boolean;
  armor?: boolean;
  spikes?: boolean;
  wings?: boolean;
  spectral?: number;
  mottled?: [string, string];
  membrane?: string;
  bone?: string;
  eyeEmit?: string;
  hits?: number;
};

const C = (fur: string, belly: string, dark: string, shade: string, snout: string, paw: string, eye: string): FangCoat => ({
  fur,
  belly,
  dark,
  shade,
  snout,
  paw,
  eye,
  scaled: false,
});

/** Display name + silhouette/palette traits. Built from the named list (no concept-sheet copying). */
export const FANG_TRAITS: Record<FangTypeId, FangTrait> = {
  forest: {
    id: "forest",
    label: "Forest Fang",
    coat: C("#3a6a38", "#d8d0a8", "#1a3018", "#2e4a28", "#5a7a48", "#243820", "#c8e070"),
    scale: 1,
    mottled: ["#2a5030", "#4a7a40"],
  },
  fire: {
    id: "fire",
    label: "Fire Fang",
    coat: C("#a04828", "#e8c090", "#4a1810", "#7a3020", "#c06040", "#5a2818", "#ff8030"),
    scale: 1.05,
    eyeEmit: "#ff6020",
    spikes: true,
  },
  ice: {
    id: "ice",
    label: "Ice Fang",
    coat: C("#c8d8e8", "#f0f4f8", "#4a5868", "#8aa0b0", "#e0e8f0", "#3a4858", "#80d0ff"),
    scale: 1,
    eyeEmit: "#60c8ff",
  },
  shadow: {
    id: "shadow",
    label: "Shadow Fang",
    coat: C("#2a2834", "#5a5468", "#0c0a12", "#1a1824", "#3a3648", "#141018", "#a060ff"),
    scale: 1,
    eyeEmit: "#8040ff",
  },
  golden: {
    id: "golden",
    label: "Golden Fang",
    coat: C("#c9a227", "#f0e6c0", "#5a4810", "#8a7020", "#e8d48a", "#4a3a10", "#ffe080"),
    scale: 1.08,
    horns: true,
    eyeEmit: "#ffd040",
  },
  stone: {
    id: "stone",
    label: "Stone Fang",
    coat: C("#7a7468", "#c8c0b0", "#3a3830", "#5a564c", "#9a9488", "#2e2c28", "#d0c8a0"),
    scale: 1.12,
    armor: true,
  },
  poison: {
    id: "poison",
    label: "Poison Fang",
    coat: C("#4a6a28", "#b8d070", "#1a3010", "#3a5020", "#6a8a38", "#243818", "#c0ff40"),
    scale: 1,
    mottled: ["#6a9030", "#2a4018"],
    eyeEmit: "#a0ff20",
  },
  desert: {
    id: "desert",
    label: "Desert Fang",
    coat: C("#c4a060", "#e8d8b0", "#5a4828", "#8a7040", "#d4b878", "#4a3820", "#e8c060"),
    scale: 1,
  },
  water: {
    id: "water",
    label: "Water Fang",
    coat: C("#2a6a88", "#b0d0e0", "#102838", "#1a4a60", "#4a88a8", "#183848", "#60e0ff"),
    scale: 1,
    eyeEmit: "#40c8ff",
  },
  wind: {
    id: "wind",
    label: "Wind Fang",
    coat: C("#a8c0c8", "#e8f0f4", "#3a4850", "#6a8088", "#c8d8e0", "#2a3838", "#e0fff8"),
    scale: 0.98,
    wings: true,
    membrane: "#d0e8e8",
    bone: "#8aa0a8",
  },
  lightning: {
    id: "lightning",
    label: "Lightning Fang",
    coat: C("#3a3a58", "#c8c0e0", "#141428", "#2a2a48", "#6a6a88", "#1a1a28", "#ffe040"),
    scale: 1.02,
    eyeEmit: "#ffe020",
    mottled: ["#5a50a0", "#e8d060"],
  },
  crystal: {
    id: "crystal",
    label: "Crystal Fang",
    coat: C("#78a0c8", "#e0f0ff", "#284868", "#4a7098", "#a0c8e8", "#203848", "#c0e8ff"),
    scale: 1.05,
    spikes: true,
    eyeEmit: "#a0e0ff",
  },
  armored: {
    id: "armored",
    label: "Armored Fang",
    coat: C("#5a6068", "#c0c4c8", "#2a2e34", "#3a4048", "#8a9098", "#1a1e24", "#ff8040"),
    scale: 1.22,
    armor: true,
    hits: 12,
  },
  spiked: {
    id: "spiked",
    label: "Spiked Fang",
    coat: C("#6a5850", "#d0c0b0", "#2a2018", "#4a3a32", "#8a7868", "#221810", "#ff6040"),
    scale: 1.1,
    spikes: true,
    hits: 10,
  },
  mini: {
    id: "mini",
    label: "Mini Fang",
    coat: C("#8a8e94", "#eceae6", "#34363c", "#6a6e74", "#c8c6c2", "#3a3632", "#e8c060"),
    scale: 0.62,
    hits: 4,
  },
  giant: {
    id: "giant",
    label: "Giant Fang",
    coat: C("#6a6e74", "#e0ded8", "#24262c", "#4a4e54", "#b0aea8", "#2a2622", "#ff5040"),
    scale: 1.85,
    hits: 14,
  },
  winged: {
    id: "winged",
    label: "Winged Fang",
    coat: C("#5a4a68", "#d0c4d8", "#241828", "#3a2a48", "#8a7898", "#1a1420", "#e080ff"),
    scale: 1.05,
    wings: true,
    membrane: "#3a2850",
    bone: "#2a1a38",
    eyeEmit: "#c060ff",
  },
  stealth: {
    id: "stealth",
    label: "Stealth Fang",
    coat: C("#3a3c40", "#6a6c70", "#121418", "#282a2e", "#4a4c50", "#1a1c20", "#80ffc0"),
    scale: 0.95,
    spectral: 0.78,
    eyeEmit: "#40ff90",
  },
  horned: {
    id: "horned",
    label: "Horned Fang",
    coat: C("#7a6450", "#e0d0b8", "#2e2418", "#5a4838", "#a08870", "#2a2018", "#ffc040"),
    scale: 1.12,
    horns: true,
    hits: 10,
  },
  aqua: {
    id: "aqua",
    label: "Aqua Fang",
    coat: C("#1a8a78", "#b0e8d8", "#0a3830", "#147060", "#40a898", "#0c4038", "#40ffe0"),
    scale: 1,
    mottled: ["#148870", "#40c8b0"],
    eyeEmit: "#20ffe0",
  },
  berserker: {
    id: "berserker",
    label: "Berserker Fang",
    coat: C("#8a2828", "#e0a090", "#3a1010", "#5a1818", "#a04040", "#2a1010", "#ff2020"),
    scale: 1.28,
    horns: true,
    spikes: true,
    eyeEmit: "#ff1010",
    hits: 12,
  },
  camouflage: {
    id: "camouflage",
    label: "Camouflage Fang",
    coat: C("#5a6a48", "#c8c0a0", "#2a3020", "#4a5438", "#7a8a60", "#2a2e1c", "#c0d080"),
    scale: 1,
    mottled: ["#3a4a30", "#8a9a60"],
  },
  spectral: {
    id: "spectral",
    label: "Spectral Fang",
    coat: C("#b0c8e0", "#e8f4ff", "#405068", "#7890a8", "#d0e0f0", "#304050", "#a0e0ff"),
    scale: 1,
    spectral: 0.55,
    eyeEmit: "#80e0ff",
  },
  cursed: {
    id: "cursed",
    label: "Cursed Fang",
    coat: C("#3a2840", "#6a5080", "#140818", "#2a1830", "#503860", "#180c20", "#ff40a0"),
    scale: 1.08,
    horns: true,
    eyeEmit: "#ff2080",
    mottled: ["#201028", "#502060"],
  },
};

export function fangKind(id: FangTypeId): string {
  return `${id}fang`;
}

export function parseFangType(kind: string): FangTypeId | null {
  if (!kind.endsWith("fang")) return null;
  // Preserve legacy gray/green wolf+lizard ids.
  if (kind === "grayfang" || kind === "greenfang" || kind.startsWith("greenfang")) return null;
  const id = kind.slice(0, -4);
  return (FANG_TYPES as readonly string[]).includes(id) ? (id as FangTypeId) : null;
}

export function fangTrait(kind: string): FangTrait | null {
  const id = parseFangType(kind);
  return id ? FANG_TRAITS[id] : null;
}

export function isRegionalFang(kind: string): boolean {
  return parseFangType(kind) != null;
}

/** Wolf-gait foes (rear-up swipe, growl): gray kin + regional Fangs. */
export function isWolfishFoe(kind: string): boolean {
  return kind === "plusling" || kind === "grayfang" || kind === "umbral" || kind === "nag" || isRegionalFang(kind);
}

export function fangFieldHits(kind: string): number | null {
  const t = fangTrait(kind);
  if (!t) return null;
  return t.hits ?? 8;
}

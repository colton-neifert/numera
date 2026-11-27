/**
 * Run 293 FRIENDLY_FACE (Payton: "in between: real-ish shape, friendly face", and he is sending his own list of
 * eyes, mouths and noses): every villager face is three swappable presets picked from named lists. Add or edit an
 * entry here and it is available to every NPC; a look can name one (look.eyePreset / mouthPreset / nosePreset),
 * otherwise a stable pick from the villager's id is used.
 */

export type EyePreset = {
  /** Width and height multipliers on the base friendly eye. */
  sx: number;
  sy: number;
  /** Outer-corner lift (+ up). */
  tilt: number;
  /** Iris size share of the eye height. */
  iris: number;
  /** Upper lid drop over the eye, 0 = wide open. */
  lid: number;
  /** Lash flicks at the outer corner (count). */
  lashes: number;
  /** Upper lash-line thickness multiplier (1 = base). */
  liner?: number;
  /** Fixed iris colour (else the villager's own eye colour). */
  irisColor?: string;
};

export const EYE_PRESETS = {
  round: { sx: 1.0, sy: 1.0, tilt: 0.0, iris: 0.62, lid: 0.0, lashes: 0 },
  almond: { sx: 1.08, sy: 0.82, tilt: 0.12, iris: 0.66, lid: 0.08, lashes: 0 },
  bright: { sx: 1.04, sy: 1.08, tilt: 0.04, iris: 0.62, lid: 0.0, lashes: 2 },
  gentle: { sx: 1.02, sy: 0.88, tilt: -0.08, iris: 0.66, lid: 0.14, lashes: 0 },
  keen: { sx: 1.1, sy: 0.74, tilt: 0.18, iris: 0.7, lid: 0.12, lashes: 0 },
  sleepy: { sx: 1.0, sy: 0.8, tilt: -0.04, iris: 0.68, lid: 0.3, lashes: 0 },
  lashy: { sx: 1.04, sy: 1.0, tilt: 0.08, iris: 0.62, lid: 0.04, lashes: 3 },
  // Payton's sheet 1 (numera-feedback/style-sheets/eye-blue-1.png): a big almond eye, a thick dark upper lash line
  // flicking out at the outer corner, a large blue iris with radial streaks and a darker ring, a big dark pupil, a
  // white catchlight upper-left, a soft pink-beige crease and a thin lower lid line.
  blueAlmond: { sx: 1.12, sy: 0.9, tilt: 0.1, iris: 0.74, lid: 0.1, lashes: 1, liner: 1.45, irisColor: "#3f6fc0" },
  // Run 324 SAME_WORLD: more natural eye shapes so neighbours don't share one stare (iris colour still comes from the look).
  hazelOpen: { sx: 1.02, sy: 0.96, tilt: 0.02, iris: 0.64, lid: 0.06, lashes: 0 },
  greenSoft: { sx: 0.96, sy: 1.04, tilt: -0.02, iris: 0.6, lid: 0.04, lashes: 0 },
  amberWide: { sx: 1.14, sy: 0.94, tilt: 0.06, iris: 0.68, lid: 0.05, lashes: 1 },
  slateKeen: { sx: 1.06, sy: 0.78, tilt: 0.14, iris: 0.7, lid: 0.1, lashes: 0 },
} satisfies Record<string, EyePreset>;
export type EyePresetName = keyof typeof EYE_PRESETS;

export type MouthPreset = {
  /** Width multiplier. */
  w: number;
  /** Smile curve at rest (+ up at the corners). */
  curve: number;
  /** Lip fullness multiplier. */
  lips: number;
  /** One corner lifts more (smirk). */
  lopsided: number;
};

export const MOUTH_PRESETS = {
  smile: { w: 1.0, curve: 1.0, lips: 1.0, lopsided: 0 },
  wide: { w: 1.22, curve: 1.1, lips: 0.9, lopsided: 0 },
  small: { w: 0.78, curve: 0.8, lips: 1.1, lopsided: 0 },
  smirk: { w: 0.95, curve: 0.6, lips: 0.95, lopsided: 0.012 },
  soft: { w: 0.92, curve: 0.45, lips: 1.15, lopsided: 0 },
  full: { w: 1.0, curve: 0.8, lips: 1.4, lopsided: 0 },
} satisfies Record<string, MouthPreset>;
export type MouthPresetName = keyof typeof MOUTH_PRESETS;

export type NosePreset = {
  /** Sculpted nose kind (softBody noseGeo). */
  kind: "round" | "button" | "wide" | "pointy" | "line" | "hook" | "bulb";
  scale: number;
};

export const NOSE_PRESETS = {
  button: { kind: "button", scale: 1.15 },
  round: { kind: "round", scale: 1.2 },
  straight: { kind: "line", scale: 1.15 },
  pointy: { kind: "pointy", scale: 1.1 },
  wide: { kind: "wide", scale: 1.15 },
  hook: { kind: "hook", scale: 1.05 },
  bulb: { kind: "bulb", scale: 1.05 },
} satisfies Record<string, NosePreset>;
export type NosePresetName = keyof typeof NOSE_PRESETS;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pick = <T extends string>(names: T[], h: number) => names[h % names.length]!;

/** Old look fields mapped onto the new lists so authored villagers keep their character. */
const EYE_FROM_SHAPE: Record<string, EyePresetName> = { round: "round", wide: "bright", narrow: "almond", keen: "keen", sharp: "keen" };
const NOSE_FROM_OLD: Record<string, NosePresetName> = { round: "round", button: "button", wide: "wide", pointy: "pointy", line: "straight", hook: "hook", bulb: "bulb" };

export type FacePick = { eye: EyePreset; mouth: MouthPreset; nose: NosePreset; names: { eye: EyePresetName; mouth: MouthPresetName; nose: NosePresetName } };

export function faceFor(
  id: string | undefined,
  look: { eyePreset?: string; mouthPreset?: string; nosePreset?: string; eyeShape?: string; nose?: string; lashes?: string },
  girl: boolean,
): FacePick {
  const h = hash(id ?? "villager");
  const eyeName = (look.eyePreset && look.eyePreset in EYE_PRESETS ? look.eyePreset : look.eyeShape && EYE_FROM_SHAPE[look.eyeShape] ? EYE_FROM_SHAPE[look.eyeShape] : pick(Object.keys(EYE_PRESETS) as EyePresetName[], h)) as EyePresetName;
  const mouthName = (look.mouthPreset && look.mouthPreset in MOUTH_PRESETS ? look.mouthPreset : pick(Object.keys(MOUTH_PRESETS) as MouthPresetName[], h >>> 7)) as MouthPresetName;
  const noseName = (look.nosePreset && look.nosePreset in NOSE_PRESETS ? look.nosePreset : look.nose && NOSE_FROM_OLD[look.nose] ? NOSE_FROM_OLD[look.nose] : pick(Object.keys(NOSE_PRESETS) as NosePresetName[], h >>> 13)) as NosePresetName;
  const eye = { ...EYE_PRESETS[eyeName] };
  // Long lashes stay a girl/lady cue unless the look says otherwise.
  if ((girl || look.lashes === "long") && eye.lashes === 0 && look.lashes !== "none") eye.lashes = 2;
  return { eye, mouth: MOUTH_PRESETS[mouthName], nose: NOSE_PRESETS[noseName], names: { eye: eyeName, mouth: mouthName, nose: noseName } };
}

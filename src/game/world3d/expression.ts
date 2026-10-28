/**
 * Brief 7: one shared expression system for every face (hero and villagers).
 * An expression is a named state; `exprFace` turns it into the three drawn parts: mouth, brows and eye mode.
 * Eye modes: open (normal), happy (closed upward arcs), wide (small pupils, surprise), half (sleepy lids),
 * squint (flattened top, anger/resolve), closed.
 */
import { idHash } from "./npcBody";

export type Expression =
  | "neutral"
  | "happy"
  | "curious"
  | "worried"
  | "surprised"
  | "excited"
  | "sad"
  | "determined"
  | "sleepy"
  | "confused"
  | "angry"
  | "embarrassed"
  | "laughing"
  | "forced";

export type EyeMode = "open" | "happy" | "wide" | "half" | "squint" | "closed";
export type FaceParts = { mouth: string; brows: string; eyes: EyeMode; blush?: number };

export const EXPRESSIONS: Expression[] = ["neutral", "happy", "curious", "worried", "surprised", "excited", "sad", "determined", "sleepy", "confused", "angry", "embarrassed", "laughing", "forced"];

const TABLE: Record<Expression, FaceParts> = {
  neutral: { mouth: "smile", brows: "neutral", eyes: "open" },
  happy: { mouth: "smile", brows: "raised", eyes: "open" },
  curious: { mouth: "line", brows: "quirk", eyes: "open" },
  worried: { mouth: "frown", brows: "worried", eyes: "open" },
  surprised: { mouth: "o", brows: "raised", eyes: "wide" },
  excited: { mouth: "grin", brows: "raised", eyes: "wide" },
  sad: { mouth: "frown", brows: "sad", eyes: "half" },
  determined: { mouth: "line", brows: "mad", eyes: "squint" },
  sleepy: { mouth: "line", brows: "neutral", eyes: "half" },
  confused: { mouth: "cat", brows: "quirk", eyes: "open" },
  angry: { mouth: "frown", brows: "mad", eyes: "squint" },
  embarrassed: { mouth: "line", brows: "worried", eyes: "happy", blush: 0.42 },
  laughing: { mouth: "grin", brows: "raised", eyes: "happy" },
  // Run 32e: a brave face. The mouth smiles but the brows stay sad and the lids sit a little low.
  forced: { mouth: "smile", brows: "sad", eyes: "half" },
};

export function exprFace(e: Expression): FaceParts {
  return TABLE[e] ?? TABLE.neutral;
}

/** Old mood names (live.npcMood) mapped onto expressions. */
export function moodExpr(mood: string | undefined): Expression | undefined {
  switch (mood) {
    case "laugh":
      return "laughing";
    case "mad":
      return "angry";
    case "scared":
      return "surprised";
    case "smile":
      return "happy";
    case "sleep":
      return "sleepy";
    case "worried":
    case "sad":
    case "excited":
    case "curious":
    case "surprised":
    case "confused":
    case "embarrassed":
    case "determined":
    case "happy":
      return mood as Expression;
    default:
      return undefined;
  }
}

/** Per-character eye design: stable from the id, so two neighbours rarely share eyes. */
export type EyeStyle = { sx: number; sy: number; tilt: number; pupil: number; iris: number; spark2: boolean; /** Run 147u: main highlight size (1 = default). */ hl?: number };
const SHAPES: EyeStyle[] = [
  { sx: 1, sy: 1, tilt: 0, pupil: 1, iris: 1, spark2: true }, // round
  { sx: 1.08, sy: 0.86, tilt: 0.1, pupil: 0.9, iris: 1.05, spark2: false }, // almond, upturned
  { sx: 0.94, sy: 1.1, tilt: 0, pupil: 1.08, iris: 1.06, spark2: true }, // tall, doe
  { sx: 1.04, sy: 0.9, tilt: -0.1, pupil: 0.95, iris: 0.96, spark2: false }, // droopy, gentle
  { sx: 0.98, sy: 0.96, tilt: 0.05, pupil: 0.85, iris: 0.92, spark2: true }, // small iris, bright
];
export const HERO_EYES: EyeStyle = { sx: 1.0, sy: 0.57, /* Run 147z32: a touch taller (ref). Run 147z30: wider, more horizontal almond (ref). Run 147z21: slightly bigger (ref).  Run 147z16: taller so the lower curve rounds (ref). Run 147z15: larger again (ref close-up). Run 147z14 */ tilt: -0.2 /* Run 158 HERO_BRAVE: outer corners lift (0.12 tipped them down: droopy, sad) */, pupil: 1, iris: 1.24 /* Run 147z15: relatively smaller iris, more white beside it (ref) */, spark2: true, hl: 1.7 } // Run 147p: almond, slanted (ref);
export function npcEyes(id: string | undefined): EyeStyle {
  if (!id) return SHAPES[0]!;
  return SHAPES[idHash(id + ":eyes") % SHAPES.length]!;
}
/** Eye colour for looks that name none: warm natural palette, not all brown. */
const IRIS = ["#4a2e18", "#2f6a8a", "#3f7a3a", "#7a4a20", "#5a4a8a", "#2e5a5a", "#8a5a2a"];
export function npcIris(id: string | undefined, own?: string): string {
  if (own) return own;
  if (!id) return IRIS[0]!;
  return IRIS[idHash(id + ":iris") % IRIS.length]!;
}

/**
 * Run 32c: the speaker's feeling read from the line on screen, so a talking face matches what it says. Plain
 * keyword cues only; null keeps the speaker's own mood (or happy). The mouth still flaps over the top.
 */
export function lineExpr(text: string): Expression | null {
  // Run 148 TALK_FACES2: the dialogue uses curly apostrophes (’), which the I'm/it's/don't cues never matched.
  const t = text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/empty-handed/g, "");
  if (!t) return null;
  // Run 32e: "I am fine" said over something sad reads as a forced smile.
  if (/\b(i'?m fine|i am fine|it'?s fine|it is fine|do(?:n'?t| not) worry about me|just in case)\b/.test(t)) return "forced";
  // Run 46: a clearly sad line wins over a fear word ("I am afraid of being ... Empty, and nobody even
  // wonders." is sorrow, not nerves) unless the line is mainly about danger.
  const sad = /\b(sorry|goodbye|miss|missed|missing|empty|alone|lost|cold forge|gone)\b/.test(t);
  const danger = /\b(danger|dangerous|monsters?|attack|wolf|wolves|hiss|run|hide|fight|bite|claws?|teeth)\b/.test(t);
  if (sad && !danger) return "sad";
  if (/\b(afraid|scared|scary|fear|frighten|worried|worry|nightmare|hiss)/.test(t)) return "worried";
  if (sad) return "sad";
  if (/\b(angry|furious|thief|ruin)\b/.test(t)) return "angry";
  // Run 148 TALK_FACES: surprise and plain warmth had no cue, so most lines kept one face throughout.
  if (/(^|\W)(oh!|oh my|whoa|wow|goodness|no way|what\?!|really\?!|you did\?)|^you found/.test(t)) return "surprised";
  if (/!!|\bha\b|haha|wonderful|hooray|yes!/.test(t)) return "excited";
  if (/\b(thank|thanks|glad|lovely|welcome|kind of you|bless)\b/.test(t)) return "happy";
  if (/\b(hmm|maybe|wonder|strange|odd|guess|probably)\b/.test(t) || /\?\s*$/.test(t)) return "curious";
  if (/\b(dream|one day|i want|i would like)\b/.test(t)) return "happy";
  if (/\b(blush|embarrass|pretend i did not)\b/.test(t)) return "embarrassed";
  // A plain exclamation reads as a smile (OoT townsfolk brighten on "!").
  if (/![\s"']*$/.test(t)) return "happy";
  return null;
}

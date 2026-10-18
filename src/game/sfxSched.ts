/**
 * Pure timing rules for footfalls (no Web Audio), so cadence can be unit-tested.
 * Hero: the leg swing is sin(phase); a heel strikes when a leg reaches full forward swing, i.e. at phase = π/2 + kπ.
 * Horse: one stride = 2π of horsePhase; each gait lands its hooves at fixed fractions of the stride.
 */
export type Surface = "grass" | "dirt" | "stone" | "wood" | "snow" | "water" | "dungeon";
export type Gait = "walk" | "trot" | "gallop";

const TAU = Math.PI * 2;

/** Foot contacts between two gait phases (0, 1 or rarely 2). None when not actually moving. */
export function footContacts(prev: number, cur: number, groundSpeed: number): number {
  if (!(groundSpeed > 0.7) || !Number.isFinite(prev) || !Number.isFinite(cur) || cur === prev) return 0;
  const k = (p: number) => Math.floor((p - Math.PI / 2) / Math.PI);
  return Math.min(2, Math.abs(k(cur) - k(prev)));
}

/** Hoof landing points as fractions of one stride, with a relative accent per hoof. */
export const HOOF_PATTERN: Record<Gait, { at: number; accent: number }[]> = {
  // 4-beat: LH, LF, RH, RF evenly spaced.
  walk: [{ at: 0, accent: 0.8 }, { at: 0.25, accent: 0.7 }, { at: 0.5, accent: 0.8 }, { at: 0.75, accent: 0.7 }],
  // 2-beat: diagonal pairs land together.
  trot: [{ at: 0, accent: 1 }, { at: 0.5, accent: 0.95 }],
  // 3-beat: hind, diagonal pair, leading fore, then the suspension (silence) for the rest of the stride.
  gallop: [{ at: 0, accent: 0.9 }, { at: 0.13, accent: 1 }, { at: 0.26, accent: 1.1 }],
};

export function gaitFor(speed: number): Gait {
  const s = Math.abs(speed);
  return s > 11 ? "gallop" : s > 4.2 ? "trot" : "walk";
}

/** Hooves that landed while horsePhase went prev -> cur (forward only). Empty when standing. */
export function hoofHits(prev: number, cur: number, gait: Gait, speed: number): { accent: number }[] {
  if (Math.abs(speed) < 0.35 || !(cur > prev) || !Number.isFinite(prev) || !Number.isFinite(cur)) return [];
  if (cur - prev > TAU) prev = cur - TAU; // after a hitch, never burst more than one stride
  const out: { accent: number }[] = [];
  const pat = HOOF_PATTERN[gait];
  const s0 = Math.floor(prev / TAU);
  const s1 = Math.floor(cur / TAU);
  for (let s = s0; s <= s1; s++) {
    for (const h of pat) {
      const p = (s + h.at) * TAU;
      if (p > prev && p <= cur) out.push({ accent: h.accent });
    }
  }
  return out;
}

/** Per-surface footstep voice: filters, length and level, with seeded variation so steps never repeat exactly. */
export type StepVoice = { lp: number; bp: number; q: number; dur: number; gain: number; thump: number; grit: number; splash: boolean; crunch: number; scuff: number };
// Levels raised ~9 dB (x2.8) so steps sit just under the score instead of ~33 dB below it.
const BASE: Record<Surface, StepVoice> = {
  grass: { lp: 2600, bp: 900, q: 0.7, dur: 0.11, gain: 0.084, thump: 0.034, grit: 0.25, splash: false, crunch: 0, scuff: 0 },
  dirt: { lp: 1800, bp: 520, q: 0.9, dur: 0.09, gain: 0.095, thump: 0.045, grit: 0.4, splash: false, crunch: 0, scuff: 0 },
  stone: { lp: 5200, bp: 2200, q: 1.4, dur: 0.06, gain: 0.090, thump: 0.039, grit: 0.15, splash: false, crunch: 0, scuff: 0 },
  wood: { lp: 2400, bp: 420, q: 1.6, dur: 0.08, gain: 0.095, thump: 0.062, grit: 0.1, splash: false, crunch: 0, scuff: 0 },
  snow: { lp: 3800, bp: 1500, q: 0.6, dur: 0.16, gain: 0.084, thump: 0.022, grit: 0.6, splash: false, crunch: 4, scuff: 0 },
  // Run 114 loudness pass: water steps measured ~5 dB over the other surfaces (long splashy body); -2 dB.
  water: { lp: 2200, bp: 700, q: 0.5, dur: 0.2, gain: 0.075, thump: 0.017, grit: 0, splash: true, crunch: 0, scuff: 0 },
  dungeon: { lp: 3400, bp: 1300, q: 1.8, dur: 0.07, gain: 0.084, thump: 0.050, grit: 0.12, splash: false, crunch: 0, scuff: 0 },
};
/** `side`: -1 left foot, 1 right foot, 0 either. Run 50/53: the two feet differ a touch (the right lands a
 *  little darker and softer), so a walk reads as left-right-left instead of one sample repeated. */
export function stepVoice(kind: Surface, intensity: number, rnd: () => number = Math.random, side = 0): StepVoice {
  const b = BASE[kind] ?? BASE.grass;
  const v = (x: number, spread: number) => x * (1 + (rnd() * 2 - 1) * spread);
  const k = Math.max(0.4, Math.min(1.6, intensity));
  // Running: a shorter, brighter strike with a toe scuff after it.
  const run = k > 1.15;
  return {
    ...b,
    lp: v(b.lp, 0.18) * (run ? 1.15 : 1) * (side > 0 ? 0.92 : 1),
    bp: v(b.bp, 0.22) * (run ? 1.12 : 1) * (1 - side * 0.07),
    dur: v(b.dur, 0.15) * (run ? 0.8 : 0.85 + 0.15 * k),
    gain: Math.min(0.16, v(b.gain, 0.2) * k * (side > 0 ? 0.9 : 1)),
    thump: Math.min(0.1, v(b.thump, 0.25) * k),
    scuff: run && !b.splash ? 0.5 : 0,
  };
}

/** Landing level from fall speed (m/s): soft hop ~0.4, a big drop tops out at 1.5. */
export function landIntensity(fallSpeed: number): number {
  const v = Math.abs(fallSpeed);
  return Math.max(0.35, Math.min(1.5, 0.25 + v / 14));
}

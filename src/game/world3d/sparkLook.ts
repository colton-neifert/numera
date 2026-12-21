/**
 * Run 499 SIMPLE_SPARKS (NUM-42, Kal): sword hit sparks should be simple: a quick, short burst of many tiny bright
 * orange-white streaks stretched along their velocity, flying out fast, very short life, no falling, no slow fade,
 * no star / cross sprite. A wooden shield gives a tiny spark; a metal shield gives a big bright burst.
 *
 * NUM-111 (Kal, Dec 21: "make the sparks when you hit people way sparkier and bigger"): every hit burst is now much
 * bigger, brighter and sparkier: more glowing tapered streaks that burst out fast and arc down with gravity, plus a
 * crisp bright golden-white impact star at the contact point. Heavy / combo / finishing blows get an extra-big burst.
 * Wooden shields stay smaller than a normal hit; metal shields stay bigger.
 * Pure numbers (no three.js) so node tests can load it.
 */
export type SparkStyle = "hit" | "woodShield" | "metalShield" | "heavy";

export type SparkBurst = {
  /** Streaks in the burst. */
  count: number;
  /** Seconds each streak lives (very short). */
  lifeMin: number;
  lifeMax: number;
  /** Launch speed range, m/s (fast). */
  speedMin: number;
  speedMax: number;
  /** Streak length and width multipliers. */
  len: number;
  width: number;
  /** Brightness multiplier (additive). */
  bright: number;
  /** Impact star size (m) and life (s). 0 = no star. */
  star: number;
  starLife: number;
};

export const SPARK_BURSTS: Record<SparkStyle, SparkBurst> = {
  hit: { count: 30, lifeMin: 0.2, lifeMax: 0.3, speedMin: 9, speedMax: 15, len: 1.9, width: 1.9, bright: 1.3, star: 1.15, starLife: 0.15 },
  woodShield: { count: 9, lifeMin: 0.12, lifeMax: 0.18, speedMin: 5, speedMax: 8, len: 1.0, width: 1.1, bright: 0.95, star: 0.42, starLife: 0.09 },
  metalShield: { count: 46, lifeMin: 0.24, lifeMax: 0.34, speedMin: 11, speedMax: 18, len: 2.3, width: 2.1, bright: 1.55, star: 1.6, starLife: 0.18 },
  heavy: { count: 48, lifeMin: 0.26, lifeMax: 0.38, speedMin: 11, speedMax: 19, len: 2.5, width: 2.3, bright: 1.65, star: 1.9, starLife: 0.2 },
};

/** Run 499 values, kept so tests can show NUM-111 made the sparks bigger. */
export const SPARK_BURSTS_499: Record<"hit" | "woodShield" | "metalShield", { count: number; len: number; width: number; bright: number }> = {
  hit: { count: 18, len: 1, width: 1, bright: 1 },
  woodShield: { count: 5, len: 0.55, width: 0.7, bright: 0.8 },
  metalShield: { count: 34, len: 1.35, width: 1.15, bright: 1.25 },
};

/** Gravity on flying spark streaks (m/s^2): they arc down as they fly out. */
export const SPARK_ARC_GRAVITY = 9;

export function sparkBurst(style: SparkStyle): SparkBurst {
  return SPARK_BURSTS[style] ?? SPARK_BURSTS.hit;
}

/** Brightness over life: full for most of the short life, then a quick drop in the last 30% (no slow fade). */
export function sparkAlpha(u: number): number {
  if (u >= 1) return 0;
  if (u <= 0.7) return 1;
  return (1 - u) / 0.3;
}

/** Impact star scale over its life: pops big fast, then snaps away. */
export function starScale(u: number): number {
  if (u >= 1) return 0;
  if (u < 0.25) return 0.45 + (u / 0.25) * 0.75;
  return 1.2 * (1 - (u - 0.25) / 0.75) ** 0.8;
}

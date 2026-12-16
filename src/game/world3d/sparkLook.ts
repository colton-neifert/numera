/**
 * Run 499 SIMPLE_SPARKS (NUM-42, Kal): sword hit sparks should be simple: a quick, short burst of many tiny bright
 * orange-white streaks stretched along their velocity, flying out fast, very short life, no falling, no slow fade,
 * no star / cross sprite. A wooden shield gives a tiny spark; a metal shield gives a big bright burst.
 * Pure numbers (no three.js) so node tests can load it.
 */
export type SparkStyle = "hit" | "woodShield" | "metalShield";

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
};

export const SPARK_BURSTS: Record<SparkStyle, SparkBurst> = {
  hit: { count: 18, lifeMin: 0.11, lifeMax: 0.16, speedMin: 7, speedMax: 12, len: 1, width: 1, bright: 1 },
  woodShield: { count: 5, lifeMin: 0.08, lifeMax: 0.11, speedMin: 4, speedMax: 6.5, len: 0.55, width: 0.7, bright: 0.8 },
  metalShield: { count: 34, lifeMin: 0.14, lifeMax: 0.2, speedMin: 9, speedMax: 15, len: 1.35, width: 1.15, bright: 1.25 },
};

export function sparkBurst(style: SparkStyle): SparkBurst {
  return SPARK_BURSTS[style] ?? SPARK_BURSTS.hit;
}

/** Brightness over life: full for most of the short life, then a quick drop in the last 30% (no slow fade). */
export function sparkAlpha(u: number): number {
  if (u >= 1) return 0;
  if (u <= 0.7) return 1;
  return (1 - u) / 0.3;
}

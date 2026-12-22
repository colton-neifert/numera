
/**
 * NUM-121 (Kal, Dec 21: "There shouldn't be birds and stuff. At night, there should be crickets").
 * Pure day/night amounts shared by the daytime birds / butterflies (visuals) and the birds / crickets ambience (audio).
 * Input is the dusk amount: 0 = full day, 1 = full night (live.dusk / duskAmt()). No imports, so it is unit-testable.
 *
 * Visuals: daytime birds and butterflies start heading off to roost as the sun sets (dusk 0.3), fly up and away,
 * and are gone by dusk 0.62 (when the world turns "night"). They come back the same way at dawn.
 * Audio: daytime birdsong fades out over dusk 0.25..0.6; crickets fade in over dusk 0.35..0.7, so at dusk and dawn
 * the two crossfade, birds sing in the day and crickets chirp all night.
 */
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const smooth = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

export const DAY_CRITTER_LEAVE = 0.3;
export const DAY_CRITTER_GONE = 0.62;

/** 1 = daytime critters fully out, 0 = gone for the night. */
export function dayCritterAmt(dusk: number): number {
  return 1 - smooth(DAY_CRITTER_LEAVE, DAY_CRITTER_GONE, clamp01(dusk));
}

/** How far (metres) the daytime birds have climbed away toward their roost as night falls. */
export function dayCritterLift(dusk: number): number {
  return (1 - dayCritterAmt(dusk)) * 7;
}

/** Daytime birdsong level, 0..1. */
export function birdSongAmt(dusk: number): number {
  return 1 - smooth(0.25, 0.6, clamp01(dusk));
}

/** Night cricket level, 0..1. */
export function cricketAmt(dusk: number): number {
  return smooth(0.35, 0.7, clamp01(dusk));
}

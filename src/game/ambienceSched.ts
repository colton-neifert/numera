/**
 * Run 503 WIND_PIANO (Kal t1423u): pure scheduling for the outdoor wind swells and the occasional soft piano moments.
 * No imports and no audio nodes, so it can be unit-tested (scripts/ambience-sched-503.test.mjs).
 *   wind:  the recorded wind loops keep playing, but their level slowly swells and fades between about 0.3 and 1 of the
 *          normal wind level (one new target every 10-30 s), with an occasional near-quiet stretch (about 0.12-0.22).
 *   piano: while outdoors and no battle / boss / shop / title music plays, a piano moment (two chords played twice, then a
 *          soft little tag of single notes) plays every 1.5-4 minutes, never the same moment twice in a row.
 *          Under the piano the wind ducks a little; when music starts the piano stops and the wind fades down.
 */

export const PIANO_MIN_S = 90;
export const PIANO_MAX_S = 240;
export const PIANO_FIRST_MIN_S = 45;
export const PIANO_FIRST_MAX_S = 120;
export const PIANO_COUNT = 3;
export const WIND_DUCK = 0.65;
export const WIND_MUSIC_FADE = 0.12;

export type Gust = { target: number; nextIn: number; quiet: boolean };

/** Next wind swell target (multiplier of the normal wind level) and how long until the next change. */
export function nextGust(rand: () => number, prevQuiet = false): Gust {
  const nextIn = 10 + rand() * 20;
  const quiet = !prevQuiet && rand() < 0.22;
  const target = quiet ? 0.12 + rand() * 0.1 : 0.3 + rand() * 0.7;
  return { target, nextIn, quiet };
}

/** Seconds until the next piano moment. first = the first one after arriving outdoors with no music. */
export function nextPianoDelay(rand: () => number, first = false): number {
  return first ? PIANO_FIRST_MIN_S + rand() * (PIANO_FIRST_MAX_S - PIANO_FIRST_MIN_S) : PIANO_MIN_S + rand() * (PIANO_MAX_S - PIANO_MIN_S);
}

/** Pick a piano moment 1..PIANO_COUNT, never the same as last. */
export function pickPiano(rand: () => number, last: number): number {
  let i = 1 + Math.floor(rand() * PIANO_COUNT);
  if (i > PIANO_COUNT) i = PIANO_COUNT;
  if (i === last) i = (i % PIANO_COUNT) + 1;
  return i;
}

export type AmbState = {
  /** scene wind level from clipWindScene (0 indoors / in dungeons) */
  outdoor: number;
  /** a battle, boss or shop bed is playing or wanted */
  music: boolean;
  title: boolean;
  muted: boolean;
};

/** Piano may play only outdoors, with no music, no title song, and sound on. */
export function pianoAllowed(s: AmbState): boolean {
  return s.outdoor > 0.05 && !s.music && !s.title && !s.muted;
}

/** Wind multiplier from music and piano: fades right down under music, ducks a little under the piano. */
export function windFactor(s: AmbState, gust: number, pianoOn: boolean): number {
  if (s.muted) return 0;
  const music = s.music || s.title ? WIND_MUSIC_FADE : 1;
  return Math.max(0, gust) * music * (pianoOn ? WIND_DUCK : 1);
}

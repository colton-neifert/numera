/**
 * NUM-216: knee ball / tournament sounds. Each hook plays its clip from public/game/sfx/<name>.mp3.
 * A hook whose clip is null stays silent. Clips come from NUM-214 (no new audio is generated here).
 *
 * When each plays:
 *  - tournament start: tournament-trumpets, then tournament-announcer (the megaphone man) 3.3 s later
 *  - last call (25 s before the join window closes): tournament-announcer-last-call
 *  - hero match starts / restarts after a goal: whistle-long; hero match ends: whistle-double
 *  - throw: ball-throw (short and quiet, so louder gain); catch or pick up: ball-catch
 *  - ball lands or bounces: ball-bounce; tackle: tackle; ball hits a team's own hay bales: hay-hit
 *  - goal: hay-hit then crowd-cheer; the other team scores or the hero loses the ball: crowd-aww
 *  - players shuffling on their knees: knee-shuffle-1..4, now and then
 *  - crowd murmur: no clip was made for it, so it stays silent
 * Everything gets quieter the farther the hero is from the sound, and stops past its range.
 */
import { playClip, playClipHandle } from "./audio";

export type KneeSoundHook =
  | "tournament-trumpets"
  | "tournament-announcer"
  | "tournament-last-call"
  | "knee-shuffle"
  | "ball-throw"
  | "ball-catch"
  | "ball-bounce"
  | "tackle"
  | "hay-hit"
  | "crowd-cheer"
  | "crowd-aww"
  | "crowd-murmur"
  | "whistle"
  | "whistle-double";

export const KNEE_SOUND_HOOKS: readonly KneeSoundHook[] = [
  "tournament-trumpets",
  "tournament-announcer",
  "tournament-last-call",
  "knee-shuffle",
  "ball-throw",
  "ball-catch",
  "ball-bounce",
  "tackle",
  "hay-hit",
  "crowd-cheer",
  "crowd-aww",
  "crowd-murmur",
  "whistle",
  "whistle-double",
];

/** Hook -> clip file name(s) under public/game/sfx (no extension), or null while there is no clip. */
export const KNEE_SOUNDS: Record<KneeSoundHook, string | readonly string[] | null> = {
  "tournament-trumpets": "tournament-trumpets",
  "tournament-announcer": "tournament-announcer",
  "tournament-last-call": "tournament-announcer-last-call",
  "knee-shuffle": ["knee-shuffle-1", "knee-shuffle-2", "knee-shuffle-3", "knee-shuffle-4"],
  "ball-throw": "ball-throw",
  "ball-catch": "ball-catch",
  "ball-bounce": "ball-bounce",
  tackle: "tackle",
  "hay-hit": "hay-hit",
  "crowd-cheer": "crowd-cheer",
  "crowd-aww": "crowd-aww",
  "crowd-murmur": null,
  whistle: "whistle-long",
  "whistle-double": "whistle-double",
};

/** Extra loudness per hook. The throw is short and quiet, so it is boosted. */
export const KNEE_SOUND_GAIN: Partial<Record<KneeSoundHook, number>> = {
  "ball-throw": 1.8,
  "knee-shuffle": 1.3,
  whistle: 1.3,
  "whistle-double": 1.3,
};

/** Every clip file this module can play. */
export function kneeClipNames(): string[] {
  const out: string[] = [];
  for (const v of Object.values(KNEE_SOUNDS)) {
    if (!v) continue;
    if (typeof v === "string") out.push(v);
    else out.push(...v);
  }
  return out;
}

/** How far (m) knee ball sounds on the field carry. */
export const KNEE_SOUND_RANGE_M = 70;

/** 1 close by, fading to 0 at range. */
export function kneeDistanceGain(dist: number, range = KNEE_SOUND_RANGE_M) {
  if (!Number.isFinite(dist) || dist >= range) return 0;
  const k = 1 - Math.max(0, dist) / range;
  return k * k * (3 - 2 * k) * 0.85 + 0.15 * k;
}

let shuffleLast = -1;
function clipFor(hook: KneeSoundHook): string | null {
  const v = KNEE_SOUNDS[hook];
  if (!v) return null;
  if (typeof v === "string") return v;
  if (v.length === 0) return null;
  let i = Math.floor(Math.random() * v.length);
  if (i === shuffleLast) i = (i + 1) % v.length;
  shuffleLast = i;
  return v[i]!;
}

/**
 * Plays the hook's clip. dist: metres from the hero to the sound (0 = right there). range: how far it carries.
 * Returns true when a clip was played.
 */
export function playKneeSound(hook: KneeSoundHook, vol = 0.9, dist = 0, range = KNEE_SOUND_RANGE_M) {
  const name = clipFor(hook);
  if (!name) return false;
  const d = kneeDistanceGain(dist, range);
  if (d <= 0) return false;
  const v = Math.min(2, vol * (KNEE_SOUND_GAIN[hook] ?? 1) * d);
  try {
    playClip(name, v);
  } catch {
    return false;
  }
  return true;
}

/* ------------------------------------------------------------------ crowd loop */

type Handle = { stop(fade?: number): void; setVolume?(v: number): void };
let crowd: Handle | null = null;

/** Starts the crowd murmur loop if a clip exists (none yet). Safe to call every frame. */
export function startKneeCrowd(vol = 0.35) {
  const v = KNEE_SOUNDS["crowd-murmur"];
  if (crowd || !v || typeof v !== "string") return false;
  try {
    crowd = playClipHandle(v, vol, 1, true) as Handle;
  } catch {
    crowd = null;
    return false;
  }
  return true;
}

/** Stops the crowd loop (leaving the field, going indoors, the match ending). */
export function stopKneeCrowd() {
  if (!crowd) return;
  try {
    crowd.stop(0.4);
  } catch {
    /* already stopped */
  }
  crowd = null;
}

export function kneeCrowdPlaying() {
  return crowd != null;
}

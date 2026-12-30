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
 *  - NUM-237: new knee ball clips replace tackle, throw, catch, bounce, whistles and crowd; tackle, throw and goal cheers pick randomly
 *  - hero drops to his knees at the start of a match or practice: kneeball-knee-slide
 *  - crowd murmur: no clip was made for it, so it stays silent
 * Everything gets quieter the farther the hero is from the sound, and stops past its range.
 */
import { playClip, playClipHandle } from "./audio";
import { setKneeMatchMusic } from "./clipMusic";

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
  | "whistle-double"
  | "knee-slide"
  | "crowd-win";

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
  "knee-slide",
  "crowd-win",
];

/** Hook -> clip file name(s) under public/game/sfx (no extension), or null while there is no clip. */
export const KNEE_SOUNDS: Record<KneeSoundHook, string | readonly string[] | null> = {
  "tournament-trumpets": "tournament-trumpets",
  "tournament-announcer": "tournament-announcer",
  "tournament-last-call": "tournament-announcer-last-call",
  "knee-shuffle": ["knee-shuffle-1", "knee-shuffle-2", "knee-shuffle-3", "knee-shuffle-4"],
  "ball-throw": ["kneeball-throw-whoosh-1", "kneeball-throw-whoosh-2", "kneeball-throw-whoosh-3"],
  "ball-catch": "kneeball-catch-slap",
  "ball-bounce": "kneeball-bounce-grass",
  tackle: ["kneeball-tackle-1", "kneeball-tackle-2", "kneeball-tackle-3", "kneeball-tackle-4", "kneeball-tackle-5"],
  "hay-hit": "hay-hit",
  "crowd-cheer": ["kneeball-score-cheer", "kneeball-crowd-cheer"],
  "crowd-aww": "kneeball-crowd-groan",
  "crowd-murmur": null,
  whistle: "kneeball-ref-whistle",
  "whistle-double": "kneeball-ref-whistle-stop",
  "knee-slide": "kneeball-knee-slide",
  "crowd-win": "kneeball-crowd-cheer",
};

/** Tournament and pickup matches use the phonk loop; solo practice keeps the world's music. */
export function syncKneeMatchMusic(playing: boolean, m: { phase: string } | null) {
  const practice = Boolean(m && (m as { practice?: boolean }).practice);
  setKneeMatchMusic(Boolean(playing && m && m.phase === "play" && !practice));
}

/** Extra loudness per hook, balancing the recorded clips. */
export const KNEE_SOUND_GAIN: Partial<Record<KneeSoundHook, number>> = {
  "ball-throw": 1.1,
  "ball-bounce": 1.2,
  "knee-shuffle": 1.3,
  whistle: 0.6,
  "whistle-double": 0.65,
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

const lastVariant: Partial<Record<KneeSoundHook, number>> = {};
function clipFor(hook: KneeSoundHook): string | null {
  const v = KNEE_SOUNDS[hook];
  if (!v) return null;
  if (typeof v === "string") return v;
  if (v.length === 0) return null;
  const i = Math.min(v.length - 1, Math.max(0, Math.floor(Math.random() * v.length)));
  let chosen = i;
  const last = lastVariant[hook];
  if (v.length > 1 && last !== undefined && chosen === last) chosen = (chosen + 1) % v.length;
  lastVariant[hook] = chosen;
  return v[chosen]!;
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

/* ------------------------------------------------------------------ NUM-220: pass-to-me voice callouts */

export const KNEE_CALLOUT_VOICES = [
  "kid-boy-valf",
  "kid-girl-candy",
  "teen-boy-aaron",
  "teen-girl-penelope",
  "man-ozzy",
  "man-villager",
  "woman-anna",
  "woman-annend",
] as const;

const CALLOUT_LINE_SLUGS: Record<string, string> = {
  "Hey, over here!": "hey-over-here",
  "Pass it!": "pass-it",
  "I'm open!": "im-open",
  "Over here!": "over-here",
  "Me! Me!": "me-me",
  "Throw it!": "throw-it",
};

/** Consistent voice per player: the hero always uses Valf; villagers map deterministically across the 8 voices. */
export function voiceForKneePlayer(playerId: number, isHero: boolean): string {
  if (isHero) return KNEE_CALLOUT_VOICES[0];
  const idx = ((Math.floor(playerId) % KNEE_CALLOUT_VOICES.length) + KNEE_CALLOUT_VOICES.length) % KNEE_CALLOUT_VOICES.length;
  return KNEE_CALLOUT_VOICES[idx]!;
}

/** Play a player's pass-request voice line from public/game/sfx/kneeball-callouts/. */
export function playKneeCallout(playerId: number, isHero: boolean, line: string, dist = 0, vol = 0.85): boolean {
  const d = kneeDistanceGain(dist, KNEE_SOUND_RANGE_M);
  if (d <= 0) return false;
  const voice = voiceForKneePlayer(playerId, isHero);
  const slug = CALLOUT_LINE_SLUGS[line] ?? "hey-over-here";
  const clip = `kneeball-callouts/${voice}-${slug}`;
  try {
    playClip(clip, Math.min(2, vol * d));
  } catch {
    return false;
  }
  return true;
}

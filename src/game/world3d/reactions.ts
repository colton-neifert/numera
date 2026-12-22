/**
 * Run 430 REACTIONS (Payton 12/9: "when you're swiping at people they should have those little word things above
 * them being like whoa, watch it, what are you doing, watch out, but it shouldn't hurt them at all. Bombs too."):
 * a sword swing, a bomb or an arrow near a villager never hurts them; they flinch back, make a face and say a short
 * thin overhead line in their own way of talking. A per-person cooldown keeps it from spamming.
 * Pure (no three/react) so node tests can load it; overheadTalk.tsx draws the words.
 */
import type { Mood } from "../babble";

export type ReactKind = "slash" | "boom" | "arrow";
export type Talker = "plain" | "pirate" | "grandma" | "kid" | "grump" | "nervous";

/** Who talks which way (others: kid if they are a kid, else plain). */
const STYLE: Record<string, Talker> = {
  gus: "pirate",
  hilda: "grandma",
  nora: "grandma",
  wren: "grump",
  brant: "grump",
  pax: "grump",
  nell: "nervous",
  dot: "kid",
};
export const talkerOf = (id: string, kid?: boolean): Talker => STYLE[id] ?? (kid ? "kid" : "plain");

const LINES: Record<Talker, Record<ReactKind, string[]> & { again: string[] }> = {
  plain: {
    slash: ["Whoa, watch it!", "What are you doing?!", "Hey! Careful!"],
    boom: ["Whoa!", "Watch out!", "What was THAT?!"],
    arrow: ["Hey! Watch where you aim!", "Yikes! Watch out!"],
    again: ["Cut that out!", "Stop swinging that thing!", "Seriously?!"],
  },
  pirate: {
    slash: ["Avast! Watch yer blade!", "Oi! Mind yer sword, matey!"],
    boom: ["Blimey! Cannon fire!", "Shiver me timbers!"],
    arrow: ["Arr! Watch yer aim, landlubber!"],
    again: ["Belay that, ye scallywag!", "Arr! Enough o' that!"],
  },
  grandma: {
    slash: ["Oh my stars! Careful, dearie!", "Goodness! Put that down!"],
    boom: ["Mercy me!", "Oh! My poor ears!"],
    arrow: ["Eek! Not at Grandma!"],
    again: ["Young one! I'll tell your mother!", "That's quite enough, sweetie!"],
  },
  kid: {
    slash: ["Eek! No fair!", "Hey! I'm telling!"],
    boom: ["Whoaaa! Do it again!", "BOOM! Hee hee!"],
    arrow: ["Aah! Missed me!"],
    again: ["Stoppit!", "I'm TELLING!"],
  },
  grump: {
    slash: ["Hmph! Watch it, you!", "Bah! Swords in town?!"],
    boom: ["Bah! My ears!", "Grr! What now?!"],
    arrow: ["Hmph! Aim somewhere else!"],
    again: ["That's it! Shoo!", "Grr! Scram!"],
  },
  nervous: {
    slash: ["Eep! D-don't do that!", "Aah! P-please stop!"],
    boom: ["Eeeek!", "W-what was that?!"],
    arrow: ["Aah! Not me!"],
    again: ["I-I'm going home!", "Eep! Help!"],
  },
};

export const COOLDOWN_S = 2.4;
/** A second scare this soon after the last one turns startled into cross. */
export const AGAIN_S = 6;
export const SHOW_S = 2.2;

type State = { at: number; n: number };
const state: Record<string, State> = {};
/** Live reactions (id -> words, mood, seconds left). Read by overheadTalk.tsx and the faces. */
export const reactSay: Record<string, { text: string; mood: Mood; left: number }> = {};

/** Run 452 SWORD_REACT (Payton t1305u): about 4 sword swings at the same villager within about 20 s make them mad;
 *  the anger cools about 30 s after it starts. One swing's slash stays on for several frames, so frames closer than
 *  SWING_GAP_S count as the same swing. */
export const MAD_SWINGS = 4;
export const SWING_WINDOW_S = 20;
export const SWING_GAP_S = 0.45;
export const ANGER_S = 30;
const swings: Record<string, { times: number[]; last: number }> = {};
const angryUntil: Record<string, number> = {};

/** Count one sword swing at villager `id` (call every frame the slash is near them). Returns swings in the window. */
export function noteSwing(id: string, now: number): number {
  const w = (swings[id] ??= { times: [], last: -99 });
  if (now - w.last >= SWING_GAP_S) {
    w.times.push(now);
    w.last = now;
  }
  w.times = w.times.filter((t) => now - t <= SWING_WINDOW_S);
  if (w.times.length >= MAD_SWINGS) angryUntil[id] = Math.max(angryUntil[id] ?? -99, now + ANGER_S);
  return w.times.length;
}

export function isAngry(id: string, now: number): boolean {
  return (angryUntil[id] ?? -99) > now;
}

/** Try to react; returns the reaction or null while on cooldown. `now` is play time in seconds. */
export function react(id: string, kind: ReactKind, now: number, kid?: boolean, r = Math.random): { text: string; mood: Mood } | null {
  const s = state[id];
  const swung = kind === "slash" ? noteSwing(id, now) : 0;
  if (s && now - s.at < COOLDOWN_S) return null;
  // Run 452: sword swings only turn them mad after MAD_SWINGS in the window (not on the 2nd scare).
  const again = kind === "slash" ? isAngry(id, now) : Boolean(s && now - s.at < AGAIN_S && kind !== "boom");
  void swung;
  const t = talkerOf(id, kid);
  const pool = again ? LINES[t].again : LINES[t][kind];
  const text = pool[Math.floor(r() * pool.length) % pool.length]!;
  const mood: Mood = again ? "mad" : kind === "boom" && t === "kid" ? "happy" : t === "nervous" ? "scared" : "surprised";
  state[id] = { at: now, n: again ? (s?.n ?? 0) + 1 : 1 };
  reactSay[id] = { text, mood, left: SHOW_S };
  return { text, mood };
}

export function tickReactions(dt: number) {
  for (const id in reactSay) {
    reactSay[id]!.left -= dt;
    if (reactSay[id]!.left <= 0) delete reactSay[id];
  }
}

export const reactLines = LINES;

/** NUM-122 (Run 452 TODO): scared / defending villagers use one of two cartoony guard poses instead of the old
 *  hands-at-the-chest startle: both hands pushed out in front ("stop!"), or one forearm tucked over the face.
 *  Stable per person so the same villager always guards the same way. */
export type DefendPose = "out" | "face";
export function defendPoseOf(id: string): DefendPose {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 2 === 0 ? "out" : "face";
}

/** True while villager `id` is showing a scared / startled reaction (sword, bomb or arrow), so the arms guard. */
export function isDefending(id: string): boolean {
  const r = reactSay[id];
  return Boolean(r && (r.mood === "scared" || r.mood === "surprised"));
}

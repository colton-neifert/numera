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

/** Try to react; returns the reaction or null while on cooldown. `now` is play time in seconds. */
export function react(id: string, kind: ReactKind, now: number, kid?: boolean, r = Math.random): { text: string; mood: Mood } | null {
  const s = state[id];
  if (s && now - s.at < COOLDOWN_S) return null;
  const again = Boolean(s && now - s.at < AGAIN_S && kind !== "boom");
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

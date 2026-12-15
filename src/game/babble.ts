/**
 * Run 430 BABBLE (Payton 12/9): people talk in little babble sounds, one chunk per line of words, never real
 * speech. Every person gets a voice type (kid, man, woman) and their own seeded pitch and speed, so no two sound
 * the same: kids are higher and cuter, women higher, men mostly medium with some lower (Payton: "not all guys should
 * be so low"). Each line also carries a MOOD so the babble matches how the words feel (happy, mad, grumble, scared,
 * surprised, sleepy, neutral).
 *
 * The clips are not picked yet (Payton chooses from options first), so every slot is null and playBabble is a
 * no-op until a slot gets a file name under public/game/sfx/ (without .mp3).
 */
/** Run 452 (Payton t1300u): no voices when people talk. Run 455: Payton picked all 6 round 12 mumbles, so babble is on. */
export const NPC_BABBLE = true;

export type Mood = "happy" | "mad" | "grumble" | "scared" | "surprised" | "sleepy" | "neutral";
export type VoiceType = "kid" | "man" | "woman";
export const MOODS: readonly Mood[] = ["happy", "mad", "grumble", "scared", "surprised", "sleepy", "neutral"];

/** Run 455: Payton's round 12 picks. Each voice type has 2 clips (K1/K2, M1/M2, W1/W2), used for every mood. */
export const BABBLE_PAIRS: Record<VoiceType, readonly [string, string]> = {
  kid: ["villager-mumble-kid-1", "villager-mumble-kid-2"],
  man: ["villager-mumble-man-1", "villager-mumble-man-2"],
  woman: ["villager-mumble-woman-1", "villager-mumble-woman-2"],
};
const all = (v: VoiceType): Record<Mood, string | null> => {
  const c = BABBLE_PAIRS[v][0];
  return { happy: c, mad: c, grumble: c, scared: c, surprised: c, sleepy: c, neutral: c };
};
/** voiceType + mood -> clip name in public/game/sfx (no .mp3). Null = silent. */
export const BABBLE_CLIPS: Record<VoiceType, Record<Mood, string | null>> = { kid: all("kid"), man: all("man"), woman: all("woman") };

const lastPick: Record<VoiceType, number> = { kid: -1, man: -1, woman: -1 };
/** Random clip of this voice's pair, never the same one twice in a row for that voice type. */
export function pickBabble(type: VoiceType, rnd: () => number = Math.random): string {
  const pair = BABBLE_PAIRS[type];
  let i = rnd() < 0.5 ? 0 : 1;
  if (i === lastPick[type]) i = 1 - i;
  lastPick[type] = i;
  return pair[i]!;
}

export type Voice = { type: VoiceType; pitch: number; rate: number };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const u01 = (s: string) => (hash(s) % 10007) / 10006;

/** Stable voice for one person. `fem` and `kid` come from their look (long hair / dress = woman). */
export function npcVoice(id: string, who: { kid?: boolean; fem?: boolean }): Voice {
  const a = u01(id + ":vp"), b = u01(id + ":vr");
  if (who.kid) return { type: "kid", pitch: 1.24 + a * 0.22, rate: 1.08 + b * 0.16 };
  if (who.fem) return { type: "woman", pitch: 1.04 + a * 0.2, rate: 0.96 + b * 0.16 };
  // Men: mostly medium (0.92-1.04), a few lower (down to ~0.8). a^2.2 keeps most near the top of the range.
  return { type: "man", pitch: 1.04 - Math.pow(a, 2.2) * 0.24, rate: 0.9 + b * 0.18 };
}

/** Line text -> mood, so the babble matches the words. Explicit tags (tagMood / line.mood) win. */
const tagged = new Map<string, Mood>();
export function tagMood(text: string, mood: Mood | undefined) {
  if (mood && text) tagged.set(text, mood);
}
export function guessMood(text: string): Mood {
  const t = text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (!t.trim()) return "neutral";
  if (/\b(hmph|harrumph|grr+|bah|humph|mutter|ugh|kids these days|get off my|scram|shoo)\b/.test(t)) return "grumble";
  if (/\b(angry|furious|how dare|stop that|cut it out|you again)\b/.test(t) || /!!\s*$/.test(t) && /\b(no|stop|don't|quit)\b/.test(t)) return "mad";
  if (/\b(help|afraid|scared|scary|eek|monster|run!|yikes)\b/.test(t)) return "scared";
  if (/\b(z+z+|yawn|sleepy|nap|tired|bedtime)\b/.test(t)) return "sleepy";
  if (/(^|\W)(oh!|whoa|wow|no way|really\?!|what\?!)/.test(t)) return "surprised";
  if (/!|\b(thank|glad|lovely|hooray|yay|haha)\b/.test(t)) return "happy";
  return "neutral";
}
export function moodOf(text: string, mood?: Mood): Mood {
  return mood ?? tagged.get(text) ?? guessMood(text);
}

/** Clip for this voice and mood (falls back to that voice's neutral), or null while nothing is picked. */
export function babbleClip(type: VoiceType, mood: Mood): string | null {
  const set = BABBLE_CLIPS[type];
  return set[mood] ?? set.neutral ?? null;
}

type Player = (name: string, vol: number, opt: { rate: number }) => void;
let player: Player | null = null;
/** audio.ts registers playClip here (keeps this file import-free for node tests). */
export function setBabblePlayer(p: Player | null) {
  player = p;
}
/** One babble chunk for a line. No-op while the clip slot is null. */
export function playBabble(voice: Voice, mood: Mood, vol = 0.7) {
  if (!NPC_BABBLE) return; // Run 452 (Payton t1300u): no voices when people talk.
  const clip = babbleClip(voice.type, mood);
  if (!clip || !player) return;
  // Soft: keep it under the voices and music.
  player(pickBabble(voice.type), Math.min(vol, 0.6) * 0.7, { rate: voice.pitch });
}

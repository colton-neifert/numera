/**
 * NUM-99: one hero voice per gender and age. Four profiles, all cut from the same two recorded voices
 * (Charlie for the boy, Laura for the girl), so growing up sounds like the same person older:
 *   boy-young  = Charlie pitched up ~4 semitones with slightly lifted formants (a kid)
 *   boy-older  = Charlie as recorded
 *   girl-young = Laura as recorded
 *   girl-older = Laura pitched down ~3 semitones
 * Every hero vocal action (jump, sword swing, spin / running-swing / waystone yell, roll / climb / ledge effort,
 * hurt yelp, surprised gasp, wild-horse "Whoa, whoa!", and Player 2's jump and swing) picks its clip here.
 * Cutscene talk does NOT use babble any more (Kal: cutscene characters should say real words).
 */
import type { HeroAge } from "./timeSkip";

export type HeroGender = "boy" | "girl";
export type HeroVoiceProfile = "boy-young" | "boy-older" | "girl-young" | "girl-older";
export const HERO_VOICE_PROFILES: readonly HeroVoiceProfile[] = ["boy-young", "boy-older", "girl-young", "girl-older"];

export type HeroVocalAction = "jump" | "swing" | "yell" | "effort" | "hurt" | "gasp" | "soothe";

/** Clip suffixes per action (file: public/game/sfx/hero-<profile>-<suffix>.mp3). */
export const HERO_VOCAL_CLIPS: Record<HeroVocalAction, readonly string[]> = {
  jump: ["jump-1", "jump-2", "jump-3"],
  swing: ["swing-1", "swing-2", "swing-3"],
  yell: ["yell-1", "yell-2"],
  effort: ["effort"],
  hurt: ["hurt"],
  gasp: ["gasp"],
  soothe: ["soothe"],
};

/** Gender of each player, kept in sync with the save by store.ts (audio.ts can't import the store: cycle). */
export const heroVoiceWho: { gender: HeroGender; p2Gender: HeroGender } = { gender: "boy", p2Gender: "boy" };

export function heroVoiceProfile(gender: HeroGender | string | undefined, age: HeroAge | string | undefined): HeroVoiceProfile {
  const g = gender === "girl" ? "girl" : "boy";
  return (g + "-" + (age === "teen" ? "older" : "young")) as HeroVoiceProfile;
}

/** The clip name (no extension) for an action, profile variant index (1-based). */
export function heroVocalClip(action: HeroVocalAction, variant: number, gender: HeroGender | string | undefined, age: HeroAge | string | undefined): string {
  const list = HERO_VOCAL_CLIPS[action];
  const i = Math.max(0, Math.min(list.length - 1, Math.floor(variant) - 1));
  return "hero-" + heroVoiceProfile(gender, age) + "-" + list[i];
}

/** Every clip file a profile needs. */
export function heroProfileFiles(profile: HeroVoiceProfile): string[] {
  return (Object.keys(HERO_VOCAL_CLIPS) as HeroVocalAction[]).flatMap((a) => HERO_VOCAL_CLIPS[a].map((s) => "hero-" + profile + "-" + s));
}

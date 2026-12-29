/**
 * NUM-112 CUTSCENE_VOICES (Kal Dec 21: real spoken words in cutscenes, no gibberish/babble):
 * Pure manifest & resolver mapping every cutscene line across STORY_CINES, King Malverak's boss intro,
 * and all mini-cutscenes to its real spoken MP3 clip in public/game/sfx/cutscenes/.
 * Zero DOM/Three imports so Node tests can verify 100% clip coverage directly.
 */
import { STORY_CINES, type Shot } from "./storyCines";
import { MALV_INTRO } from "./malverakPhases";
import { VAULT_AMBUSH_BEATS } from "../castleVault";

export const HERO_SPEAKER = "{name}";
export type HeroGender = "boy" | "girl";
export type HeroVoiceAge = "young" | "teen";

/** Playback rate for the hero's spoken cutscene lines by gender and age (no extra clips needed for teen). */
export function heroCutsceneRate(gender: HeroGender, age: HeroVoiceAge): number {
  if (age !== "teen") return 1;
  return gender === "girl" ? 0.95 : 0.9;
}

/** Clip name (under public/game/sfx/) for a shot in STORY_CINES. */
export function storyCineVoiceClip(
  cineId: string,
  shotIndex: number,
  who: string | undefined,
  gender: HeroGender = "boy",
): string {
  if (who === HERO_SPEAKER) return `cutscenes/${cineId}-${shotIndex}-${gender === "girl" ? "girl" : "boy"}`;
  return `cutscenes/${cineId}-${shotIndex}`;
}

/** Spoken voice cue for a STORY_CINES shot (null only when the shot has no text). */
export function storyCineVoiceFor(
  cineId: string,
  shotIndex: number,
  shot: Pick<Shot, "who" | "say">,
  gender: HeroGender = "boy",
  age: HeroVoiceAge = "young",
): { clip: string; rate: number } | null {
  if (!shot.say || !shot.say.trim()) return null;
  const clip = storyCineVoiceClip(cineId, shotIndex, shot.who, gender);
  const rate = shot.who === HERO_SPEAKER ? heroCutsceneRate(gender, age) : 1;
  return { clip, rate };
}

/** King Malverak's pre-fight intro lines (malverakPhases.ts MALV_INTRO). */
export const MALV_INTRO_CLIPS = MALV_INTRO.map((_, i) => `cutscenes/malv-${i}`) as readonly string[];

/** NUM-117: Underground Vault startled-turn villain ambush cutscene voice clips. */
export function vaultAmbushVoiceClip(beatIndex: number, gender: HeroGender = "boy"): string {
  const beat = VAULT_AMBUSH_BEATS[beatIndex];
  if (beat?.syncedVoice) return beat.syncedVoice.clip;
  if (beat?.who === HERO_SPEAKER) return `cutscenes/vault-${beatIndex}-${gender === "girl" ? "girl" : "boy"}`;
  return `cutscenes/vault-${beatIndex}`;
}

export function vaultAmbushVoiceFor(
  beatIndex: number,
  gender: HeroGender = "boy",
  age: HeroVoiceAge = "young",
): { clip: string; rate: number } | null {
  const beat = VAULT_AMBUSH_BEATS[beatIndex];
  if (!beat) return null;
  const clip = vaultAmbushVoiceClip(beatIndex, gender);
  const rate = beat.syncedVoice ? 1 : beat.who === HERO_SPEAKER ? heroCutsceneRate(gender, age) : 0.94;
  return { clip, rate };
}

export const VAULT_AMBUSH_ALL_CLIPS: readonly string[] = VAULT_AMBUSH_BEATS.flatMap((b, i) =>
  b.syncedVoice ? [b.syncedVoice.clip] : b.who === HERO_SPEAKER ? [`cutscenes/vault-${i}-boy`, `cutscenes/vault-${i}-girl`] : [`cutscenes/vault-${i}`],
);

/** Mini-cutscene spoken lines (replacing all procedural playOnyxMumble calls). */
export const MINI_CINE_CLIPS = {
  mossMeet: "cutscenes/mini-moss-meet",
  onyxShadow: "cutscenes/mini-onyx-shadow",
  onyxRoar: "cutscenes/mini-onyx-roar",
  farTowerPip0: "cutscenes/mini-pip-tower0",
  farTowerPip1: "cutscenes/mini-pip-tower1",
  farDoorOpen: "cutscenes/mini-fardoor-open",
  farDoorLocked: "cutscenes/mini-fardoor-locked",
} as const;

export type MiniHeroKey = "pipCrystal" | "pipHideout" | "lakeDrain" | "lakeDoor0" | "lakeDoor1";

const MINI_HERO_BASE: Record<MiniHeroKey, string> = {
  pipCrystal: "cutscenes/mini-pip-crystal",
  pipHideout: "cutscenes/mini-pip-hideout",
  lakeDrain: "cutscenes/mini-lake-drain",
  lakeDoor0: "cutscenes/mini-lake-door0",
  lakeDoor1: "cutscenes/mini-lake-door1",
};

export function miniHeroClip(key: MiniHeroKey, gender: HeroGender = "boy"): string {
  return `${MINI_HERO_BASE[key]}-${gender === "girl" ? "girl" : "boy"}`;
}

/** Every spoken cutscene clip name (under public/game/sfx/) that must exist on disk. */
export const ALL_CUTSCENE_CLIPS: readonly string[] = (() => {
  const out: string[] = [];
  for (const c of STORY_CINES) {
    for (let i = 0; i < c.shots.length; i++) {
      const s = c.shots[i]!;
      if (!s.say || !s.say.trim()) continue;
      if (s.who === HERO_SPEAKER) {
        out.push(storyCineVoiceClip(c.id, i, s.who, "boy"));
        out.push(storyCineVoiceClip(c.id, i, s.who, "girl"));
      } else {
        out.push(storyCineVoiceClip(c.id, i, s.who, "boy"));
      }
    }
  }
  out.push(...MALV_INTRO_CLIPS);
  out.push(...Object.values(MINI_CINE_CLIPS));
  for (const key of Object.keys(MINI_HERO_BASE) as MiniHeroKey[]) {
    out.push(miniHeroClip(key, "boy"));
    out.push(miniHeroClip(key, "girl"));
  }
  return out;
})();

/** Helper: true if a clip name is one of the old gibberish/babble/mumble voice cues. */
export function isBabbleClip(clip: string): boolean {
  return /(?:^|\/)(?:hero-babble|hero-teen-babble|flint-babble|villager-mumble-)/.test(clip);
}

/**
 * NUM-112: Single-channel cutscene voice player.
 * Plays one spoken dialogue clip at a time, cleanly stopping the previous clip when advancing,
 * skipping, or ending any cutscene. Respects audio mute & sfxMix via playClipHandle.
 */
import { loadClip, playClipHandle } from "../audio";

type ClipH = ReturnType<typeof playClipHandle>;
let activeVoice: ClipH | null = null;
let activeClip: string | null = null;

/** Stop any currently playing cutscene voice line cleanly. */
export function stopCutsceneVoice(fade = 0.06) {
  if (activeVoice) {
    activeVoice.stop(fade);
    activeVoice = null;
  }
  activeClip = null;
}

/** Play a spoken cutscene line, stopping any earlier line first. */
export function playCutsceneVoice(clip: string, opt?: { vol?: number; rate?: number }) {
  stopCutsceneVoice(0.05);
  activeClip = clip;
  activeVoice = playClipHandle(clip, opt?.vol ?? 0.92, opt?.rate ?? 1, false);
  return activeVoice;
}

/** Preload an upcoming cutscene voice line so transitions stay snappy. */
export function preloadCutsceneVoice(clip: string | null | undefined) {
  if (clip) void loadClip(clip);
}

/** Current playing cutscene clip name (for diagnostics/tests). */
export function currentCutsceneVoice(): string | null {
  return activeClip;
}

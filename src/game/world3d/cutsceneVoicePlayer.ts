/**
 * NUM-112: Single-channel cutscene voice player.
 * Plays one spoken dialogue clip at a time, cleanly stopping the previous clip when advancing,
 * skipping, or ending any cutscene. Respects audio mute & sfxMix via playClipHandle.
 */
import { loadClip, playClipHandle, setVoiceMusicDuck } from "../audio";
import type { VaultRecordedVoice, VaultVoiceSync } from "../castleVault";
import { setMalverakSpeech } from "../malverakSpeechState";

type ClipH = ReturnType<typeof playClipHandle>;
let activeVoice: ClipH | null = null;
let activeClip: string | null = null;

let synced: { beatIndex: number; voice: VaultRecordedVoice; handle: ClipH; waited: number; fallbackTime: number; fallback: boolean } | null = null;

function releaseSynced() {
  synced = null;
  setVoiceMusicDuck(false);
  setMalverakSpeech(false);
}

/** Stop any currently playing cutscene voice line cleanly. */
export function stopCutsceneVoice(fade = 0.06) {
  if (synced) releaseSynced();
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

/** Play a Malverak vault line; captions, mouth and scene timing share its playback clock. */
export function playVaultSyncedVoice(beatIndex: number, voice: VaultRecordedVoice) {
  stopCutsceneVoice(0.05);
  activeClip = voice.clip;
  setVoiceMusicDuck(true);
  const handle: ClipH = playClipHandle(voice.clip, 0.96, 1, false, () => {
    if (activeVoice === handle) setVoiceMusicDuck(false);
  });
  activeVoice = handle;
  synced = { beatIndex, voice, handle, waited: 0, fallbackTime: 0, fallback: false };
}

export function vaultSyncedProgress(beatIndex: number, dt: number): VaultVoiceSync | null {
  if (!synced || synced.beatIndex !== beatIndex) return null;
  const s = synced;
  const p = s.handle.progress();
  if (!s.fallback && p.state === "loading") {
    s.waited += Math.max(0, dt);
    if (s.waited >= 3) s.handle.stop(0);
  }
  const now = s.handle.progress();
  if (now.state === "fallback") s.fallback = true;
  if (s.fallback) {
    s.fallbackTime += Math.max(0, dt);
    setVoiceMusicDuck(false);
    return { state: "fallback", time: s.fallbackTime };
  }
  if (now.state === "ended") setVoiceMusicDuck(false);
  return now;
}

export function clearVaultSyncedVoice() {
  if (synced) stopCutsceneVoice(0.06);
  setMalverakSpeech(false);
}

/** NUM-165 stage 3A: each enemy kind's own recorded notice / attack / hurt / death voice.
 * Field foes, regional Fangs (one family, each of the 24 types at its own fixed pitch), region hoppers and the
 * Duskspire spear guards. Bosses and Malverak are not voiced here. Clips: public/game/sfx/ev-*.mp3 and foe-boom.mp3. */
import { playClip } from "./audio";
import { live } from "./world3d/live";
import { FANG_TYPES, parseFangType } from "./world3d/fangTypes";

export type EnemyVoiceSlot = "notice" | "attack" | "hurt" | "death";
export type EnemyVoiceSet = Record<EnemyVoiceSlot, string>;

/** Voice family -> its four clips. No clip is shared between families. */
export const ENEMY_VOICES: Record<string, EnemyVoiceSet> = {
  wolf: { notice: "ev-wolf-notice", attack: "ev-wolf-attack", hurt: "ev-wolf-hurt", death: "ev-wolf-death" },
  fangs: { notice: "ev-fangs-notice", attack: "ev-fangs-attack", hurt: "ev-fangs-hurt", death: "ev-fangs-death" },
  bog: { notice: "ev-bog-notice", attack: "ev-bog-attack", hurt: "ev-bog-hurt", death: "ev-bog-death" },
  stone: { notice: "ev-stone-notice", attack: "ev-stone-attack", hurt: "ev-stone-hurt", death: "ev-stone-death" },
  grove: { notice: "ev-grove-notice", attack: "ev-grove-attack", hurt: "ev-grove-hurt", death: "ev-grove-death" },
  ash: { notice: "ev-ash-notice", attack: "ev-ash-attack", hurt: "ev-ash-hurt", death: "ev-ash-death" },
  hopember: { notice: "ev-hopember-notice", attack: "ev-hopember-attack", hurt: "ev-hopember-hurt", death: "ev-hopember-death" },
  hopfrost: { notice: "ev-hopfrost-notice", attack: "ev-hopfrost-attack", hurt: "ev-hopfrost-hurt", death: "ev-hopfrost-death" },
  hopmarsh: { notice: "ev-hopmarsh-notice", attack: "ev-hopmarsh-attack", hurt: "ev-hopmarsh-hurt", death: "ev-hopmarsh-death" },
  hopdunes: { notice: "ev-hopdunes-notice", attack: "ev-hopdunes-attack", hurt: "ev-hopdunes-hurt", death: "ev-hopdunes-death" },
  hoppine: { notice: "ev-hoppine-notice", attack: "ev-hoppine-attack", hurt: "ev-hoppine-hurt", death: "ev-hoppine-death" },
  duskguard: { notice: "ev-dusk-notice", attack: "ev-dusk-attack", hurt: "ev-dusk-hurt", death: "ev-dusk-death" },
};

/** Fixed playback pitch per regional Fang type, spread evenly from 0.8 (forest) to 1.25 (cursed). */
export const FANG_PITCH: Record<string, number> = Object.fromEntries(
  FANG_TYPES.map((t, i) => [t, +(0.8 + (0.45 * i) / (FANG_TYPES.length - 1)).toFixed(3)]),
);

/** Field foe kind -> voice family, or null for bosses / anything not voiced here. */
export function fieldVoiceFamily(kind: string): string | null {
  if (kind === "plusling" || kind === "umbral" || kind === "grayfang") return "wolf";
  if (parseFangType(kind)) return "fangs";
  if (kind === "driplet") return "bog";
  if (kind === "glyphite") return "stone";
  if (kind === "timesprout") return "grove";
  if (kind === "emberling") return "ash";
  return null;
}

export function fangPitch(kind: string): number {
  const t = parseFangType(kind);
  return t ? (FANG_PITCH[t] ?? 1) : 1;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const lastVoice = new Map<string, number>();
const voiceEnds: number[] = [];
const boomEnds: number[] = [];
const MAX_VOICES = 3;
const MAX_BOOMS = 2;
const VOICE_LEN_MS = 1100;
const BOOM_LEN_MS = 1400;

function active(ends: number[], t: number) {
  for (let i = ends.length - 1; i >= 0; i--) if (ends[i]! <= t) ends.splice(i, 1);
  return ends.length;
}

/** Same distance fade as the soldiers' foeClip: silent past 34 m. */
function distGain(x: number, z: number) {
  const d = Math.hypot(x - live.x, z - live.z);
  const k = Math.max(0, 1 - d / 34);
  return k <= 0.02 ? 0 : (0.35 + 0.65 * k) * Math.sqrt(k);
}

/** Play one enemy voice. id identifies the enemy so it voices at most once per 0.5 s. */
export function enemyVoice(family: string | null, slot: EnemyVoiceSlot, x: number, z: number, id: string, pitch = 1, vol = 0.85) {
  if (!family) return;
  const set = ENEMY_VOICES[family];
  if (!set) return;
  const g = distGain(x, z);
  if (g <= 0) return;
  const t = now();
  if (t - (lastVoice.get(id) ?? -1e9) < 500) return;
  if (active(voiceEnds, t) >= MAX_VOICES) return;
  lastVoice.set(id, t);
  voiceEnds.push(t + VOICE_LEN_MS);
  try { playClip(set[slot], vol * g, { rate: pitch }); } catch { /* stay silent */ }
}

/** Field foe voice by kind (regional Fangs get their type's fixed pitch). */
export function fieldFoeVoice(kind: string, slot: EnemyVoiceSlot, x: number, z: number, id: string, vol = 0.85) {
  enemyVoice(fieldVoiceFamily(kind), slot, x, z, id, fangPitch(kind), vol);
}

/** Recorded cartoony boom for an enemy's purple-cloud burst, with no synthesized rumble. At most 2 at once. */
export function foeDeathBoom(x: number, z: number) {
  const g = distGain(x, z);
  if (g <= 0) return;
  const t = now();
  if (active(boomEnds, t) >= MAX_BOOMS) return;
  boomEnds.push(t + BOOM_LEN_MS);
  try { playClip("foe-boom", 0.95 * g, { rate: 0.96 + Math.random() * 0.08 }); } catch { /* stay silent */ }
}

/**
 * Run 424 GRAPPLE_CHAIN (Payton, Dec 8): grapple sounds are recorded clips (ElevenLabs, made for Numeria), played
 * through the game's existing clip player (Web Audio, unlocked by the first user gesture like every other sfx).
 * No synthesis: if a clip fails to load or decode it stays silent.
 *
 * To swap a sound once Payton picks: replace the mp3 in public/game/sfx/ (same name) or change the name below.
 *   grapple-chain.mp3  chain rattling out (Payton's pick: round 4 B10, shuffled B4 clinks; may be replaced by a less patterned one)
 *   grapple-bonk.mp3   hook clinks / ricochets off stone (placeholder: round 1 C1)
 *   grapple-back.mp3   optional chain reeling back; absent = silence
 */
import { loadClip, playClip, playClipHandle } from "./audio";

export const GRAPPLE_CLIPS = {
  chain: "grapple-chain",
  bonk: "grapple-bonk",
  back: "grapple-back",
} as const;

/** The clips that exist as files. `back` is not shipped yet, so it is never fetched (silence, no 404). */
const SHIPPED: Record<string, boolean> = { [GRAPPLE_CLIPS.chain]: true, [GRAPPLE_CLIPS.bonk]: true, [GRAPPLE_CLIPS.back]: false };

function play(name: string, vol: number, rate = 1) {
  if (!SHIPPED[name]) return;
  try {
    playClip(name, vol, { rate });
  } catch {
    /* silence */
  }
}

let chainHandle: { stop: (fade?: number) => void } | null = null;

export const grappleSfx = {
  /** Fetch + decode the clips ahead of time (call while the hook is drawn) so the first shot is not late. */
  preload() {
    for (const k of Object.values(GRAPPLE_CLIPS)) if (SHIPPED[k]) void loadClip(k);
  },
  /** The chain rattles out; it is cut short (chainStop) the moment the hook lands, since the clip is ~3 s long. */
  chainOut(_dur: number) {
    grappleSfx.chainStop(0.03);
    try {
      chainHandle = playClipHandle(GRAPPLE_CLIPS.chain, 0.9);
    } catch {
      chainHandle = null;
    }
  },
  chainStop(fade = 0.12) {
    try {
      chainHandle?.stop(fade);
    } catch {
      /* silence */
    }
    chainHandle = null;
  },
  chainBack(_dur: number) {
    play(GRAPPLE_CLIPS.back, 0.6);
  },
  clink() {
    play(GRAPPLE_CLIPS.bonk, 1);
  },
};

/** NUM-216: shared guard. Story cutscenes and ambushes wait during a knee ball match and every tournament's join window. */
import { live } from "./live";
import { kneeLive } from "./kneeBallLive";
import { windowAt } from "./kneeTournament";

export function kneeMatchBusy(): boolean {
  // The clock stays correct indoors too, where the knee ball field itself is unmounted.
  return kneeLive.playing || kneeLive.pendingJoin || windowAt(live.day) !== null;
}

/** Where to put the hero when a cutscene that interrupted a knee ball match finishes or is skipped. */
export type KneeReturnSpot = { x: number; y: number; z: number; yaw: number };
let interrupted: { cine: unknown; spot: KneeReturnSpot } | null = null;
let endForCutscene: (() => void) | null = null;

export function registerKneeCutsceneEnd(fn: () => void) {
  endForCutscene = fn;
}
export function rememberKneeCutscene(spot: KneeReturnSpot) {
  interrupted = { cine: live.cine, spot };
}
export function clearKneeCutscene() {
  interrupted = null;
}
export function interruptKneeForStory() {
  if (kneeLive.playing) endForCutscene?.();
}
export function takeKneeCutscene(): KneeReturnSpot | null {
  if (kneeLive.playing) endForCutscene?.();
  const v = interrupted;
  interrupted = null;
  if (!v || v.cine !== live.cine) return null;
  return v.spot;
}

/**
 * Starts the Mossbeard first-meet cine. Kept out of mossCine.ts so unit tests can
 * import the pure helpers without the live/store module graph.
 */
import { live } from "./live";
import { useGame } from "../store";
import { MOSS_QUEST } from "./mossCine";

/** Start the first-meet cine instead of opening the talk box. Returns true if it started. */
export function tryStartMossCine(): boolean {
  if ((useGame.getState().quests ?? {})[MOSS_QUEST] === 1) return false;
  if (live.cine) return false;
  if (live.house || live.dungeon || live.warp || live.roomWarp || live.realmWarp) return false;
  live.cine = { kind: "moss", phase: "talk", t: 0, short: false };
  return true;
}

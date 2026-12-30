/** NUM-216: shared guard. Story cutscenes and ambushes wait during a knee ball match and every tournament's join window. */
import { live } from "./live";
import { kneeLive } from "./kneeBallLive";
import { windowAt } from "./kneeTournament";

export function kneeMatchBusy(): boolean {
  // The clock stays correct indoors too, where the knee ball field itself is unmounted.
  return kneeLive.playing || windowAt(live.day) !== null;
}

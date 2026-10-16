/**
 * Contextual A label (Brief 8). One source of truth for the blue A button (desktop cluster) and the touch
 * action button: the name of what the action key (F/E, touch A) will actually do right now, or "" when it
 * would do nothing. Only lists actions the talk key really performs in that spot.
 */
import { live } from "./world3d/live";
import { HOUSES } from "./world3d/house";
import { npcById } from "./dialogue";

export function actionLabel(): string {
  if (live.talking || live.paused) return "";
  if (live.potHeld) return "Throw";
  if (live.nearPot && !live.carry) return "Lift";
  if (live.carry === "cucco") return "Drop";
  if (live.nearPet === "cucco") return "Pick up";
  if (live.nearBed) return "Sleep";
  if (live.sit) return "Stand";
  if (live.nearChair && live.sitAt && live.playT - live.sitFresh < 0.25) return "Sit";
  if (live.nearMail) return "Mail";
  if (live.nearPet) return "Pet";
  if (live.nearHouse) return HOUSES.find((h) => h.id === live.nearHouse)?.locked ? "Knock" : "Enter";
  if (live.nearChest) return live.nearChestLocked ? "" : "Open";
  if (live.nearHorse && !live.mounted) return "Mount";
  if (live.nearNpc) {
    const k = npcById(live.nearNpc)?.kind;
    if (k === "sign" || k === "note") return "Read";
    if (k === "stone") return "Listen";
    if (k === "well") return "Look";
    return "Talk";
  }
  if (live.nearDungeonExit) return "Leave";
  return "";
}

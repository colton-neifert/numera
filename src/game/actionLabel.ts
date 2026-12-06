/**
 * Contextual A label (Brief 8). One source of truth for the blue A button (desktop cluster) and the touch
 * action button: the name of what the action key (F/E, touch A) will actually do right now, or "" when it
 * would do nothing. Only lists actions the talk key really performs in that spot.
 */
import { live } from "./world3d/live";
import { HOUSES } from "./world3d/house";
import { npcById } from "./dialogue";
import { useGame } from "./store";
import { fieldLadders } from "./world3d/climb";
import { heightAt } from "./world3d/field";

export function actionLabel(): string {
  if (live.talking || live.paused) return "";
  if (live.potHeld) return "Throw";
  if (live.nearFish && live.swim) return "Collect";
  if (live.nearPot && !live.carry) return "Lift";
  if (live.carry === "cucco") return "Drop";
  if (live.nearPet === "cucco") return "Pick up";
  if (live.bed) return "Get up";
  if (live.nearBed) return live.nearBed === "top" ? "Climb up" : "Sleep";
  if (live.sit) return "Stand";
  if (live.nearChair && live.sitAt && live.playT - live.sitFresh < 0.25) return "Sit";
  if (live.nearMail) return "Mail";
  if (live.nearPet) return "Pet";
  if (live.nearHouse) return HOUSES.find((h) => h.id === live.nearHouse)?.locked ? "Knock" : "Enter";
  if (live.nearChest) return live.nearChestLocked ? "" : "Open";
  if (live.nearBike && !live.mounted) return "Mount";
  if (live.nearHorse && !live.mounted) {
    // Run 55: match what F really does here (the bottom chip used to say it; now this label is the one prompt).
    const g = useGame.getState();
    // Run 148 RIDE_LABEL: there is no horse feeding; F/tap mounts, so "Feed" (shown whenever you carried an apple) misled.
    return !g.horseName ? "Name her" : "Mount";
  }
  if (live.nearNpc) {
    const k = npcById(live.nearNpc)?.kind;
    if (k === "sign" || k === "note") return "Read";
    if (k === "stone") return "Listen";
    if (k === "well") return "Look";
    return "Talk";
  }
  if (live.nearDungeonExit) return "Leave";
  // Run 55: Push (hold A while squarely facing a push-stone; WorldCanvas sets nearPushFace) and Climb (at a real
  // ladder's foot: walking into it starts the climb, so this names it a step before the grab box at L.half).
  if (live.nearPushFace && !live.mounted) return "Push";
  if (!live.climbing && !live.house && !live.mounted && !live.swim) {
    for (const L of fieldLadders(useGame.getState().currentWorld ?? "")) {
      if (Math.hypot(live.x - L.x, live.z - L.z) < L.half + 1.2 && Math.abs(live.y - heightAt(L.x, L.z)) < 0.8) return "Climb";
    }
  }
  return "";
}

/**
 * Run 158 MOBILE_HUD (Payton): on touch the blue A button is the one context button. It does whatever the action
 * word says (Talk, Open, Enter, Lift…); with nothing to act on it falls back, in order, to Throw (carrying a rock or
 * wood), Listen (something to hear), Roll (moving), Put away (sword out), else a plain press (hidden talk spots).
 * This replaced the separate Look, Throw, Listen, Slide and Sheath buttons.
 */
import { actionLabel } from "./actionLabel";
import { queueJump, queueRoll, queueSheathe, queueTalk, queueThrow, touchState } from "./input";
import { live } from "./world3d/live";
import { useGame } from "./store";
import { worldToRoom, treasureNear, TREASURE_REALM } from "./world3d/lakeTreasure";

type AKind = "act" | "throw" | "listen" | "roll" | "sheathe" | "none";

function aKind(): { kind: AKind; label: string } {
  const act = actionLabel();
  // Run 231: a treasure within reach is a plain press, never Put away / Listen (the room's hint flickers by a frame, and
  // with the sword out the first A tap used to sheathe it instead of taking the staff).
  if (!act && live.realm === TREASURE_REALM) {
    const p = worldToRoom(live.x, live.z);
    const near = treasureNear(p.x, p.z);
    if (near && (useGame.getState().quests?.[near.quest] ?? 0) !== 1) return { kind: "act", label: "Take" };
  }
  if (act) return { kind: "act", label: act };
  if (live.heldRock || live.heldWood) return { kind: "throw", label: "Throw" };
  if (live.listen && live.stillT > 0.9 && !live.talking) return { kind: "listen", label: "Listen" };
  if (live.hint) return { kind: "act", label: "Look" };
  if (Math.hypot(touchState.stickX, touchState.stickY) > 0.35 && !live.mounted && !live.swim) return { kind: "roll", label: "Roll" };
  if (!live.itemsAway && live.holding === "sword" && live.hasSword) return { kind: "sheathe", label: "Put away" };
  return { kind: "none", label: "" };
}

/** The word on the A button right now ("" = plain A). */
export function aLabel() {
  return aKind().label;
}

export function pressA() {
  const k = aKind().kind;
  if (k === "throw") queueThrow();
  else if (k === "listen") touchState.listenQueued = true;
  else if (k === "roll") queueRoll();
  else if (k === "sheathe") queueSheathe();
  else {
    touchState.talkHeld = true;
    queueTalk();
  }
}

export function releaseA() {
  touchState.talkHeld = false;
}

/** Xbox A in the field: interact when there is something to do, otherwise jump. B is the roll. */
export function pressPadA() {
  const k = aKind().kind;
  if (k === "throw") queueThrow();
  else if (k === "listen") touchState.listenQueued = true;
  else if (k === "sheathe") queueSheathe();
  else if (k === "act") {
    touchState.talkHeld = true;
    queueTalk();
  } else {
    queueJump();
  }
}

/**
 * Run 151 C_BUTTONS (Payton, OoT): four yellow C buttons in a diamond (up, right, down, left). Each holds one item;
 * tapping draws it out (a second tap uses it, like the B/V item press). The sword never goes on a C button.
 * Saved through quests (c0..c3 = item code, 0 = empty) so old saves load with all four empty.
 * The bottle's contents live in quests.bottleIn: 0 empty, 2 fish, 3 heart (quests.tonic 2 = Nana's Drink, as before).
 */
import { useGame } from "./store";
import { live } from "./world3d/live";
import { kneeLive, onKneeInputReset } from "./world3d/kneeBallLive";
import { sfx } from "./audio";
import { drawItem, noteHold, putAway } from "./world3d/itemStow";
import { queueBomb, queueBombDrop, queueSwing, touchState } from "./input";
import { bombBall } from "./bombBall";
import { putAwayGear } from "./weaponWear";
import { castSkill } from "./skills";
import { freezeUntil, TF_COOLDOWN, TF_SECONDS, windUpLeft } from "./timeFreeze";

export const C_ITEMS = ["axe", "bow", "sling", "boom", "bomb", "pole", "bottle", "ocarina", "hook", "fire", "freeze", "grow", "light", "dash", "spark"] as const; // Run 254/389/390/391/393: always append (saved codes are indexes)
export type CItem = (typeof C_ITEMS)[number];
export const C_DIRS = ["up", "right", "down", "left"] as const;

type G = ReturnType<typeof useGame.getState>;
export function ownsC(g: G, it: CItem): boolean {
  switch (it) {
    case "axe": return !!g.hasAxe;
    case "bow": return !!g.hasBow;
    case "sling": return false; // NUM-126: kept in C_ITEMS (saved codes are indexes) but never owned
    case "boom": return !!g.hasBoom;
    case "bomb": return !!g.hasBombs;
    case "pole": return !!g.hasPole;
    case "bottle": return (g.quests?.tonic ?? 0) >= 1;
    case "ocarina": return !!g.hasOcarina;
    case "hook": return (g.quests?.hook ?? 0) >= 1;
    case "fire": return (g.quests?.magic ?? 0) >= 1 && (g.quests?.skill_fire ?? 0) >= 1;
    case "freeze": return (g.quests?.timeFreezer ?? 0) >= 1;
    case "grow": return (g.quests?.magic ?? 0) >= 1 && (g.quests?.skill_grow ?? 0) >= 1;
    case "light": return (g.quests?.magic ?? 0) >= 1 && (g.quests?.skill_light ?? 0) >= 1;
    case "dash": return (g.quests?.magic ?? 0) >= 1 && (g.quests?.skill_dash ?? 0) >= 1;
    case "spark": return (g.quests?.magic ?? 0) >= 1 && (g.quests?.skill_spark ?? 0) >= 1;
  }
}
export function cSlots(g: G): (CItem | null)[] {
  return [0, 1, 2, 3].map((i) => {
    const it = C_ITEMS[(g.quests?.[`c${i}`] ?? 0) - 1];
    return it && ownsC(g, it) ? it : null;
  });
}
export function assignC(i: number, it: CItem | null) {
  const g = useGame.getState();
  const q = { ...(g.quests ?? {}) };
  if (it) for (let j = 0; j < 4; j++) if (q[`c${j}`] === C_ITEMS.indexOf(it) + 1) q[`c${j}`] = 0;
  q[`c${i}`] = it ? C_ITEMS.indexOf(it) + 1 : 0;
  useGame.setState({ quests: q });
  sfx.select();
}
export function bottleIcon(g: G): string {
  const b = g.quests?.bottleIn ?? 0;
  if (b === 4) return "💖";
  if (b === 3) return (g.quests?.bottleBlue ?? 0) >= 1 ? "💙" : "💗";
  if (b === 2) return "🐟";
  if (b === 5) return "💧";
  if (b === 6) return "🦋";
  if (b === 7) return "🐸";
  if ((g.quests?.tonic ?? 0) >= 2) return "🧃";
  return "🫙";
}
export function pressC(i: number) {
  if (kneeLive.playing) return;
  const g = useGame.getState();
  if (live.engaged || live.passedOut || live.reviveT > 0) return;
  const it = cSlots(g)[i];
  // Run 513 BOMB_BALL: the touch Bombs button is LB: take out / blow up the square bomb (drop it while holding).
  if (it === "bomb") {
    if (bombBall.phase === "held") queueBombDrop();
    else queueBomb();
    return;
  }
  if (!it) return;
  if (it === "fire") {
    castSkill("fire");
    return;
  }
  if (it === "grow") {
    castSkill("grow");
    return;
  }
  if (it === "light") {
    castSkill("light");
    return;
  }
  if (it === "dash") {
    castSkill("dash");
    return;
  }
  if (it === "spark") {
    castSkill("spark");
    return;
  }
  if (it === "freeze") {
    fireTimeFreezer();
    return;
  }
  if (it === "ocarina") {
    live.ocarina = !live.ocarina;
    live.songBuf = "";
    sfx.equip();
    return;
  }
  if (live.holding === it && !live.itemsAway) {
    queueSwing();
    return;
  }
  if (it === "axe") putAwayGear("melee"); // NUM-78: the axe takes the melee slot from any gear weapon
  if (it === "sling") putAwayGear("bow"); // NUM-78
  if (it === "bottle" || it === "hook") useGame.setState({ holding: it });
  else g.holdTool(it);
  if (live.holding !== it) putAway(true);
  live.holding = it;
  live.shieldUp = false;
  noteHold(it);
  drawItem();
}

/** Run 254: Clock Tower's Time Freezer. Stops time around you (monsters, a running timed lever), then winds up. */
export function fireTimeFreezer() {
  const now = live.playT;
  const left = windUpLeft(live.timeFreezeReady, now);
  if (left > 0) {
    sfx.locked();
    live.noItemMsg = `The Time Freezer is winding up... ${Math.ceil(left)}`;
    return;
  }
  Object.assign(live.foeFreeze, freezeUntil({ ...live.foeTrack, ...live.bossTrack }, live.x, live.z, now, live.foeFreeze));
  live.timeFreezeUntil = now + TF_SECONDS;
  live.timeFreezeReady = now + TF_COOLDOWN;
  sfx.frost();
  sfx.chime();
}

/** Run 254: put a newly found C item on the first empty C button (no button picked = nothing changes). */
export function autoAssignC(it: CItem) {
  const g = useGame.getState();
  const codes = [0, 1, 2, 3].map((i) => g.quests?.[`c${i}`] ?? 0);
  if (codes.includes(C_ITEMS.indexOf(it) + 1)) return;
  const free = cSlots(g).findIndex((s) => !s);
  if (free < 0) return;
  const q = { ...(g.quests ?? {}) };
  q[`c${free}`] = C_ITEMS.indexOf(it) + 1;
  useGame.setState({ quests: q });
}

/**
 * Run 430 RT_BOW (Payton t1251u): the Xbox RT button is the bow. Pressing it pulls the bow out (if he owns one, and
 * whatever was in his hand is remembered) and starts the draw; holding keeps drawing, letting go looses the arrow
 * (stepBowButton's tap / hold rules). The close over-the-shoulder aim camera and the thin white crosshair come from
 * the bow being out and drawn. Once the bow is done (nothing nocked, nothing drawn) the earlier item comes back.
 */
let padBowPrev: string | null = null;
let padBowAt = 0;
let padBowHeld = false;
onKneeInputReset(() => {
  padBowHeld = false;
  padBowPrev = null;
});
export function padBow(held: boolean) {
  if (kneeLive.playing) return;
  const g = useGame.getState();
  if (held) {
    if (live.engaged || live.passedOut || live.reviveT > 0) return;
    if (!g.hasBow) {
      live.noItemMsg = "No bow yet.";
      return;
    }
    padBowHeld = true;
    padBowAt = performance.now();
    if (live.holding !== "bow") {
      padBowPrev = live.holding ?? null;
      g.holdTool("bow");
      if ((live.holding as string) !== "bow") putAway(true);
      live.holding = "bow";
      live.shieldUp = false;
      noteHold("bow");
      drawItem();
    }
    queueSwing();
    touchState.swingHeld = true;
  } else if (padBowHeld) {
    padBowHeld = false;
    touchState.swingHeld = false;
  }
}

/** Each pad frame: hand the earlier item back once the bow is finished. */
export function padBowTick(nowMs: number) {
  if (padBowPrev === null || padBowHeld) return;
  if (nowMs - padBowAt < 450 || live.bowNock || live.slingPull > 0.001) return;
  const prev = padBowPrev;
  padBowPrev = null;
  if (live.holding !== "bow") return; // he picked something else meanwhile
  try {
    if (prev === "bottle" || prev === "hook") useGame.setState({ holding: prev });
    else useGame.getState().holdTool(prev as Parameters<G["holdTool"]>[0]);
  } catch {
    return;
  }
  live.holding = prev as typeof live.holding;
  noteHold(prev);
}

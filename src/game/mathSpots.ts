import { tryStartMossCine } from "./world3d/mossCineStart";
import { tryStartMeetCine } from "./world3d/StoryCine";
/**
 * Run 143 (Payton): calm-spot math. Lots of math, but only where it isn't annoying: signs, some talks, some
 * doors, an optional backpack bonus and a free-heart offer. Never in a fight, a boss, a cutscene, on the horse,
 * or on top of another quiz. Problems and grading stay in math.ts / FightOverlay; this file only decides WHEN.
 */
import { playerMaxHp } from "./content";
import { npcById } from "./dialogue";
import { normMathSpots, useGame } from "./store";
import { live } from "./world3d/live";
import { inVillage } from "./world3d/village";

/** Spacing between optional prompts (talk, backpack bonus, free heart). Signs and doors ignore it. */
export const MATH_GAP_MS = 45_000;
/** A live foe this close (m) counts as "nearby": no prompt. */
export const FOE_NEAR_M = 20;
/** Talk: about 1 in 3 talks, the same person at most once every 10 minutes. */
export const TALK_CHANCE = 1 / 3;
export const TALK_SAME_NPC_MS = 10 * 60_000;
/** Backpack bonus: every 4 minutes at most, half the opens after that; 5 rupees. */
export const PACK_GAP_MS = 4 * 60_000;
export const PACK_CHANCE = 0.5;
export const PACK_REWARD = 5;
/** Stones and wells: an optional bonus problem when you read/ask one, every 3 minutes at most. */
export const STONE_GAP_MS = 3 * 60_000;
/** Free heart: once every 3 minutes at most. */
export const HEART_GAP_MS = 3 * 60_000;

/** Story people and shops: never a problem before their talk (quests, gifts, the plot). */
export const STORY_TALK = new Set(["mira", "rook", "ash", "dusk", "gran", "nana", "pell", "tuck", "shopkeep", "yours", "tess", "brin"]);
/** Doors that never ask: your own home and the shop. */
export const FREE_DOORS = new Set(["home", "yours", "shop"]);

export function mathSave() {
  return normMathSpots(useGame.getState().mathSpots);
}

function since(key: string, now = Date.now()) {
  const t = mathSave().at[key];
  if (typeof t !== "number" || t > now) return Infinity;
  return now - t;
}

/** Why a prompt may not open right now ("" = it may). */
export function mathBlockReason(): string {
  const g = useGame.getState();
  if (g.screen !== "overworld") return "screen";
  if (g.doorQuiz || g.combat || live.doorMath) return "quiz";
  if (live.rookFight || live.aggroIds.size > 0) return "fight";
  if (live.bossHp > 0 && !live.bossDown) return "boss";
  if (live.story || live.flyover || live.wantFly) return "cutscene";
  if (live.mounted || live.mountT > 0) return "horse";
  if (live.dine || live.skipGame) return "busy";
  // Only foes that could actually come for you count. In the village a foe never notices you (WorldCanvas sets
  // its aggro range to 0 when you or it are inside Oakstead), so those are not "near" for math.
  const meTown = inVillage(live.x, live.z);
  for (const p of Object.values(live.foeTrack)) {
    if (!p || meTown || inVillage(p.x, p.z)) continue;
    if (Math.hypot(p.x - live.x, p.z - live.z) < FOE_NEAR_M) return "foe near";
  }
  return "";
}

/** The central guard. gap=false for player-chosen gates (signs, doors) that only need a calm spot. */
export function canAskMath(gap = true): boolean {
  if (mathBlockReason()) return false;
  return !gap || since("any") >= MATH_GAP_MS;
}

export function noteMathAsked(key: string) {
  const s = mathSave();
  const now = Date.now();
  useGame.setState({ mathSpots: { ...s, at: { ...s.at, any: now, [key]: now } } });
}

export function signRead(id: string) {
  return mathSave().signs.includes(id);
}
export function markSignRead(id: string) {
  const s = mathSave();
  if (!s.signs.includes(id)) useGame.setState({ mathSpots: { ...s, signs: [...s.signs, id] } });
}
export function doorSolved(id: string) {
  return mathSave().doors.includes(id);
}
export function markDoorSolved(id: string) {
  const s = mathSave();
  if (!s.doors.includes(id)) useGame.setState({ mathSpots: { ...s, doors: [...s.doors, id] } });
}

/** Should this talk start with a short problem? Rolls the dice; only true when every rule allows it. */
export function wantTalkMath(id: string, roll = Math.random()): boolean {
  const npc = npcById(id);
  if (!npc || (npc.kind && npc.kind !== "person")) return false;
  if (STORY_TALK.has(id)) return false;
  if (!(useGame.getState().metNpcs ?? []).includes(id)) return false;
  if (!canAskMath()) return false;
  if (since(`talk:${id}`) < TALK_SAME_NPC_MS) return false;
  return roll < TALK_CHANCE;
}

/** Press Talk: maybe a problem first, then the normal talk. Signs open blurred in the talk box (OverworldScreen). */
export function beginTalk(id: string) {
  if (id === "mossbeard" && tryStartMossCine()) {
    // First meet plays the cutscene; talk opens after it finishes or is skipped.
    return;
  }
  if (tryStartMeetCine(id)) return; // Run 420: first meet with a key villager plays its cutscene, then the talk opens
  if (wantTalkMath(id)) {
    noteMathAsked(`talk:${id}`);
    useGame.getState().startDoorQuiz(id, "talk");
    return;
  }
  live.pendingTalk = id;
  live.talking = true;
}

/** Press F at a house door: a problem once per door in a calm spot, then it stays open. */
export function doorNeedsMath(id: string) {
  if (FREE_DOORS.has(id) || doorSolved(id)) return false;
  return canAskMath(false);
}

export function packBonusReady(roll = Math.random()) {
  return canAskMath() && since("pack") >= PACK_GAP_MS && roll < PACK_CHANCE;
}
export function stoneBonusReady(id: string) {
  const k = npcById(id)?.kind;
  return (k === "stone" || k === "well") && canAskMath() && since("stone") >= STONE_GAP_MS;
}
/** Run 157 (Payton): the "Solve for a free heart" popups are retired; heart rewards come only from the weekly bonus event. */
export const HEART_OFFERS_ON = false;
export function heartOfferReady() {
  if (!HEART_OFFERS_ON) return false;
  const g = useGame.getState();
  return g.hp < playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0) && canAskMath() && since("heart") >= HEART_GAP_MS;
}

if (typeof window !== "undefined") {
  (window as unknown as { __mathSpots?: unknown }).__mathSpots = { mathBlockReason, canAskMath, mathSave, wantTalkMath };
}

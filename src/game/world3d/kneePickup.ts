/**
 * NUM-230 KNEE BALL PICKUP GAMES: talk to a New Town villager and ask "Wanna play knee ball with me?".
 * About 3 out of 4 say yes and follow the hero around. With at least one friend, the flag man (or the "Start game"
 * field button) starts a friendly pickup match with even teams, the hero on one of them. Normal knee ball rules,
 * but not a tournament (no prize). If a tournament starts, the friends politely go back to what they were doing.
 * Session only: nothing here is written into a save. No React, so node tests can load it.
 */
import { useGame } from "../store";
import { live } from "./live";
import { insideField, kneeBallHome, toWorld } from "./kneeBallRules";
import { heroOf, kickoff, startHeroMatch, type KneeMatch } from "./kneeBallSim";
import { kneeLive, resetKneeInput, setKneePlaying, setKneeStandingUp } from "./kneeBallLive";
import { endKneeBall, flagManWorld, kneeMessage, kneePlay } from "./kneeBallActs";
import { windowAt } from "./kneeTournament";
import { kneePractice } from "./kneePractice";
import { TOWN_VILLAGERS, housesClear, walkClear, type P } from "./newTownFolk";
import { npcNightHome } from "./npcLife";
import type { TalkLine } from "../dialogue";

export const PICKUP_ASK_ACT = "knee-pickup-ask";
export const PICKUP_START_ACT = "knee-pickup-start";
export const PICKUP_WAIT_ACT = "knee-pickup-wait";
export const PICKUP_ASK_LABEL = "Wanna play knee ball with me?";
/** Chance a villager says yes. */
export const PICKUP_YES_RATE = 0.75;
/** Most friends who can play: 7 friends + the hero = 4 against 4. */
export const PICKUP_MAX_FRIENDS = 7;
/** Followers walk a bit faster than the hero strolls so they keep up. */
export const PICKUP_FOLLOW_SPEED = 4.2;
const FLAG_FAR_M = 8;

type PickupMatch = KneeMatch & { pickup?: boolean };

export const kneePickup = {
  /** Villager ids who said yes, in the order they joined. */
  friends: [] as string[],
  /** Where each friend is while following (world x/z). */
  pos: {} as Record<string, { x: number; z: number; yaw: number; moving: boolean }>,
  /** Friends the town folk should put back on their own path (after the group breaks up). */
  released: [] as string[],
  /** A pickup match is running. */
  active: false,
  /** Friends who said yes but could not fit on the field this match (they wait by the flag man). */
  waiting: [] as string[],
  lastBreak: "" as string,
};

let rngState = 0;
let seeded = false;
/** Seed the yes/no rolls (tests). */
export function seedPickup(seed: number) {
  rngState = seed >>> 0;
  seeded = true;
}
function rnd() {
  if (!seeded) return Math.random();
  rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
  return rngState / 4294967296;
}
function pick<T>(list: readonly T[]): T {
  return list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]!;
}

export const PICKUP_YES_LINES = [
  "Yes! I'd love to play knee ball with you!",
  "Sure! I'll follow you to the knee ball field.",
  "Count me in! Let's go and play.",
  "Yes, please! That sounds like fun.",
] as const;
export const PICKUP_NO_LINES = [
  "No, thank you. I'm busy right now.",
  "Maybe later. I want to finish what I'm doing.",
  "Not right now, but thanks for asking!",
  "Sorry, I can't play knee ball right now.",
] as const;
export const PICKUP_BREAK_LINES = {
  tournament: "The knee ball tournament is starting! Your friends say goodbye and go back to their games.",
  night: "It's getting late, so your friends say goodnight and head home.",
  done: "Thanks for playing! Your friends wave goodbye and go back to their games.",
} as const;

export function isPickup(m: KneeMatch | null | undefined): boolean {
  return Boolean(m && (m as PickupMatch).pickup);
}

export function tournamentOnNow(day = live.day) {
  return windowAt(day) !== null;
}

export function isTownVillager(id: string | null | undefined) {
  return Boolean(id && TOWN_VILLAGERS.some((v) => v.id === id));
}

export function isFriend(id: string) {
  return kneePickup.friends.includes(id);
}

/** Can the hero ask this villager to play right now? */
export function canAskVillager(id: string) {
  if (!isTownVillager(id)) return false;
  if (kneeLive.playing || kneePickup.active || kneePractice.active) return false;
  if (tournamentOnNow()) return false;
  if (npcNightHome(id)) return false;
  return true;
}

/** Even teams: friends + hero (+ one knee ball villager if that is an odd number). */
export function pickupTeams(friendCount: number) {
  const friends = Math.max(0, Math.min(PICKUP_MAX_FRIENDS, Math.floor(friendCount)));
  let total = friends + 1;
  const fillers = total % 2 === 1 ? 1 : 0;
  total += fillers;
  const perTeam = total / 2;
  return { friends, fillers, total, perTeam, blueVillagers: perTeam - 1, redVillagers: perTeam };
}

const pendingAsk = new Map<string, { yes: boolean; text: string }>();

function joinFriend(id: string) {
  if (isFriend(id)) return;
  kneePickup.friends.push(id);
  const at = live.npcPos[id];
  const v = TOWN_VILLAGERS.find((q) => q.id === id);
  const start = at ?? v?.day[0] ?? { x: live.x, z: live.z };
  kneePickup.pos[id] = { x: start.x, z: start.z, yaw: at?.yaw ?? 0, moving: false };
  kneePickup.released = kneePickup.released.filter((r) => r !== id);
}

/** Roll the answer when the reply choice is shown, so the words match what happens when it is picked. */
function rollAnswer(id: string) {
  const yes = rnd() < PICKUP_YES_RATE;
  const r = { yes, text: pick(yes ? PICKUP_YES_LINES : PICKUP_NO_LINES) };
  pendingAsk.set(id, r);
  return r;
}

/** Ask a villager. Returns whether they said yes and what they say. */
export function askVillager(id: string): { yes: boolean; text: string } {
  if (isFriend(id)) return { yes: true, text: "I'm already coming with you! Let's find the knee ball field." };
  const rolled = pendingAsk.get(id);
  pendingAsk.delete(id);
  const yes = rolled ? rolled.yes : rnd() < PICKUP_YES_RATE;
  if (!yes) return { yes, text: rolled ? rolled.text : pick(PICKUP_NO_LINES) };
  joinFriend(id);
  return { yes, text: rolled ? rolled.text : pick(PICKUP_YES_LINES) };
}

/** The group breaks up (tournament, night, or after a game). */
export function breakUpPickup(why: keyof typeof PICKUP_BREAK_LINES) {
  if (!kneePickup.friends.length && !kneePickup.waiting.length) return;
  for (const id of [...kneePickup.friends, ...kneePickup.waiting]) if (!kneePickup.released.includes(id)) kneePickup.released.push(id);
  kneePickup.friends = [];
  kneePickup.waiting = [];
  kneePickup.pos = {};
  kneePickup.lastBreak = why;
  live.hint = PICKUP_BREAK_LINES[why];
}

/* ------------------------------------------------------------------ dialogue */

/** Add the pickup reply choices to a New Town villager's normal lines. */
export function withPickupPicks(id: string, lines: TalkLine[]): TalkLine[] {
  if (!lines.length || !isTownVillager(id)) return lines;
  const out = lines.map((l) => ({ ...l }));
  const last = out[out.length - 1]!;
  const speaker = last.speaker;
  if (isFriend(id) && !kneePickup.active) {
    last.picks = [{ label: "See you at the field!", say: [{ speaker, text: "I'm right behind you! Let's go to the knee ball field." }] }];
    return out;
  }
  if (!canAskVillager(id) || last.picks?.length) return lines;
  const answer = rollAnswer(id);
  last.picks = [
    { label: PICKUP_ASK_LABEL, say: [{ speaker, text: answer.text }], act: PICKUP_ASK_ACT + ":" + id },
    { label: "Maybe later.", say: [{ speaker, text: "Okay! Maybe another time." }] },
  ];
  return out;
}

/** The flag man's extra choice when friends are waiting. */
export function flagManPickupPick(speaker: string) {
  if (!kneePickup.friends.length || kneePickup.active || tournamentOnNow()) return null;
  return {
    label: "Start game",
    say: [{ speaker, text: "A friendly game with your friends? Great! Get ready to play!" }],
    act: PICKUP_START_ACT,
  };
}

/** Dialogue acts. Returns the lines to show after the pick, or null when the act is not ours. */
export function applyPickupAct(act: string): TalkLine[] | null {
  if (act.startsWith(PICKUP_ASK_ACT + ":")) {
    const id = act.slice(PICKUP_ASK_ACT.length + 1);
    const v = TOWN_VILLAGERS.find((q) => q.id === id);
    const r = askVillager(id);
    return [{ speaker: v?.name ?? "Villager", text: r.text }];
  }
  if (act === PICKUP_START_ACT) {
    startPickupGame();
    return [];
  }
  return null;
}

/* ------------------------------------------------------------------ following */

function clearLine(a: P, b: P) {
  const f = kneeBallHome();
  // walkClear keeps villagers off the knee ball field; followers may walk onto it.
  if (insideField(f, a.x, a.z, 3) || insideField(f, b.x, b.z, 3)) return housesClear(a, b, 0.3);
  return walkClear(a, b, 0.3);
}

function moveToward(p: { x: number; z: number; yaw: number; moving: boolean }, t: P, amount: number) {
  const d = Math.hypot(t.x - p.x, t.z - p.z);
  if (d < 1e-4 || amount <= 0) return;
  let goal = t;
  if (!clearLine(p, t)) {
    // Blocked: slide around the obstacle to the side that gets closer.
    let best: P | null = null;
    let bestD = Infinity;
    for (const ang of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const dx = t.x - p.x, dz = t.z - p.z;
      const c = Math.cos(ang), s = Math.sin(ang);
      const q = { x: p.x + (dx * c - dz * s), z: p.z + (dx * s + dz * c) };
      if (!clearLine(p, q)) continue;
      const left = Math.hypot(t.x - q.x, t.z - q.z);
      if (left < bestD) {
        bestD = left;
        best = q;
      }
    }
    if (!best) return;
    goal = best;
  }
  const gd = Math.hypot(goal.x - p.x, goal.z - p.z);
  if (gd < 1e-4) return;
  const step = Math.min(gd, amount);
  p.yaw = Math.atan2(-(goal.x - p.x), -(goal.z - p.z));
  p.x += ((goal.x - p.x) / gd) * step;
  p.z += ((goal.z - p.z) / gd) * step;
  p.moving = true;
}

/** One follow step: each friend walks toward the hero (in a loose line behind). */
export function stepPickupFollow(dt: number) {
  if (kneePickup.active || !kneePickup.friends.length) return;
  kneePickup.friends.forEach((id, i) => {
    const p = kneePickup.pos[id];
    if (!p) return;
    p.moving = false;
    // Spots behind the hero, alternating sides.
    const side = (i % 2 === 0 ? -1 : 1) * (0.9 + Math.floor(i / 4) * 0.6);
    const back = 1.8 + Math.floor(i / 2) * 1.1;
    const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
    const t = { x: live.x - fx * back + fz * side, z: live.z - fz * back - fx * side };
    const dHero = Math.hypot(live.x - p.x, live.z - p.z);
    if (dHero < 1.6) return;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d < 0.4) return;
    const speed = dHero > 12 ? PICKUP_FOLLOW_SPEED * 1.5 : PICKUP_FOLLOW_SPEED;
    moveToward(p, dHero > 6 ? { x: live.x, z: live.z } : t, speed * dt);
  });
}

/** Called by the town folk each frame for one villager. Returns true when pickup controls this villager. */
export function pickupControlsVillager(id: string) {
  return Boolean(kneePickup.pos[id]) && kneePickup.friends.includes(id) && !kneePickup.active;
}

/** Friends playing (or waiting) in a pickup match are drawn by the knee ball match instead. */
export function pickupHidesVillager(id: string) {
  return kneePickup.active && (kneePickup.friends.includes(id) || kneePickup.waiting.includes(id));
}

/** Take a released friend back: returns true once, so the town folk can reset its path. */
export function takePickupRelease(id: string) {
  const i = kneePickup.released.indexOf(id);
  if (i < 0) return false;
  kneePickup.released.splice(i, 1);
  return true;
}

/* ------------------------------------------------------------------ the match */

function heroBusyWorld() {
  const g = useGame.getState();
  return Boolean(
    live.paused || live.menuOpen || live.cine || live.flyover || live.storybook || live.storyOpen || live.house ||
    live.dungeon || live.cave || g.screen !== "overworld" || (g.currentWorld ?? "meadow") !== "meadow",
  );
}

/** "Start game" field button: friends joined, hero on the field, nothing else going on. */
export function pickupStartButton(): boolean {
  const m = kneeLive.match;
  if (!m || !kneePickup.friends.length || kneePickup.active) return false;
  if (kneeLive.playing || m.heroIn || kneePractice.active) return false;
  if (tournamentOnNow()) return false;
  if (heroBusyWorld() || live.talking) return false;
  return insideField(m.field, live.x, live.z, 1.5);
}

export function startPickupGame(fromButton = false): boolean {
  const m = kneeLive.match as PickupMatch | null;
  if (!m || !kneePickup.friends.length || kneePickup.active || kneeLive.playing) return false;
  if (tournamentOnNow()) return false;
  if (fromButton && !pickupStartButton()) return false;
  if (!fromButton) {
    const flag = flagManWorld(m.field);
    if (Math.hypot(live.x - flag.x, live.z - flag.z) > FLAG_FAR_M) {
      live.hint = "Go to the flag man at the knee ball field to start the game!";
      return false;
    }
  }
  const g = useGame.getState();
  resetKneeInput();
  setKneeStandingUp(false);
  kneePlay.hp = g.hp;
  kneePlay.holding = live.holding;
  kneePlay.paid = true; // a friendly pickup game: no tournament prize
  kneePlay.prize = 0;
  kneePlay.stage = "fadeOut";
  kneePlay.t = 0;
  kneePlay.kneeling = false;
  kneePlay.synced = false;
  kneePlay.talkWait = 0;
  kneeLive.closeTalk = false;
  live.holding = "none";
  live.swordDrawn = false;
  m.events.length = 0;
  startHeroMatch(m);
  m.pickup = true;
  m.resting = false;
  // Even teams. startHeroMatch (planCheat) put everyone back in, so sit out the extras after it.
  const playing = kneePickup.friends.slice(0, PICKUP_MAX_FRIENDS);
  kneePickup.waiting = kneePickup.friends.slice(PICKUP_MAX_FRIENDS);
  kneePickup.friends = playing;
  const teams = pickupTeams(playing.length);
  const myTeam = heroOf(m).team;
  const oppTeam = myTeam === 0 ? 1 : 0;
  const mine = m.players.filter((p) => !p.hero && p.team === myTeam);
  const theirs = m.players.filter((p) => !p.hero && p.team === oppTeam);
  const keep = new Set([...mine.slice(0, teams.perTeam - 1), ...theirs.slice(0, teams.perTeam)].map((p) => p.id));
  m.sidelined = m.players.filter((p) => !p.hero && !keep.has(p.id)).map((p) => p.id);
  for (const p of m.players) if (!p.hero) p.out = !keep.has(p.id);
  kickoff(m);
  kneePickup.active = true;
  setKneePlaying(true);
  const n = teams.perTeam;
  kneeMessage("Pickup game! " + n + " against " + n + ". Have fun!", 2.6);
  return true;
}

/** Put every villager back in play after a pickup match. */
export function clearPickupMatch(m: KneeMatch | null) {
  if (!m) return;
  const pm = m as PickupMatch;
  if (!pm.pickup) return;
  pm.pickup = false;
  m.sidelined = [];
  for (const p of m.players) if (!p.hero) p.out = false;
}

function finishPickup(why: keyof typeof PICKUP_BREAK_LINES) {
  kneePickup.active = false;
  const m = kneeLive.match;
  if (kneeLive.playing) endKneeBall("quit");
  clearPickupMatch(m);
  if (m && !tournamentOnNow()) m.resting = true;
  breakUpPickup(why);
}

/** Every frame (from tickKneeBall). */
export function tickPickup(dt: number) {
  const m = kneeLive.match as PickupMatch | null;
  if (kneePickup.active) {
    if (!kneeLive.playing || !m || !m.pickup) {
      // The match ended (whistle, quit, leaving the field...).
      kneePickup.active = false;
      clearPickupMatch(m);
      if (m && !tournamentOnNow()) m.resting = true;
      breakUpPickup(tournamentOnNow() ? "tournament" : "done");
      return;
    }
    if (tournamentOnNow()) {
      finishPickup("tournament");
      return;
    }
    // Keep the extras sitting out (kick-offs and the cheater scene put players back in).
    const playing = kneePickup.friends.length;
    const teams = pickupTeams(playing);
    const blue = m.players.filter((p) => !p.hero && p.team === 0);
    const red = m.players.filter((p) => !p.hero && p.team === 1);
    const keep = new Set([...blue.slice(0, teams.blueVillagers), ...red.slice(0, teams.redVillagers)].map((p) => p.id));
    for (const p of m.players) if (!p.hero && !keep.has(p.id)) p.out = true;
    m.resting = false;
    return;
  }
  if (kneePickup.friends.length) {
    if (tournamentOnNow()) {
      breakUpPickup("tournament");
      return;
    }
    if (npcNightHome(TOWN_VILLAGERS[0]!.id)) {
      breakUpPickup("night");
      return;
    }
    stepPickupFollow(dt);
  }
}

export function toWorldSpot(u: number, v: number) {
  return toWorld(kneeBallHome(), u, v);
}

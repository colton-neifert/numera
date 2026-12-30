import { tickSavedBoosts } from "./kneeBoosts";
import { nearestHeroSeat, reactSpectators, spectatorState, stepSpectators } from "./kneeSpectators";
import { kneeRefDrag, refDragLocked, resetRefDrag, stepRefDrag } from "./kneeRefDrag";
/**
 * NUM-186 KNEE BALL: the flag man's dialogue acts and the hero's whole match lifecycle.
 * Session only: nothing here is written into a save.
 */
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { heightAt } from "./field";
import { applyKneeRequests, heroHasBall, kneeLive, kneeStandingUp, resetKneeInput, registerKneeEnd, registerKneeCutsceneClear, setKneePlaying, setKneeStandingUp, resetAllRegisteredKneePoses } from "./kneeBallLive";
import { TEAM_NAMES, insideField, kneeBallHome, toWorld, type KneeField } from "./kneeBallRules";
import { heroOf, holderOf, heroResult, leaveHeroMatch, startHeroMatch, stepMatch, yawTo, type KneeMatch } from "./kneeBallSim";
import { canJoinTournament, hourOf, kneeTestKitOn, nextTournamentWords, noteKitJoin, stepTournament, windowAt } from "./kneeTournament";
import { playKneeCallout, playKneeSound, startKneeCrowd, stopKneeCrowd, syncKneeMatchMusic } from "../kneeSounds";
import { cheat, cheatHeld, cheatSceneActive, cheatState, clearCheat, skipCheatScene } from "./kneeCheat";
import { clearKneeCutscene, registerKneeCutsceneEnd, rememberKneeCutscene } from "./kneeMatchBusy";
import { clearPracticeMatch, isPractice, kneePractice, setPracticeEvents, tickKneePractice } from "./kneePractice";
import { breakUpPickup, clearPickupMatch, isPickup, kneePickup, tickPickup } from "./kneePickup";

export const KNEE_FLAGMAN_ID = "kneeball-flagman";
export const KNEE_JOIN_ACT = "knee-ball-play";
export const KNEE_DECLINE_ACT = "knee-ball-later";
export const KNEE_RESULT_S = 3;
const FADE_S = 0.22;

export type KneeEndReason =
  | "quit" | "end" | "hurt" | "death" | "sleep" | "teleport" | "cutscene"
  | "house" | "dungeon" | "unmount" | "save" | "load";

export const KNEE_END_REASONS: readonly KneeEndReason[] = [
  "quit", "end", "hurt", "death", "sleep", "teleport", "cutscene", "house", "dungeon", "unmount", "save", "load",
];

/** Where the flag man stands, field-local: beside the +v touchline. */
export function flagManSpot(f: KneeField) {
  return { u: 26, v: f.d / 2 + 3.2 };
}

export function flagManWorld(f: KneeField = kneeBallHome()) {
  const s = flagManSpot(f);
  const w = toWorld(f, s.u, s.v);
  return { x: w.x, z: w.z, yaw: Math.atan2(-(f.x - w.x), -(f.z - w.z)) };
}

/** Standing spot beside the flag man, away from the flag pole. */
export function kneeExitSpot(f: KneeField = kneeBallHome()) {
  const s = flagManSpot(f);
  const w = toWorld(f, s.u + 1.5, s.v + 0.3);
  return w;
}

/** Transient presentation state. kneeLive remains the shared contract with the input side. */
export const kneePlay = {
  /** "fadeOut" before moving, "fadeIn" after arriving, "play" while the match runs, "leave" before going back. */
  stage: "off" as "off" | "fadeOut" | "fadeIn" | "play" | "leave",
  t: 0,
  fade: 0,
  kneeling: false,
  paid: false,
  prize: 0,
  hp: 0,
  holding: "none" as typeof live.holding,
  lastX: 0,
  lastZ: 0,
  synced: false,
  /** Seconds the flag man's last line has been waited for. */
  talkWait: 0,
  cameraJump: null as null | { dx: number; dy: number; dz: number },
};

let overlay: HTMLDivElement | null = null;
function drawFade(a: number) {
  kneePlay.fade = Math.max(0, Math.min(1, a));
  if (typeof document === "undefined" || !document.body) return;
  if (kneePlay.fade <= 0) {
    overlay?.remove();
    overlay = null;
    return;
  }
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.setAttribute("data-knee-ball-fade", "");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText = "position:fixed;inset:0;background:#000;pointer-events:none;z-index:80;opacity:0";
    document.body.appendChild(overlay);
  }
  overlay.style.opacity = String(kneePlay.fade);
}

export function kneeMessage(text: string, seconds = 2.4) {
  kneeLive.message = text;
  kneeLive.messageT = seconds;
}

function interruption(worldId = "meadow"): KneeEndReason | null {
  const g = useGame.getState();
  if (live.passedOut || g.hp <= 0 || g.screen === "gameover") return "death";
  if (kneeLive.playing && (g.hp < kneePlay.hp || live.hurtT > 0)) return "hurt";
  if (live.sleepPhase !== "" || live.bedLie) return "sleep";
  if (live.house || (live.doorUse && live.doorUse.dir === "in")) return "house";
  if (live.dungeon || live.cave || (live.realm && live.realm !== "surface")) return "dungeon";
  if (worldId !== "meadow" || live.warp || live.warpTo || live.realmWarp || live.roomWarp || live.gateCross || live.tunnel)
    return "teleport";
  if (live.cine || live.flyover || live.storybook || live.storyOpen) return "cutscene";
  return null;
}

function stillHero() {
  live.speed = 0;
  live.vx = 0;
  live.groundSpeed = 0;
  live.strafe = 0;
  live.airVy = 0;
  live.rolling = false;
  live.rollBack = false;
  live.sprinting = false;
  live.sprintBoost = false;
  live.swinging = false;
  live.swingBuf = false;
  live.charging = false;
  live.spinning = false;
  live.drawing = false;
  live.bowNock = false;
  live.shieldUp = false;
  live.lock = null;
  live.gliding = false;
  live.henGlide = false;
  live.climbing = null;
  live.climbH = 0;
  live.ledge = null;
  live.hop = null;
  live.swim = false;
  live.crouch = false;
  live.sit = false;
  live.engaged = false;
  live.knock = null;
}

/** Park a mount where the hero was standing, like the normal dismount. */
function takeControl() {
  if (live.mounted) {
    if (live.rideKind === "horse" || live.rideKind === "") {
      live.horseX = live.x;
      live.horseZ = live.z;
      live.horseLeft = { x: live.x, z: live.z };
    } else if (live.rideKind === "bike") {
      live.bikeX = live.x;
      live.bikeZ = live.z;
      live.bikeYaw = live.yaw;
    }
  }
  stillHero();
  live.mounted = false;
  live.rideKind = "";
  live.balloonRide = false;
  live.cheatFly = false;
  live.raft = -1;
  live.sled = null;
  live.leap = null;
  live.hurtT = 0;
}

/** The hero must be beside the flag man (m) to join a match. */
export const KNEE_FLAGMAN_FAR_M = 8;

export function kneeJoinAvailable(): boolean {
  return canJoinTournament();
}

export function joinKneeBall(): boolean {
  if (kneeLive.playing) return true;
  // NUM-216: knee ball is only played during a tournament, unless the test kit is on.
  if (!kneeJoinAvailable()) {
    live.hint = "No knee ball tournament right now. " + nextTournamentWords(hourOf(live.day));
    return false;
  }
  const g0 = useGame.getState();
  const f = kneeLive.match?.field ?? kneeBallHome();
  const flag = flagManWorld(f);
  if (live.house || !kneeLive.match || Math.hypot(live.x - flag.x, live.z - flag.z) > KNEE_FLAGMAN_FAR_M) {
    live.hint = "Go to the knee ball field and talk to the flag man to play!";
    return false;
  }
  const why = interruption(g0.currentWorld ?? "meadow");
  if (why || live.dragonRide || live.cornMazeActive || live.doorUse || live.shopDoor || live.dine) {
    live.hint = "You can play knee ball after this.";
    return false;
  }
  const m = kneeLive.match;
  const g = useGame.getState();
  setKneeStandingUp(false);
  resetKneeInput();
  takeControl();
  kneePlay.hp = g.hp;
  kneePlay.holding = live.holding;
  kneePlay.paid = false;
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
  standFromKneeBench();
  resetRefDrag();
  clearKneeCutscene();
  startHeroMatch(m);
  noteKitJoin();
  setKneePlaying(true);
  kneeMessage("You're on the " + TEAM_NAMES[heroOf(m).team] + " team! Get ready.", 2.6);
  return true;
}

/** Dialogue act hook called by chronicle.applyTalkAct. */
export function applyKneeBallAct(act: string): boolean {
  if (act === KNEE_JOIN_ACT) {
    joinKneeBall();
    return true;
  }
  if (act === KNEE_DECLINE_ACT) return true;
  return false;
}

function payPrize(m: KneeMatch) {
  if (kneePlay.paid || m.phase !== "over" || !m.heroIn) return;
  kneePlay.paid = true;
  const r = heroResult(m);
  kneePlay.prize = r.prize;
  if (r.prize > 0) kneePlay.prize = useGame.getState().addCoins(r.prize);
}

export function kneeResultText(m: KneeMatch) {
  const r = heroResult(m);
  const oppName = TEAM_NAMES[1 - r.team];
  const title = r.mine > r.theirs ? "You win!" : r.mine === r.theirs ? "It's a draw!" : oppName + " team wins this time!";
  const prize = r.prize > 0 ? (kneePlay.prize > 0 ? " +" + kneePlay.prize + " coins!" : " Your coin bag is full!") : "";
  return title + " Blue " + m.score[0] + " – Red " + m.score[1] + "." + prize;
}

/** Pose callbacks register here to put the hero's joints back upright at once. */
const poseRestorers = new Set<(immediate: boolean) => void>();
export function onKneePoseReset(fn: (immediate: boolean) => void) {
  poseRestorers.add(fn);
  return () => {
    poseRestorers.delete(fn);
  };
}

/** Every way out of a match: clears the match session, stands the hero up and gives controls back. */
export function endKneeBall(reason: KneeEndReason) {
  try {
    endKneeBallInner(reason);
  } finally {
    const m = kneeLive.match;
    syncKneeMatchMusic(kneeLive.playing, m);
  }
}

function endKneeBallInner(reason: KneeEndReason) {
  const was = kneeLive.playing;
  if (!was && kneeStandingUp()) {
    // The match is already cleaned up and paid. Only the pose and return fade remain.
    if (reason === "end" || reason === "quit" || reason === "save") return;
    setKneeStandingUp(false);
    for (const fn of poseRestorers) fn(true);
    resetAllRegisteredKneePoses();
    returnTimer = 0;
    drawFade(0);
    resetKneeInput();
    if (reason === "load" || reason === "death") setKneePlaying(false);
    if (reason === "load") kneePlay.cameraJump = null;
    return;
  }
  const m = kneeLive.match;
  // NUM-230: any way out of practice puts the field back.
  if (isPractice(m)) {
    kneePractice.active = false;
    clearPracticeMatch(m);
    if (m) m.resting = true;
  }
  // NUM-230: any way out of a pickup game puts every villager back in play.
  if (isPickup(m)) {
    kneePickup.active = false;
    clearPickupMatch(m);
    // After a pickup game the friends wave goodbye and go back to their games.
    if (reason !== "load") breakUpPickup(windowAt(live.day) ? "tournament" : "done");
    else {
      kneePickup.friends = [];
      kneePickup.pos = {};
    }
  }
  // NUM-239: the match is over for the hero; the sidelined villagers return.
  if (m && was) m.sidelined = [];
  // NUM-216: leaving or ending during the cheater scene clears it (players back on their knees, camera back).
  clearCheat(m);
  const result = was && m && m.phase === "over" ? kneeResultText(m) : "";
  // Pay only a finished match that ended normally. Quitting or being interrupted before the end pays nothing.
  if (was && m && reason === "end" && m.phase === "over") payPrize(m);

  if (was) setKneePlaying(false);
  else resetKneeInput();
  kneeLive.message = "";
  kneeLive.messageT = 0;
  const f = m?.field ?? kneeBallHome();
  if (m && was) {
    leaveHeroMatch(m);
    m.events.length = 0;
    (m as KneeMatch & { kickNext?: boolean }).kickNext = false;
    const h = heroOf(m);
    h.speed = 0;
    h.stun = 0;
    h.reach = 0;
    h.throwCd = 0;
    h.tackleCd = 0;
    h.holdT = 0;
    h.behindT = 0;
    h.burstT = 0;
    h.burstKind = "none";
    h.burstCd = 0;
    h.tackleProtect = 0;
    h.callT = 0;
    h.callCd = 0;
    h.callLine = "";
  }
  const holding = kneePlay.holding;
  const moved = kneePlay.kneeling;
  const before = { x: live.x, y: live.y, z: live.z };
  kneePlay.stage = "off";
  kneePlay.t = 0;
  kneePlay.kneeling = false;
  kneePlay.paid = false;
  kneePlay.prize = 0;
  kneePlay.synced = false;
  drawFade(0);
  if (!was) return;

  stillHero();
  live.holding = holding;
  live.swordDrawn = false;

  // Loading, a new game and travel already chose where the hero goes: never drag him back from there.
  const keepThere =
    reason === "load" ||
    reason === "death" ||
    reason === "house" ||
    reason === "dungeon" ||
    reason === "teleport";
  if (!keepThere) {
    if (moved || reason === "end" || reason === "save" || reason === "cutscene") {
      const exit = kneeExitSpot(f);
      const flag = flagManWorld(f);
      live.x = exit.x;
      live.z = exit.z;
      live.y = heightAt(exit.x, exit.z);
      live.yaw = yawTo(exit.x, exit.z, flag.x, flag.z);
    } else {
      live.y = heightAt(live.x, live.z);
    }
    live.grounded = true;
    live.place = { world: "meadow", x: live.x, z: live.z, house: null };
  } else if (reason === "death") {
    // The death routine takes him home; stand him on the ground until it does.
    live.grounded = true;
  }
  if (reason === "cutscene") {
    rememberKneeCutscene({ x: live.x, y: live.y, z: live.z, yaw: live.yaw });
  }
  if (reason === "load") kneePlay.cameraJump = null;
  else noteJump(before.x, before.y, before.z);
  const immediate = reason !== "end" && reason !== "quit";
  setKneeStandingUp(!immediate);
  for (const fn of poseRestorers) fn(immediate);
  if (immediate) resetAllRegisteredKneePoses();
  if (result && (reason === "end" || reason === "save")) live.hint = result;
  returnFade(reason, moved);
}

let returnTimer = 0;
function returnFade(reason: KneeEndReason, moved: boolean) {
  // Fade back in after the hero was moved. Quit ends the match at once; the fade only softens the return.
  returnTimer = moved && (reason === "end" || reason === "quit") ? FADE_S : 0;
  if (returnTimer > 0 && typeof document !== "undefined") drawFade(1);
  else returnTimer = 0;
}

registerKneeEnd((reason) => {
  clearKneeCutscene();
  endKneeBall(reason);
});
registerKneeCutsceneEnd(() => endKneeBall("cutscene"));
registerKneeCutsceneClear(clearKneeCutscene);

/** Frame-to-frame check for interruptions. Called by both the match and the hero controller. */
export function checkKneeInterruptions(worldId = "meadow"): boolean {
  if (!kneeLive.playing) {
    if (kneeStandingUp()) {
      const g = useGame.getState();
      if (live.passedOut || g.hp <= 0 || g.screen === "gameover") {
        endKneeBall("death");
        return true;
      }
    }
    return false;
  }
  if (!kneeLive.match) {
    endKneeBall("unmount");
    return true;
  }
  let why = interruption(worldId);
  if (!why && kneePlay.synced && Math.hypot(live.x - kneePlay.lastX, live.z - kneePlay.lastZ) > 2.5) why = "teleport";
  if (why) {
    endKneeBall(why);
    return true;
  }
  if (kneeLive.quitRequest) {
    if (kneePlay.stage !== "leave") {
      resetKneeInput();
      endKneeBall("quit");
    }
    return !kneeLive.playing;
  }
  return false;
}

/** NUM-216: knee ball sounds for the events since the last frame, quieter the farther the hero is from the ball. */
function playKneeEvents(m: KneeMatch, events: string[], before: { score: [number, number]; holder: number | null; mode: string }) {
  if (!events.length) return;
  reactSpectators(events);
  const h = heroOf(m);
  const dBall = Math.hypot(live.x - m.ball.x, live.z - m.ball.z);
  const dField = Math.hypot(live.x - m.field.x, live.z - m.field.z);
  const d = kneeLive.playing ? Math.min(dBall, 12) : dBall;
  for (const e of events) {
    switch (e) {
      case "start":
        playKneeSound("whistle", 0.9, dField);
        break;
      case "throw":
        playKneeSound("ball-throw", 0.9, d);
        break;
      case "catch":
      case "pickup":
        playKneeSound("ball-catch", 0.85, d);
        break;
      case "tackle":
        playKneeSound("tackle", 0.9, d);
        if (before.mode === "held" && before.holder === h.id && kneeLive.playing) playKneeSound("crowd-aww", 0.6, dField);
        break;
      case "goal": {
        const team = m.score[0] > before.score[0] ? 0 : 1;
        playKneeSound("hay-hit", 0.9, d);
        playKneeSound(team === h.team || !kneeLive.playing ? "crowd-cheer" : "crowd-aww", 0.8, dField, 110);
        break;
      }
      case "hay":
        playKneeSound("hay-hit", 0.8, d);
        break;
      case "bounce":
        playKneeSound("ball-bounce", 0.7, d);
        break;
      case "end":
        playKneeSound("whistle-double", 0.9, dField);
        if (kneeLive.playing) {
          const myS = m.score[h.team], oppS = m.score[1 - h.team];
          if (myS > oppS) playKneeSound("crowd-win", 0.75, dField, 110);
          else if (myS < oppS) playKneeSound("crowd-aww", 0.6, dField, 110);
        }
        break;
      case "cheat-whistle":
        // NUM-216: the referee stops play when the cheater is caught on his feet.
        playKneeSound("whistle-double", 0.8, dField);
        break;
      case "burst":
      case "boost":
        playKneeSound("ball-throw", 0.65, d);
        break;
      case "call": {
        const c = m.lastCall;
        if (c) {
          const caller = m.players[c.id];
          const dc = caller ? Math.hypot(live.x - caller.x, live.z - caller.z) : d;
          playKneeCallout(c.id, Boolean(caller?.hero), c.line, kneeLive.playing ? Math.min(dc, 12) : dc);
        }
        break;
      }
    }
  }
}

let shuffleIn = 2;
/** NUM-216: now and then, a knee shuffle from a villager who is moving on his knees. */
function stepKneeShuffleSound(m: KneeMatch, dt: number) {
  shuffleIn -= dt;
  if (shuffleIn > 0) return;
  shuffleIn = 1.6 + Math.random() * 2.2;
  if (m.resting || m.phase === "over") return;
  const movers = m.players.filter((p) => !p.hero && p.speed > 0.6);
  if (!movers.length) return;
  const p = movers[Math.floor(Math.random() * movers.length)]!;
  playKneeSound("knee-shuffle", 0.55, Math.hypot(live.x - p.x, live.z - p.z), 45);
}

function handleEvents(m: KneeMatch, before: {
  score: [number, number];
  holder: number | null;
  mode: string;
}) {
  const events = m.events.splice(0);
  playKneeEvents(m, events, before);
  if (!kneeLive.playing) return;
  const h = heroOf(m);
  const holder = holderOf(m);
  for (const e of events) {
    switch (e) {
      case "start":
        break;
        kneeMessage("You're on the Blue team! Get ready.", 2.6);
        break;
      case "throw":
        break;
      case "catch":
        kneeMessage(holder === h ? "You caught it!" : holder && holder.team === 0 ? "Blue caught it!" : "Red caught it!", 1.6);
        break;
      case "pickup":
        if (holder === h) {
          kneeMessage("You picked up the ball!", 1.6);
        }
        break;
      case "tackle": {
        const lost = before.mode === "held" && before.holder === h.id;
        const mine = h.tackleCd > 1.4;
        kneeMessage(lost ? "You lost the ball! Go get it!" : mine ? "Great tackle!" : "Tackle! The ball is loose!", 1.6);
        break;
      }
      case "goal": {
        const team = m.score[0] > before.score[0] ? 0 : 1;
        kneeMessage("Goal for " + TEAM_NAMES[team] + "!", 2.4);
        break;
      }
      case "bounce":
        break;
      case "end":
        break;
      case "cheat-whistle":
        kneeMessage("Hey! Knees only! You sit out.", 3.2);
        break;
      case "cheat-back":
        kneeMessage("He's back on his knees. Play on!", 1.8);
        break;
    }
  }
}

/** One frame of the match, run by KneeBall.tsx. */
export function tickKneeBall(m: KneeMatch, dt0: number) {
  try {
    tickKneeBallInner(m, dt0);
  } finally {
    const current = kneeLive.match;
    syncKneeMatchMusic(kneeLive.playing, current);
  }
}

function tickKneeBallInner(m: KneeMatch, dt0: number) {
  const dt = Math.max(0, Math.min(0.05, Number.isFinite(dt0) ? dt0 : 0));
  // NUM-230: pickup friends follow the hero, and a pickup game ends or breaks up here.
  tickPickup(dt);
  // NUM-230: practice runs on its own, alone on the field.
  if (kneePractice.active && tickKneePractice(m, dt, (mm, d) => stepMatch(mm, d, kneeLive.move))) {
    followKneeHero();
    return;
  }
  if (checkKneeInterruptions()) return;

  if (!kneeLive.playing) {
    if (returnTimer > 0) {
      returnTimer = Math.max(0, returnTimer - dt);
      drawFade(returnTimer / FADE_S);
    }
    applyKneeRequests();
    const beforeWatch = {
      score: [m.score[0], m.score[1]] as [number, number],
      holder: m.ball.holder,
      mode: m.ball.mode as string,
    };
    stepMatch(m, dt);
    playKneeEvents(m, m.events.splice(0), beforeWatch);
    stepSpectators(dt, m);
    stepKneeShuffleSound(m, dt);
    stopKneeCrowd();
    // NUM-220: hero sitting on a sideline bench watching the match.
    if (spectatorState.heroSitting && spectatorState.heroSeat) {
      const seat = spectatorState.heroSeat;
      const moved = !live.sit || Math.hypot(live.x - seat.x, live.z - seat.z) > 0.45;
      if (moved || interruption() || live.talking) {
        standFromKneeBench();
      } else {
        live.sit = true;
        live.x = seat.x;
        live.z = seat.z;
        live.y = heightAt(seat.x, seat.z);
        live.yaw = seat.yaw;
        stillHero();
      }
    }
    // NUM-220: referee drag-off if hero stands on the field during a match he isn't in.
    const refBlocked = Boolean(
      live.paused || live.talking || live.menuOpen || live.mounted || live.cheatFly ||
      live.balloonRide || live.dragonRide || interruption(),
    );
    const drag = stepRefDrag({
      match: m,
      dt,
      heroX: live.x,
      heroZ: live.z,
      heroYaw: live.yaw,
      heroPlaying: kneeLive.playing,
      practiceActive: kneePractice.active,
      pickupActive: kneePickup.active,
      heroSitting: spectatorState.heroSitting,
      blocked: refBlocked,
    });
    if (drag.whistled) playKneeSound("whistle-double", 0.9, Math.hypot(live.x - m.field.x, live.z - m.field.z));
    if (drag.message) live.hint = drag.message;
    if (drag.locked) {
      live.x = drag.heroX;
      live.z = drag.heroZ;
      live.y = heightAt(drag.heroX, drag.heroZ);
      live.yaw = drag.heroYaw;
      live.grounded = true;
      stillHero();
    }
    return;
  }

  // An open talk box pauses the world (live.paused), so count the flag man's last line before the paused return.
  // The flag man's last words ("Great! Get ready to play!") stay about 1.5 s, then close by themselves so the
  // match can start and the hero moves onto the pitch. Never wait longer than that.
  if (live.talking && kneePlay.stage === "fadeOut") {
    kneePlay.talkWait += dt;
    if (kneePlay.talkWait < 1.5) return;
    kneeLive.closeTalk = true;
  }

  if (live.paused) {
    kneeLive.passRequest = null;
    kneeLive.tackleRequest = false;
    kneeLive.boostRequest = false;
    return;
  }
  if (m.heroIn && m.phase === "play") tickSavedBoosts(dt);

  if (kneeLive.messageT > 0 && m.phase !== "over") {
    kneeLive.messageT = Math.max(0, kneeLive.messageT - dt);
    if (kneeLive.messageT === 0) kneeLive.message = "";
  }

  if (kneePlay.stage === "fadeOut" || kneePlay.stage === "fadeIn") {
    kneePlay.t += dt;
    applyKneeRequests();
    if (kneePlay.stage === "fadeOut") {
      drawFade(kneePlay.t / FADE_S);
      if (kneePlay.t >= FADE_S) {
        kneePlay.stage = "fadeIn";
        kneePlay.t = 0;
        kneePlay.kneeling = true;
        playKneeSound("knee-slide", 0.8, 0);
        drawFade(1);
        followKneeHero();
      }
    } else {
      drawFade(1 - kneePlay.t / FADE_S);
      if (kneePlay.t >= FADE_S) {
        kneePlay.stage = "play";
        kneePlay.t = 0;
        drawFade(0);
      }
    }
    followKneeHero();
    return;
  }

  if (kneePlay.stage === "leave") {
    kneePlay.t += dt;
    applyKneeRequests();
    drawFade(kneePlay.t / FADE_S);
    if (kneePlay.t >= FADE_S) {
      endKneeBall("end");
      return;
    }
    followKneeHero();
    return;
  }

  // After a goal the players restart at home: hide that jump behind a quick fade too.
  const wasKick = Boolean((m as Kick).kickNext);
  const before = {
    score: [m.score[0], m.score[1]] as [number, number],
    holder: m.ball.holder,
    mode: m.ball.mode as string,
  };
  applyKneeRequests();
  stepMatch(m, dt, kneeLive.playing ? kneeLive.move : undefined);
  stepSpectators(dt, m);
  stepKneeShuffleSound(m, dt);
  startKneeCrowd();
  const isKick = Boolean((m as Kick).kickNext);
  if (wasKick && !isKick) {
    kneePlay.stage = "fadeIn";
    kneePlay.t = 0;
    drawFade(0.85);
    kneePlay.synced = false;
  } else if (isKick) {
    drawFade(m.pause < FADE_S ? 1 - Math.max(0, m.pause) / FADE_S : 0);
  } else if (kneePlay.fade > 0) {
    drawFade(0);
  }

  handleEvents(m, before);

  const h = heroOf(m);
  if (kneeLive.playing && m.phase === "play" && !insideField(m.field, h.x, h.z, 1.5)) {
    endKneeBall("quit");
    live.hint = "You left the knee ball field.";
    return;
  }

  if (m.phase === "over") {
    if (!kneePlay.paid) {
      payPrize(m);
      const r = heroResult(m);
      if (r.won) sfx.win();
      else sfx.ok();
    }
    kneeMessage(kneeResultText(m), Math.max(0.01, KNEE_RESULT_S - m.overT));
    if (m.overT >= KNEE_RESULT_S - FADE_S) {
      kneePlay.stage = "leave";
      kneePlay.t = 0;
      resetKneeInput();
    }
  }
  followKneeHero();
}

type Kick = KneeMatch & { kickNext?: boolean };

/** Copy the match position onto the real hero. */
/** Shift the camera with the hero while the screen is black, so it doesn't sweep across the field afterwards. */
function noteJump(x: number, y: number, z: number) {
  const dx = live.x - x, dy = live.y - y, dz = live.z - z;
  if (Math.hypot(dx, dz) < 1.5) return;
  const old = kneePlay.cameraJump;
  kneePlay.cameraJump = { dx: dx + (old?.dx ?? 0), dy: dy + (old?.dy ?? 0), dz: dz + (old?.dz ?? 0) };
}

export function kneeCameraJump(camera: { position: { x: number; y: number; z: number } }) {
  const j = kneePlay.cameraJump;
  if (!j) return;
  camera.position.x += j.dx;
  camera.position.y += j.dy;
  camera.position.z += j.dz;
  kneePlay.cameraJump = null;
}

export function followKneeHero() {
  const m = kneeLive.match;
  if (!kneeLive.playing || !m) return;
  const before = { x: live.x, y: live.y, z: live.z };
  if (kneePlay.kneeling) {
    const h = heroOf(m);
    live.x = h.x;
    live.z = h.z;
    live.y = kneeLive.level;
    live.yaw = kneeLive.aim && heroHasBall() ? kneeLive.aim.yaw : h.yaw;
  }
  stillHero();
  live.y = kneePlay.kneeling ? kneeLive.level : live.y;
  live.mounted = false;
  live.holding = "none";
  live.swordDrawn = false;
  live.grounded = true;
  live.speed = kneePlay.kneeling ? heroOf(m).speed : 0;
  live.groundSpeed = 0;
  if (kneePlay.kneeling) noteJump(before.x, before.y, before.z);
  kneePlay.lastX = live.x;
  kneePlay.lastZ = live.z;
  kneePlay.synced = true;
}

export function attachKneeMatch(m: KneeMatch, level: number) {
  kneeLive.match = m;
  kneeLive.level = level;
}

export function detachKneeMatch(m: KneeMatch) {
  if (kneeLive.match !== m) return;
  endKneeBall("unmount");
  returnTimer = 0;
  drawFade(0);
  kneeLive.match = null;
  kneeLive.level = 0;
  kneeLive.message = "";
  kneeLive.messageT = 0;
  resetKneeInput();
}

/**
 * NUM-216 test hook, not a player feature: only while the test kit is on, lets a test force the cheater,
 * skip the scene, speed the match clock and read the cheat state. Nothing is added to any menu.
 */
function installCheatTestHook() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { __kneeCheatTest?: unknown };
  if (w.__kneeCheatTest) return;
  w.__kneeCheatTest = {
    state: () => (kneeTestKitOn() ? cheatState() : null),
    force: (v: boolean | null, at: number | null = null) => {
      if (!kneeTestKitOn()) return false;
      cheat.force = v;
      cheat.forceAt = at;
      return true;
    },
    skip: () => {
      if (kneeTestKitOn()) skipCheatScene();
    },
    setClock: (s: number) => {
      const m = kneeLive.match;
      if (kneeTestKitOn() && m && m.phase === "play") m.clock = s;
    },
    scene: () => cheatSceneActive(),
    held: () => cheatHeld(),
  };
}
setPracticeEvents((events, m) => {
  playKneeEvents(m, events, { score: [m.score[0], m.score[1]], holder: m.ball.holder, mode: m.ball.mode });
});

installCheatTestHook();

/** A tap or click during the cheater scene skips it. */
function installCheatSkip() {
  if (typeof window === "undefined") return;
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!cheatSceneActive() || !cheatHeld()) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest && t.closest("button")) return;
      skipCheatScene();
    },
    true,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (!cheatSceneActive() || !cheatHeld()) return;
      if (e.code === "Space" || e.code === "Enter" || e.code === "Escape") skipCheatScene();
    },
    true,
  );
}
installCheatSkip();

/** NUM-220: bench sit-and-wait button state ("sit" | "stand" | null). */
export function benchWatchButton(): "sit" | "stand" | null {
  if (kneeLive.playing || kneePractice.active || refDragLocked()) return null;
  if (spectatorState.heroSitting) return "stand";
  const m = kneeLive.match;
  if (!m || live.paused || live.talking || live.menuOpen || live.house || live.mounted) return null;
  const seat = nearestHeroSeat(m.field, live.x, live.z, 3.2);
  return seat ? "sit" : null;
}

export function sitOnKneeBench(): boolean {
  const m = kneeLive.match;
  if (!m || kneeLive.playing || refDragLocked()) return false;
  const seat = nearestHeroSeat(m.field, live.x, live.z, 3.2);
  if (!seat) return false;
  spectatorState.heroSitting = true;
  spectatorState.heroSeat = seat;
  live.sit = true;
  live.x = seat.x;
  live.z = seat.z;
  live.y = heightAt(seat.x, seat.z);
  live.yaw = seat.yaw;
  stillHero();
  live.hint = "Sitting on the sideline bench. Move or tap Stand up any time!";
  return true;
}

export function standFromKneeBench() {
  if (!spectatorState.heroSitting) return;
  const seat = spectatorState.heroSeat;
  spectatorState.heroSitting = false;
  spectatorState.heroSeat = null;
  live.sit = false;
  if (seat) {
    live.x = seat.standX;
    live.z = seat.standZ;
    live.y = heightAt(seat.standX, seat.standZ);
    live.grounded = true;
  }
}

export function toggleKneeBenchWatch(): boolean {
  if (spectatorState.heroSitting) {
    standFromKneeBench();
    return true;
  }
  return sitOnKneeBench();
}

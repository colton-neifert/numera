/**
 * NUM-230 KNEE BALL PRACTICE: "Get on your knees" on the knee ball field when no match is running.
 * The hero kneels where he stands with the ball in his hands and throws at the hay-bale goals alone.
 * "Stand up" ends it. Session only: nothing here is written into a save. No React, so node tests can load it.
 */
import { useGame } from "../store";
import { playKneeSound } from "../kneeSounds";
import { live } from "./live";
import { BALL_R, insideField, toLocal, toWorld } from "./kneeBallRules";
import { giveBall, heroOf, type KneeMatch } from "./kneeBallSim";
import { getHeroTeam } from "./kneeSettings";
import { kneeLive, resetKneeInput, setKneePlaying, setKneeStandingUp } from "./kneeBallLive";
import { checkKneeInterruptions, endKneeBall, kneeMessage, kneePlay } from "./kneeBallActs";
import { windowAt } from "./kneeTournament";

/** The loose practice ball comes back to the hero when it is farther than this (m). */
export const PRACTICE_FAR_M = 14;
/** ...and after sitting still this long (s), so a ball stuck behind the hay bales comes back too. */
export const PRACTICE_STILL_S = 6;

export const kneePractice = {
  active: false,
  goals: 0,
  stillT: 0,
  respawns: 0,
};

type PracticeMatch = KneeMatch & { practice?: boolean; kickNext?: boolean };

export function isPractice(m: KneeMatch | null | undefined): boolean {
  return Boolean(m && (m as PracticeMatch).practice);
}

/** Tournament players are on the field (or walking out) while a join window is open. */
export function tournamentOnField(day = live.day) {
  return windowAt(day) !== null;
}

function busyWorld() {
  const g = useGame.getState();
  return Boolean(
    live.talking || live.pendingTalk || live.paused || live.menuOpen || live.cine || live.flyover || live.storybook ||
    live.storyOpen || live.house || live.dungeon || live.cave || live.doorUse || live.passedOut || live.sleepPhase !== "" ||
    live.dragonRide || live.cornMazeActive || live.mounted || g.screen !== "overworld" ||
    (g.currentWorld ?? "meadow") !== "meadow" || (live.realm && live.realm !== "surface"),
  );
}

/** What the bottom-left button shows: "kneel", "stand" or nothing. */
export function practiceButton(): "kneel" | "stand" | null {
  const m = kneeLive.match;
  if (!m) return null;
  if (kneePractice.active && kneeLive.playing) return busyWorld() && !live.paused ? null : "stand";
  if (kneeLive.playing || m.heroIn) return null;
  if (!insideField(m.field, live.x, live.z, 0.5)) return null;
  if (tournamentOnField()) return null;
  if (busyWorld()) return null;
  return "kneel";
}

function placeBallNearHero(m: KneeMatch) {
  const h = heroOf(m);
  // In front of the hero, toward the middle of the field if he faces away.
  let fx = -Math.sin(h.yaw);
  let fz = -Math.cos(h.yaw);
  const cx = m.field.x - h.x, cz = m.field.z - h.z;
  if (fx * cx + fz * cz < 0 && Math.hypot(cx, cz) > 0.5) {
    const d = Math.hypot(cx, cz);
    fx = cx / d;
    fz = cz / d;
  }
  let w = { x: h.x + fx * 1.3, z: h.z + fz * 1.3 };
  if (!insideField(m.field, w.x, w.z, -0.6)) {
    const c = toLocal(m.field, w.x, w.z);
    w = toWorld(m.field, Math.max(-m.field.w / 2 + 0.6, Math.min(m.field.w / 2 - 0.6, c.u)), Math.max(-m.field.d / 2 + 0.6, Math.min(m.field.d / 2 - 0.6, c.v)));
  }
  const b = m.ball;
  b.mode = "loose";
  b.holder = null;
  b.x = w.x;
  b.z = w.z;
  b.y = BALL_R;
  b.vx = b.vy = b.vz = 0;
  b.thrownBy = null;
  b.bounces = 0;
  m.shotTeam = null;
  (m as PracticeMatch).kickNext = false;
  kneePractice.stillT = 0;
  kneePractice.respawns++;
}

export function startKneePractice(): boolean {
  const m = kneeLive.match as PracticeMatch | null;
  if (!m || practiceButton() !== "kneel") return false;
  const g = useGame.getState();
  resetKneeInput();
  setKneeStandingUp(false);
  kneePlay.hp = g.hp;
  kneePlay.holding = live.holding;
  kneePlay.paid = true; // practice never pays
  kneePlay.prize = 0;
  kneePlay.stage = "play";
  kneePlay.t = 0;
  kneePlay.kneeling = true;
  kneePlay.synced = false;
  kneePlay.talkWait = 0;
  live.holding = "none";
  live.swordDrawn = false;
  live.sit = false;
  m.practice = true;
  m.heroIn = true;
  m.phase = "play";
  m.resting = false;
  m.pause = 0;
  m.kickNext = false;
  m.score = [0, 0];
  m.events.length = 0;
  for (const p of m.players) if (!p.hero) p.out = true;
  const h = heroOf(m);
  h.team = getHeroTeam();
  h.x = live.x;
  h.z = live.z;
  h.yaw = live.yaw;
  h.speed = 0;
  h.stun = 0;
  h.team = 0;
  giveBall(m, h);
  kneePractice.active = true;
  kneePractice.goals = 0;
  kneePractice.stillT = 0;
  setKneePlaying(true);
  playKneeSound("knee-slide", 0.8, 0);
  kneeMessage("Practice! Throw the ball at the hay bales.", 2.6);
  return true;
}

/** Put the match back the way it was before practice (villagers back in play, ball in the middle). */
export function clearPracticeMatch(m: KneeMatch | null) {
  if (!m) return;
  const pm = m as PracticeMatch;
  if (!pm.practice) return;
  pm.practice = false;
  pm.kickNext = false;
  for (const p of m.players) if (!p.hero) p.out = false;
}

export function endKneePractice(why: "stand" | "tournament" | "left" = "stand") {
  if (!kneePractice.active) return;
  kneePractice.active = false;
  const m = kneeLive.match;
  // endKneeBall clears the hero; the practice flags are cleared after it (leaveHeroMatch keeps them otherwise).
  kneeLive.quitRequest = false;
  if (kneeLive.playing) {
    // Stand up where he is: mark him as not moved so endKneeBall does not walk him to the flag man.
    kneePlay.kneeling = false;
    endKneeBall("quit");
  }
  clearPracticeMatch(m);
  if (m) {
    m.ball.x = m.field.x;
    m.ball.z = m.field.z;
    m.resting = true;
  }
  if (why === "tournament") live.hint = "The knee ball tournament is starting! Practice is over.";
  else if (why === "left") live.hint = "You left the knee ball field.";
}

/** Button press: start or stop practice. */
export function toggleKneePractice(): boolean {
  const b = practiceButton();
  if (b === "kneel") return startKneePractice();
  if (b === "stand") {
    endKneePractice("stand");
    return true;
  }
  return false;
}

/**
 * One practice frame, called by tickKneeBall instead of the match flow. Returns true when it handled the frame.
 */
export function tickKneePractice(m: KneeMatch, dt: number, step: (m: KneeMatch, dt: number) => void): boolean {
  if (!kneePractice.active) return false;
  if (!kneeLive.playing) {
    // Something else ended the session (load, death...).
    kneePractice.active = false;
    clearPracticeMatch(m);
    return false;
  }
  if (checkKneeInterruptions()) {
    kneePractice.active = false;
    clearPracticeMatch(m);
    return true;
  }
  if (tournamentOnField()) {
    endKneePractice("tournament");
    return true;
  }
  if (live.paused) {
    kneeLive.passRequest = null;
    kneeLive.tackleRequest = false;
    return true;
  }
  if (kneeLive.messageT > 0) {
    kneeLive.messageT = Math.max(0, kneeLive.messageT - dt);
    if (kneeLive.messageT === 0) kneeLive.message = "";
  }
  const before = m.score[0] + m.score[1];
  step(m, dt);
  const pm = m as PracticeMatch;
  const h = heroOf(m);
  const events = m.events.splice(0);
  practiceEvents?.(events, m);
  if (m.score[0] + m.score[1] > before) {
    kneePractice.goals += m.score[0] + m.score[1] - before;
    kneeMessage("Nice shot! That's " + kneePractice.goals + (kneePractice.goals === 1 ? " goal" : " goals") + "!", 2.2);
    m.pause = 0;
    pm.kickNext = false;
    m.phase = "play";
    placeBallNearHero(m);
  } else if (pm.kickNext) {
    pm.kickNext = false;
  }
  const b = m.ball;
  if (b.mode !== "held") {
    const d = Math.hypot(b.x - h.x, b.z - h.z);
    const still = b.mode === "loose" && Math.hypot(b.vx, b.vz) < 0.3;
    kneePractice.stillT = still ? kneePractice.stillT + dt : 0;
    if (d > PRACTICE_FAR_M || kneePractice.stillT > PRACTICE_STILL_S || !insideField(m.field, b.x, b.z, 0.2)) {
      placeBallNearHero(m);
      kneeMessage("Here's the ball again!", 1.4);
    }
  } else kneePractice.stillT = 0;
  if (!insideField(m.field, h.x, h.z, 1.5)) {
    endKneePractice("left");
    return true;
  }
  return true;
}

let practiceEvents: ((events: string[], m: KneeMatch) => void) | null = null;
export function setPracticeEvents(fn: (events: string[], m: KneeMatch) => void) {
  practiceEvents = fn;
}

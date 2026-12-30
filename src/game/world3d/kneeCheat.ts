/**
 * NUM-216 KNEE BALL: the cheater. In exactly 1 of every 3 hero matches, once, never in the first or last 15 s, one computer
 * player (either team, never the hero, never a goalie) gets up on his feet and runs with the ball or at the carrier.
 * A short whistle: play and the clock stop, the camera shows him, the flag man points and says
 * "Hey! Knees only! You sit out." He hangs his head, walks to the bench and sits. His team plays one short for 20 s,
 * then he comes back on his knees and play goes on from where the ball was. The scene lasts about 6 s and can be skipped.
 *
 * Kal (Dec 29): "Maybe every once in a while there can be someone who stands up and then the whistle blows and the,
 * and it shows a cut scene of him having to stand out."
 */
import { MATCH_S, toWorld } from "./kneeBallRules";
import { benchSpots } from "./kneeTournament";
import {
  activePlayers,
  giveBall,
  holderOf,
  yawTo,
  type KneeBall,
  type KneeMatch,
  type KneePlayer,
} from "./kneeBallSim";

/** Kal (8:12 PM): "There should be a cheater like every 3 times." Exactly one cheater match in each group of 3. */
export const CHEAT_GROUP = 3;
/** Which matches of the current group have been played, and which one of them has the cheater. Kept across matches. */
export const cheatGroup = { played: 0, pick: -1 };
/** Whole scene, from the moment he gets up to the moment play goes on (seconds). */
export const CHEAT_SCENE_S = 6.0;
/** Part of the scene before the whistle, while he runs on his feet. */
export const CHEAT_RUN_S = 1.3;
export const CHEAT_SIT_OUT_S = 20;
/** No cheat in the first or last 15 s of the match. */
export const CHEAT_EDGE_S = 15;

export type CheatStage = "none" | "run" | "caught" | "walk" | "sit" | "done";

type BallSnap = { ball: KneeBall; shotTeam: KneeMatch["shotTeam"] };

export const cheat = {
  /** This match will have a cheater. */
  planned: false,
  /** Match time (seconds played) when he gets up. */
  at: 0,
  happened: false,
  active: false,
  who: -1,
  t: 0,
  stage: "none" as CheatStage,
  whistled: false,
  /** Seconds the cheater still sits out. */
  sitOut: 0,
  skipRequest: false,
  /** Where the scene camera looks. */
  focus: { x: 0, z: 0 },
  /** Flag man point amount 0..1, read by the flag man pose. */
  point: 0,
  /** Where the flag man points (world). */
  pointAt: { x: 0, z: 0 },
  bench: { x: 0, z: 0 },
  from: { x: 0, z: 0 },
  runTo: { x: 0, z: 0 },
  withBall: false,
  snap: null as BallSnap | null,
  /** Test override: force the next match to have (true) or not have (false) a cheater. */
  force: null as boolean | null,
  /** Test override: match time for the cheat. */
  forceAt: null as number | null,
};

export function cheatSceneActive() {
  return cheat.active;
}

/** True once the whistle blew and until play goes on: the match is frozen. */
export function cheatHeld() {
  return cheat.active && cheat.whistled;
}

function roll(m: KneeMatch) {
  m.rng = (Math.imul(m.rng, 1664525) + 1013904223) >>> 0;
  return m.rng / 4294967296;
}

/** The back player of each team (home spot nearest his own goal) is the goalie. */
export function isGoalie(m: KneeMatch, p: KneePlayer) {
  if (p.hero) return false;
  const mates = m.players.filter((q) => !q.hero && q.team === p.team);
  const back = Math.min(...mates.map((q) => q.home.u * (p.team === 0 ? 1 : -1)));
  return p.home.u * (p.team === 0 ? 1 : -1) <= back + 1e-6;
}

function resetPlayers(m: KneeMatch | null) {
  if (!m) return;
  for (const p of m.players) {
    p.out = Boolean(m.heroIn && m.sidelined?.includes(p.id));
    p.cheatUp = 0;
  }
}

/** Call from startHeroMatch. */
export function planCheat(m: KneeMatch) {
  resetPlayers(m);
  if (cheatGroup.played <= 0 || cheatGroup.played >= CHEAT_GROUP) {
    cheatGroup.played = 0;
    // not the match rng: every match starts from the same seed, which would always pick the same place
    cheatGroup.pick = Math.floor(Math.random() * CHEAT_GROUP);
  }
  const inGroup = cheatGroup.played === cheatGroup.pick;
  cheatGroup.played++;
  cheat.planned = cheat.force ?? inGroup;
  const lo = CHEAT_EDGE_S + 3;
  const hi = MATCH_S - CHEAT_EDGE_S - CHEAT_SCENE_S - 2;
  cheat.at = cheat.forceAt ?? lo + roll(m) * (hi - lo);
  cheat.happened = false;
  cheat.active = false;
  cheat.who = -1;
  cheat.t = 0;
  cheat.stage = "none";
  cheat.whistled = false;
  cheat.sitOut = 0;
  cheat.skipRequest = false;
  cheat.point = 0;
  cheat.snap = null;
}

/** Call whenever the hero leaves or the match ends for any reason. */
export function clearCheat(m: KneeMatch | null) {
  resetPlayers(m);
  cheat.active = false;
  cheat.stage = "none";
  cheat.who = -1;
  cheat.sitOut = 0;
  cheat.skipRequest = false;
  cheat.point = 0;
  cheat.planned = false;
  cheat.whistled = false;
  cheat.snap = null;
}

export function skipCheatScene() {
  if (cheat.active) cheat.skipRequest = true;
}

function pickBench(m: KneeMatch, p: KneePlayer) {
  const spots = benchSpots(m.field);
  let best = spots[0]!;
  let bd = Infinity;
  for (const s of spots) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  // sit just in front of the bench, facing the field
  const dx = m.field.x - best.x;
  const dz = m.field.z - best.z;
  const dl = Math.hypot(dx, dz) || 1;
  return { x: best.x + (dx / dl) * 0.55, z: best.z + (dz / dl) * 0.55 };
}

function eligible(m: KneeMatch) {
  return activePlayers(m).filter((p) => !p.hero && !isGoalie(m, p));
}

function beginRun(m: KneeMatch) {
  const pool = eligible(m);
  if (!pool.length) return false;
  const h = holderOf(m);
  let p: KneePlayer;
  let withBall = false;
  if (h && pool.includes(h)) {
    p = h;
    withBall = true;
  } else {
    // run at the carrier (or at the ball)
    const tx = h ? h.x : m.ball.x;
    const tz = h ? h.z : m.ball.z;
    p = pool[Math.floor(roll(m) * pool.length)]!;
    let bd = Infinity;
    for (const q of pool) {
      const d = Math.hypot(q.x - tx, q.z - tz);
      if (d < bd) {
        bd = d;
        p = q;
      }
    }
  }
  cheat.active = true;
  cheat.happened = true;
  cheat.who = p.id;
  cheat.t = 0;
  cheat.stage = "run";
  cheat.whistled = false;
  cheat.withBall = withBall;
  cheat.from = { x: p.x, z: p.z };
  cheat.focus = { x: p.x, z: p.z };
  cheat.pointAt = { x: p.x, z: p.z };
  return true;
}

function whistle(m: KneeMatch) {
  const p = m.players[cheat.who];
  cheat.whistled = true;
  cheat.stage = "caught";
  if (!p) return;
  p.speed = 0;
  cheat.from = { x: p.x, z: p.z };
  cheat.bench = pickBench(m, p);
  cheat.pointAt = { x: p.x, z: p.z };
  // remember the ball exactly as it is now
  cheat.snap = { ball: { ...m.ball }, shotTeam: m.shotTeam };
  m.events.push("cheat-whistle" as never);
}

function dropAt(m: KneeMatch, x: number, z: number) {
  const b = m.ball;
  b.mode = "loose";
  b.holder = null;
  b.x = x;
  b.z = z;
  b.y = 0.2;
  b.vx = b.vy = b.vz = 0;
  b.thrownBy = null;
  m.shotTeam = null;
}

function finishScene(m: KneeMatch) {
  const p = m.players[cheat.who];
  cheat.active = false;
  cheat.stage = "done";
  cheat.point = 0;
  cheat.skipRequest = false;
  cheat.whistled = false;
  if (p) {
    p.out = true;
    p.cheatUp = 0;
    p.x = cheat.bench.x;
    p.z = cheat.bench.z;
    p.speed = 0;
    p.yaw = yawTo(p.x, p.z, m.field.x, m.field.z);
    cheat.sitOut = CHEAT_SIT_OUT_S;
  }
  // play goes on from where the ball was when the whistle blew
  const s = cheat.snap;
  if (s) {
    m.ball = { ...s.ball };
    m.shotTeam = s.shotTeam;
    const holder = m.ball.mode === "held" && m.ball.holder != null ? m.players[m.ball.holder] : null;
    if (holder && p && holder === p) dropAt(m, cheat.from.x, cheat.from.z);
    else if (holder && (holder.out || (holder.hero && !m.heroIn))) dropAt(m, m.ball.x, m.ball.z);
  }
  cheat.snap = null;
  m.events.push("cheat-out" as never);
}

function stepSitOut(m: KneeMatch, dt: number) {
  if (cheat.sitOut <= 0 || cheat.who < 0) return;
  const p = m.players[cheat.who];
  if (p && p.out) {
    // a kick-off puts everyone back home; keep him on the bench
    p.x = cheat.bench.x;
    p.z = cheat.bench.z;
    p.speed = 0;
  }
  if (m.phase !== "play") return;
  cheat.sitOut -= dt;
  if (cheat.sitOut > 0) return;
  cheat.sitOut = 0;
  if (!p) return;
  p.out = false;
  const w = toWorld(m.field, p.home.u, p.home.v);
  p.x = w.x;
  p.z = w.z;
  p.yaw = yawTo(p.x, p.z, m.field.x, m.field.z);
  m.events.push("cheat-back" as never);
}

function moveToward(p: KneePlayer, tx: number, tz: number, dt: number, speed: number) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) {
    p.speed = 0;
    return;
  }
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.z += (dz / d) * step;
  p.yaw = Math.atan2(-(dx / d), -(dz / d));
  p.gait += step * 3.2;
  p.speed = speed;
}

/**
 * One frame, called by stepMatch before anything else. Returns true while the whistle has stopped play
 * (the caller must not step the match then).
 */
export function stepCheat(m: KneeMatch, dt: number): boolean {
  if (!m.heroIn || m.phase === "ambient") {
    if (cheat.active || cheat.sitOut > 0 || m.players.some((p) => p.out || p.cheatUp > 0)) clearCheat(m);
    return false;
  }
  if (m.phase === "over") {
    if (cheat.active || cheat.sitOut > 0) clearCheat(m);
    return false;
  }
  if (cheat.active) {
    const p = m.players[cheat.who];
    if (!p) {
      if (cheat.whistled) finishScene(m);
      else clearCheat(m);
      return false;
    }
    if (cheat.skipRequest && cheat.whistled) {
      finishScene(m);
      // Restore the ball exactly; play resumes on the next frame.
      return true;
    }
    cheat.t += dt;
    const t = cheat.t;
    if (!cheat.whistled) {
      // gets up on his feet and runs with the ball, or at the carrier
      p.cheatUp = Math.min(1, t / 0.45);
      if (cheat.withBall) {
        // runs on with the ball: stepMatch moves him again after the AI, below
      } else {
        const h = holderOf(m);
        const tx = h && h !== p ? h.x : m.ball.x;
        const tz = h && h !== p ? h.z : m.ball.z;
        if (!cheat.withBall) moveToward(p, tx, tz, dt, 3.4);
      }
      if (cheat.withBall) p.speed = Math.max(p.speed, 2.2);
      cheat.focus = { x: p.x, z: p.z };
      if (t >= CHEAT_RUN_S || m.clock < CHEAT_EDGE_S) {
        whistle(m);
        return true;
      }
      return false;
    }
    // frozen scene
    p.cheatUp = 1;
    // 1.3-2.6 caught: hangs his head, flag man points. 2.6-5.0 walks to the bench. 5.0-6.0 sits.
    cheat.point = t < 1.6 ? Math.min(1, (t - CHEAT_RUN_S) / 0.3) : t < 5.0 ? 1 : Math.max(0, 1 - (t - 5.0) / 0.8);
    if (t < 2.6) {
      cheat.stage = "caught";
      p.speed = 0;
    } else if (t < 5.0) {
      cheat.stage = "walk";
      const u = (t - 2.6) / 2.4;
      const e = u * u * (3 - 2 * u);
      const nx = cheat.from.x + (cheat.bench.x - cheat.from.x) * e;
      const nz = cheat.from.z + (cheat.bench.z - cheat.from.z) * e;
      p.speed = Math.hypot(nx - p.x, nz - p.z) / Math.max(dt, 1e-4);
      p.x = nx;
      p.z = nz;
      p.yaw = yawTo(cheat.from.x, cheat.from.z, cheat.bench.x, cheat.bench.z);
      p.gait += dt * 6.5;
    } else {
      cheat.stage = "sit";
      p.x = cheat.bench.x;
      p.z = cheat.bench.z;
      p.speed = 0;
      p.yaw = yawTo(p.x, p.z, m.field.x, m.field.z);
    }
    cheat.pointAt = { x: p.x, z: p.z };
    cheat.focus = t < 2.6 ? { x: p.x, z: p.z } : { x: (p.x + cheat.from.x) / 2, z: (p.z + cheat.from.z) / 2 };
    if (t >= CHEAT_SCENE_S) {
      finishScene(m);
      // Restore the ball exactly; play resumes on the next frame.
      return true;
    }
    return true;
  }
  stepSitOut(m, dt);
  if (!cheat.planned || cheat.happened) return false;
  if (m.phase !== "play" || m.pause > 0 || m.resting) return false;
  const played = MATCH_S - m.clock;
  if (played < Math.max(CHEAT_EDGE_S, cheat.at)) return false;
  if (m.clock < CHEAT_EDGE_S + CHEAT_SCENE_S) {
    cheat.planned = false;
    return false;
  }
  // wait for a calm moment: not during a goal pause, and the ball not in the hero's hands is fine either way
  beginRun(m);
  return false;
}

/** Keep a sitting-out cheater on his bench (kick-offs move everyone home). */
/** Called by stepMatch after the AI moved everyone: the cheater runs on his feet, faster than knees. */
export function driveCheatRun(m: KneeMatch, dt: number) {
  if (!cheat.active || cheat.whistled || cheat.stage !== "run") return;
  const p = m.players[cheat.who];
  if (!p) return;
  if (cheat.withBall && holderOf(m) === p) {
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const extra = 1.6 * dt;
    p.x += fx * extra;
    p.z += fz * extra;
    p.speed = Math.max(p.speed, 2.4);
    p.gait += dt * 4;
  } else if (!cheat.withBall) {
    const h = holderOf(m);
    const tx = h && h !== p ? h.x : m.ball.x;
    const tz = h && h !== p ? h.z : m.ball.z;
    moveToward(p, tx, tz, dt, 3.4);
  }
  cheat.focus = { x: p.x, z: p.z };
}

export function holdSitOut(m: KneeMatch) {
  if (cheat.sitOut <= 0 || cheat.who < 0) return;
  const p = m.players[cheat.who];
  if (p && p.out) {
    p.x = cheat.bench.x;
    p.z = cheat.bench.z;
  }
}

export type CheaterPose = "none" | "up" | "run" | "hang" | "walk" | "sit";

export function cheaterPose(p: KneePlayer): { pose: CheaterPose; up: number } {
  if (p.out && cheat.who === p.id) return { pose: "sit", up: 1 };
  if (!cheat.active || cheat.who !== p.id) return { pose: "none", up: 0 };
  if (cheat.stage === "run") return { pose: "run", up: p.cheatUp };
  if (cheat.stage === "walk") return { pose: "walk", up: 1 };
  if (cheat.stage === "sit") return { pose: "sit", up: 1 };
  return { pose: "hang", up: 1 };
}

/** Test / harness view of the cheat. */
export function cheatState() {
  return {
    planned: cheat.planned,
    at: cheat.at,
    happened: cheat.happened,
    active: cheat.active,
    who: cheat.who,
    t: cheat.t,
    stage: cheat.stage,
    whistled: cheat.whistled,
    sitOut: cheat.sitOut,
    point: cheat.point,
  };
}

export { giveBall };

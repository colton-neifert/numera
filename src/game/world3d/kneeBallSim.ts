/**
 * NUM-186 KNEE BALL: the match simulation (teams, ball, catches, tackles, goals, clock, AI). Pure and
 * place-independent: everything runs on the field passed in. The React scene (kneeBall.tsx) draws this state.
 */
import { cheat, clearCheat, driveCheatRun, holdSitOut, planCheat, stepCheat } from "./kneeCheat";
import { DEFAULT_KNEE_DIFFICULTY, getHeroTeam, getKneeDifficulty, opponentTuning, clampKneeDifficulty } from "./kneeSettings";
import {
  BALL_R,
  CATCH_R,
  STACK_H,
  STACK_R,
  goalStacks,
  HERO_KNEE_SPEED,
  HOLD_Y,
  KNEE_SPEED,
  MATCH_S,
  PICKUP_R,
  PLAYER_R,
  TACKLE_R,
  stackAt,
  insideField,
  planThrow,
  planSpreadThrow,
  prizeFor,
  resolveSolids,
  stepFlight,
  toLocal,
  toWorld,
  type KneeField,
  type ThrowArc,
} from "./kneeBallRules";

export type Team = 0 | 1;
export type BallMode = "held" | "flight" | "loose";

export type KneePlayer = {
  id: number;
  team: Team;
  hero: boolean;
  /** Home spot in local coords (kick-off positions). */
  home: { u: number; v: number };
  x: number;
  z: number;
  yaw: number;
  speed: number;
  /** Knee-shuffle cycle (radians), for the pose. */
  gait: number;
  stun: number;
  tackleCd: number;
  throwCd: number;
  holdT: number;
  /** Set for a moment after a tackle / catch, for the pose. */
  reach: number;
  /** NUM-216: sitting out on the bench (the cheater), so he is not part of play. */
  out: boolean;
  /** NUM-216: 0 on his knees .. 1 up on his feet (the cheater getting up). */
  cheatUp: number;
  /** NUM-220: seconds spent close behind the opposing ball carrier. */
  behindT: number;
  /** NUM-220: seconds remaining in an active speed burst (chase / tackle / saved). */
  burstT: number;
  /** NUM-220: source of the current burst. */
  burstKind: "none" | "chase" | "tackle" | "saved";
  /** Player id being chased during a chase burst (carrier or loose-ball rival). */
  burstTargetId?: number | null;
  /** NUM-220: cooldown before stuck-behind burst can auto-trigger again. */
  burstCd: number;
  /** NUM-220: brief tackle immunity after winning a tackle so it can't ping-pong. */
  tackleProtect: number;
  /** NUM-220: seconds left waving / calling for a pass. */
  callT: number;
  /** NUM-220: cooldown before calling for a pass again. */
  callCd: number;
  /** NUM-220: current pass-request shout line. */
  callLine: string;
  /** NUM-220: human-like flight reading state (reaction delay + shrinking initial guess error). */
  readFlightId?: number;
  readDelay?: number;
  readErrX?: number;
  readErrZ?: number;
  readSpeedVar?: number;
};

export type KneeBall = {
  mode: BallMode;
  holder: number | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  landX: number;
  landZ: number;
  /** Seconds left in the air. */
  air: number;
  /** NUM-220: total planned flight time & elapsed time for human-like arc reading. */
  flightTotal?: number;
  flightAge?: number;
  flightId?: number;
  thrownBy: number | null;
  /** Last team to touch it. */
  lastTeam: Team | null;
  bounces: number;
};

export type KneeEvent =
  | "throw" | "catch" | "pickup" | "tackle" | "goal" | "bounce" | "start" | "end" | "hay"
  | "cheat-whistle" | "cheat-out" | "cheat-back"
  | "burst" | "boost" | "call";

export type KneeMatch = {
  field: KneeField;
  phase: "ambient" | "play" | "over";
  heroIn: boolean;
  clock: number;
  score: [number, number];
  players: KneePlayer[];
  ball: KneeBall;
  /** Pause after a goal / at the end. */
  pause: number;
  overT: number;
  events: KneeEvent[];
  /** Ambient matches restart by themselves. */
  ambientT: number;
  rng: number;
  /** Seconds since each goal stack was hit by a scoring ball (for the wobble and hay puff), Infinity if never. */
  stackHit: [number, number];
  /** Team that threw the ball now in the air or rolling from a throw; null once it is picked up or settles. */
  shotTeam: Team | null;
  /** NUM-216: between tournaments the players wait on the benches and the match does not run. */
  resting: boolean;
  /** NUM-239: villagers outside this hero match, so Blue (with the hero) and Red are the same size. */
  sidelined?: number[];
  /** NUM-220: recent tackler who knocked the ball loose, so scooping it refreshes tackle protection. */
  tackleWin?: { id: number; until: number } | null;
  /** NUM-220: opponent difficulty 1–9 (default 4 = original AI). Affects only the opponent team. */
  difficulty: number;
  /** NUM-220: most recent pass call-out for sound + shout bubble. */
  lastCall?: { id: number; line: string } | null;
};

/** NUM-220: chase balance & burst tuning constants. */
export const CHASE_SPEED_MULT = 1.08;
export const STUCK_BEHIND_DIST = 5.5;
export const STUCK_BEHIND_TRIGGER_S = 1.5;
export const BURST_DURATION_S = 1.0;
export const BURST_SPEED_MULT = 1.38;
export const BURST_COOLDOWN_S = 2.5;
export const TACKLE_BURST_S = 0.85;
export const TACKLE_PROTECT_S = 1.6;
/** NUM-220: "Pass to me!" call-out constants (~5 feet = 1.5 m open check). */
export const CALL_OPEN_DIST = 1.5;
export const CALL_DURATION_S = 1.6;
export const CALL_LINES = ["Hey, over here!", "Pass it!", "I'm open!", "Over here!", "Me! Me!", "Throw it!"] as const;

const VILLAGERS_PER_TEAM = 4;

function rand(m: KneeMatch) {
  m.rng = (Math.imul(m.rng, 1664525) + 1013904223) >>> 0;
  return m.rng / 4294967296;
}

function homeSpots(team: Team): { u: number; v: number }[] {
  const s = team === 0 ? -1 : 1; // team 0 starts on the -u half and attacks +u
  return [
    { u: s * 26, v: 0 },
    { u: s * 15, v: -8 },
    { u: s * 15, v: 8 },
    { u: s * 5, v: 0 },
  ];
}

export function makeMatch(field: KneeField, seed = 7): KneeMatch {
  const m: KneeMatch = {
    field,
    phase: "ambient",
    heroIn: false,
    clock: MATCH_S,
    score: [0, 0],
    players: [],
    ball: { mode: "loose", holder: null, x: field.x, y: BALL_R, z: field.z, vx: 0, vy: 0, vz: 0, landX: field.x, landZ: field.z, air: 0, thrownBy: null, lastTeam: null, bounces: 0 },
    pause: 0,
    overT: 0,
    events: [],
    ambientT: 0,
    rng: seed >>> 0,
    stackHit: [Infinity, Infinity],
    shotTeam: null,
    resting: false,
    difficulty: DEFAULT_KNEE_DIFFICULTY,
    lastCall: null,
  };
  let id = 0;
  for (const team of [0, 1] as Team[]) {
    for (const h of homeSpots(team)) m.players.push(newPlayer(id++, team, false, h));
  }
  m.players.push(newPlayer(id++, 0, true, { u: -5, v: 0 }));
  kickoff(m);
  return m;
}

function newPlayer(id: number, team: Team, hero: boolean, home: { u: number; v: number }): KneePlayer {
  return {
    id, team, hero, home, x: 0, z: 0, yaw: 0, speed: 0, gait: 0, stun: 0,
    tackleCd: 0, throwCd: 0, holdT: 0, reach: 0, out: false, cheatUp: 0,
    behindT: 0, burstT: 0, burstKind: "none", burstCd: 0, tackleProtect: 0,
    callT: 0, callCd: 0, callLine: "",
  };
}

export const heroOf = (m: KneeMatch) => m.players.find((p) => p.hero)!;
export const holderOf = (m: KneeMatch) => (m.ball.mode === "held" && m.ball.holder != null ? m.players[m.ball.holder] ?? null : null);

/** Active players: villagers always; the hero only while he is in the match. */
export function activePlayers(m: KneeMatch) {
  return m.players.filter((p) => (!p.hero || m.heroIn) && !p.out);
}

function placeHome(m: KneeMatch, p: KneePlayer) {
  const w = toWorld(m.field, p.home.u, p.home.v);
  p.x = w.x;
  p.z = w.z;
  p.yaw = yawTo(p.x, p.z, m.field.x, m.field.z);
  p.speed = 0;
  p.stun = 0;
  p.behindT = 0;
  p.burstT = 0;
  p.burstKind = "none";
  p.burstCd = 0;
  p.tackleProtect = 0;
  p.callT = 0;
  p.callCd = 0;
  p.callLine = "";
}

export function yawTo(x: number, z: number, tx: number, tz: number) {
  return Math.atan2(-(tx - x), -(tz - z));
}

/** NUM-239: the same formation spots on both halves; the hero always takes the front spot. */
function formation(team: Team, size: number) {
  const all = homeSpots(team);
  const sets: Record<number, number[]> = { 1: [3], 2: [0, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3] };
  if (size === 3) {
    // Balanced small team: two wide players and the front player.
    return [all[1]!, all[2]!, all[3]!];
  }
  return (sets[size] ?? sets[4]!).map((i) => all[i]!);
}

export function arrangeTeams(m: KneeMatch) {
  const h = heroOf(m);
  const byTeam = ([0, 1] as Team[]).map((t) => m.players.filter((p) => !p.hero && p.team === t));
  byTeam.forEach((ps, t) => ps.forEach((p, i) => { p.home = { ...homeSpots(t as Team)[i]! }; }));
  h.home = { u: (h.team === 0 ? -1 : 1) * 5, v: 0 };
  if (!m.heroIn || (m as KneeMatch & { practice?: boolean }).practice) return;
  const excluded = new Set(m.sidelined ?? []);
  for (const p of m.players) if (excluded.has(p.id)) p.out = true;
  const oppTeam: Team = h.team === 0 ? 1 : 0;
  const opp = byTeam[oppTeam]!.filter((p) => !excluded.has(p.id));
  const mine = byTeam[h.team]!.filter((p) => !excluded.has(p.id));
  const size = opp.length;
  if (size < 1 || size > 4) return;
  for (const team of [0, 1] as Team[]) {
    const spots = formation(team, size);
    const line = team === h.team ? [...mine, h] : opp;
    line.forEach((p, i) => { p.home = { ...spots[i]! }; });
  }
}

export function kickoff(m: KneeMatch) {
  arrangeTeams(m);
  for (const p of m.players) placeHome(m, p);
  const h = heroOf(m);
  if (m.heroIn) {
    const w = toWorld(m.field, h.home.u, h.home.v);
    h.x = w.x;
    h.z = w.z;
  }
  m.ball = { mode: "loose", holder: null, x: m.field.x, y: BALL_R, z: m.field.z, vx: 0, vy: 0, vz: 0, landX: m.field.x, landZ: m.field.z, air: 0, thrownBy: null, lastTeam: null, bounces: 0 };
  m.shotTeam = null;
  m.pause = 1.2;
}

export function startHeroMatch(m: KneeMatch, heroTeam?: Team, difficulty?: number) {
  const h = heroOf(m);
  h.team = heroTeam ?? getHeroTeam();
  m.difficulty = clampKneeDifficulty(difficulty ?? getKneeDifficulty());
  m.heroIn = true;
  m.phase = "play";
  m.clock = MATCH_S;
  m.score = [0, 0];
  m.overT = 0;
  // NUM-239 + NUM-220: the hero takes the place of one villager on his chosen team, so both teams have 4 players.
  const sameTeam = m.players.filter((p) => !p.hero && p.team === h.team);
  m.sidelined = sameTeam.slice(3).map((p) => p.id);
  for (const p of m.players) if (!p.hero) p.out = m.sidelined.includes(p.id);
  planCheat(m);
  kickoff(m);
  m.events.push("start");
}

/** Leaving is always possible: the hero steps out, villagers keep playing on their own. */
export function leaveHeroMatch(m: KneeMatch) {
  if (!m.heroIn) return;
  const h = heroOf(m);
  if (m.ball.holder === h.id) dropBall(m, h);
  m.heroIn = false;
  m.sidelined = [];
  clearCheat(m);
  m.phase = "ambient";
  m.clock = MATCH_S;
  m.score = [0, 0];
  kickoff(m);
}

function dropBall(m: KneeMatch, p: KneePlayer) {
  const fx = -Math.sin(p.yaw);
  const fz = -Math.cos(p.yaw);
  m.ball.mode = "loose";
  m.ball.holder = null;
  m.ball.x = p.x + fx * 0.6;
  m.ball.z = p.z + fz * 0.6;
  m.ball.y = BALL_R;
  m.ball.vx = m.ball.vy = m.ball.vz = 0;
  m.ball.thrownBy = null;
  m.shotTeam = null;
}

export function giveBall(m: KneeMatch, p: KneePlayer) {
  m.ball.mode = "held";
  m.ball.holder = p.id;
  m.ball.thrownBy = null;
  m.ball.lastTeam = p.team;
  m.shotTeam = null;
  m.ball.vx = m.ball.vy = m.ball.vz = 0;
  p.holdT = 0;
  p.speed = 0;
  p.reach = 0.3;
  // NUM-220: scooping up the ball after winning a tackle refreshes tackle protection.
  if (m.tackleWin && m.tackleWin.id === p.id) {
    p.tackleProtect = Math.max(p.tackleProtect, TACKLE_PROTECT_S);
    m.tackleWin = null;
  }
}

export function throwBall(m: KneeMatch, p: KneePlayer, yaw: number, dist: number, spread?: () => number): ThrowArc {
  const arc = spread
    ? planSpreadThrow(m.field, p.x, HOLD_Y, p.z, yaw, dist, spread)
    : planThrow(m.field, p.x, HOLD_Y, p.z, yaw, dist);
  const b = m.ball;
  b.mode = "flight";
  b.holder = null;
  b.x = arc.from.x;
  b.y = arc.from.y;
  b.z = arc.from.z;
  b.vx = arc.vel.x;
  b.vy = arc.vel.y;
  b.vz = arc.vel.z;
  b.landX = arc.land.x;
  b.landZ = arc.land.z;
  b.air = arc.flight;
  b.flightTotal = arc.flight;
  b.flightAge = 0;
  b.flightId = (b.flightId ?? 0) + 1;
  b.thrownBy = p.id;
  b.lastTeam = p.team;
  m.shotTeam = p.team;
  b.bounces = 0;
  p.yaw = yaw;
  p.throwCd = 0.6;
  p.reach = 0.35;
  m.events.push("throw");
  return arc;
}

/** Where a flying ball will come down (or cross the goal line). */
export function landingSpot(m: KneeMatch) {
  return m.ball.mode === "flight" ? { x: m.ball.landX, z: m.ball.landZ } : null;
}

function goalScored(m: KneeMatch, team: Team) {
  m.score[team] += 1;
  m.events.push("goal");
  m.pause = 2.2;
  m.shotTeam = null;
  m.ball.mode = "loose";
  m.ball.holder = null;
  (m as KneeMatch & { kickNext?: boolean }).kickNext = true;
}

/**
 * A ball in the air (or still rolling from a throw) that touches a hay stack. Hitting the other team's stack scores;
 * hitting your own stack just bounces the ball off. Returns true when a goal was scored.
 */
function stackTouch(m: KneeMatch, px: number, pz: number): boolean {
  const b = m.ball;
  const f = m.field;
  if (m.shotTeam == null || b.y > STACK_H + BALL_R) return false;
  const L = toLocal(f, b.x, b.z);
  const hit = stackAt(f, L.u, L.v, BALL_R);
  if (hit < 0) return false;
  const team = m.shotTeam;
  if (hit !== team) {
    m.stackHit[hit as 0 | 1] = 0;
    goalScored(m, team);
    return true;
  }
  // own stack: bounce back toward where it came from
  m.events.push("hay");
  const st = goalStacks(f).find((q) => q.team === hit)!;
  const w = toWorld(f, st.u, st.v);
  let nx = b.x - w.x;
  let nz = b.z - w.z;
  const nl = Math.hypot(nx, nz);
  if (nl < 1e-4) {
    nx = -(b.x - px);
    nz = -(b.z - pz);
  }
  const l2 = Math.hypot(nx, nz) || 1;
  nx /= l2;
  nz /= l2;
  b.x = w.x + nx * (STACK_R + BALL_R + 0.02);
  b.z = w.z + nz * (STACK_R + BALL_R + 0.02);
  const dot = b.vx * nx + b.vz * nz;
  if (dot < 0) {
    b.vx -= 1.6 * dot * nx;
    b.vz -= 1.6 * dot * nz;
  }
  b.vx *= 0.5;
  b.vz *= 0.5;
  m.events.push("bounce");
  m.shotTeam = null;
  return false;
}

function stepBall(m: KneeMatch, dt: number) {
  const b = m.ball;
  const f = m.field;
  if (b.mode === "held") {
    const p = b.holder != null ? m.players[b.holder] : null;
    if (!p || (p.hero && !m.heroIn)) {
      b.mode = "loose";
      b.holder = null;
      return;
    }
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    b.x = p.x + fx * 0.42;
    b.z = p.z + fz * 0.42;
    b.y = HOLD_Y;
    p.holdT += dt;
    return;
  }
  if (b.mode === "flight") {
    const px = b.x;
    const pz = b.z;
    stepFlight(b, dt);
    b.air -= dt;
    b.flightAge = (b.flightAge ?? 0) + dt;
    const L = toLocal(f, b.x, b.z);
    if (stackTouch(m, px, pz)) return;
    // a flying ball that hits a stack high up (own stack) or after a bounce is pushed out by the solid stacks
    {
      const solid = resolveSolids(f, b.x, b.z, BALL_R, false);
      if (Math.hypot(solid.x - b.x, solid.z - b.z) > 1e-3 && b.y < STACK_H) {
        b.x = solid.x;
        b.z = solid.z;
        b.vx *= -0.3;
        b.vz *= -0.3;
      }
    }
    if (b.y <= BALL_R && b.vy < 0) {
      b.y = BALL_R;
      m.events.push("bounce");
      if (b.bounces < 1 && Math.hypot(b.vx, b.vz) > 2) {
        b.bounces += 1;
        b.vy = -b.vy * 0.38;
        b.vx *= 0.55;
        b.vz *= 0.55;
      } else {
        b.mode = "loose";
        b.vx = b.vy = b.vz = 0;
        b.thrownBy = null;
        m.shotTeam = null;
      }
    }
    // flew out of the field: drop it at the edge
    if (!insideField(f, b.x, b.z, 0.5) && Math.abs(L.v) > f.d / 2) {
      const c = toLocal(f, b.x, b.z);
      const w = toWorld(f, Math.max(-f.w / 2 + 1, Math.min(f.w / 2 - 1, c.u)), Math.sign(c.v) * (f.d / 2 - 1));
      b.x = w.x;
      b.z = w.z;
      b.mode = "loose";
      b.vx = b.vy = b.vz = 0;
      b.y = BALL_R;
    }
    return;
  }
  // loose: rolling friction
  if (Math.hypot(b.vx, b.vz) > 0.01 || b.y > BALL_R) {
    stepFlight(b, dt);
    b.vx *= Math.exp(-dt * 2.2);
    b.vz *= Math.exp(-dt * 2.2);
    if (b.y <= BALL_R) {
      b.y = BALL_R;
      b.vy = b.vy < -1.5 ? -b.vy * 0.35 : 0;
    }
  }
  // a thrown ball that landed and is still rolling can still hit a stack
  if (stackTouch(m, b.x - b.vx * dt, b.z - b.vz * dt)) return;
  if (Math.hypot(b.vx, b.vz) < 0.3) m.shotTeam = null;
  const s = resolveSolids(f, b.x, b.z, BALL_R, false);
  b.x = s.x;
  b.z = s.z;
  if (!insideField(f, b.x, b.z, 0)) {
    const c = toLocal(f, b.x, b.z);
    const w = toWorld(f, Math.max(-f.w / 2 + 0.6, Math.min(f.w / 2 - 0.6, c.u)), Math.max(-f.d / 2 + 0.6, Math.min(f.d / 2 - 0.6, c.v)));
    b.x = w.x;
    b.z = w.z;
    b.vx = b.vz = 0;
  }
}

/** Catch a flying ball: anyone standing within CATCH_R of where it comes down, as it arrives (low enough to hold). */
function tryCatch(m: KneeMatch) {
  const b = m.ball;
  if (b.mode !== "flight") return;
  if (b.air > 0.55 && b.y > 1.9) return;
  // Let a fresh throw leave the crowd around a stationary holder.
  const thrower = b.thrownBy != null ? m.players[b.thrownBy] : null;
  if (thrower && b.vy > 0 && Math.hypot(b.x - thrower.x, b.z - thrower.z) < 2.5) return;
  const heroTeam = m.heroIn ? heroOf(m).team : -1;
  const oppTune = opponentTuning(m.difficulty);
  let best: KneePlayer | null = null;
  let bd = Infinity;
  for (const p of activePlayers(m)) {
    if (p.id === b.thrownBy || p.stun > 0) continue;
    const reach = m.heroIn && p.team !== heroTeam ? oppTune.catchR : CATCH_R;
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (d < reach && d < bd && b.y < 2.1) {
      bd = d;
      best = p;
    }
  }
  if (best) {
    giveBall(m, best);
    m.events.push("catch");
  }
}

function tryPickup(m: KneeMatch) {
  const b = m.ball;
  if (b.mode !== "loose" || b.y > BALL_R + 0.3) return;
  let best: KneePlayer | null = null;
  let bd = PICKUP_R;
  for (const p of activePlayers(m)) {
    if (p.stun > 0 || p.throwCd > 0.35) continue;
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best) {
    giveBall(m, best);
    m.events.push("pickup");
  }
}

/** Gentle tackle: an opponent right next to the holder knocks the ball loose. No hearts lost, short stumble. */
export function tryTackle(m: KneeMatch, tackler: KneePlayer) {
  const h = holderOf(m);
  if (!h || h.team === tackler.team || tackler.tackleCd > 0 || tackler.stun > 0) return false;
  if (h.tackleProtect > 0) return false;
  if (Math.hypot(h.x - tackler.x, h.z - tackler.z) > TACKLE_R) return false;
  dropBall(m, h);
  // the loose ball pops a little away from the tackler
  const dx = m.ball.x - tackler.x;
  const dz = m.ball.z - tackler.z;
  const dl = Math.hypot(dx, dz) || 1;
  m.ball.vx = (dx / dl) * 2.2;
  m.ball.vz = (dz / dl) * 2.2;
  h.stun = 0.7;
  h.throwCd = 0.5;
  const isOpp = m.heroIn && !tackler.hero && tackler.team !== heroOf(m).team;
  tackler.tackleCd = isOpp ? opponentTuning(m.difficulty).tackleCd : 1.6;
  tackler.reach = 0.4;
  // NUM-220: tackle-win boost + brief tackle protection so it can't turn into tackle ping-pong.
  tackler.burstT = Math.max(tackler.burstT, TACKLE_BURST_S);
  tackler.burstKind = "tackle";
  tackler.tackleProtect = Math.max(tackler.tackleProtect, TACKLE_PROTECT_S);
  tackler.behindT = 0;
  m.tackleWin = { id: tackler.id, until: 1.5 };
  m.events.push("tackle");
  return true;
}

/** Ball holders stay on their knees. Only the cheater breaks this rule by standing up and running. */
function holderStays(m: KneeMatch, p: KneePlayer) {
  if (holderOf(m) !== p) return false;
  return !(cheat.active && cheat.stage === "run" && !cheat.whistled && cheat.who === p.id);
}

export function movePlayer(m: KneeMatch, p: KneePlayer, tx: number, tz: number, dt: number, maxSpeed: number) {
  if (holderStays(m, p)) {
    p.speed = 0;
    return;
  }
  if (p.stun > 0) {
    p.speed = 0;
    return;
  }
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.08) {
    p.speed *= Math.exp(-dt * 8);
    return;
  }
  const step = Math.min(d, maxSpeed * dt);
  const nx = p.x + (dx / d) * step;
  const nz = p.z + (dz / d) * step;
  const s = resolveSolids(m.field, nx, nz, PLAYER_R, !(p.hero && !m.heroIn));
  p.speed = Math.hypot(s.x - p.x, s.z - p.z) / Math.max(dt, 1e-4);
  p.x = s.x;
  p.z = s.z;
  p.yaw = Math.atan2(-(dx / d), -(dz / d));
  p.gait += p.speed * dt * 5.2;
}

/** Move by a direction (hero input), dx/dz world, length 0..1. */
export function drivePlayer(m: KneeMatch, p: KneePlayer, dx: number, dz: number, dt: number, maxSpeed: number) {
  if (holderStays(m, p)) {
    p.speed = 0;
    return;
  }
  const l = Math.hypot(dx, dz);
  if (l < 0.05 || p.stun > 0) {
    p.speed *= Math.exp(-dt * 8);
    return;
  }
  const k = Math.min(1, l);
  const nx = p.x + (dx / l) * k * maxSpeed * dt;
  const nz = p.z + (dz / l) * k * maxSpeed * dt;
  const s = resolveSolids(m.field, nx, nz, PLAYER_R, false);
  // hero may leave the field (leaving is always possible) but not walk through bales
  p.speed = Math.hypot(s.x - p.x, s.z - p.z) / Math.max(dt, 1e-4);
  p.x = s.x;
  p.z = s.z;
  p.yaw = Math.atan2(-(dx / l), -(dz / l));
  p.gait += p.speed * dt * 5.2;
}

function attackDir(team: Team) {
  return team === 0 ? 1 : -1;
}

/** NUM-220: the team WITHOUT the ball moves ~8% faster (both teams, including the hero). */
export function chaseMult(m: KneeMatch, p: KneePlayer): number {
  const holder = holderOf(m);
  if (holder && holder.team !== p.team) return CHASE_SPEED_MULT;
  return 1;
}

export function burstMult(p: KneePlayer): number {
  return p.burstT > 0 ? BURST_SPEED_MULT : 1;
}

export function playerSpeedMult(m: KneeMatch, p: KneePlayer): number {
  return chaseMult(m, p) * burstMult(p);
}

function isBehindCarrier(m: KneeMatch, p: KneePlayer, holder: KneePlayer, tryingToMove: boolean): boolean {
  if (holder.team === p.team || p.stun > 0 || p.out) return false;
  const d = Math.hypot(holder.x - p.x, holder.z - p.z);
  if (d < 0.6 || d > STUCK_BEHIND_DIST) return false;
  if (!tryingToMove && p.speed <= 0.35) return false;
  const pL = toLocal(m.field, p.x, p.z);
  const hL = toLocal(m.field, holder.x, holder.z);
  const rel = (pL.u - hL.u) * attackDir(holder.team);
  return rel <= 0.35;
}

function isAheadOfCarrier(m: KneeMatch, p: KneePlayer, holder: KneePlayer): boolean {
  const pL = toLocal(m.field, p.x, p.z);
  const hL = toLocal(m.field, holder.x, holder.z);
  return (pL.u - hL.u) * attackDir(holder.team) >= 0.6;
}

/** Find an opponent running toward a loose/flying ball whom p is chasing from behind. */
function looseBallRival(m: KneeMatch, p: KneePlayer, tryingToMove: boolean): KneePlayer | null {
  if (m.ball.mode === "held" || p.stun > 0 || p.out) return null;
  if (!tryingToMove && p.speed <= 0.35) return null;
  const bx = m.ball.mode === "flight" ? m.ball.landX : m.ball.x;
  const bz = m.ball.mode === "flight" ? m.ball.landZ : m.ball.z;
  const myBallD = Math.hypot(bx - p.x, bz - p.z);
  if (myBallD < 1.0) return null;
  let best: KneePlayer | null = null;
  let bestD = STUCK_BEHIND_DIST;
  for (const o of activePlayers(m)) {
    if (o.team === p.team || o.stun > 0) continue;
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (d < 0.5 || d > bestD) continue;
    const oBallD = Math.hypot(bx - o.x, bz - o.z);
    // Opponent is ahead of p toward the loose ball (closer to the ball than p).
    if (oBallD < myBallD - 0.35) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

function isAheadOfRivalToBall(m: KneeMatch, p: KneePlayer, rival: KneePlayer): boolean {
  const bx = m.ball.mode === "flight" ? m.ball.landX : m.ball.x;
  const bz = m.ball.mode === "flight" ? m.ball.landZ : m.ball.z;
  const myBallD = Math.hypot(bx - p.x, bz - p.z);
  const rBallD = Math.hypot(bx - rival.x, bz - rival.z);
  return myBallD <= rBallD - 0.45;
}

function stepBursts(m: KneeMatch, dt: number, heroInput?: { dx: number; dz: number } | null) {
  const holder = holderOf(m);
  const heroMoving = Boolean(heroInput && Math.hypot(heroInput.dx, heroInput.dz) > 0.15);
  if (m.tackleWin) {
    m.tackleWin.until -= dt;
    if (m.tackleWin.until <= 0) m.tackleWin = null;
  }
  for (const p of activePlayers(m)) {
    const moving = p.hero ? heroMoving : p.speed > 0.35;
    if (p.burstT > 0) {
      p.burstT = Math.max(0, p.burstT - dt);
      if (p.burstKind === "chase") {
        if (holder && holder.team !== p.team && isAheadOfCarrier(m, p, holder)) {
          p.burstT = 0;
        } else if (!holder && p.burstTargetId != null) {
          const rival = m.players[p.burstTargetId];
          if (!rival || rival.out || isAheadOfRivalToBall(m, p, rival)) p.burstT = 0;
        }
      }
      if (p.burstT <= 0) {
        p.burstKind = "none";
        p.burstTargetId = null;
      }
      p.behindT = 0;
      continue;
    }
    const carrierChase = holder && isBehindCarrier(m, p, holder, moving) ? holder : null;
    const looseChase = !holder ? looseBallRival(m, p, moving) : null;
    const target = carrierChase ?? looseChase;
    if (p.burstCd <= 0 && target) {
      p.behindT += dt;
      if (p.behindT >= STUCK_BEHIND_TRIGGER_S) {
        p.behindT = 0;
        p.burstT = BURST_DURATION_S;
        p.burstKind = "chase";
        p.burstTargetId = target.id;
        p.burstCd = BURST_COOLDOWN_S;
        m.events.push("burst");
      }
    } else {
      p.behindT = Math.max(0, p.behindT - dt * 2);
    }
  }
}

function goalCentre(m: KneeMatch, team: Team) {
  const st = goalStacks(m.field).find((q) => q.team !== team)!;
  return toWorld(m.field, st.u, st.v);
}

/** Opponents are beatable by a child: slower reactions, slower knees, tackles not too often. */
const AI_SPEED = KNEE_SPEED * 0.86;
const MATE_SPEED = KNEE_SPEED * 0.92;

function nearestOpponentDist(m: KneeMatch, p: KneePlayer) {
  let bd = Infinity;
  for (const o of activePlayers(m)) if (o.team !== p.team) bd = Math.min(bd, Math.hypot(o.x - p.x, o.z - p.z));
  return bd;
}

/** True when no opponent stands within pad metres of the straight passing lane from passer to receiver. */
export function isPassingLaneClear(m: KneeMatch, passer: KneePlayer, receiver: KneePlayer, pad = 1.45): boolean {
  const vx = receiver.x - passer.x;
  const vz = receiver.z - passer.z;
  const d = Math.hypot(vx, vz);
  if (d < 1e-4) return false;
  for (const foe of activePlayers(m)) {
    if (foe.team === passer.team) continue;
    const t = Math.max(0, Math.min(1, ((foe.x - passer.x) * vx + (foe.z - passer.z) * vz) / (d * d)));
    // Ignore defenders standing right behind the passer's own shoulder.
    if (t * d < 0.85) continue;
    if (Math.hypot(foe.x - (passer.x + vx * t), foe.z - (passer.z + vz * t)) < pad) return false;
  }
  return true;
}

/**
 * NUM-220 (Kal's exact pass-to-me rule): caller is open when NO opponent is within ~5 ft (1.5 m)
 * of the caller AND the passing lane from passer to caller is clear AND caller is within throw range.
 */
export function isOpenForCallPass(m: KneeMatch, passer: KneePlayer, caller: KneePlayer): boolean {
  if (caller === passer || caller.team !== passer.team || caller.out || caller.stun > 0) return false;
  const d = Math.hypot(caller.x - passer.x, caller.z - passer.z);
  if (d < 2.0 || d > 17) return false;
  if (nearestOpponentDist(m, caller) <= CALL_OPEN_DIST) return false;
  return isPassingLaneClear(m, passer, caller, 1.45);
}

/** Trigger a "Pass to me!" wave + shout line for a player (hero or AI). */
export function requestPassCall(m: KneeMatch, p: KneePlayer, line?: string): boolean {
  if (p.out || p.stun > 0 || p.callCd > 0) return false;
  if (holderOf(m) === p) return false;
  const chosen = line ?? CALL_LINES[Math.floor(rand(m) * CALL_LINES.length)]!;
  p.callT = CALL_DURATION_S;
  p.callCd = p.hero ? 0.9 : 3.2 + rand(m) * 1.8;
  p.callLine = chosen;
  m.lastCall = { id: p.id, line: chosen };
  m.events.push("call");
  return true;
}

function stepAI(m: KneeMatch, dt: number) {
  const b = m.ball;
  const f = m.field;
  const holder = holderOf(m);
  const heroTeam = m.heroIn ? heroOf(m).team : -1;
  const oppTune = opponentTuning(m.difficulty);
  for (const p of activePlayers(m)) {
    if (p.hero) continue;
    const isOpp = m.heroIn && p.team !== heroTeam;
    const isMate = m.heroIn && p.team === heroTeam;
    const baseSpd = isOpp ? AI_SPEED * oppTune.speedMult : isMate ? MATE_SPEED : KNEE_SPEED * 0.9;
    const spd = baseSpd * playerSpeedMult(m, p);
    if (holder === p) {
      // carry toward the goal, drift away from the nearest opponent
      const g = goalCentre(m, p.team);
      let tx = g.x;
      let tz = g.z;
      let near: KneePlayer | null = null;
      let nd = 4;
      for (const o of activePlayers(m)) {
        if (o.team === p.team) continue;
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < nd) {
          nd = d;
          near = o;
        }
      }
      if (near) {
        const L = toLocal(f, p.x, p.z);
        const oL = toLocal(f, near.x, near.z);
        const side = L.v >= oL.v ? 1 : -1;
        const w = toWorld(f, L.u + attackDir(p.team) * 4, L.v + side * 3);
        tx = w.x;
        tz = w.z;
      }
      if (holderStays(m, p)) {
        p.speed = 0;
        if (p.stun <= 0) p.yaw = yawTo(p.x, p.z, g.x, g.z);
      } else {
        movePlayer(m, p, tx, tz, dt, spd * 0.95);
      }
      // pass or shoot
      const gl = toLocal(f, g.x, g.z);
      const me = toLocal(f, p.x, p.z);
      const goalD = Math.hypot(g.x - p.x, g.z - p.z);
      // NUM-220: Kal's exact pass-to-me rule — if a calling teammate has no opponent within ~1.5 m and a clear lane, ALWAYS pass!
      if (p.holdT >= 0.25 && p.throwCd <= 0) {
        let openCaller: KneePlayer | null = null;
        for (const o of activePlayers(m)) {
          if (o === p || o.team !== p.team || o.callT <= 0) continue;
          if (!isOpenForCallPass(m, p, o)) continue;
          if (!openCaller || o.hero) openCaller = o;
        }
        if (openCaller) {
          const flight = Math.hypot(openCaller.x - p.x, openCaller.z - p.z) / 11;
          const lead = Math.min(2.6, openCaller.speed * flight);
          const lx = openCaller.x - Math.sin(openCaller.yaw) * lead;
          const lz = openCaller.z - Math.cos(openCaller.yaw) * lead;
          throwBall(m, p, yawTo(p.x, p.z, lx, lz), Math.hypot(lx - p.x, lz - p.z));
          openCaller.callT = 0;
          continue;
        }
      }
      const holdDelay = isOpp ? oppTune.holdDelay : 0.7;
      const shotSpread = isOpp ? oppTune.shotSpread : 3.2;
      if (p.holdT > holdDelay && p.throwCd <= 0) {
        if (goalD <= 17 && Math.abs(me.v) < 12) {
          // aim at the stack, with difficulty-scaled spread for opponents
          throwBall(m, p, yawTo(p.x, p.z, g.x, g.z + (rand(m) - 0.5) * shotSpread), Math.min(goalD + 0.4, 17));
          continue;
        }
        let mate: KneePlayer | null = null;
        let score = -Infinity;
        for (const o of activePlayers(m)) {
          if (o.team !== p.team || o === p) continue;
          const d = Math.hypot(o.x - p.x, o.z - p.z);
          if (d < 3 || d > 15) continue;
          const oL = toLocal(f, o.x, o.z);
          const forward = (oL.u - me.u) * attackDir(p.team);
          if (forward < -1 && !o.hero) continue;
          const ahead = (oL.u - me.u) * attackDir(p.team);
          const open = nearestOpponentDist(m, o);
          const heroBonus = o.hero && open > 2.5 ? 4 : 0;
          const coveredCallPenalty = o.callT > 0 && open <= CALL_OPEN_DIST ? 12 : 0;
          let blocked = 0;
          for (const foe of activePlayers(m)) {
            if (foe.team === p.team) continue;
            const vx = o.x - p.x, vz = o.z - p.z;
            const t = Math.max(0, Math.min(1, ((foe.x - p.x) * vx + (foe.z - p.z) * vz) / (d * d)));
            if (Math.hypot(foe.x - (p.x + vx * t), foe.z - (p.z + vz * t)) < 1.8) blocked += 6;
          }
          const s = ahead * 1.6 + open * 1.2 + heroBonus - d * 0.1 - Math.abs(oL.v) * 0.15 + rand(m) - blocked - coveredCallPenalty;
          if (s > score) {
            score = s;
            mate = o;
          }
        }
        const pressed = nd < 2.2;
        const mateAhead = mate ? (toLocal(f, mate.x, mate.z).u - me.u) * attackDir(p.team) : -Infinity;
        if (!pressed && !mate && p.holdT > 1.2) {
          // No receiver in reach: send the ball forward into open ground.
          const dest = toWorld(f, me.u + attackDir(p.team) * 10, me.v * 0.4);
          throwBall(m, p, yawTo(p.x, p.z, dest.x, dest.z), Math.hypot(dest.x - p.x, dest.z - p.z));
          continue;
        }
        if (mate && ((mateAhead > 2 && p.holdT > 0.9) || pressed || p.holdT > 1.8)) {
          // lead the pass to where the teammate is heading
          const flight = Math.hypot(mate.x - p.x, mate.z - p.z) / 11;
          const lead = Math.min(3, mate.speed * flight);
          const lx = mate.x - Math.sin(mate.yaw) * lead;
          const lz = mate.z - Math.cos(mate.yaw) * lead;
          throwBall(m, p, yawTo(p.x, p.z, lx, lz), Math.hypot(lx - p.x, lz - p.z));
          continue;
        }
        if (pressed && !mate) {
          throwBall(m, p, yawTo(p.x, p.z, g.x, g.z), 12);
          continue;
        }
        // Holders cannot carry the ball down the field: pass it onward if nobody is open.
        if (p.holdT > 3 && holderStays(m, p)) {
          throwBall(m, p, yawTo(p.x, p.z, g.x, g.z), Math.min(12, goalD));
          continue;
        }
      }
      void gl;
      continue;
    }
    // not holding
    if (b.mode === "flight") {
      // NUM-220: human-like arc reading — reaction delay, initial guess error that shrinks over the flight, and varied speed.
      const fid = b.flightId ?? 0;
      if (p.readFlightId !== fid) {
        p.readFlightId = fid;
        const baseDelay = isOpp ? Math.max(0.14, 0.34 - (oppTune.level - 4) * 0.025) : 0.26;
        p.readDelay = baseDelay + (rand(m) - 0.3) * 0.18;
        const errAng = rand(m) * Math.PI * 2;
        const errMag = 1.8 + rand(m) * 2.2;
        p.readErrX = Math.cos(errAng) * errMag;
        p.readErrZ = Math.sin(errAng) * errMag;
        p.readSpeedVar = 0.88 + rand(m) * 0.17;
      }
      const age = b.flightAge ?? 0;
      const delay = p.readDelay ?? 0.25;
      const total = Math.max(0.35, b.flightTotal ?? (age + Math.max(0.1, b.air)));
      if (age < delay) {
        // Still reacting to the throw: drift gently rather than snapping instantly.
        p.speed *= Math.exp(-dt * 4);
        p.yaw = yawTo(p.x, p.z, b.x, b.z);
        continue;
      }
      const progress = Math.max(0, Math.min(1, (age - delay) / Math.max(0.25, total - delay)));
      const errScale = (1 - progress) * (1 - progress);
      const guessX = b.landX + (p.readErrX ?? 0) * errScale;
      const guessZ = b.landZ + (p.readErrZ ?? 0) * errScale;
      const myD = Math.hypot(p.x - guessX, p.z - guessZ);
      let closer = 0;
      for (const o of activePlayers(m)) if (o !== p && o.team === p.team && Math.hypot(o.x - b.landX, o.z - b.landZ) < myD) closer++;
      if (closer === 0 || myD < 5.5) {
        movePlayer(m, p, guessX, guessZ, dt, spd * (p.readSpeedVar ?? 1));
        continue;
      }
    }
    if (b.mode === "loose") {
      const myD = Math.hypot(p.x - b.x, p.z - b.z);
      let closer = 0;
      for (const o of activePlayers(m)) if (o !== p && Math.hypot(o.x - b.x, o.z - b.z) < myD - 0.3) closer++;
      if (closer < 2) {
        movePlayer(m, p, b.x, b.z, dt, spd);
        continue;
      }
    }
    if (holder && holder.team !== p.team) {
      // defend: the closest one or two chase the holder to tackle, the rest guard the goal side
      const myD = Math.hypot(p.x - holder.x, p.z - holder.z);
      let closer = 0;
      for (const o of activePlayers(m)) if (o !== p && o.team === p.team && !o.hero && Math.hypot(o.x - holder.x, o.z - holder.z) < myD) closer++;
      const maxChasers = isOpp ? oppTune.chaserCount : 1;
      if (closer < maxChasers) {
        movePlayer(m, p, holder.x, holder.z, dt, spd);
        // A stationary holder gets a moment to aim and throw.
        const waitHero = isOpp ? oppTune.tackleWaitHero : 1.0;
        if (holder.holdT >= (holder.hero ? waitHero : 0.6)) tryTackle(m, p);
      } else {
        const own = toWorld(f, -attackDir(p.team) * (f.w / 2 - 7), 0);
        const w = { x: holder.x * 0.45 + own.x * 0.55, z: holder.z * 0.45 + own.z * 0.55 };
        movePlayer(m, p, w.x, w.z, dt, spd * 0.85);
      }
      continue;
    }
    // teammate holds it (or nobody): get open ahead of the ball, spread across the field
    const anchor = holder ?? null;
    const base = anchor ? toLocal(f, anchor.x, anchor.z) : toLocal(f, b.x, b.z);
    const aheadU = base.u + attackDir(p.team) * (p.home.u === 0 ? 6 : 8);
    const anchorV = anchor ? toLocal(f, anchor.x, anchor.z).v : 0;
    const lane = anchor ? (p.id % 2 ? -1 : 1) * (4 + (p.id % 3) * 2) + anchorV * 0.2 : p.home.v * 0.9 + (p.id % 2 ? 1.5 : -1.5);
    const forwardU = anchor ? base.u + attackDir(p.team) * (8 + (p.id % 2) * 3) : aheadU + p.home.u * 0.15;
    const w = toWorld(f, Math.max(-f.w / 2 + 3, Math.min(f.w / 2 - 4, forwardU)), lane);
    movePlayer(m, p, w.x, w.z, dt, anchor ? spd : spd * 0.8);
    // NUM-220: AI teammates (both teams) wave & call for the ball ONLY when it makes sense:
    // open (no defender within ~1.5 m, clear lane) AND (closer to goal than carrier OR carrier about to be tackled).
    if (holder && holder.team === p.team && holder !== p && p.callT <= 0 && p.callCd <= 0 && isOpenForCallPass(m, holder, p)) {
      const myU = toLocal(f, p.x, p.z).u;
      const holdU = toLocal(f, holder.x, holder.z).u;
      const closerToGoal = (myU - holdU) * attackDir(p.team) > 1.5;
      const carrierPressed = nearestOpponentDist(m, holder) < 2.6;
      if (closerToGoal || carrierPressed) requestPassCall(m, p);
    }
  }
}

function separate(m: KneeMatch) {
  const ps = activePlayers(m);
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i]!;
      const b = ps[j]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = PLAYER_R * 2;
      if (d < min && d > 1e-4) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const nz = dz / d;
        const aFixed = holderStays(m, a), bFixed = holderStays(m, b);
        if (aFixed || bFixed) {
          // Other players step around the ball holder without pushing him away.
          if (aFixed && !b.hero && !bFixed) {
            b.x += nx * push * 2;
            b.z += nz * push * 2;
          } else if (bFixed && !a.hero && !aFixed) {
            a.x -= nx * push * 2;
            a.z -= nz * push * 2;
          }
          continue;
        }
        if (!a.hero) {
          a.x -= nx * push;
          a.z -= nz * push;
        }
        if (!b.hero) {
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }
}

export type HeroInput = {
  /** World-space move direction from the walking stick, length 0..1. */
  dx: number;
  dz: number;
};

export function stepMatch(m: KneeMatch, dt: number, heroInput?: HeroInput) {
  dt = Math.min(0.05, Math.max(0, dt));
  const mm = m as KneeMatch & { kickNext?: boolean };
  m.stackHit[0] += dt;
  m.stackHit[1] += dt;
  // NUM-216: the cheater. After the whistle the scene owns the players; the clock and play wait.
  if (stepCheat(m, dt)) return;
  if (m.phase === "over") {
    m.overT += dt;
    return;
  }
  if (m.resting && !(m as KneeMatch & { practice?: boolean; pickup?: boolean }).practice && !(m as KneeMatch & { pickup?: boolean }).pickup) {
    // NUM-216: no tournament on: the tournament code places the players on the benches.
    return;
  }
  if (m.pause > 0) {
    m.pause -= dt;
    if (m.pause <= 0 && mm.kickNext) {
      mm.kickNext = false;
      kickoff(m);
      holdSitOut(m);
    }
    stepBallHeldOnly(m);
    return;
  }
  // NUM-230: practice has no clock.
  if (!(m as KneeMatch & { practice?: boolean }).practice) m.clock -= dt;
  const h = heroOf(m);
  if (m.heroIn && heroInput) drivePlayer(m, h, heroInput.dx, heroInput.dz, dt, HERO_KNEE_SPEED * playerSpeedMult(m, h));
  stepAI(m, dt);
  driveCheatRun(m, dt);
  stepBursts(m, dt, heroInput);
  for (const p of m.players) {
    p.stun = Math.max(0, p.stun - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.throwCd = Math.max(0, p.throwCd - dt);
    p.reach = Math.max(0, p.reach - dt);
    p.burstCd = Math.max(0, p.burstCd - dt);
    p.tackleProtect = Math.max(0, p.tackleProtect - dt);
    p.callT = Math.max(0, p.callT - dt);
    p.callCd = Math.max(0, p.callCd - dt);
    if (p.callT <= 0) p.callLine = "";
  }
  // hero tackle: brushing into the holder
  if (m.heroIn) tryTackle(m, h);
  stepBall(m, dt);
  tryCatch(m);
  tryPickup(m);
  separate(m);
  if (m.clock <= 0) {
    m.clock = 0;
    if (m.heroIn) {
      m.phase = "over";
      m.overT = 0;
      m.events.push("end");
    } else {
      m.clock = MATCH_S;
      m.score = [0, 0];
      kickoff(m);
    }
  }
}

function stepBallHeldOnly(m: KneeMatch) {
  if (m.ball.mode === "held") stepBall(m, 0);
}

export function heroResult(m: KneeMatch) {
  const h = heroOf(m);
  const mine = m.score[h.team];
  const theirs = m.score[1 - h.team];
  return { mine, theirs, team: h.team, prize: prizeFor(mine, theirs), won: mine > theirs };
}

export { VILLAGERS_PER_TEAM };

export { cheatState } from "./kneeCheat";

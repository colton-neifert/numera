/**
 * NUM-249: Best friend storyline ("Milo") — pure rules (no React, no Three.js) so node tests can verify
 * organic non-robotic following, varied sword combat, and story stage transitions.
 */

export const FRIEND_ID = "milo";
export const FRIEND_NAME = "Milo";
export const FRIEND_QUEST_KEY = "friend:milo";
export const FRIEND_FIGHTS_KEY = "friend:milo:fights";

/** Story stages stored in save quests[FRIEND_QUEST_KEY]. */
export type FriendStage = 0 | 1 | 2;
// 0 = unmet / waiting in Alderhaven village ("Do you wanna be friends?")
// 1 = active companion (follows hero organically, fights monsters)
// 2 = grounded by mom ("My mom found out..."), back home in Alderhaven village as a friend to chat with

/** Number of monster battles Milo helps win before his mom finds out. */
export const BATTLES_BEFORE_MOM = 3;

/** Open plaza southwest of Alderhaven's central fountain (2680, -420), clear of buildings and village games. */
export const FRIEND_HOME = { x: 2669, z: -435 } as const;

export const FRIEND_ACT_ACCEPT = "friend:milo:accept";
export const FRIEND_ACT_DECLINE = "friend:milo:decline";

/** All 13 ElevenLabs voice clip names under public/game/sfx/friend/<name>.mp3 (no extension). */
export const FRIEND_CLIPS = {
  askFriends: "friend/milo-ask-friends",
  declineOk: "friend/milo-decline-ok",
  cineRace: "friend/milo-cine-race",
  cineLaugh: "friend/milo-cine-laugh",
  cineReady: "friend/milo-cine-ready",
  battle: [
    "friend/milo-battle-1",
    "friend/milo-battle-2",
    "friend/milo-battle-3",
    "friend/milo-battle-4",
    "friend/milo-battle-5",
  ],
  goodbye: "friend/milo-goodbye",
  idle: [
    "friend/milo-idle-1",
    "friend/milo-idle-2",
  ],
} as const;

export type FriendSwingStyle = "wide-right" | "overhead-chop" | "diagonal-up" | "lunging-jab";

export type FriendSwingSpec = {
  style: FriendSwingStyle;
  windup: number;
  active: number;
  follow: number;
  reach: number;
  dmg: number;
  lungeSpeed: number;
  cooldownMin: number;
  cooldownMax: number;
};

export const FRIEND_SWINGS: Record<FriendSwingStyle, FriendSwingSpec> = {
  "wide-right": {
    style: "wide-right",
    windup: 0.14,
    active: 0.22,
    follow: 0.16,
    reach: 2.05,
    dmg: 1,
    lungeSpeed: 1.6,
    cooldownMin: 0.55,
    cooldownMax: 0.95,
  },
  "overhead-chop": {
    style: "overhead-chop",
    windup: 0.19,
    active: 0.20,
    follow: 0.19,
    reach: 1.95,
    dmg: 2,
    lungeSpeed: 1.2,
    cooldownMin: 0.72,
    cooldownMax: 1.12,
  },
  "diagonal-up": {
    style: "diagonal-up",
    windup: 0.11,
    active: 0.18,
    follow: 0.14,
    reach: 1.90,
    dmg: 1,
    lungeSpeed: 2.1,
    cooldownMin: 0.48,
    cooldownMax: 0.84,
  },
  "lunging-jab": {
    style: "lunging-jab",
    windup: 0.15,
    active: 0.21,
    follow: 0.16,
    reach: 2.25,
    dmg: 1,
    lungeSpeed: 4.4,
    cooldownMin: 0.65,
    cooldownMax: 1.05,
  },
};

const SWING_STYLES: FriendSwingStyle[] = ["wide-right", "overhead-chop", "diagonal-up", "lunging-jab"];

/** Pick a varied sword swing that never repeats the previous move back-to-back. */
export function pickFriendSwing(prev: FriendSwingStyle | null, rand: number): FriendSwingSpec {
  const pool = prev ? SWING_STYLES.filter((s) => s !== prev) : SWING_STYLES;
  const idx = Math.floor(Math.max(0, Math.min(0.9999, rand)) * pool.length);
  return FRIEND_SWINGS[pool[idx]!];
}

export type FriendIdleFidget = "breathe" | "lookAround" | "weightShift" | "footTap" | "checkSword";

const IDLE_FIDGETS: FriendIdleFidget[] = ["breathe", "lookAround", "weightShift", "footTap", "checkSword"];

export function pickIdleFidget(prev: FriendIdleFidget, rand: number): { kind: FriendIdleFidget; dur: number } {
  const pool = IDLE_FIDGETS.filter((k) => k !== prev);
  const kind = pool[Math.floor(Math.max(0, Math.min(0.9999, rand)) * pool.length)]!;
  const dur = 2.0 + ((rand * 97) % 1) * 2.6;
  return { kind, dur };
}

export type FollowState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  /** Slowly drifting personal angle offset relative to hero's facing (radians). */
  driftAngle: number;
  driftAngleTarget: number;
  /** Slowly drifting personal distance from hero (meters). */
  driftRadius: number;
  driftRadiusTarget: number;
  /** Timer until next loose drift retarget. */
  driftTimer: number;
  /** Smoothly varying speed personality factor (~0.84..1.22). */
  speedFactor: number;
  speedTarget: number;
  speedTimer: number;
  /** Short reaction lag when hero stops so Milo keeps running briefly and eases/overshoots to a stop. */
  stopLag: number;
  heroWasMoving: boolean;
  /** Strafe direction for combat (-1 or 1). */
  strafeDir: number;
  strafeTimer: number;
};

export function createFollowState(x: number, z: number, yaw = 0): FollowState {
  return {
    x,
    z,
    vx: 0,
    vz: 0,
    yaw,
    driftAngle: 2.35,
    driftAngleTarget: 2.35,
    driftRadius: 2.45,
    driftRadiusTarget: 2.45,
    driftTimer: 1.8,
    speedFactor: 1.0,
    speedTarget: 1.04,
    speedTimer: 1.4,
    stopLag: 0,
    heroWasMoving: false,
    strafeDir: 1,
    strafeTimer: 1.6,
  };
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function stepAngle(cur: number, target: number, maxStep: number): number {
  const d = angleDiff(cur, target);
  if (Math.abs(d) <= maxStep) return target;
  return cur + Math.sign(d) * maxStep;
}

export type HeroMotion = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
};

/**
 * Step Milo's organic, non-robotic follow movement:
 * - Loose drifting offset around the hero (never glued behind or beside)
 * - Varied speed (sometimes a little slower, sometimes faster, always catches up)
 * - Smooth acceleration, deceleration, and brief overshoot/lag when the hero stops (never an instant stop)
 */
export function stepFriendFollow(
  st: FollowState,
  hero: HeroMotion,
  dt: number,
  rand: () => number,
): { speed: number; targetX: number; targetZ: number } {
  const cdt = Math.min(0.05, Math.max(0.001, dt));
  const heroSpeed = Math.hypot(hero.vx, hero.vz);
  const heroMoving = heroSpeed > 0.45;

  // Detect hero stopping: give Milo a brief natural reaction lag so he coasts/overshoots before easing to a stop.
  if (st.heroWasMoving && !heroMoving) {
    st.stopLag = 0.24 + rand() * 0.16;
  }
  st.heroWasMoving = heroMoving;
  if (st.stopLag > 0) st.stopLag = Math.max(0, st.stopLag - cdt);

  // Periodically pick a new loose drifting offset while moving.
  if (heroMoving) {
    st.driftTimer -= cdt;
    if (st.driftTimer <= 0) {
      st.driftTimer = 1.9 + rand() * 2.1;
      const side = rand() < 0.5 ? 1 : -1;
      const behindness = 1.15 + rand() * 1.85; // 1.15..3.0 rad from hero forward
      st.driftAngleTarget = side * behindness;
      st.driftRadiusTarget = 1.95 + rand() * 1.55; // 1.95..3.5 m
    }
  }
  if (heroMoving || dist(st, hero) > 3.6) {
    st.driftAngle = stepAngle(st.driftAngle, st.driftAngleTarget, cdt * 0.9);
    st.driftRadius += (st.driftRadiusTarget - st.driftRadius) * Math.min(1, cdt * 1.6);
  }

  // Vary Milo's personal pace organically (sometimes slightly slower, sometimes a playful burst faster).
  st.speedTimer -= cdt;
  if (st.speedTimer <= 0) {
    st.speedTimer = 1.1 + rand() * 1.6;
    st.speedTarget = 0.84 + rand() * 0.38; // 0.84..1.22
  }
  st.speedFactor += (st.speedTarget - st.speedFactor) * Math.min(1, cdt * 2.4);

  // Compute loose drifting world target around the hero.
  // Hero forward is (-sin(yaw), -cos(yaw)); rotate by driftAngle.
  const worldAngle = hero.yaw + st.driftAngle;
  const targetX = hero.x - Math.sin(worldAngle) * st.driftRadius;
  const targetZ = hero.z - Math.cos(worldAngle) * st.driftRadius;

  const dx = targetX - st.x;
  const dz = targetZ - st.z;
  const distToTarget = Math.hypot(dx, dz);
  const distToHero = Math.hypot(hero.x - st.x, hero.z - st.z);

  // Desired velocity
  let desVx = 0;
  let desVz = 0;

  if (st.stopLag > 0) {
    // Keep running briefly with slight deceleration for natural kid overshoot!
    const coast = Math.max(0.55, 1 - cdt * 1.8);
    desVx = st.vx * coast;
    desVz = st.vz * coast;
  } else if (distToTarget > 0.55 || distToHero > 3.6) {
    // Base pace scales smoothly with distance so he always keeps up but feels loose up close.
    const basePace = Math.max(4.6, heroSpeed * 1.05);
    const catchupBoost = distToHero > 7.5 ? 1.32 : distToHero > 4.5 ? 1.12 : 1.0;
    const arriveScale = Math.min(1, Math.max(0, (distToTarget - 0.35) / 2.2));
    const wantSpeed = basePace * st.speedFactor * catchupBoost * (heroMoving ? Math.max(0.55, arriveScale) : arriveScale);
    const inv = distToTarget > 1e-4 ? 1 / distToTarget : 0;
    desVx = dx * inv * wantSpeed;
    desVz = dz * inv * wantSpeed;
  }

  // Personal space push if way too close to the hero (< 1.15 m)
  if (distToHero < 1.15 && distToHero > 1e-4) {
    const push = (1.15 - distToHero) * 3.2;
    desVx -= ((hero.x - st.x) / distToHero) * push;
    desVz -= ((hero.z - st.z) / distToHero) * push;
  }

  // Smooth acceleration / deceleration (no instant stops or snaps!)
  const curSpeed = Math.hypot(st.vx, st.vz);
  const desSpeed = Math.hypot(desVx, desVz);
  const rate = desSpeed > curSpeed ? 9.5 : 6.4; // softer decel -> natural glide to a stop
  const dvx = desVx - st.vx;
  const dvz = desVz - st.vz;
  const dv = Math.hypot(dvx, dvz);
  const maxDv = rate * cdt;
  if (dv > maxDv && dv > 1e-5) {
    st.vx += (dvx / dv) * maxDv;
    st.vz += (dvz / dv) * maxDv;
  } else {
    st.vx = desVx;
    st.vz = desVz;
  }

  st.x += st.vx * cdt;
  st.z += st.vz * cdt;

  const newSpeed = Math.hypot(st.vx, st.vz);
  if (newSpeed > 0.35) {
    const moveYaw = Math.atan2(-st.vx, -st.vz);
    st.yaw = stepAngle(st.yaw, moveYaw, cdt * 7.2);
  } else if (distToHero > 0.4) {
    // Gently turn toward the hero when settled
    const faceHero = Math.atan2(-(hero.x - st.x), -(hero.z - st.z));
    st.yaw = stepAngle(st.yaw, faceHero, cdt * 3.2);
  }

  return { speed: newSpeed, targetX, targetZ };
}

function dist(a: { x: number; z: number }, b: { x: number; z: number }) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export type FriendCineShot = {
  dur: number;
  speaker: string;
  text: string;
  clip: string;
};

/** In-engine play cutscene after accepting Milo's friendship. */
export const FRIEND_PLAY_SHOTS: FriendCineShot[] = [
  {
    dur: 3.7,
    speaker: FRIEND_NAME,
    text: "Awesome! Come on, race you across the grass!",
    clip: FRIEND_CLIPS.cineRace,
  },
  {
    dur: 4.1,
    speaker: FRIEND_NAME,
    text: "Haha! You can't catch me! Tag, you're it!",
    clip: FRIEND_CLIPS.cineLaugh,
  },
  {
    dur: 4.4,
    speaker: FRIEND_NAME,
    text: "That was awesome! Hey, if any monsters show up, I've got your back!",
    clip: FRIEND_CLIPS.cineReady,
  },
];

/** In-engine goodbye beat when Milo's mom finds out about him helping fight monsters. */
export const FRIEND_GOODBYE_SHOTS: FriendCineShot[] = [
  {
    dur: 5.2,
    speaker: FRIEND_NAME,
    text: "My mom found out about me helping you battle, but she doesn't like it, sorry.",
    clip: FRIEND_CLIPS.goodbye,
  },
];

export function friendStageFromQuests(quests?: Record<string, number>): FriendStage {
  const v = quests?.[FRIEND_QUEST_KEY] ?? 0;
  if (v >= 2) return 2;
  if (v >= 1) return 1;
  return 0;
}

export function friendFightsFromQuests(quests?: Record<string, number>): number {
  return quests?.[FRIEND_FIGHTS_KEY] ?? 0;
}

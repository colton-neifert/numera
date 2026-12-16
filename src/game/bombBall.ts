/**
 * Run 513 BOMB_BALL (NUM-54, Kal's Xbox list): the square bomb.
 * LB (keyboard B, the touch Bombs button): spawn and hold a square bomb overhead; while a thrown / dropped bomb is
 * out in the world, LB detonates it. RB (V) throws the held bomb forward, B (K) drops it gently at his feet.
 * Infinite bombs with a short cooldown after each blast. Pure logic (no DOM / three), so it is unit-testable.
 */

export type BombPhase = "idle" | "held" | "world" | "cooldown";
export type BombCmd = "lb" | "throw" | "drop";
export type BombEvent = "spawn" | "throw" | "drop" | "detonate" | "cooldown" | "blocked" | "none";

export type CubeBomb = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Orientation (Euler), for the tumble. */
  rx: number;
  ry: number;
  rz: number;
  resting: boolean;
  grounded: boolean;
};

export type BombBallState = {
  phase: BombPhase;
  /** Seconds of cooldown left. */
  cool: number;
  bomb: CubeBomb | null;
};

/** Short cooldown after a blast before LB can make a new bomb. */
export const BOMB_COOLDOWN = 1.2;
/** Half the cube's side (m). */
export const BOMB_HALF = 0.26;
/** Blast damage on foes: one normal sword hit. */
export const BOMB_BLAST_DMG = 1;
export const BOMB_BLAST_R = 2.8;
const GRAV = 22;
/** Rolling resistance on the ground (1/s) and the speed under which a bomb on flat ground stops. */
const ROLL_DRAG = 0.9;
const STOP_SPEED = 0.45;
const FLAT_SLOPE = 0.06;

export function freshBombBall(): BombBallState {
  return { phase: "idle", cool: 0, bomb: null };
}

export type HeroPose = { x: number; y: number; z: number; yaw: number; speed?: number };

/** Hero forward (the hero model faces backward in code). */
export function heroForward(yaw: number): { fx: number; fz: number } {
  return { fx: -Math.sin(yaw), fz: -Math.cos(yaw) };
}

function makeCube(x: number, y: number, z: number, vx: number, vy: number, vz: number): CubeBomb {
  return { x, y, z, vx, vy, vz, rx: 0, ry: 0, rz: 0, resting: false, grounded: false };
}

/**
 * Apply one button command. Returns what happened; "detonate" means the caller should explode s.bomb's last
 * position (returned in `blast`).
 */
export function applyBombCmd(
  s: BombBallState,
  cmd: BombCmd,
  hero: HeroPose,
  heightAt: (x: number, z: number) => number,
): { event: BombEvent; blast?: { x: number; y: number; z: number } } {
  const { fx, fz } = heroForward(hero.yaw);
  if (cmd === "lb") {
    if (s.phase === "world" && s.bomb) {
      const blast = { x: s.bomb.x, y: s.bomb.y, z: s.bomb.z };
      s.bomb = null;
      s.phase = "cooldown";
      s.cool = BOMB_COOLDOWN;
      return { event: "detonate", blast };
    }
    if (s.phase === "idle") {
      s.phase = "held";
      return { event: "spawn" };
    }
    if (s.phase === "cooldown") return { event: "cooldown" };
    return { event: "none" }; // already holding one
  }
  if (s.phase !== "held") return { event: "none" };
  if (cmd === "throw") {
    const sp = 9.2 + Math.min(3, (hero.speed ?? 0) * 0.35);
    s.bomb = makeCube(hero.x + fx * 0.5, hero.y + 1.9, hero.z + fz * 0.5, fx * sp, 4.8, fz * sp);
    s.phase = "world";
    return { event: "throw" };
  }
  // drop
  const x = hero.x + fx * 0.75;
  const z = hero.z + fz * 0.75;
  s.bomb = makeCube(x, heightAt(x, z) + BOMB_HALF, z, fx * 0.3, 0, fz * 0.3);
  s.bomb.grounded = true;
  s.phase = "world";
  return { event: "drop" };
}

/** Put the held bomb away without throwing (e.g. he goes indoors / swims / mounts). */
export function cancelHeld(s: BombBallState) {
  if (s.phase === "held") s.phase = "idle";
}

/** Terrain normal and slope from height samples. */
export function terrainNormal(heightAt: (x: number, z: number) => number, x: number, z: number, e = 0.35) {
  const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
  const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const len = Math.hypot(dx, 1, dz);
  return { nx: -dx / len, ny: 1 / len, nz: -dz / len, slope: Math.hypot(dx, dz) };
}

/** Support height of the cube above the ground under its centre (between half side and half diagonal). */
function support(b: CubeBomb) {
  const c = Math.abs(Math.cos(b.rx)) * Math.abs(Math.cos(b.rz));
  return BOMB_HALF * (1 + (Math.SQRT2 - 1) * (1 - c) * 0.9);
}

/**
 * Step the bomb physics and the cooldown. The cube falls under gravity, bounces a little, and on the ground is
 * pushed down the slope by gravity's tangent component, slowed by rolling drag; it tips over (tumbles) as it
 * moves. On flat ground it comes to rest.
 */
export function stepBombBall(s: BombBallState, dt: number, heightAt: (x: number, z: number) => number) {
  if (s.phase === "cooldown") {
    s.cool -= dt;
    if (s.cool <= 1e-6) {
      s.cool = 0;
      s.phase = "idle";
    }
  }
  const b = s.bomb;
  if (s.phase !== "world" || !b || dt <= 0) return;
  if (b.resting) {
    // A resting bomb still starts rolling if the ground under it is a slope (or changed).
    const n = terrainNormal(heightAt, b.x, b.z);
    if (n.slope < FLAT_SLOPE * 1.5) {
      b.y = heightAt(b.x, b.z) + support(b);
      return;
    }
    b.resting = false;
  }

  const steps = Math.max(1, Math.ceil(dt / 0.0167));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) stepCube(b, h, heightAt);
}

function stepCube(b: CubeBomb, dt: number, heightAt: (x: number, z: number) => number) {
  const g0 = heightAt(b.x, b.z);
  const sup = support(b);
  const onGround = b.grounded && b.y <= g0 + sup + 0.03;

  if (!onGround) {
    b.vy -= GRAV * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    // tumble in the air
    const sp = Math.hypot(b.vx, b.vz);
    b.rx += (b.vz / BOMB_HALF) * dt * 0.35 + (sp < 0.1 ? 0 : 0);
    b.rz -= (b.vx / BOMB_HALF) * dt * 0.35;
    const g1 = heightAt(b.x, b.z);
    if (b.y <= g1 + sup) {
      b.y = g1 + sup;
      const n = terrainNormal(heightAt, b.x, b.z);
      // reflect velocity about the normal, with bounce
      const vn = b.vx * n.nx + b.vy * n.ny + b.vz * n.nz;
      if (vn < 0) {
        const e = -vn > 3 ? 0.32 : 0.12;
        b.vx -= (1 + e) * vn * n.nx;
        b.vy -= (1 + e) * vn * n.ny;
        b.vz -= (1 + e) * vn * n.nz;
      }
      b.vx *= 0.8;
      b.vz *= 0.8;
      b.grounded = true;
      if (b.vy < 0.8) b.vy = 0;
    } else b.grounded = false;
    return;
  }

  const n = terrainNormal(heightAt, b.x, b.z);
  // gravity projected onto the slope: a = G * ny * (nx, nz) horizontally (downhill)
  b.vx += GRAV * n.ny * n.nx * dt;
  b.vz += GRAV * n.ny * n.nz * dt;
  const k = Math.max(0, 1 - ROLL_DRAG * dt);
  b.vx *= k;
  b.vz *= k;
  b.vy = 0;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  const sp = Math.hypot(b.vx, b.vz);
  // tumble: rotate about the axis perpendicular to the motion, one cube side per ~quarter turn of travel feel
  if (sp > 0.01) {
    const w = sp / (BOMB_HALF * 1.15);
    b.rx += (b.vz / sp) * w * dt;
    b.rz -= (b.vx / sp) * w * dt;
  }
  // follow the ground; going off a ledge makes it fall
  const g1 = heightAt(b.x, b.z);
  const target = g1 + support(b);
  if (b.y - target > 0.35) {
    b.grounded = false;
  } else {
    b.y = target;
  }
  if (sp < STOP_SPEED && n.slope < FLAT_SLOPE) {
    b.vx = 0;
    b.vz = 0;
    b.resting = true;
    // settle flat on a face
    const q = Math.PI / 2;
    b.rx = Math.round(b.rx / q) * q;
    b.rz = Math.round(b.rz / q) * q;
    b.y = g1 + BOMB_HALF;
  }
}

/** Bounce a world bomb off a solid wall (called by the game when the bomb is inside a solid). */
export function bounceSolid(b: CubeBomb) {
  b.vx *= -0.4;
  b.vz *= -0.4;
}

/** The one live bomb-ball state (rendering / input read it; tests make their own with freshBombBall). */
export const bombBall: BombBallState = freshBombBall();

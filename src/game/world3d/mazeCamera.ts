/**
 * NUM-175: reusable overhead camera for open-air walk-through mazes. Pure state and framing, no rendering.
 * Add another maze to MAZE_AREAS to give it the same camera; ordinary dungeons never use it.
 */
import {
  CORN_MAZE_CENTER, CORN_MAZE_HALF_D, CORN_MAZE_HALF_W, MAZE_RUN_SPAWN, inCornMazeBounds,
} from "./cornMazeRules";

export type Vec3 = { x: number; y: number; z: number };
export type MazeArea = {
  readonly id: string;
  readonly world: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** Height above the ground to keep in frame (walls and arches). */
  readonly top: number;
  /** Fixed yaw toward the top of the screen, same convention as the hero. */
  readonly yaw: number;
  readonly contains: (x: number, z: number, margin: number) => boolean;
};

export const MAZE_ENTER_MARGIN = -0.15;
export const MAZE_LEAVE_MARGIN = 0.9;
export const MAZE_TRANSITION_S = 1;
const TILT = (6 * Math.PI) / 180;

export const CORN_MAZE_AREA: MazeArea = {
  id: "corn-maze",
  world: "meadow",
  minX: CORN_MAZE_CENTER.x - CORN_MAZE_HALF_W,
  maxX: CORN_MAZE_CENTER.x + CORN_MAZE_HALF_W,
  minZ: CORN_MAZE_CENTER.z - CORN_MAZE_HALF_D,
  maxZ: CORN_MAZE_CENTER.z + CORN_MAZE_HALF_D,
  top: 4.9,
  yaw: MAZE_RUN_SPAWN.yaw,
  contains: inCornMazeBounds,
};
export const MAZE_AREAS: readonly MazeArea[] = [CORN_MAZE_AREA];

export type MazeCameraState = {
  active: MazeArea | null;
  /** The maze being shown, including while the camera glides back down. */
  shown: MazeArea | null;
  progress: number;
  lastX: number;
  lastZ: number;
  world: string;
  /** A hard release hands this frame straight back to the normal camera. */
  released: null | "teleport" | "death" | "load" | "cutscene" | "talk" | "world" | "unmount";
  hard: boolean;
  teleportHold: boolean;
  distance: number;
  frameKey: string;
  frame: MazeFrame | null;
};

export function createMazeCameraState(): MazeCameraState {
  return {
    active: null, shown: null, progress: 0, lastX: NaN, lastZ: NaN, world: "",
    released: null, hard: false, teleportHold: false, distance: 0, frameKey: "", frame: null,
  };
}

export const mazeCamera = createMazeCameraState();

export type MazeInput = {
  world: string;
  x: number;
  z: number;
  outdoors: boolean;
  teleport?: boolean;
  dead?: boolean;
  cutscene?: boolean;
  talking?: boolean;
};

export function resetMazeCamera(s: MazeCameraState, reason: NonNullable<MazeCameraState["released"]>) {
  if (s.active || s.shown) {
    s.hard = true;
    s.released = reason;
  }
  s.active = null;
  s.shown = null;
  s.progress = 0;
  s.lastX = NaN;
  s.lastZ = NaN;
  s.frameKey = "";
  s.frame = null;
}

/** Explicit interruption consumed by the game before the camera updates (warp, save load, Continue). */
export function interruptMazeCamera(s: MazeCameraState, reason: NonNullable<MazeCameraState["released"]>) {
  resetMazeCamera(s, reason);
  s.teleportHold = true;
}

/** Update which maze owns the camera. Safe to call before movement and again before the camera in one frame. */
export function updateMazeCamera(s: MazeCameraState, i: MazeInput, areas: readonly MazeArea[] = MAZE_AREAS): MazeArea | null {
  const moved = Number.isFinite(s.lastX) ? Math.hypot(i.x - s.lastX, i.z - s.lastZ) : 0;
  const teleported = Boolean(i.teleport) || moved > 6;
  const worldChanged = s.world !== "" && s.world !== i.world;
  s.lastX = i.x;
  s.lastZ = i.z;
  s.world = i.world;

  let reason: MazeCameraState["released"] = null;
  if (i.dead) reason = "death";
  else if (teleported) reason = "teleport";
  else if (worldChanged || !i.outdoors) reason = "world";
  else if (i.cutscene) reason = "cutscene";
  else if (i.talking) reason = "talk";

  if (reason) {
    if (reason === "talk" && !teleported && !i.dead) {
      // Dialogue camera takes over; glide down to it.
      if (s.active) s.released = "talk";
      s.active = null;
      return null;
    }
    if (teleported) s.teleportHold = true;
    if (s.active || s.shown) {
      resetMazeCamera(s, reason);
      s.lastX = i.x;
      s.lastZ = i.z;
      return null;
    }
    // A teleport, death, cutscene or world change owns this frame. Next frame the destination may start fresh.
    if (teleported) s.teleportHold = true;
    return null;
  }

  if (s.teleportHold) return null;
  if (!Number.isFinite(i.x) || !Number.isFinite(i.z)) return s.active;
  if (s.active) {
    if (s.active.world === i.world && s.active.contains(i.x, i.z, MAZE_LEAVE_MARGIN)) return s.active;
    s.active = null;
  }
  for (const a of areas) {
    if (a.world === i.world && a.contains(i.x, i.z, MAZE_ENTER_MARGIN)) {
      s.active = a;
      s.shown = a;
      s.released = null;
      break;
    }
  }
  return s.active;
}

export function mazeBlend(s: MazeCameraState): number {
  const t = Math.min(1, Math.max(0, s.progress));
  return t * t * (3 - 2 * t);
}

export function advanceMazeCamera(s: MazeCameraState, dt: number): number {
  s.teleportHold = false;
  const step = Math.max(0, Number.isFinite(dt) ? dt : 0) / MAZE_TRANSITION_S;
  s.progress = s.active ? Math.min(1, s.progress + step) : Math.max(0, s.progress - step);
  if (!s.active && s.progress === 0) s.shown = null;
  return mazeBlend(s);
}

export function mazeBasis(yaw: number) {
  const forward = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const look = { x: forward.x * Math.sin(TILT), y: -Math.cos(TILT), z: forward.z * Math.sin(TILT) };
  const up = { x: forward.x * Math.cos(TILT), y: Math.sin(TILT), z: forward.z * Math.cos(TILT) };
  return { forward, right, look, up };
}

/** Screen-relative movement. steer follows the game's input: +1 is left, -1 is right. */
export function mazeMovement(area: MazeArea, throttle: number, steer: number) {
  const { forward, right } = mazeBasis(area.yaw);
  return { x: forward.x * throttle - right.x * steer, z: forward.z * throttle - right.z * steer };
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Normalized device coordinates reserved for the maze and its small margin.
 * Wide screens: the square maze sits in the middle and fills 90% of the height, between the corner HUD.
 * Narrower tablets use a little less height and leave horizontal room for the hearts, map and touch sticks.
 */
export function mazeSafeArea(viewportHeight = 720, aspect = 16 / 9) {
  const h = viewportHeight > 0 && Number.isFinite(viewportHeight) ? viewportHeight : 720;
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 16 / 9;
  let top: number, bottom: number, side: number;
  if (a >= 1.6) {
    // Landscape phones have shorter screens; keep a touch more room below the timer.
    top = h < 450 ? 0.06 : 0.05;
    bottom = h < 450 ? 0.04 : 0.05;
    side = a >= 1.7 ? 0.94 : 0.9;
  } else if (a >= 1) {
    top = 0.09;
    bottom = 0.07;
    side = 0.84;
  } else {
    top = 0.12;
    bottom = 0.1;
    side = 0.94;
  }
  return { left: -side, right: side, top: 1 - 2 * top, bottom: -1 + 2 * bottom };
}

export type MazeFrame = {
  position: Vec3;
  target: Vec3;
  up: Vec3;
  distance: number;
  /** Farthest corner from the camera, for fog and clipping. */
  farthest: number;
};

export type MazeLens = { fov: number; aspect: number; zoom?: number; viewportHeight?: number };

export function mazeFrame(area: MazeArea, lens: MazeLens, groundMin: number, groundMax = groundMin, hero?: Vec3): MazeFrame {
  const b = mazeBasis(area.yaw);
  const cx = (area.minX + area.maxX) / 2;
  const cz = (area.minZ + area.maxZ) / 2;
  const center = { x: cx, y: (groundMin + groundMax) / 2, z: cz };
  const pad = 1.1;
  const points: Vec3[] = [];
  for (const x of [area.minX - pad, area.maxX + pad])
    for (const z of [area.minZ - pad, area.maxZ + pad])
      for (const y of [groundMin, groundMax + area.top]) points.push({ x, y, z });

  // Include a hero standing just outside the arch during the exit margin, or jumping above the corn.
  if (hero) {
    const outside =
      hero.x < area.minX || hero.x > area.maxX || hero.z < area.minZ || hero.z > area.maxZ ||
      hero.y + 2 > groundMax + area.top || hero.y < groundMin;
    if (outside) {
      points.push({ x: hero.x, y: hero.y, z: hero.z }, { x: hero.x, y: hero.y + 2, z: hero.z });
    }
  }

  const aspect = lens.aspect > 0 && Number.isFinite(lens.aspect) ? lens.aspect : 1;
  const fov = Math.min(170, Math.max(5, Number.isFinite(lens.fov) ? lens.fov : 50));
  const zoom = lens.zoom && lens.zoom > 0 ? lens.zoom : 1;
  const tanY = Math.tan((fov * Math.PI) / 360) / zoom;
  const tanX = tanY * aspect;
  const safe = mazeSafeArea(lens.viewportHeight, aspect);
  const local = points.map((p) => {
    const v = { x: p.x - center.x, y: p.y - center.y, z: p.z - center.z };
    return { x: dot(v, b.right), y: dot(v, b.up), d: dot(v, b.look) };
  });

  const fit = (distance: number) => {
    let xMin = -Infinity, xMax = Infinity, yMin = -Infinity, yMax = Infinity;
    for (const p of local) {
      const depth = distance + p.d;
      if (depth <= 1) return null;
      xMin = Math.max(xMin, p.x - safe.right * depth * tanX);
      xMax = Math.min(xMax, p.x - safe.left * depth * tanX);
      yMin = Math.max(yMin, p.y - safe.top * depth * tanY);
      yMax = Math.min(yMax, p.y - safe.bottom * depth * tanY);
    }
    if (xMin > xMax || yMin > yMax) return null;
    return { x: (xMin + xMax) / 2, y: (yMin + yMax) / 2 };
  };

  let lo = 1, hi = Math.max(10, area.maxX - area.minX, area.maxZ - area.minZ);
  while (!fit(hi) && hi < 1e7) hi *= 2;
  for (let n = 0; n < 32; n++) {
    const mid = (lo + hi) / 2;
    if (fit(mid)) hi = mid;
    else lo = mid;
  }
  // A hair of extra distance keeps boundary corners safely inside despite rounding.
  const distance = hi + 0.05;
  const shift = fit(distance) ?? { x: 0, y: 0 };
  const target = {
    x: center.x + b.right.x * shift.x + b.up.x * shift.y,
    y: center.y + b.right.y * shift.x + b.up.y * shift.y,
    z: center.z + b.right.z * shift.x + b.up.z * shift.y,
  };
  const position = {
    x: target.x - b.look.x * distance,
    y: target.y - b.look.y * distance,
    z: target.z - b.look.z * distance,
  };
  let farthest = 0;
  for (const p of points) farthest = Math.max(farthest, Math.hypot(p.x - position.x, p.y - position.y, p.z - position.z));
  return { position, target, up: b.up, distance, farthest };
}

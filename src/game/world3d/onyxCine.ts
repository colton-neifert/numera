import * as THREE from "three";

/**
 * Run 216: Onyx's first-Field-entry cutscene helpers (pure data, safe for unit tests).
 * New played-once quest flag, so old saves that already visited the Field still see it once.
 * Far Tower look is not changed — Onyx only lands on the existing crown perch.
 */
export const ONYX_QUEST = "onyxFieldSwoop";

/** Same West-woods landmark as fieldLife.FAR_TOWER. Duplicated here so tests stay off the scene file. */
export const ONYX_TOWER = { x: -188, z: -12 };

/** Local Y of the existing crown perch (see farTowerGeo), above the tower group's ground. */
export const ONYX_PERCH_LOCAL_Y = 47.05;

export const ONYX_TIMING = {
  swoop: 5.5,
  roar: 8.0,
  fire: 12.0,
  land: 16.2,
  end: 18.0,
  canSkipAfter: 0.4,
} as const;

export type OnyxPhase = "swoop" | "roar" | "fire" | "land" | "done";

export function onyxPhaseAt(t: number): OnyxPhase {
  if (t < ONYX_TIMING.swoop) return "swoop";
  if (t < ONYX_TIMING.roar) return "roar";
  if (t < ONYX_TIMING.fire) return "fire";
  if (t < ONYX_TIMING.land) return "land";
  return "done";
}

export function canSkipOnyx(t: number): boolean {
  return t > ONYX_TIMING.canSkipAfter;
}

/** Smooth 0..1 as the cutscene time crosses [a, b]. */
export function onyxU(t: number, a: number, b: number): number {
  if (b <= a) return t >= b ? 1 : 0;
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** The swoop only plays on the open Field, not in Waystone / Deepwood / Market. */
export function onyxRealmOk(realm: string | null | undefined) {
  return !realm || realm === "surface";
}

/** Nudge a world point so a sprite of worldW × worldH stays inside the camera's safe area (any aspect, including iPad 4:3). */
export function clampWorldToView(
  preferred: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  worldW: number,
  worldH: number,
  out = new THREE.Vector3(),
  pad = 0.07,
): THREE.Vector3 {
  const world = preferred === out ? preferred.clone() : preferred;
  const view = world.clone().applyMatrix4(camera.matrixWorldInverse);
  const dist = Math.abs(view.z) || 0.001;
  out.copy(world);
  out.project(camera);
  const halfH = Math.tan((camera.fov * Math.PI) / 360) * dist;
  const halfW = halfH * camera.aspect;
  const nx = (worldW * 0.5) / halfW;
  const ny = (worldH * 0.5) / halfH;
  const maxX = Math.max(0, 1 - pad - nx);
  const maxY = Math.max(0, 1 - pad - ny);
  out.x = Math.min(maxX, Math.max(-maxX, out.x));
  out.y = Math.min(maxY, Math.max(-maxY, out.y));
  out.unproject(camera);
  return out;
}

/**
 * NUM-119: right-stick camera invert settings (device-local, localStorage numera.cameraInvert).
 * Both default OFF = standard third-person controls: stick right looks right, stick up looks up.
 * Read every frame by Player 1's follow camera / bow aim and Player 2's pad, so a change applies live.
 */
export type CameraInvert = { invertRightStickX: boolean; invertRightStickY: boolean };

export const CAMERA_INVERT_KEY = "numera.cameraInvert";
export const CAMERA_INVERT_DEFAULTS: CameraInvert = { invertRightStickX: false, invertRightStickY: false };

let state: CameraInvert | null = null;
const listeners = new Set<() => void>();

export function parseCameraInvert(raw: string | null | undefined): CameraInvert {
  if (!raw) return { ...CAMERA_INVERT_DEFAULTS };
  try {
    const o = JSON.parse(raw) as Partial<Record<keyof CameraInvert, unknown>> | null;
    return {
      invertRightStickX: o?.invertRightStickX === true,
      invertRightStickY: o?.invertRightStickY === true,
    };
  } catch {
    return { ...CAMERA_INVERT_DEFAULTS };
  }
}

function load(): CameraInvert {
  if (state) return state;
  let raw: string | null = null;
  try {
    raw = typeof localStorage !== "undefined" ? localStorage.getItem(CAMERA_INVERT_KEY) : null;
  } catch {
    raw = null;
  }
  state = parseCameraInvert(raw);
  return state;
}

export function cameraInvert(): CameraInvert {
  return load();
}

export function invertRightStickX(): boolean {
  return load().invertRightStickX;
}

export function invertRightStickY(): boolean {
  return load().invertRightStickY;
}

export function setCameraInvert(patch: Partial<CameraInvert>) {
  state = { ...load(), ...patch };
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CAMERA_INVERT_KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: keep it for this session */
  }
  for (const l of listeners) l();
}

export function subscribeCameraInvert(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Tests: forget the cached value so the next read reloads storage. */
export function resetCameraInvertCache() {
  state = null;
}

/**
 * Player 1 look, vertical. lookDrag.y mixes touch (+ = finger DOWN = look down) and the pad right stick
 * (+padY = stick UP). The follow camera and bow aim both treat +y as look DOWN, so by default (invertY off)
 * the pad share is flipped and stick up looks up; invertY on keeps the old flight-style feel.
 */
export function padAwareLookY(dragY: number, padY: number, invertY: boolean): number {
  const y = invertY ? dragY : dragY - 2 * padY;
  return Number.isFinite(y) ? y : 0;
}

/**
 * Player 1 look, horizontal (+x turns the view left). Stick right gives -padX, which already turns right, so by
 * default (invertX off) nothing changes; invertX on flips only the pad share. Touch drags are never flipped.
 */
export function padAwareLookX(dragX: number, padX: number, invertX: boolean): number {
  const x = invertX ? dragX - 2 * padX : dragX;
  return Number.isFinite(x) ? x : 0;
}

/** Player 2 pad look: raw stick axes (right +, up -). Returns the input stepCam2 should use. */
export function p2PadLook(lookX: number, lookY: number, inv: CameraInvert): { lookX: number; lookY: number } {
  return { lookX: inv.invertRightStickX ? -lookX : lookX, lookY: inv.invertRightStickY ? -lookY : lookY };
}

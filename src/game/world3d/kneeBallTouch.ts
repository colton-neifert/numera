/** NUM-186: multitouch aim gesture. The left movement stick keeps its own pointer. */
import { heroHasBall, kneeLive, onKneeInputReset } from "./kneeBallLive";
import { kneeButton, kneeCancel, kneeDevices } from "./kneeBallControls";
import { live } from "./live";

export const kneeGesture = {
  id: -1,
  side: false,
  started: false,
  x: 0,
  y: 0,
  aiming: false,
  cancelled: false,
};

function unavailable() {
  const m = kneeLive.match;
  return !kneeLive.playing || !m || m.phase !== "play" || !m.heroIn || live.paused || live.talking;
}

export function touchAimStart(id: number, x: number, y: number, side = false) {
  if (unavailable()) return false;
  const g = kneeGesture;
  if (g.id !== -1 && kneeDevices.touch) return false;
  const has = heroHasBall();
  if (side && (!has || kneeDevices.touch || kneeDevices.key || kneeDevices.mouse)) return false;
  g.id = id;
  g.side = side;
  g.x = x;
  g.y = y;
  g.aiming = has;
  g.cancelled = false;
  g.started = !side;
  kneeDevices.device = "touch";
  if (!side) kneeButton("touch", true);
  return true;
}

export function touchAimDrag(dx: number, dy: number) {
  if (!kneeLive.playing || unavailable() || !heroHasBall()) return false;
  const g = kneeGesture;
  if (g.id !== -1 && g.cancelled) return false;
  const ownAim = g.id !== -1 && g.started && g.aiming && kneeDevices.touch;
  if (!kneeLive.aim && !ownAim) return false;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  kneeDevices.mouseX += dx * 0.0075;
  kneeDevices.mouseY -= dy * 0.006;
  return true;
}

export function touchAimMove(id: number, x: number, y: number) {
  const g = kneeGesture;
  if (g.id !== id || !kneeLive.playing) return;
  const dx = x - g.x,
    dy = y - g.y;
  if (!g.started) {
    // A tap on the open right side never throws or tackles.
    if (g.cancelled || Math.hypot(dx, dy) < 8) return;
    if (
      unavailable() ||
      !heroHasBall() ||
      kneeDevices.touch ||
      kneeDevices.key ||
      kneeDevices.mouse
    ) {
      g.cancelled = true;
      return;
    }
    g.started = true;
    kneeButton("touch", true);
  }
  g.x = x;
  g.y = y;
  if (g.aiming && !g.cancelled && kneeDevices.touch) touchAimDrag(dx, dy);
}

/** Cancel button: keep following the held finger, but its release must not throw. */
export function touchAimCancel() {
  if (!kneeLive.playing) return;
  if (kneeLive.aim || kneeDevices.touch || kneeGesture.id !== -1) kneeCancel();
  kneeGesture.cancelled = true;
  kneeDevices.mouseX = kneeDevices.mouseY = 0;
}

/** System interruption or hidden controls: discard the hold entirely. */
export function touchAimAbort(id?: number) {
  const g = kneeGesture;
  if (id !== undefined && g.id !== id) return;
  const had = g.id !== -1;
  const started = g.started;
  const aiming = g.aiming;
  resetKneeTouch();
  if (!kneeLive.playing || !had) return;
  if (started && kneeDevices.touch) {
    if (aiming) {
      kneeCancel();
      kneeDevices.pressed = false;
      kneeDevices.mouseX = kneeDevices.mouseY = 0;
    }
    kneeDevices.touch = false;
  }
}

export function touchAimEnd(id: number, x?: number, y?: number) {
  const g = kneeGesture;
  if (g.id !== id) return;
  if (!kneeLive.playing) {
    resetKneeTouch();
    return;
  }
  if (!g.cancelled && x !== undefined && y !== undefined && (x !== g.x || y !== g.y))
    touchAimMove(id, x, y);
  const started = g.started;
  const cancelled = g.cancelled;
  resetKneeTouch();
  if (!started || !kneeDevices.touch) return;
  if (unavailable()) {
    kneeCancel();
    kneeDevices.touch = false;
    kneeDevices.pressed = false;
    return;
  }
  if (cancelled) {
    kneeDevices.touch = false;
    if (!kneeDevices.key && !kneeDevices.mouse) kneeDevices.released = true;
    return;
  }
  kneeButton("touch", false);
}

/** Forget the local gesture only. */
export function resetKneeTouch() {
  kneeGesture.id = -1;
  kneeGesture.started = false;
  kneeGesture.aiming = false;
  kneeGesture.cancelled = false;
}
onKneeInputReset(resetKneeTouch);

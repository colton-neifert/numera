/** NUM-186: browser input for knee ball. Reuses the game's movement, touch and gamepad input. */
import {
  lookDrag, moveAxes, padLookX, padLookY, touchState, isPad, trackKneePress,
} from "../input";
import { invertRightStickX, invertRightStickY } from "../cameraSettings";
import { currentPadMode, isGamepadActive, readPadSample } from "../padState";
import { PAD, padLookFromStick } from "../padMap";
import { live } from "./live";
import { kneeLive, onKneeInputReset } from "./kneeBallLive";
import { endKneePractice, kneePractice } from "./kneePractice";
import { makeKneeControls, stepKneeControls, type KneeControlInput } from "./kneeBallInput";

export type KneeDevice = "touch" | "gamepad" | "keyboard";

export const kneeDevices = {
  device: "keyboard" as KneeDevice,
  view: 0,
  viewSet: false,
  touch: false,
  key: false,
  mouse: false,
  padPrev: false,
  padBlocked: false,
  cancelPrev: false,
  boostPrev: false,
  callPrev: false,
  pressed: false,
  released: false,
  cancel: false,
  mouseX: 0,
  mouseY: 0,
  active: false,
};

/** Dedicated touch aim stick: +x right, +y toward the top of the screen. */
export const kneeTouchAim = { x: 0, y: 0 };

const controls = makeKneeControls();
const frame: KneeControlInput = {
  steer: 0, throttle: 0, view: 0, actionHeld: false,
  pressed: false, released: false, cancel: false,
  aimX: 0, aimY: 0, dragX: 0, dragY: 0,
};

function combined() {
  return kneeDevices.touch || kneeDevices.key || kneeDevices.mouse;
}

export function kneeButton(source: "touch" | "key" | "mouse", down: boolean) {
  if (!kneeLive.playing) return;
  const before = combined();
  kneeDevices[source] = down;
  const after = combined();
  if (!before && after) kneeDevices.pressed = true;
  if (before && !after) kneeDevices.released = true;
}

export function kneeCancel() {
  if (!kneeLive.playing) return;
  kneeDevices.cancel = true;
}

export function kneeDrag(dx: number, dy: number) {
  if (!kneeLive.playing || !kneeLive.aim) return;
  kneeDevices.mouseX += dx;
  kneeDevices.mouseY += dy;
}

export function kneeQuit() {
  if (kneeLive.playing) kneeLive.quitRequest = true;
}

export function kneeBoost() {
  if (kneeLive.playing) kneeLive.boostRequest = true;
}

export function kneeCallPass() {
  if (kneeLive.playing) kneeLive.callRequest = true;
}

function clearLocal() {
  kneeDevices.touch = kneeDevices.key = kneeDevices.mouse = false;
  kneeDevices.pressed = kneeDevices.released = kneeDevices.cancel = false;
  kneeDevices.mouseX = kneeDevices.mouseY = 0;
  kneeTouchAim.x = kneeTouchAim.y = 0;
}

export function clearKneeDrag() {
  lookDrag.x = lookDrag.y = 0;
  padLookX.v = padLookY.v = 0;
}

/** Look values turned into screen directions: +x right, +y up / farther. Returns and leaves lookDrag as is. */
function dragRight() {
  return -(lookDrag.x - padLookX.v);
}
function dragUp() {
  return -(lookDrag.y - padLookY.v);
}

let prevPadButtons: boolean[] = [];

function blocked() {
  return Boolean(live.paused || live.talking);
}

export function updateKneeInput(dt: number) {
  const d = kneeDevices;
  if (!kneeLive.playing) {
    return;
  }
  const pad = readPadSample();
  if (!pad.connected || !pad.buttons[PAD.X]) kneeDevices.padBlocked = false;
  const padHeld = !kneeDevices.padBlocked && Boolean(pad.connected && pad.buttons[PAD.X]);
  const padCancel = Boolean(pad.connected && pad.buttons[PAD.B]);
  const padBoost = Boolean(pad.connected && (pad.buttons[PAD.Y] || pad.buttons[PAD.RB]));
  const padCall = Boolean(pad.connected && pad.buttons[PAD.A]);

  if (!d.active) {
    d.active = true;
    d.padPrev = padHeld;
    d.cancelPrev = padCancel;
    d.boostPrev = padBoost;
    d.callPrev = padCall;
    d.device = isGamepadActive() ? "gamepad" : isPad() ? "touch" : "keyboard";
    prevPadButtons = pad.buttons.slice();
  }

  // Any deliberate controller input switches the HUD, including left-stick movement.
  if (pad.connected) {
    const newButton = pad.buttons.some((down, i) => down && !prevPadButtons[i]);
    const stick = Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.3 ||
      Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) > 0.3;
    if (newButton || stick) d.device = "gamepad";
  }
  prevPadButtons = pad.buttons.slice();

  const axes = blocked() ? null : moveAxes();
  if (!axes || currentPadMode() === "menu") {
    // Pausing drops an aim instead of throwing it.
    controls.active = true;
    controls.match = kneeLive.match;
    controls.mode = "spent";
    controls.prevHeld = combined() || padHeld;
    kneeLive.aim = null;
    controls.preview = false;
    controls.aimDismissed = true;
    kneeLive.move.dx = kneeLive.move.dz = 0;
    clearLocal();
    clearKneeDrag();
    d.padPrev = padHeld;
    d.cancelPrev = padCancel;
    d.boostPrev = padBoost;
    d.callPrev = padCall;
    return;
  }

  if (padBoost && !d.boostPrev) {
    d.device = "gamepad";
    kneeBoost();
  }
  d.boostPrev = padBoost;
  if (padCall && !d.callPrev) {
    d.device = "gamepad";
    kneeCallPass();
  }
  d.callPrev = padCall;

  if (padHeld && !d.padPrev) {
    if (!combined()) d.pressed = true;
    d.device = "gamepad";
  }
  if (!padHeld && d.padPrev && !combined()) d.released = true;
  d.padPrev = padHeld;
  if (padCancel && !d.cancelPrev) {
    // First press cancels an aim; otherwise B leaves the match.
    if ((kneeLive.aim && !kneeLive.aim.preview) || controls.mode === "aim") d.cancel = true;
    else {
      d.cancelPrev = padCancel;
      kneeQuit();
      return;
    }
  }
  d.cancelPrev = padCancel;

  const look = padLookFromStick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
  let aimX = -look.lookX * (invertRightStickX() ? -1 : 1);
  let aimY = look.lookY * (invertRightStickY() ? -1 : 1);
  if (Math.abs(aimX) > 0.3 || Math.abs(aimY) > 0.3) d.device = "gamepad";
  if (kneeKeys.has("KeyQ") || touchState.lookLeft) aimX -= 1;
  if (kneeKeys.has("KeyT") || touchState.lookRight) aimX += 1;
  // Keyboard aim: Q/T move left/right, Z/C move away from/toward the camera.
  if (kneeKeys.has("KeyZ")) aimY += 1;
  if (kneeKeys.has("KeyC")) aimY -= 1;
  aimX += kneeTouchAim.x;
  aimY += kneeTouchAim.y;

  frame.steer = axes.steer;
  frame.throttle = axes.throttle;
  frame.view = d.viewSet ? d.view : live.yaw;
  frame.actionHeld = combined() || padHeld;
  frame.pressed = d.pressed;
  frame.released = d.released;
  frame.cancel = d.cancel;
  frame.aimX = Math.max(-1, Math.min(1, aimX));
  frame.aimY = Math.max(-1, Math.min(1, aimY));
  frame.dragX = dragRight() + d.mouseX;
  frame.dragY = dragUp() + d.mouseY;

  const wasAiming = kneeLive.aim !== null;
  stepKneeControls(controls, frame, dt);

  // While aiming, the camera must hold still. When the aim began this frame, discard that drag too only if aiming.
  if (wasAiming || kneeLive.aim !== null) clearKneeDrag();

  d.pressed = d.released = d.cancel = false;
  d.mouseX = d.mouseY = 0;
}

function isUi(t: EventTarget | null) {
  return t instanceof Element && Boolean(t.closest("button, a, input, textarea, select, [data-knee-hud], [role='dialog']"));
}

function typing(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const GAME_KEYS = new Set([
  "Space", "KeyQ", "KeyE", "KeyC", "KeyF", "KeyT", "KeyB", "KeyV", "KeyR", "KeyZ", "Digit1", "Digit2",
  "KeyO", "KeyJ", "KeyL", "KeyG", "KeyH", "KeyK", "KeyX", "KeyN", "KeyM", "Tab", "ShiftLeft", "ShiftRight",
  "ControlLeft", "ControlRight",
]);

/** Capture-phase listeners keep ordinary weapon, jump and talk actions from firing during a match. */
export function installKneeInput(): () => void {
  const d = kneeDevices;
  d.device = isGamepadActive() ? "gamepad" : isPad() ? "touch" : "keyboard";

  const keyDown = (e: KeyboardEvent) => {
    trackKneePress(e);
    if (!kneeLive.playing || typing(e.target)) return;
    d.device = "keyboard";
    if (blocked() || MOVE_KEYS.has(e.code)) return;
    if (e.metaKey || e.altKey) return;
    if (e.code === "Escape") {
      if (kneeLive.aim) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) kneeCancel();
      }
      return; // not aiming: Escape still pauses
    }
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // NUM-230: K stands the hero up from practice (the match input swallows other keys).
    if (e.code === "KeyK" && kneePractice.active) {
      if (!e.repeat) endKneePractice("stand");
      return;
    }
    if (e.code === "KeyV") {
      if (!e.repeat && !d.key) kneeButton("key", true);
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyF") {
      if (!e.repeat) kneeBoost();
    } else if (e.code === "KeyE" || e.code === "Space") {
      if (!e.repeat) kneeCallPass();
    } else if (e.code === "KeyR") {
      if (!e.repeat) {
        if ((kneeLive.aim && !kneeLive.aim.preview) || controls.mode === "aim") kneeCancel();
        else kneeQuit();
      }
    }
    if (e.code === "KeyQ" || e.code === "KeyT" || e.code === "KeyZ" || e.code === "KeyC") kneeKeys.add(e.code);
  };
  const keyUp = (e: KeyboardEvent) => {
    trackKneePress(e);
    kneeKeys.delete(e.code);
    if (e.code === "KeyV" && d.key) kneeButton("key", false);
  };

  let mouseDown = false;
  let lastX = 0, lastY = 0;
  const offReset = onKneeDeviceReset(() => { mouseDown = false; });
  const pointerDown = (e: PointerEvent) => {
    if (!kneeLive.playing) return;
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      d.device = "touch";
      return;
    }
    d.device = "keyboard";
    if (blocked() || isUi(e.target)) return;
    if (!(e.target instanceof HTMLCanvasElement)) return;
    if (e.button === 0) {
      mouseDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
      kneeButton("mouse", true);
    } else if (e.button === 2 && kneeLive.aim) {
      kneeCancel();
    }
  };
  const pointerMove = (e: PointerEvent) => {
    if (!kneeLive.playing || e.pointerType !== "mouse") return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0) d.device = "keyboard";
    if (blocked() || !kneeLive.aim || kneeLive.aim.preview) return;
    // Moving the mouse while holding V adjusts the aim; dragging with the left button does too.
    const locked = Boolean(document.pointerLockElement);
    kneeDrag((locked ? e.movementX : dx) * 0.005, -(locked ? e.movementY : dy) * 0.005);
  };
  const pointerUp = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (e.button === 0 && mouseDown) {
      mouseDown = false;
      kneeButton("mouse", false);
    }
  };
  const wheel = (e: WheelEvent) => {
    if (!kneeLive.playing || blocked() || !kneeLive.aim) return;
    e.preventDefault();
    kneeDrag(0, -Math.sign(e.deltaY) * 0.18);
  };
  const context = (e: Event) => {
    if (kneeLive.playing && e.target instanceof HTMLCanvasElement) e.preventDefault();
  };
  const interrupt = (e: Event) => {
    if (!kneeLive.playing) return;
    // A cancelled touch on one control is handled by that control.
    if (e.type === "pointercancel" && (e as PointerEvent).pointerType !== "mouse") return;
    if (kneeLive.aim) kneeCancel();
    // Drop the hold without throwing.
    d.touch = d.key = d.mouse = false;
    mouseDown = false;
    d.pressed = d.released = false;
    kneeTouchAim.x = kneeTouchAim.y = 0;
    kneeKeys.clear();
  };
  window.addEventListener("keydown", keyDown, true);
  window.addEventListener("keyup", keyUp, true);
  window.addEventListener("pointerdown", pointerDown, true);
  window.addEventListener("pointermove", pointerMove, true);
  window.addEventListener("pointerup", pointerUp, true);
  window.addEventListener("pointercancel", interrupt, false);
  window.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("contextmenu", context, true);
  window.addEventListener("blur", interrupt);
  return () => {
    window.removeEventListener("keydown", keyDown, true);
    window.removeEventListener("keyup", keyUp, true);
    window.removeEventListener("pointerdown", pointerDown, true);
    window.removeEventListener("pointermove", pointerMove, true);
    window.removeEventListener("pointerup", pointerUp, true);
    window.removeEventListener("pointercancel", interrupt, false);
    window.removeEventListener("wheel", wheel);
    window.removeEventListener("contextmenu", context, true);
    window.removeEventListener("blur", interrupt);
    offReset();
    clearLocal();
    kneeKeys.clear();
    controls.active = false;
    controls.mode = "idle";
    d.active = false;
  };
}

export const kneeKeys = new Set<string>();

const deviceResets = new Set<() => void>();
export function onKneeDeviceReset(fn: () => void) {
  deviceResets.add(fn);
  return () => { deviceResets.delete(fn); };
}

onKneeInputReset(() => {
  const d = kneeDevices;
  clearLocal();
  kneeKeys.clear();
  d.active = false;
  d.viewSet = false;
  d.padPrev = false;
  const pad = readPadSample();
  d.padBlocked = Boolean(pad.connected && pad.buttons[PAD.X]);
  d.cancelPrev = Boolean(pad.connected && pad.buttons[PAD.B]);
  Object.assign(controls, makeKneeControls());
  for (const fn of deviceResets) fn();
});

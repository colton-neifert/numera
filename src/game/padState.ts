/**
 * Live gamepad poll. padMap.ts is the pure mapping; this reads navigator.getGamepads
 * and remembers whether a controller is in use so prompts can switch to Xbox glyphs.
 */
import { live } from "./world3d/live";
import { kneeLive, onKneeInputReset } from "./world3d/kneeBallLive";
import { setQuickSelectQuiet } from "./music";
import { playSlot } from "./sfxSlots";
import {
  emptySample,
  freshHolds,
  mapPadFrame,
  pickPrimaryPad,
  sampleFromBrowserPad,
  type PadMode,
  type PadSample,
  type PadTick,
} from "./padMap";
import { PAD } from "./padMap";
import { freshRun, freshUp, isMiddleOfScreen, noteTap, trackUpTap } from "./padEscape";
import { closeQuick, openQuick, quickSel, scrollQuick } from "./quickSelect";
import { closeWorldMap, moveCursor, toggleWorldMap, travelToHovered, worldMap } from "./worldMap";
import { useGame } from "./store";
import { bombBall } from "./bombBall";

const ACTIVE_MS = 15000;

let prev: PadSample = emptySample();
let holds = freshHolds();
let mapMoveAt = 0;
let connected = false;
let activeUntil = 0;
let selectedC = 0;
let wheelOpen = false;
let wheelHover = 0;
let lastTickAt = -1;
let lastTick: PadTick = {
  actions: [],
  move: { steer: 0, throttle: 0 },
  look: { lookX: 0, lookY: 0 },
  used: false,
};
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function subscribePad(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isGamepadConnected(): boolean {
  return connected;
}

// Run 455 XBOX_ESCAPE: after an escape, pad input is ignored for control-mode purposes until a NEW pad press / stick
// push (the release of the 5th tap, or a resting stick, must not flip straight back to Xbox mode).
let touchForced = false;
let escapeUp = freshUp();
const escapeUpRun = freshRun();
const escapeScreenRun = freshRun();

export function isGamepadActive(): boolean {
  if (touchForced) return false;
  if (!connected) return false;
  if (typeof performance === "undefined") return true;
  return performance.now() <= activeUntil;
}

export function selectedCIndex(): number {
  return selectedC;
}

export function setSelectedC(i: number) {
  if (selectedC === i) return;
  selectedC = i;
  notify();
}

export function isWheelOpen(): boolean {
  return wheelOpen;
}

export function setWheelOpen(open: boolean) {
  if (open && kneeLive.playing) return;
  if (wheelOpen === open) return;
  wheelOpen = open;
  setQuickSelectQuiet(open); // Run 430 QUICK_SELECT: music stops while the wheel is open
  playSlot(open ? "quickOpen" : "quickClose");
  notify();
}

export function getWheelHover(): number {
  return wheelHover;
}

export function setWheelHover(i: number) {
  if (wheelHover === i) return;
  if (wheelOpen) playSlot("quickTick");
  wheelHover = i;
  notify();
}

export function peekPadTick(): PadTick {
  return lastTick;
}

export function currentPadMode(): PadMode {
  if (wheelOpen) return "menu";
  if (live.talking || live.paused || live.doorMath || live.bazaar || live.nameHorse) return "menu";
  if (typeof document !== "undefined") {
    if (
      document.querySelector(
        "[data-pad-ui], .pack-panel, .quiz-tray, .dialog-box, [data-testid='pad-menu'], .ware-strip, .ware-list, [data-testid='c-picker']",
      )
    ) {
      return "menu";
    }
  }
  return "field";
}

export function readPadSample(): PadSample {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return emptySample();
  return sampleFromBrowserPad(pickPrimaryPad(navigator.getGamepads()));
}

let kneePadBlocked = new Set<number>();
onKneeInputReset(() => {
  const sample = readPadSample();
  for (let i = 0; i < sample.buttons.length; i++) {
    if (sample.buttons[i] && i !== PAD.MENU) kneePadBlocked.add(i);
    else kneePadBlocked.delete(i);
  }
  prev = { connected: sample.connected, buttons: sample.buttons.map(() => false), axes: sample.axes.slice() };
  holds = freshHolds();
  lastTickAt = -1;
  lastTick = { ...lastTick, actions: [], move: { steer: 0, throttle: 0 }, look: { lookX: 0, lookY: 0 }, used: false };
  escapeUpRun.times = [];
  if (wheelOpen) setWheelOpen(false);
  if (quickSel.open) closeQuick(false);
  if (kneeLive.playing && worldMap.open) closeWorldMap();
});

export function tickPad(mode: PadMode = currentPadMode(), now = typeof performance !== "undefined" ? performance.now() : 0): PadTick {
  if (lastTick && now === lastTickAt) return lastTick;
  let curr = readPadSample();
  if (kneeLive.playing || kneePadBlocked.size) {
    const menu = kneeLive.playing && mode === "menu" && live.paused;
    const buttons = curr.buttons.map((down, i) => {
      if (!down || !curr.connected) {
        kneePadBlocked.delete(i);
        return false;
      }
      if (i === PAD.MENU) return true;
      if (menu) return !kneePadBlocked.has(i);
      if (kneeLive.playing) {
        kneePadBlocked.add(i);
        return false;
      }
      return !kneePadBlocked.has(i);
    });
    curr = { ...curr, buttons };
    if (!curr.connected) kneePadBlocked.clear();
  }
  const was = connected;
  connected = curr.connected;
  const prevButtons = prev.buttons;
  const prevAxes = prev.axes;
  const tick = mapPadFrame(prev, curr, mode, now, holds, wheelOpen, quickSel.open, worldMap.open, bombBall.phase === "held");
  for (const a of tick.actions) {
    if (a.type === "map") toggleWorldMap();
    else if (a.type === "mapMove") moveCursor(a.x, a.y, Math.min(0.25, Math.max(0.001, (now - mapMoveAt) / 1000)));
    else if (a.type === "mapGo") travelToHovered(useGame.getState().quests);
  }
  mapMoveAt = now;
  if (worldMap.open && ((was && !curr.connected) || touchForced)) closeWorldMap(); // keyboard-opened map stays open with no pad
  for (const a of tick.actions) {
    // NUM-54 D-pad quick-select
    if (a.type === "quick") {
      if (a.open && a.cat) openQuick(a.cat);
      else closeQuick(Boolean(a.pick));
    } else if (a.type === "quickScroll") scrollQuick(a.dir);
  }
  if (quickSel.open && (!curr.connected || touchForced)) closeQuick(false);
  prev = { connected: curr.connected, buttons: curr.buttons.slice(), axes: curr.axes.slice() };
  lastTickAt = now;
  lastTick = tick;
  if (tick.used) activeUntil = now + ACTIVE_MS;
  // Run 455 XBOX_ESCAPE: 5 short D-pad UP taps in the field within ~2 s leave Xbox mode.
  const upNow = Boolean(curr.buttons[PAD.UP]);
  const upWas = Boolean(prevButtons[PAD.UP]) && was;
  const upTap = trackUpTap(escapeUp, upWas, upNow && curr.connected, now);
  if (touchForced) {
    const newPress = curr.buttons.some((b, i) => b && !prevButtons[i]);
    const stick = Math.hypot(curr.axes[0] ?? 0, curr.axes[1] ?? 0) > 0.5 || Math.hypot(curr.axes[2] ?? 0, curr.axes[3] ?? 0) > 0.5;
    const stickWas = Math.hypot(prevAxes[0] ?? 0, prevAxes[1] ?? 0) > 0.5 || Math.hypot(prevAxes[2] ?? 0, prevAxes[3] ?? 0) > 0.5;
    if (curr.connected && was && (newPress || (stick && !stickWas))) touchForced = false;
  } else if (upTap && mode === "field" && connected && isGamepadActive()) {
    if (noteTap(escapeUpRun, now)) leaveXboxMode();
  }
  if (!curr.connected) {
    activeUntil = 0;
    touchForced = false;
    holds = freshHolds();
    if (wheelOpen) {
      wheelOpen = false;
    }
  }
  for (const a of tick.actions) {
    if (a.type === "wheel") wheelOpen = a.open;
  }
  if (was !== connected || tick.actions.length) notify();
  return tick;
}

export function markPadUsed() {
  if (touchForced) return;
  if (typeof performance !== "undefined") activeUntil = performance.now() + ACTIVE_MS;
}

function showTouchToast() {
  if (typeof document === "undefined") return;
  document.querySelectorAll("[data-testid='touch-controls-toast']").forEach((e) => e.remove());
  const el = document.createElement("div");
  el.setAttribute("data-testid", "touch-controls-toast");
  el.setAttribute("role", "status");
  el.textContent = "Touch controls on";
  el.style.cssText =
    "position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:95;pointer-events:none;padding:6px 14px;border-radius:999px;background:rgba(18,14,10,0.82);border:1.5px solid rgba(201,162,39,0.75);color:#f6f1e6;font:600 15px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,0.4);transition:opacity .4s;opacity:1";
  document.body.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = "0";
  }, 1500);
  window.setTimeout(() => el.remove(), 2000);
}

/** Run 455 XBOX_ESCAPE: back to touch / keyboard controls (until the controller is used again). */
export function leaveXboxMode() {
  touchForced = true;
  activeUntil = 0;
  escapeUpRun.times = [];
  escapeScreenRun.times = [];
  if (wheelOpen) {
    wheelOpen = false;
    setQuickSelectQuiet(false);
  }
  if (quickSel.open) closeQuick(false);
  showTouchToast();
  notify();
}

export function isTouchForced(): boolean {
  return touchForced;
}

if (typeof window !== "undefined") {
  // Middle-of-screen taps / clicks: 5 quick ones while in Xbox mode switch back. Passive listener, never blocks play.
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!isGamepadActive()) return;
      if (!isMiddleOfScreen(e.clientX, e.clientY, window.innerWidth, window.innerHeight)) return;
      const now = performance.now();
      if (noteTap(escapeScreenRun, now)) leaveXboxMode();
    },
    { capture: true, passive: true },
  );
}


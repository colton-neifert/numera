/**
 * Live gamepad poll. padMap.ts is the pure mapping; this reads navigator.getGamepads
 * and remembers whether a controller is in use so prompts can switch to Xbox glyphs.
 */
import { live } from "./world3d/live";
import { setQuickSelectQuiet } from "./music";
import { playSlot } from "./sfxSlots";
import {
  emptySample,
  freshHolds,
  mapPadFrame,
  type PadMode,
  type PadSample,
  type PadTick,
} from "./padMap";

const ACTIVE_MS = 15000;

let prev: PadSample = emptySample();
let holds = freshHolds();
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

export function isGamepadActive(): boolean {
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
  const pads = navigator.getGamepads();
  const gp = Array.from(pads ?? []).find((p) => p && p.connected && p.mapping === "standard");
  if (!gp) return emptySample();
  return {
    connected: true,
    buttons: Array.from(gp.buttons, (b) => Boolean(b?.pressed)),
    axes: [gp.axes[0] ?? 0, gp.axes[1] ?? 0, gp.axes[2] ?? 0, gp.axes[3] ?? 0],
  };
}

export function tickPad(mode: PadMode = currentPadMode(), now = typeof performance !== "undefined" ? performance.now() : 0): PadTick {
  if (lastTick && now === lastTickAt) return lastTick;
  const curr = readPadSample();
  const was = connected;
  connected = curr.connected;
  const tick = mapPadFrame(prev, curr, mode, now, holds, wheelOpen);
  prev = { connected: curr.connected, buttons: curr.buttons.slice(), axes: curr.axes.slice() };
  lastTickAt = now;
  lastTick = tick;
  if (tick.used) activeUntil = now + ACTIVE_MS;
  if (!curr.connected) {
    activeUntil = 0;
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
  if (typeof performance !== "undefined") activeUntil = performance.now() + ACTIVE_MS;
}

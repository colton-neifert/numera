/**
 * NUM-230: keyboard and gamepad presses for the small knee ball field buttons ("Get on your knees" / "Stand up",
 * and later "Start game"). Touch and mouse click the buttons directly.
 * Keyboard: K. Gamepad: D-pad down (its usual "sit" tap is skipped while a field button shows).
 */
import { readPadSample } from "../padState";
import { PAD } from "../padMap";
import { live } from "./live";

export const KNEE_FIELD_KEY = "KeyK";

type Handler = { id: string; show: () => boolean; press: () => void };
const handlers: Handler[] = [];
let installed = false;
let padPrev = false;

/** True while a field button is showing, so the D-pad down tap should not also sit the hero. */
export function kneeFieldButtonShowing() {
  return handlers.some((h) => h.show());
}

function pressTop() {
  if (live.paused || live.talking || live.menuOpen) return false;
  // Later registered buttons win when two show (Start game over practice).
  for (let i = handlers.length - 1; i >= 0; i--) {
    const h = handlers[i]!;
    if (h.show()) {
      h.press();
      return true;
    }
  }
  return false;
}

function typing(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code !== KNEE_FIELD_KEY || e.repeat || e.metaKey || e.altKey || e.ctrlKey || typing(e.target)) return;
      if (!kneeFieldButtonShowing()) return;
      if (pressTop()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
}

export function registerKneeFieldButton(h: Handler) {
  install();
  handlers.push(h);
  return () => {
    const i = handlers.indexOf(h);
    if (i >= 0) handlers.splice(i, 1);
  };
}

/** Poll the gamepad once per frame (from the HUD). */
export function pollKneeFieldPad() {
  if (!kneeFieldButtonShowing()) {
    padPrev = false;
    return;
  }
  const pad = readPadSample();
  const down = Boolean(pad.connected && pad.buttons[PAD.DOWN]);
  if (down && !padPrev) pressTop();
  padPrev = down;
}

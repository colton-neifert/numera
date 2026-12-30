import { resetSledCombo, sledComboFinish, sledComboJump, watchSledCombo } from "./sledCombo";
import { invertRightStickX, invertRightStickY, padAwareLookX, padAwareLookY } from "./cameraSettings";
import { closeWorldMap, openWorldMap, worldMap } from "./worldMap"; // NUM-54 View map
import { splitCoop, p1PadIndex } from "./world3d/splitCoop";
import type { SplitTestApi } from "./world3d/splitCoopTest";
import { STORE_BUILD } from "./storeBuild";
import { selectWeapon } from "./weaponWear";
import { equippedGear, nextMelee, ownedGear } from "./heroGear";
import { live } from "./world3d/live";
import { kneeLive, onKneeInputReset } from "./world3d/kneeBallLive";
import { kneeFieldButtonShowing } from "./world3d/kneeFieldButtons"; // NUM-230
import { sneakPrompt, tapSneakStrike } from "./world3d/combatFeel557";
import { bombBall } from "./bombBall";
import { sfx, stopOcarina, stopHarp, playHeroHarpNote, setMusicDuck } from "./audio";
import { useGame } from "./store";
import { NOTE_FREQ, NOTE_LETTER, peekSong, completeSong, pushNote } from "./songs";
import { lessonNote } from "./songLesson";
import { pressPadA } from "./aButton";
import { padBow, padBowTick } from "./cButtons";
import { cSlots, pressC } from "./cButtons";
import { xboxHint, type PadAction } from "./padMap";
import {
  currentPadMode,
  isGamepadActive,
  selectedCIndex,
  setSelectedC,
  setWheelOpen,
  tickPad,
} from "./padState";

/** Run 55: invalid-action feedback. A key for an item you haven't found yet gives a dull "nope" (at most every
 *  0.4 s) and a one-line hint (the whisper slot shows each line at most once per 30 s), instead of nothing. */
let noItemAt = -1e9;
function noItem(msg: string) {
  if (live.talking || live.paused || live.engaged) return;
  const now = performance.now();
  if (now - noItemAt < 400) return;
  noItemAt = now;
  live.noItemMsg = msg;
  live.itemEmptyN++;
  sfx.miss();
}

export function isPad(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

export function padHint(s: string) {
  if (isGamepadActive()) return xboxHint(s);
  if (!isPad()) return s;
  return s
    .replace(/Hit F to /g, "")
    .replace(/Hit F — /g, "")
    .replace(/Hit F\.?/g, "Talk")
    .replace(/ · F/g, "")
    .replace(/press F/gi, "talk")
    .replace(/Press F/g, "Talk")
    .replace(/Hold F/g, "Hold Talk")
    .replace(/Let go of F/g, "Let go of Talk")
    .replace(/O · /g, "")
    .replace(/H to /g, "")
    .replace(/ · Space jump/g, " · Jump")
    .replace(/Slide gallop/g, "Hold Run")
    // Run 13 touch parity: the other keys the tutorials and whispers name.
    .replace(/Hit Q to listen\.?/g, "Tap Listen.")
    .replace(/Hold F to go under/g, "Hold Look to go under")
    .replace(/\b(press|Press|Hit|hit) V\b/g, (m) => (m[0] === m[0]!.toUpperCase() ? "Tap Sword" : "tap Sword"))
    .replace(/\bHold V\b/g, "Hold Sword")
    .replace(/\bV slashes\b/g, "Sword slashes")
    .replace(/\b(press|Press) B\b/g, (m) => (m[0] === "P" ? "Tap Sword" : "tap Sword"))
    .replace(/\bHold B\b/g, "Hold Sword")
    .replace(/\bB swings\b/g, "Sword swings")
    .replace(/\bHold R\b/g, "Hold Guard")
    .replace(/\bR holds your shield\b/g, "Guard holds your shield")
    .replace(/A S D F G H · O away/g, "Tap the notes · Song away");
}

export const touchState = {
  left: false,
  right: false,
  forward: false,
  back: false,
  stickX: 0,
  stickY: 0,
  jumpHeld: false,
  jumpAt: 0,
  jumpQueued: false,
  sprintHeld: false,
  /** Run 294: iPad Sprint button is a toggle (cleared when winded or when the stick lets go). */
  sprintToggle: false,
  slideQueued: false,
  slideHeld: false,
  wheelieQueued: false,
  talkQueued: false,
  talkHeld: false,
  listenQueued: false,
  swingQueued: false,
  swingHeld: false,
  bombQueued: false,
  bombThrowQueued: false,
  bombDropQueued: false,
  bombHeld: false,
  /** NUM-245: gamepad LB (the old bomb button) held = shield up. */
  lbShieldHeld: false,
  throwQueued: false,
  targetQueued: false,
  dropQueued: false,
  targetNextQueued: false,
  camAlignQueued: false,
  sheathQueued: false,
  lookLeft: false,
  lookRight: false,
  shieldHeld: false,
  brakeHeld: false,
};

let spaceAt = 0;

/** Event time of a press/release (same clock as performance.now); falls back to now. */
function evAt(t?: number) {
  return typeof t === "number" && t > 0 && t <= performance.now() + 5 ? t : performance.now();
}

// Press and release are timed by the events' own timestamps, not by when the handler ran: a long frame delays
// the handlers, which made a quick tap during a hitch measure as a hold (no jump, then a crouch).
export function noteSpaceDown(t?: number) {
  if (kneeLive.playing) return;
  spaceAt = evAt(t);
  // Run 152 JUMP (Payton): Space jumps on press. Holding it no longer crouches.
  if (!live.talking && !live.doorMath && !live.paused && performance.now() - busyEndAt > 150) queueJump();
}

/** When a talk/menu/quiz last ended: a Space press that began before then belongs to the menu, not a jump. */
let busyEndAt = 0;
/**
 * Brief 10: called when talk, a menu or a quiz closes. Drops every queued action (the press that closed the box
 * used to come back as a jump/swing/talk on the next frame) and releases one-shot holds.
 */
export function flushInputs() {
  resetSledCombo();
  busyEndAt = performance.now();
  (window as unknown as { __inputFlushAt?: number }).__inputFlushAt = busyEndAt;
  for (const k of Object.keys(touchState) as (keyof typeof touchState)[]) {
    if (k.endsWith("Queued")) (touchState as Record<string, unknown>)[k] = false;
  }
  touchState.swingHeld = false;
  touchState.bombHeld = false;
  touchState.jumpHeld = false;
  touchState.talkHeld = false;
}

export function noteSpaceUp(t?: number) {
  const held = evAt(t) - spaceAt;
  if (spaceAt <= busyEndAt) return;
  // A real tap is a jump even if a slow frame (iPad hitch) already pushed crouchHold past its threshold:
  // the crouch gate here used to swallow such taps.
  void held; // Run 152 JUMP: the jump now fires on key DOWN (noteSpaceDown); release does nothing.
}

let sitQueued = false;
/** Run 419 SITTING: C on foot / D-pad down. */
export function queueSit() {
  if (kneeLive.playing) return;
  sitQueued = true;
}
export function consumeSit(): boolean {
  // NUM-230: while a knee ball field button shows, D-pad down presses that button instead of sitting.
  if (kneeFieldButtonShowing()) sitQueued = false;
  const q = sitQueued;
  sitQueued = false;
  return q;
}

/** Run 430 A_DROP (Payton t1251u): the A button let-go. Consumed once a frame in WorldCanvas (wall / ladder / cliff
 *  climb, ledge pull-up, kite glide). */
export function queueDrop() {
  if (kneeLive.playing) return;
  touchState.dropQueued = true;
}
export function consumeDrop(): boolean {
  if (!touchState.dropQueued) return false;
  touchState.dropQueued = false;
  return true;
}

/**
 * Run 434 A_SPRINT (Payton t1275u): Xbox A. Press: remember the time. If it is still held after A_HOLD_S and he is
 * moving, it sprints (no interact). A release before that is a tap: interact, or let go of a climb / ledge / kite.
 * Menus are separate (pad mode "menu" keeps A = confirm).
 */
export const A_HOLD_S = 0.22;
let padADownAt = -1;
let padASprinted = false;
function padAHold(held: boolean) {
  const now = performance.now();
  if (held) {
    // On a climb / ledge / kite, A lets go at once (it is not a sprint there).
    if (live.climbing || live.ledge || live.gliding || live.zipping) {
      pressPadA();
      padADownAt = -1;
      padASprinted = true;
      return;
    }
    padADownAt = now;
    padASprinted = false;
    return;
  }
  const wasSprint = padASprinted || padASprintHeld;
  padADownAt = -1;
  padASprinted = false;
  padASprintHeld = false;
  if (!wasSprint) pressPadA();
}
let padASprintHeld = false;
/** Left stick pushed on a connected pad (read straight from the browser so it works before moveAxes runs). */
function padMoveNow(): boolean {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return false;
  // NUM-45 SPLIT_COOP: with split screen on only Player 1's pad counts (Player 2's stick must not make Player 1 sprint).
  const own = splitCoop.on ? p1PadIndex() : null;
  for (const p of navigator.getGamepads() ?? []) {
    if (own !== null && p && p.index !== own) continue;
    if (p && p.connected && Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.35) return true;
  }
  return false;
}

/** Called every pad frame: a held A becomes a sprint once it has been down A_HOLD_S. */
export function padASprintTick(nowMs: number) {
  if (kneeLive.playing) return;
  if (padADownAt < 0 || padASprintHeld) return;
  const moving = Math.hypot(touchState.stickX, touchState.stickY) > 0.3 || touchState.forward || touchState.back || touchState.left || touchState.right || isHeld("KeyW") || isHeld("KeyS") || isHeld("KeyA") || isHeld("KeyD");
  const stick = padMoveNow();
  if ((nowMs - padADownAt) / 1000 >= A_HOLD_S && (moving || stick)) {
    padASprintHeld = true;
    padASprinted = true;
  }
}
export function isPadASprint(): boolean {
  return padASprintHeld;
}

export function queueJump() {
  if (kneeLive.playing) return;
  touchState.jumpQueued = true;
  jumpPressAt = live.playT;
  sledComboJump(!live.sled && Boolean(live.hasShield) && !live.paused && !live.talking && isShieldHeld());
}

/** Keyboard / touch attack, or gamepad B, completes the shield sled combo. */
let sledAttackBlocked = false;
export function trySledCombo(gamepad = false): boolean {
  if (kneeLive.playing) return false;
  const held = (gamepad ? touchState.lbShieldHeld : isShieldHeld()) && Boolean(live.hasShield) && !live.paused && !live.talking && !live.ocarina;
  if (!sledComboFinish(held)) return false;
  touchState.jumpQueued = false;
  sledAttackBlocked = true;
  return true;
}

let jumpPressAt = -9;
/** Run 419 JUMP_FEEL: game time of the last jump press (for the jump buffer). */
export function jumpPressT(): number {
  return jumpPressAt;
}

/** Gallop / boost on a horse or bike (the old on-foot roll and knee-slide are gone). Ignored on foot. */
export function queueMountBurst() {
  if (kneeLive.playing) return;
  if (live.mounted) touchState.slideQueued = true;
}

/** Run 317 BIKE_WHEELIE: wheelie + speed boost on Big Daddy (C key, pad Y, touch button). */
export function queueWheelie() {
  if (kneeLive.playing) return;
  touchState.wheelieQueued = true;
}

export function consumeWheelie(): boolean {
  if (!touchState.wheelieQueued) return false;
  touchState.wheelieQueued = false;
  return true;
}

export function consumeSlide(): boolean {
  if (!touchState.slideQueued) return false;
  touchState.slideQueued = false;
  return true;
}

export function isSprintHeld(): boolean {
  if (kneeLive.playing) return false;
  // NUM-45 SPLIT_COOP: Right Shift is Player 2's jump while split screen is on.
  return touchState.sprintHeld || touchState.sprintToggle || padASprintHeld || isHeld("ShiftLeft") || (!splitCoop.on && isHeld("ShiftRight"));
}

/**
 * Wading: push through the water. Shift on a keyboard; on a touch stick, the stick pushed right to its rim
 * (there is no sprint button on iPad, and a half-tilt is a steady wade).
 */
export function isWadePush(): boolean {
  return isSprintHeld() || Math.hypot(touchState.stickX, touchState.stickY) > 0.97;
}

export function isSlideHeld(): boolean {
  if (kneeLive.playing) return false;
  // Run 152 (Payton): C no longer slides/rolls (it read as a C-button press). Mounted slide stays on Shift.
  if (live.mounted) return touchState.slideHeld || isHeld("ShiftLeft") || isHeld("ShiftRight");
  return touchState.slideHeld;
}

/**
 * How long (s) the jump button has physically been down, by wall clock from the press. The crouch gate uses
 * this instead of summing frame dt: a press that lands right after a long hitch frame used to be credited
 * with that whole frame and crouch at once instead of jumping.
 */
export function jumpHeldFor(): number {
  if (!isJumpHeld()) return 0;
  const at = touchState.jumpHeld ? touchState.jumpAt || 0 : spaceAt;
  return at ? Math.max(0, (performance.now() - at) / 1000) : 0;
}

export function isJumpHeld(): boolean {
  if (kneeLive.playing) return false;
  return touchState.jumpHeld || isHeld("Space");
}

export function queueTalk() {
  if (kneeLive.playing) return;
  touchState.talkQueued = true;
}

export function clearQueuedInput() {
  touchState.jumpQueued = false;
  touchState.slideQueued = false;
  touchState.wheelieQueued = false;
  touchState.talkQueued = false;
  touchState.swingQueued = false;
  touchState.bombQueued = false;
  touchState.throwQueued = false;
  touchState.targetQueued = false;
  touchState.dropQueued = false;
  touchState.targetNextQueued = false;
  touchState.camAlignQueued = false;
  touchState.listenQueued = false;
  touchState.bombThrowQueued = false;
  touchState.bombDropQueued = false;
  touchState.sheathQueued = false;
  sitQueued = false;
}

export const heldKeys = new Set<string>();
export const injectedKeys = new Set<string>();

const kneeSuppressed = new Set<string>();
const KNEE_MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const kneePhysicalKeys = new Set<string>();

/** Ordinary keyboard action blocked during knee ball or until a held key is released. */
export function kneeInputBlocked(e: KeyboardEvent): boolean {
  if (KNEE_MOVE_KEYS.has(e.code) || e.code === "Escape") return false;
  return kneeLive.playing || kneeSuppressed.has(e.code);
}

export function isHeld(code: string): boolean {
  if (kneeLive.playing && !KNEE_MOVE_KEYS.has(code)) return false;
  return heldKeys.has(code) || injectedKeys.has(code);
}

function movingNow() {
  return (
    isHeld("KeyW") ||
    isHeld("KeyS") ||
    isHeld("ArrowUp") ||
    isHeld("ArrowDown") ||
    touchState.forward ||
    touchState.back
  );
}

/**
 * Xbox / standard Gamepad: left stick moves, right stick looks (yaw and pitch),
 * A jumps or interacts, X attacks, B backs (or bursts on a ride), Y uses an item, LB (held) sprints, RB / D-pad cycle,
 * RB held opens the weapon wheel, LT targets, Start opens the menu. Polled from moveAxes and
 * from PadFocusHost (so menus still work while the canvas is paused).
 */
let fieldPadAt = -1;

function cyclePadItem(dir: 1 | -1) {
  if (kneeLive.playing) return;
  const slots = cSlots(useGame.getState());
  const filled = slots.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  if (!filled.length) return;
  const cur = filled.includes(selectedCIndex()) ? selectedCIndex() : filled[0]!;
  const next = filled[(filled.indexOf(cur) + dir + filled.length) % filled.length]!;
  setSelectedC(next);
}

function useSelectedPadItem() {
  if (kneeLive.playing) return;
  const slots = cSlots(useGame.getState());
  let i = selectedCIndex();
  if (i < 0 || !slots[i]) i = slots.findIndex(Boolean);
  if (i < 0) return;
  setSelectedC(i);
  pressC(i);
}

export function applyFieldPad(tick: { actions: PadAction[]; look: { lookX: number; lookY: number } }, now: number) {
  if (now === fieldPadAt) return;
  fieldPadAt = now;
  if (kneeLive.playing) {
    lookDrag.x += tick.look.lookX * 0.045;
    lookDrag.y += tick.look.lookY * 0.028;
    padLookY.v += tick.look.lookY * 0.028;
    padLookX.v += tick.look.lookX * 0.045;
    if (tick.actions.some((a) => a.type === "menu")) live.wantPause = true;
    return;
  }
  padBowTick(now);
  padASprintTick(now);
  lookDrag.x += tick.look.lookX * 0.045;
  lookDrag.y += tick.look.lookY * 0.028;
  padLookY.v += tick.look.lookY * 0.028; // NUM-81: the pad's share of lookDrag.y (right stick up = positive)
  padLookX.v += tick.look.lookX * 0.045; // NUM-119: the pad's share of lookDrag.x (right stick left = positive)
  for (const a of tick.actions) {
    if (a.type === "interact") pressPadA();
    else if (a.type === "aHold") padAHold(a.held);
    else if (a.type === "jump") queueJump(); // Y
    else if (a.type === "mountBurst") {
      if (trySledCombo(true)) continue;
      // B: gallop burst on a ride, otherwise use the selected item (that used to be Y).
      if (live.mounted) {
        if (live.rideKind === "bike") queueWheelie();
        else queueMountBurst();
      } else useSelectedPadItem();
    } else if (a.type === "lock") {
      // LT held = lock on, let go = unlock. queueTarget toggles, so only fire it when the state needs to change.
      if (a.held && !live.lock) queueTarget();
      else if (!a.held && live.lock) queueTarget();
    } else if (a.type === "bow") padBow(a.held);
    else if (a.type === "attack") {
      if (a.held) {
        queueSwing();
        touchState.swingHeld = true;
      } else touchState.swingHeld = false;
    } else if (a.type === "useItem") {
      if (trySledCombo(true)) continue;
      if (live.mounted && live.rideKind === "bike") queueWheelie();
      else useSelectedPadItem();
    }
    else if (a.type === "cycleItem") cyclePadItem(a.dir);
    else if (a.type === "wheel") setWheelOpen(a.open);
    else if (a.type === "target") queueTarget();
    else if (a.type === "menu") live.wantPause = true;
    else if (a.type === "shield") touchState.shieldHeld = a.held;
    else if (a.type === "sprint") touchState.sprintHeld = a.held;
    else if (a.type === "shieldBtn") {
      touchState.lbShieldHeld = a.held;
      if (a.held) touchState.bombQueued = true; // a press still soothes a wild horse (Run 555)
    }
    else if (a.type === "bombThrow") touchState.bombThrowQueued = true;
    else if (a.type === "bombDrop") touchState.bombDropQueued = true;
    else if (a.type === "sit") queueSit();
    else if (a.type === "camAlign") {
      touchState.camAlignQueued = true;
      sfx.select();
    }
  }
}

export { isGamepadActive };

export function moveAxes(): { steer: number; throttle: number } {
  const mode = currentPadMode();
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const tick = tickPad(mode, now);
  if (mode === "field") applyFieldPad(tick, now);
  else if (live.bazaar) touchState.stickX = -tick.move.steer;
  let steer = 0;
  let throttle = 0;
  // NUM-45 SPLIT_COOP: with 2-player split screen on, the Arrow keys drive Player 2 (Player 1 keeps WASD).
  const arrows = !splitCoop.on;
  if (isHeld("KeyA") || (arrows && isHeld("ArrowLeft")) || touchState.left) steer += 1;
  if (isHeld("KeyD") || (arrows && isHeld("ArrowRight")) || touchState.right) steer -= 1;
  if (isHeld("KeyW") || (arrows && isHeld("ArrowUp")) || touchState.forward) throttle += 1;
  if (isHeld("KeyS") || (arrows && isHeld("ArrowDown")) || touchState.back) throttle -= 1;
  const mag = Math.hypot(touchState.stickX, touchState.stickY);
  if (mag > 0.1 && !live.bazaar) {
    const n = Math.min(1, mag);
    steer -= (touchState.stickX / mag) * n;
    throttle += (-touchState.stickY / mag) * n;
  }
  if (mode === "field") {
    steer += tick.move.steer;
    throttle += tick.move.throttle;
  }
  if (steer > 1) steer = 1;
  if (steer < -1) steer = -1;
  if (throttle > 1) throttle = 1;
  if (throttle < -1) throttle = -1;
  // NUM-115 FLUTE_LOCK: while the Reed Flute is out the hero stands still and plays. W / arrows / the touch stick /
  // the pad stick no longer walk (A S D F G H are the flute notes), so the move axes read zero.
  if (live.ocarina) return { steer: 0, throttle: 0 };
  return { steer, throttle };
}

export function lookAxes(): number {
  let look = 0;
  if ((isHeld("KeyQ") || touchState.lookLeft) && !live.listen) look += 1;
  if (isHeld("KeyT") || touchState.lookRight) look -= 1;
  return look;
}

/** Extra camera yaw/pitch (radians) from a right-side drag. Consumed each frame. */
export const lookDrag = { x: 0, y: 0 };

/**
 * NUM-81 bow aim: how much of lookDrag.y came from the pad right stick. The pad reports +lookY for stick UP, while
 * a touch drag reports +y for finger DOWN, and both add into lookDrag.y. While aiming, the right stick was
 * therefore inverted (stick up aimed down). aimLookY() gives the vertical look in the touch convention
 * (+ = down) so stick up aims up and touch drags keep their feel. Call it when lookDrag is consumed.
 */
export const padLookY = { v: 0 };
/** NUM-119: the pad right stick's share of lookDrag.x, so the Invert Right Stick X setting can flip only the pad. */
export const padLookX = { v: 0 };
/** NUM-119: horizontal look for bow aim (+x turns left), with the Invert Right Stick X setting applied to the pad share. */
export function aimLookX(): number {
  return padAwareLookX(lookDrag.x, padLookX.v, invertRightStickX());
}

export function aimLookY(): number {
  // NUM-119: Invert Right Stick Y (default off) keeps stick up aiming up.
  const y = padAwareLookY(lookDrag.y, padLookY.v, invertRightStickY());
  padLookY.v = 0;
  return Number.isFinite(y) ? y : 0;
}

/** Forget an unfinished combo if the player lets go of the shield between presses. */
export function updateSledCombo() {
  watchSledCombo(isShieldHeld());
}

export function isShieldHeld(): boolean {
  if (kneeLive.playing) return false;
  // NUM-115 FLUTE_LOCK: no shield guard while playing the flute.
  if (live.ocarina) return false;
  // NUM-245 (Kal): the old bomb buttons hold the shield too: keyboard B, gamepad LB, the touch Shield button.
  return touchState.shieldHeld || isHeld("KeyR") || isHeld("KeyB") || touchState.bombHeld || touchState.lbShieldHeld;
}

export function isBrakeHeld(): boolean {
  if (kneeLive.playing) return false;
  return touchState.brakeHeld || isHeld("ControlLeft") || isHeld("ControlRight") || isHeld("KeyX");
}

export function isSwingHeld(): boolean {
  if (kneeLive.playing) return false;
  if (sledAttackBlocked) {
    if (isHeld("KeyV") || touchState.swingHeld) return false;
    sledAttackBlocked = false;
  }
  // NUM-115 FLUTE_LOCK: no sword charge / attack while playing the flute.
  if (live.ocarina) return false;
  return isHeld("KeyV") || touchState.swingHeld;
}

export function queueSwing() {
  if (kneeLive.playing) return;
  sledAttackBlocked = false;
  watchSledCombo(false);
  touchState.swingQueued = true;
}

/** Run 158 b35: is a jump waiting (without using it up)? */
export function peekJump(): boolean {
  return Boolean(touchState.jumpQueued);
}

export function consumeJump(): boolean {
  if (!touchState.jumpQueued) return false;
  touchState.jumpQueued = false;
  // NUM-115 FLUTE_LOCK: a jump / roll press while the flute is out is dropped (not saved for later).
  if (live.ocarina) return false;
  return true;
}

export function isTalkHeld(): boolean {
  if (kneeLive.playing) return false;
  return isHeld("KeyF") || isHeld("KeyE") || touchState.talkHeld;
}

/**
 * For world talk spots that run after the hero controller: the controller consumes every press and, when
 * nothing of its own used it, stamps live.spareTalkT. Take the raw press if still queued, else a fresh spare.
 */
export function consumeTalkOrSpare(): boolean {
  if (consumeTalk()) return true;
  if (live.playT - live.spareTalkT < 0.12) {
    live.spareTalkT = -9;
    return true;
  }
  return false;
}

export function consumeTalk(): boolean {
  if (!touchState.talkQueued) return false;
  touchState.talkQueued = false;
  // Dev probe aid: who took the last talk press.
  if (import.meta.env?.DEV && typeof window !== "undefined") (window as unknown as { __talkBy?: string }).__talkBy = new Error().stack?.split("\n").slice(2, 5).map((l) => l.trim()).join(" | ") ?? "";
  return true;
}

export function consumeListen(): boolean {
  if (!touchState.listenQueued) return false;
  touchState.listenQueued = false;
  return true;
}

export function consumeSwing(): boolean {
  if (!touchState.swingQueued) return false;
  touchState.swingQueued = false;
  // NUM-115 FLUTE_LOCK: no attack while playing the flute.
  if (live.ocarina) return false;
  return true;
}

export function consumeBomb(): boolean {
  if (!touchState.bombQueued) return false;
  touchState.bombQueued = false;
  return true;
}

export function isBombHeld(): boolean {
  if (kneeLive.playing) return false;
  return isHeld("KeyB") || touchState.bombHeld;
}

export function queueBomb() {
  if (kneeLive.playing) return;
  touchState.bombQueued = true;
}

/** Run 513 BOMB_BALL: keyboard V / touch attack while holding a bomb throws it; K drops it. */
export function consumeBombThrow(): boolean {
  if (!touchState.bombThrowQueued) return false;
  touchState.bombThrowQueued = false;
  return true;
}
export function consumeBombDrop(): boolean {
  if (!touchState.bombDropQueued) return false;
  touchState.bombDropQueued = false;
  return true;
}
export function queueBombDrop() {
  if (kneeLive.playing) return;
  touchState.bombDropQueued = true;
}

export function queueThrow() {
  if (kneeLive.playing) return;
  touchState.throwQueued = true;
}

export function consumeThrow(): boolean {
  if (!touchState.throwQueued) return false;
  touchState.throwQueued = false;
  return true;
}

export function queueTarget() {
  if (kneeLive.playing) return;
  touchState.targetQueued = true;
}

/** Cycle the Z-target to the next valid one (Tab / touch "Next"). */
export function queueTargetNext() {
  if (kneeLive.playing) return;
  touchState.targetNextQueued = true;
}

export function consumeTargetNext(): boolean {
  if (!touchState.targetNextQueued) return false;
  touchState.targetNextQueued = false;
  return true;
}

export function consumeTarget(): boolean {
  if (!touchState.targetQueued) return false;
  touchState.targetQueued = false;
  return true;
}

export function consumeCamAlign(): boolean {
  if (!touchState.camAlignQueued) return false;
  touchState.camAlignQueued = false;
  return true;
}

export function queueSheathe() {
  if (kneeLive.playing) return;
  touchState.sheathQueued = true;
}

export function consumeSheathe(): boolean {
  if (!touchState.sheathQueued) return false;
  touchState.sheathQueued = false;
  return true;
}

let heldNote: string | null = null;
/** One flute note down (keyboard A S D F G H, or the touch note row). */
export function noteDown(letter: string) {
  if (!live.ocarina || live.songLock) return;
  // Run 154 FLUTE_SUSTAIN (Payton): a held note sustains; pressing it again while held (key auto-repeat, a second
  // touch event) must not restart it or add the letter again.
  if (letter === heldNote) return;
  // Run 148 SONG_LESSON: while a teacher waits for the song back, the notes go to the lesson.
  if (live.lesson && live.lesson.phase !== "done") {
    if (live.lesson.phase !== "repeat") return;
    heldNote = letter;
    playHeroHarpNote(NOTE_FREQ[letter] ?? 440, letter);
    pushNote(letter);
    lessonNote(letter);
    return;
  }
  const hit = peekSong(letter);
  heldNote = letter;
  playHeroHarpNote(NOTE_FREQ[letter] ?? 440, letter);
  if (hit) completeSong(hit);
  else pushNote(letter);
}
export function noteUp(letter: string) {
  if (letter !== heldNote) return;
  heldNote = null;
  if (!live.songLock) stopOcarina();
}

function resetInputForKneeBall() {
  resetSledCombo();
  clearQueuedInput();
  if (typeof window !== "undefined") flushInputs();
  for (const code of heldKeys) if (!KNEE_MOVE_KEYS.has(code)) kneeSuppressed.add(code);
  for (const code of kneePhysicalKeys) if (!KNEE_MOVE_KEYS.has(code) && code !== "Escape") kneeSuppressed.add(code);
  // A movement key or touch stick that is still physically held keeps moving the hero; only the
  // next key repeat or stick move used to bring it back, so walking stopped for a moment.
  const stickX = touchState.stickX;
  const stickY = touchState.stickY;
  heldKeys.clear();
  for (const code of kneePhysicalKeys) if (KNEE_MOVE_KEYS.has(code)) heldKeys.add(code);
  lookDrag.x = lookDrag.y = 0;
  padLookX.v = padLookY.v = 0;
  injectedKeys.clear();
  for (const k of Object.keys(touchState) as (keyof typeof touchState)[]) {
    (touchState as Record<string, unknown>)[k] = typeof touchState[k] === "number" ? 0 : false;
  }
  touchState.stickX = stickX;
  touchState.stickY = stickY;
  padADownAt = -1;
  padASprinted = false;
  padASprintHeld = false;
  spaceAt = 0;
  jumpPressAt = -9;
  if (heldNote !== null) noteUp(heldNote);
  live.spareTalkT = -9;
}
onKneeInputReset(resetInputForKneeBall);

/** Record physical keys even when knee ball handles the event and stops it. */
export function trackKneePress(e: KeyboardEvent) {
  if (!e.code) return;
  if (e.type === "keyup") {
    kneePhysicalKeys.delete(e.code);
    kneeSuppressed.delete(e.code);
    return;
  }
  if (!e.repeat) kneeSuppressed.delete(e.code);
  kneePhysicalKeys.add(e.code);
  if (kneeLive.playing && !KNEE_MOVE_KEYS.has(e.code) && e.code !== "Escape") kneeSuppressed.add(e.code);
}

export function bindGameKeys(): () => void {
  const down = (e: KeyboardEvent) => {
    trackKneePress(e);
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.isContentEditable)) {
      return;
    }
    if (kneeInputBlocked(e)) {
      if (!e.metaKey && !e.ctrlKey && (e.code === "Space" || e.code === "Tab")) e.preventDefault();
      return;
    }

    // NUM-54 VIEW MAP: M opens / closes the full-screen world map; Escape closes it. Handled before the paused check.
    if (worldMap.open) {
      if (!e.repeat && (e.code === "KeyM" || e.code === "Escape")) {
        closeWorldMap();
        e.preventDefault();
      }
      return;
    }
    if (e.code === "KeyM" && !e.repeat && !live.paused && !live.ocarina) {
      openWorldMap();
      return;
    }
    const el = document.activeElement;
    const typing =
      live.paused ||
      live.doorMath ||
      (el instanceof HTMLElement &&
        (el.isContentEditable || /input|textarea|select/i.test(el.tagName)));
    if (typing) return;
    // Run 148 INDOOR_G: G is also a flute note, so with the flute out it plays (indoors too). The flute goes away with
    // O (the same key that takes it out, everywhere) or the touch Song button; G indoors only re-aligns the camera.
    if (e.code === "KeyG" && live.house && !e.repeat && !live.ocarina) {
      touchState.camAlignQueued = true;
      sfx.select();
      e.preventDefault();
      heldKeys.add(e.code);
      return;
    }
    if (e.code === "KeyH" && live.house === "eatery" && (live.sit || live.dine) && !live.ocarina && !e.repeat) {
      live.wantMenu = true;
      e.preventDefault();
      heldKeys.add(e.code);
      return;
    }
    if (e.code === "KeyH" && !e.repeat && !live.ocarina) {
      queueSheathe();
      e.preventDefault();
      heldKeys.add(e.code);
      return;
    }
    if (live.ocarina && NOTE_LETTER[e.code]) {
      if (!e.repeat) noteDown(NOTE_LETTER[e.code]!);
      e.preventDefault();
      return;
    }
    if (
      e.code === "Space" ||
      e.code.startsWith("Arrow") ||
      e.code === "KeyW" ||
      e.code === "KeyA" ||
      e.code === "KeyS" ||
      e.code === "KeyD" ||
      e.code === "KeyQ" ||
      e.code === "KeyE" ||
      e.code === "KeyC" ||
      e.code === "KeyF" ||
      e.code === "KeyT" ||
      e.code === "KeyB" ||
      e.code === "KeyV" ||
      e.code === "KeyR" ||
      e.code === "KeyZ" ||
      e.code === "Digit1" ||
      e.code === "Digit2" ||
      e.code === "KeyO" ||
      e.code === "KeyJ" ||
      e.code === "KeyL" ||
      e.code === "KeyG" ||
      e.code === "Escape" ||
      e.code === "ShiftLeft" ||
      e.code === "ShiftRight"
    ) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if ((e.code === "F2" || e.code === "Backquote") && !STORE_BUILD) {
        live.devOpen = !live.devOpen;
        e.preventDefault();
      }
      if (e.code === "F4") {
        live.charView = !live.charView;
        e.preventDefault();
      }
      if (e.code === "Escape") {
        live.wantPause = true;
      }
      if (e.code === "Space" && !e.repeat) noteSpaceDown(e.timeStamp);
      if (e.code === "KeyQ") touchState.listenQueued = true;
      // At Pell's table the panel says "H or F to look at the menu": F asks for the menu there, not a talk.
      if ((e.code === "KeyF" || e.code === "KeyE") && live.house === "eatery" && (live.dine?.phase === "ready" || live.dine?.phase === "menu")) live.wantMenu = true;
      else if (e.code === "KeyF" || e.code === "KeyE") queueTalk();
      // Run 513 BOMB_BALL: while holding a square bomb, V throws it and K drops it.
      if (e.code === "KeyV" && bombBall.phase === "held") {
        touchState.bombThrowQueued = true;
        return;
      }
      if (e.code === "KeyK" && !e.repeat && bombBall.phase === "held") {
        touchState.bombDropQueued = true;
      }
      // NUM-96 SNEAK_STRIKE: pressing X when "Hit X for Sneak Strike" is up triggers the overhead Sneak Strike
      if (e.code === "KeyX" && !e.repeat && sneakPrompt()) {
        tapSneakStrike();
        queueSwing();
      }
      if (e.code === "KeyV") {
        if (!trySledCombo()) queueSwing();
        touchState.swingHeld = true;
      }
      if (e.code === "KeyC" && !e.repeat && live.mounted && live.rideKind === "bike") queueWheelie();
      else if (e.code === "KeyC" && !e.repeat && !live.mounted && !live.ocarina) queueSit();
      if (e.code === "KeyB") {
        touchState.bombQueued = true;
        touchState.bombHeld = true;
      }
      if (e.code === "KeyZ") {
        if (live.heldRock || live.heldWood || live.carry) queueThrow();
        else queueTarget();
      }
      // Held 1/2 auto-repeats keydown ~30x/s: each repeat re-equipped and replayed the equip sound.
      if ((e.code === "Digit1" || e.code === "Digit2") && !e.repeat) {
        const typing = document.activeElement && /input|textarea/i.test(document.activeElement.tagName);
        if (!typing && !live.engaged) {
          const g = useGame.getState();
          if (e.code === "Digit1" && g.hasSword) {
            g.holdTool("sword");
            live.holding = "sword";
            live.shieldUp = false;
            if (live.swordDrawn && !live.sheathing && !live.drawing) queueSheathe();
            else if (!live.swordDrawn && !live.drawing) {
              live.drawing = true;
              live.drawU = 0;
              sfx.equip();
            } else sfx.equip();
          }
          if (e.code === "Digit1" && !g.hasSword) noItem("No sword yet.");
          if (e.code === "Digit2" && !g.hasShield) noItem("No shield yet.");
          if (e.code === "Digit2" && g.hasShield) {
            g.holdTool("shield");
            live.holding = "shield";
            live.shieldUp = true;
            sfx.equip();
          }
        }
      }
      // Run 503 HERO_GEAR: N swaps to the next weapon (Hero's Sword, then owned gear weapons, best first)
      if (e.code === "KeyN" && !e.repeat && !live.ocarina && !live.engaged) {
        const q = useGame.getState().quests;
        if (ownedGear(q, "melee").length) {
          const cur = live.holding === "sword" ? equippedGear(q, "melee") : null;
          selectWeapon("melee", nextMelee(q, cur));
        }
      }
      if (e.code === "KeyO" && !useGame.getState().hasOcarina) noItem("No harp yet.");
      if (e.code === "KeyR" && !useGame.getState().hasShield) noItem("No shield yet.");
      if (e.code === "KeyO" && useGame.getState().hasOcarina) {
        live.ocarina = !live.ocarina;
        live.songBuf = "";
        live.songOk = null;
        live.songLock = false;
        heldNote = null;
        stopOcarina();
        stopHarp();
        setMusicDuck(live.ocarina);
        sfx.select();
      }
      if (e.code === "KeyL") queueTarget();
      if (e.code === "Tab" && live.lock) {
        queueTargetNext();
        e.preventDefault();
      }
      if (e.code === "KeyG" && !live.ocarina) {
        touchState.camAlignQueued = true;
        sfx.select();
      }
    }
    heldKeys.add(e.code);
  };
  const up = (e: KeyboardEvent) => {
    trackKneePress(e);
    heldKeys.delete(e.code);
    if (e.code === "Space") noteSpaceUp(e.timeStamp);
    if (e.code === "KeyB") touchState.bombHeld = false;
    // Keyboard sword: V sets swingHeld on keydown, so it has to clear here too (it stuck true after the first
    // swing: every later press started a charge that never released).
    if (e.code === "KeyV") touchState.swingHeld = false;
    if (e.code === "KeyR") touchState.shieldHeld = false;
    if (NOTE_LETTER[e.code]) noteUp(NOTE_LETTER[e.code]!);
  };
  const clear = () => {
    resetSledCombo();
    heldKeys.clear();
    kneePhysicalKeys.clear();
    kneeSuppressed.clear();
    touchState.swingHeld = false;
    touchState.bombHeld = false;
    touchState.lbShieldHeld = false;
    touchState.sprintHeld = false;
    touchState.slideHeld = false;
    touchState.jumpHeld = false;
  };
  window.addEventListener("keydown", trackKneePress, { capture: true, passive: true });
  window.addEventListener("keyup", trackKneePress, { capture: true, passive: true });
  window.addEventListener("keydown", down, { passive: false });
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  return () => {
    window.removeEventListener("keydown", trackKneePress, true);
    window.removeEventListener("keyup", trackKneePress, true);
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    document.removeEventListener("visibilitychange", clear);
    heldKeys.clear();
  };
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
    __controlsTest?: {
      getYaw: () => number;
      getPuzzle?: () => unknown;
      getCamYaw?: () => number;
      getSwordDrawn?: () => boolean;
      getSpeed: () => number;
      getStrafe?: () => number;
      getX: () => number;
      getZ?: () => number;
      getY?: () => number;
      getGrounded?: () => boolean;
      getHeight?: (x: number, z: number) => number;
      getVx: () => number;
      getLock?: () => boolean;
      getTarget?: () => { id: string; kind: string; x: number; z: number; markY: number | null; t: number } | null;
      qaFlipPose?: (s: number | null) => { phase: string; lFoot: number; rFoot: number; spin: number } | null;
      getFlipLand?: () => number;
      getHop?: () => { hop: string | null; last: { kind: string; dist: number; landed: boolean } | null; flips: number; sides: number; ledge?: number };
      getAction?: () => string;
      getNpcs?: () => { id: string; kind: string; x: number; z: number }[];
      qaForgetChest?: (id: string) => boolean;
      getSpec?: () => { blocks: { id: string; x: number; z: number }[]; plates: { id: string; x: number; z: number }[]; world: string };
      qaUnlockChest?: (id: string) => void;
      getChests?: () => { id: string; x: number; z: number; looted: boolean }[];
      getHint?: () => string;
      getClimbing?: () => string | null;
      getClimbH?: () => number;
      getOnStairs?: () => boolean;
      getInnFloor?: () => number;
      getSliding?: () => boolean;
      getSlope?: (x: number, z: number) => { steep: number; downX: number; downZ: number; y: number };
      pump?: (n: number) => void;
      setKeys: (codes: string[]) => void;
      setSteer?: (v: number | null) => void;
      openPack?: () => void;
      jump?: () => void;
      warp?: (x: number, z: number) => void;
      clamp?: (x: number, z: number) => { x: number; z: number };
      getBalloon?: () => { ride: boolean; h: number; x: number; z: number; glide: number };
      resetBow?: () => void;
      setShot?: (cam: { x: number; y: number; z: number; lx: number; ly: number; lz: number } | null) => void;
      setPull?: (n: number) => void;
      getHorse?: () => { x: number | null; z: number | null; yaw: number; mounted: boolean };
      setBridge?: (down: number) => void;
      getBridge?: () => number;
      puzzle?: () => unknown;
      cam?: () => { x: number; y: number; z: number };
    };
    __gameTest?: {
      get: () => Record<string, unknown>;
      store?: () => unknown;
      bottle?: () => void;
      dive?: () => unknown;
      pins?: () => unknown;
      jail?: () => unknown;
      deep?: () => unknown;
      set: (p: Record<string, unknown>) => void;
      setVol?: (k: "music" | "sfx" | "talk" | "amb", v: number) => void;
      enter: (w: string) => void;
      grantRelic?: (w: string) => string | null;
      hurt?: (n: number) => void;
      live: () => typeof live;
      boot?: () => void;
      quiz?: (ok: boolean) => void;
      startQuiz?: () => void;
      pause?: () => void;
      mute?: () => void;
      newGame?: (name: string, legacyGender?: unknown, look?: Record<string, unknown>) => void;
      save?: () => void;
      resume?: (i?: number) => void;
      state?: () => Record<string, unknown>;
      hookPeek?: () => { rings: string[]; aim: unknown };
      /** NUM-45 SPLIT_COOP test hook: toggle 2-player split screen, read both players, drive Player 2. */
      split?: SplitTestApi;
      /** TEST ONLY: QA hook to start a solid-climb without input. */
      startSolidClimb?: (x: number, z: number, dirX: number, dirZ: number) => Promise<string>;
    };
  }
}

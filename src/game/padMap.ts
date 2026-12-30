/**
 * Xbox / standard Gamepad mapping (pure). Left stick moves, right stick looks.
 * Run 430 REMAP (Payton t1251u): Y jumps, A interacts / confirms (and lets go of a climb, ledge or kite), X attacks,
 * B uses the selected item (a gallop burst on a ride; backs in menus), LT HELD locks on (let go = unlock),
 * RT = the bow (close aim, hold to draw, let go to loose), a RIGHT-STICK click holds the shield.
 * LB (or a left-stick click) held = sprint (Run 294), RB taps cycle items / held opens the item wheel, D-pad
 * left/right also cycle items in the field, Start opens the menu, D-pad navigates menus. Radial deadzone. No DOM.
 */
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  VIEW: 8,
  MENU: 9,
  LS: 10,
  RS: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;

export const DEADZONE_MOVE = 0.18;
export const DEADZONE_LOOK = 0.22;
export const WHEEL_HOLD_MS = 280;
export const NAV_REPEAT_MS = 140;
export const NAV_FIRST_MS = 280;
/** Right stick past this (a flick) switches menu tabs. */
export const TAB_FLICK = 0.6;

export type PadMode = "field" | "menu";
export type NavDir = "up" | "down" | "left" | "right";

export type PadAction =
  | { type: "jump" }
  | { type: "interact" }
  | { type: "attack"; held: boolean }
  | { type: "mountBurst" }
  | { type: "back" }
  | { type: "useItem" }
  | { type: "cycleItem"; dir: 1 | -1 }
  | { type: "wheel"; open: boolean }
  | { type: "target" }
  | { type: "lock"; held: boolean }
  | { type: "bow"; held: boolean }
  | { type: "aHold"; held: boolean }
  | { type: "menu" }
  | { type: "nav"; dir: NavDir }
  | { type: "confirm" }
  | { type: "tab"; dir: 1 | -1 }
  | { type: "alt" }
  | { type: "shield"; held: boolean }
  | { type: "sprint"; held: boolean }
  | { type: "camAlign" }
  | { type: "map" }
  | { type: "mapMove"; x: number; y: number }
  | { type: "mapGo" }
  | { type: "sit" }
  | { type: "quick"; open: boolean; cat?: QuickCat; pick?: boolean }
  | { type: "quickScroll"; dir: 1 | -1 }
  | { type: "bombLb" }
  | { type: "shieldBtn"; held: boolean }
  | { type: "bombThrow" }
  | { type: "bombDrop" };

/** NUM-54: D-pad quick-select rows. */
export type QuickCat = "melee" | "shield" | "arrow" | "bow";
/** Holding a D-pad direction this long opens the quick-select (shorter = a tap with its old job). */
export const QUICK_HOLD_MS = 300;
export const QUICK_SCROLL_FLICK = 0.55;
/** Stick must fall back under this before the next flick counts (hysteresis). */
export const QUICK_SCROLL_RELEASE = 0.3;
/** Held scroll: first repeat after this long, then every QUICK_REPEAT_MS. */
export const QUICK_FIRST_MS = 420;
export const QUICK_REPEAT_MS = 240;
/** A scroll input pressed between two polls is remembered this long (see noteQuickFlick). */
export const QUICK_LATCH_MS = 250;

export type PadButtons = { pressed: boolean[] };
export type PadSample = {
  connected: boolean;
  buttons: boolean[];
  axes: number[];
};

export function radialDeadzone(x: number, y: number, dz = DEADZONE_MOVE): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = (m - dz) / (1 - dz) / m;
  return { x: x * scale, y: y * scale };
}

/** Left stick: +steer is left (same as A), +throttle is forward (same as W). */
export function padMoveFromStick(lx: number, ly: number, dz = DEADZONE_MOVE): { steer: number; throttle: number } {
  const s = radialDeadzone(lx, ly, dz);
  return { steer: -s.x, throttle: -s.y };
}

/** Right stick: +lookX is look left, +lookY is look up. */
export function padLookFromStick(rx: number, ry: number, dz = DEADZONE_LOOK): { lookX: number; lookY: number } {
  const s = radialDeadzone(rx, ry, dz);
  return { lookX: s.x === 0 ? 0 : -s.x, lookY: s.y === 0 ? 0 : -s.y };
}

export function btn(sample: PadSample, i: number): boolean {
  return Boolean(sample.buttons[i]);
}

export function edge(prev: PadSample, curr: PadSample, i: number): boolean {
  return btn(curr, i) && !btn(prev, i);
}

export function released(prev: PadSample, curr: PadSample, i: number): boolean {
  return !btn(curr, i) && btn(prev, i);
}

export function emptySample(): PadSample {
  return { connected: false, buttons: [], axes: [0, 0, 0, 0] };
}

export type PadTick = {
  actions: PadAction[];
  move: { steer: number; throttle: number };
  look: { lookX: number; lookY: number };
  used: boolean;
};

export type BumperHold = {
  lb: number;
  rb: number;
  navAt: number;
  navStart: number;
  navDir: NavDir | null;
  /** NUM-54: press time of each D-pad direction (up, right, down, left), -1 = up. */
  dp: number[];
  /** NUM-54: the D-pad button that opened the quick-select, -1 = none. */
  dpOpen: number;
  /** NUM-54: quick-select scroll stick direction and repeat clock. */
  qsDir: number;
  qsAt: number;
  qsStart: number;
  /** NUM-54b: latched scroll direction from a flick between polls, and when. */
  qsLatch: number;
  qsLatchAt: number;
};

export function freshHolds(): BumperHold {
  return { lb: -1, rb: -1, navAt: 0, navStart: 0, navDir: null, dp: [-1, -1, -1, -1], dpOpen: -1, qsDir: 0, qsAt: 0, qsStart: 0, qsLatch: 0, qsLatchAt: 0 };
}

/**
 * Map one frame of a standard-mapping pad into actions. `now` is ms (performance.now).
 * Bumper holds: a short tap cycles items; holding past WHEEL_HOLD_MS opens the wheel.
 */
export function mapPadFrame(
  prev: PadSample,
  curr: PadSample,
  mode: PadMode,
  now: number,
  holds: BumperHold,
  wheelOpen: boolean,
  quickOpen = false,
  mapOpen = false,
  bombHeld = false,
): PadTick {
  const actions: PadAction[] = [];
  const unused: PadTick = { actions, move: { steer: 0, throttle: 0 }, look: { lookX: 0, lookY: 0 }, used: false };
  if (!curr.connected) {
    holds.lb = -1;
    holds.rb = -1;
    holds.navDir = null;
    holds.dp = [-1, -1, -1, -1];
    holds.dpOpen = -1;
    return unused;
  }

  const ax = curr.axes;
  const move = padMoveFromStick(ax[0] ?? 0, ax[1] ?? 0);
  const look = padLookFromStick(ax[2] ?? 0, ax[3] ?? 0);
  const stickUsed = Math.hypot(move.steer, move.throttle) > 0 || Math.hypot(look.lookX, look.lookY) > 0;
  const anyBtn = curr.buttons.some(Boolean);
  const used = stickUsed || anyBtn || prev.buttons.some(Boolean);

  // NUM-54: while the D-pad quick-select is open the game is paused (menu mode). Scroll with either stick or the
  // other D-pad axis; letting go of the D-pad direction that opened it equips; B closes without changing anything.
  if (quickOpen) {
    if (holds.dpOpen >= 0 && !btn(curr, holds.dpOpen)) {
      actions.push({ type: "quick", open: false, pick: true });
      holds.dp[DPAD.indexOf(holds.dpOpen)] = -1;
      holds.dpOpen = -1;
      holds.qsDir = 0;
      return { actions, move, look: { lookX: 0, lookY: 0 }, used };
    }
    if (edge(prev, curr, PAD.B)) {
      actions.push({ type: "quick", open: false, pick: false });
      holds.dpOpen = -1;
      return { actions, move, look: { lookX: 0, lookY: 0 }, used };
    }
    // NUM-54b: hysteresis so a wobbling stick never double-steps; a latched flick (pressed and released between
    // two polls on slow frames) still moves one square.
    const lx = curr.axes[0] ?? 0;
    const rx = curr.axes[2] ?? 0;
    const ly = curr.axes[1] ?? 0;
    const horiz = holds.dpOpen === PAD.UP || holds.dpOpen === PAD.DOWN || holds.dpOpen < 0;
    const raw = (lim: number) => {
      if (lx > lim || rx > lim) return 1;
      if (lx < -lim || rx < -lim) return -1;
      if (horiz && btn(curr, PAD.RIGHT)) return 1;
      if (horiz && btn(curr, PAD.LEFT)) return -1;
      if (!horiz && (btn(curr, PAD.DOWN) || ly > lim)) return 1;
      if (!horiz && (btn(curr, PAD.UP) || ly < -lim)) return -1;
      return 0;
    };
    let sd = 0;
    if (holds.qsDir !== 0) {
      sd = raw(QUICK_SCROLL_RELEASE) === holds.qsDir ? holds.qsDir : raw(QUICK_SCROLL_FLICK);
    } else sd = raw(QUICK_SCROLL_FLICK);
    if (sd === 0 && holds.qsDir === 0 && holds.qsLatch !== 0 && now - holds.qsLatchAt <= QUICK_LATCH_MS) sd = holds.qsLatch;
    holds.qsLatch = 0;
    if (sd !== holds.qsDir) {
      holds.qsDir = sd;
      holds.qsStart = now;
      holds.qsAt = now;
      if (sd) actions.push({ type: "quickScroll", dir: sd as 1 | -1 });
    } else if (sd && now - holds.qsStart >= QUICK_FIRST_MS && now - holds.qsAt >= QUICK_REPEAT_MS) {
      holds.qsAt = now;
      actions.push({ type: "quickScroll", dir: sd as 1 | -1 });
    }
    return { actions, move, look: { lookX: 0, lookY: 0 }, used };
  }

  // NUM-54 VIEW MAP: while the full map is open the world is paused. Sticks move the map cursor, A travels to a
  // highlighted awakened station, B or View closes.
  if (mapOpen) {
    if (edge(prev, curr, PAD.VIEW) || edge(prev, curr, PAD.B) || edge(prev, curr, PAD.MENU)) actions.push({ type: "map" });
    else if (edge(prev, curr, PAD.A)) actions.push({ type: "mapGo" });
    const sx = curr.axes[0] ?? 0;
    const sy = curr.axes[1] ?? 0;
    const dx = (btn(curr, PAD.RIGHT) ? 1 : 0) - (btn(curr, PAD.LEFT) ? 1 : 0);
    const dy = (btn(curr, PAD.DOWN) ? 1 : 0) - (btn(curr, PAD.UP) ? 1 : 0);
    const mx = Math.abs(sx) > 0.2 ? sx : dx;
    const my = Math.abs(sy) > 0.2 ? sy : dy;
    if (mx || my) actions.push({ type: "mapMove", x: mx, y: my });
    return { actions, move: { steer: 0, throttle: 0 }, look: { lookX: 0, lookY: 0 }, used };
  }

  if (mode === "menu") {
    const dir = navDirFrom(curr, move);
    if (dir) {
      if (holds.navDir !== dir) {
        holds.navDir = dir;
        holds.navStart = now;
        holds.navAt = now;
        actions.push({ type: "nav", dir });
      } else if (now - holds.navStart >= NAV_FIRST_MS && now - holds.navAt >= NAV_REPEAT_MS) {
        holds.navAt = now;
        actions.push({ type: "nav", dir });
      }
    } else {
      holds.navDir = null;
    }
    if (edge(prev, curr, PAD.A) || edge(prev, curr, PAD.X)) actions.push({ type: "confirm" });
    if (edge(prev, curr, PAD.B)) actions.push({ type: "back" });
    if (edge(prev, curr, PAD.MENU)) actions.push({ type: "menu" });
    // Run 450 BACKPACK_PAD: LB / RB and a flick of the right stick switch tabs; Y is the "more" key.
    if (edge(prev, curr, PAD.LB)) actions.push({ type: "tab", dir: -1 });
    if (edge(prev, curr, PAD.RB)) actions.push({ type: "tab", dir: 1 });
    const rxNow = curr.axes[2] ?? 0;
    const rxWas = prev.axes[2] ?? 0;
    if (rxNow > TAB_FLICK && rxWas <= TAB_FLICK) actions.push({ type: "tab", dir: 1 });
    else if (rxNow < -TAB_FLICK && rxWas >= -TAB_FLICK) actions.push({ type: "tab", dir: -1 });
    if (edge(prev, curr, PAD.Y)) actions.push({ type: "alt" });
    // Close the wheel if it was left open.
    if (wheelOpen && (released(prev, curr, PAD.LB) || released(prev, curr, PAD.RB) || edge(prev, curr, PAD.B))) {
      actions.push({ type: "wheel", open: false });
    }
    return { actions, move, look: { lookX: 0, lookY: 0 }, used };
  }

  // Field.
  // Run 434 A_SPRINT (Payton t1275u): A is reported as held / released; input.ts decides tap (interact, let go) vs
  // hold (sprint) so a hold never also talks.
  if (edge(prev, curr, PAD.A)) actions.push({ type: "aHold", held: true });
  if (released(prev, curr, PAD.A)) actions.push({ type: "aHold", held: false });
  if (edge(prev, curr, PAD.Y)) actions.push({ type: "jump" });
  if (edge(prev, curr, PAD.B) && !bombHeld) actions.push({ type: "mountBurst" }); // caller: gallop on a ride, else use the item
  if (edge(prev, curr, PAD.X)) actions.push({ type: "attack", held: true });
  if (released(prev, curr, PAD.X)) actions.push({ type: "attack", held: false });
  // LT held = lock on, let go = unlock.
  if (btn(curr, PAD.LT) !== btn(prev, PAD.LT)) actions.push({ type: "lock", held: btn(curr, PAD.LT) });
  // RT = the bow (draw while held, loose on release).
  if (btn(curr, PAD.RT) !== btn(prev, PAD.RT)) actions.push({ type: "bow", held: btn(curr, PAD.RT) });
  if (edge(prev, curr, PAD.MENU)) actions.push({ type: "menu" });
  if (edge(prev, curr, PAD.VIEW)) actions.push({ type: "map" }); // NUM-54: View opens the world map

  // The shield moved off RT (the bow took it) to a right-stick click.
  const shield = btn(curr, PAD.RS);
  if (shield !== btn(prev, PAD.RS)) actions.push({ type: "shield", held: shield });

  // Run 513 BOMB_BALL (NUM-54, Kal): LB is the square bomb (spawn / hold, or detonate one out in the world).
  // Sprint stays on a held A (Run 434) and a left-stick click.
  // NUM-245 (Kal): LB was the bomb button; bombs are gone, so holding LB holds the shield up.
  if (btn(curr, PAD.LB) !== btn(prev, PAD.LB)) actions.push({ type: "shieldBtn", held: btn(curr, PAD.LB) });
  const sprint = btn(curr, PAD.LS);
  if (sprint !== btn(prev, PAD.LS)) actions.push({ type: "sprint", held: sprint });
  // While he holds a bomb, RB throws it and B drops it at his feet (their normal jobs otherwise).
  if (bombHeld && edge(prev, curr, PAD.RB)) actions.push({ type: "bombThrow" });
  if (bombHeld && edge(prev, curr, PAD.B)) actions.push({ type: "bombDrop" });
  // LB moved to sprint, so the D-pad cycles items too (left = back, right = on).
  // NUM-54 D-PAD QUICK-SELECT: a D-pad direction held QUICK_HOLD_MS opens its quick-select row (up melee, right
  // shields, down arrows, left bows). A short tap keeps its old job, so the tap actions now fire on release:
  // left / right cycle items, down sits / stands (Run 419). Up taps stay with the Xbox escape (padState).
  const DP_CATS: QuickCat[] = ["melee", "shield", "arrow", "bow"];
  for (let k = 0; k < 4; k++) {
    const b = DPAD[k]!;
    if (edge(prev, curr, b)) holds.dp[k] = now;
    if (btn(curr, b) && holds.dp[k]! >= 0 && !wheelOpen && now - holds.dp[k]! >= QUICK_HOLD_MS) {
      actions.push({ type: "quick", open: true, cat: DP_CATS[k]! });
      holds.dpOpen = b;
      holds.dp[k] = -1;
      holds.qsDir = 0;
    }
    if (released(prev, curr, b)) {
      if (holds.dp[k]! >= 0) {
        if (b === PAD.LEFT) actions.push({ type: "cycleItem", dir: -1 });
        else if (b === PAD.RIGHT) actions.push({ type: "cycleItem", dir: 1 });
        else if (b === PAD.DOWN) actions.push({ type: "sit" });
      }
      holds.dp[k] = -1;
    }
  }
  holds.lb = -1;

  // RB: hold opens the wheel, tap cycles.
  const bump = (i: number, key: "lb" | "rb", dir: 1 | -1) => {
    if (edge(prev, curr, i)) holds[key] = now;
    if (btn(curr, i) && holds[key] >= 0 && !wheelOpen && now - holds[key] >= WHEEL_HOLD_MS) {
      actions.push({ type: "wheel", open: true });
      holds[key] = -1;
    }
    if (released(prev, curr, i)) {
      if (wheelOpen) actions.push({ type: "wheel", open: false });
      else if (holds[key] >= 0 && now - holds[key] < WHEEL_HOLD_MS) actions.push({ type: "cycleItem", dir });
      holds[key] = -1;
    }
  };
  if (!bombHeld) bump(PAD.RB, "rb", 1);
  else holds.rb = -1;
  // Closing a wheel opened earlier with LB (older build) still works on release.
  if (wheelOpen && released(prev, curr, PAD.LB)) actions.push({ type: "wheel", open: false });

  return { actions, move, look, used };
}

const DPAD: number[] = [PAD.UP, PAD.RIGHT, PAD.DOWN, PAD.LEFT];

function navDirFrom(curr: PadSample, move: { steer: number; throttle: number }): NavDir | null {
  if (btn(curr, PAD.UP)) return "up";
  if (btn(curr, PAD.DOWN)) return "down";
  if (btn(curr, PAD.LEFT)) return "left";
  if (btn(curr, PAD.RIGHT)) return "right";
  const STEER = 0.55;
  if (move.throttle > STEER) return "up";
  if (move.throttle < -STEER) return "down";
  if (move.steer > STEER) return "left";
  if (move.steer < -STEER) return "right";
  return null;
}

/** Human-readable Xbox prompt for a keyboard-oriented hint line. */
export function xboxHint(s: string): string {
  return s
    .replace(/Hit F to /g, "Press A to ")
    .replace(/Hit F — /g, "Press A — ")
    .replace(/Hit F\.?/g, "Press A")
    .replace(/ · F\b/g, " · A")
    .replace(/press F/gi, "press A")
    .replace(/Press F/g, "Press A")
    .replace(/Hold F/g, "Hold A")
    .replace(/Let go of F/g, "Let go of A")
    .replace(/O · /g, "")
    .replace(/H to /g, "")
    .replace(/ · Space jump/g, " · Y jump")
    .replace(/Hold Space/g, "Hold A")
    .replace(/Slide gallop/g, "Hold LB")
    .replace(/Hit Q to listen\.?/g, "Press A to listen.")
    .replace(/Hold F to go under/g, "Hold A to go under")
    .replace(/\b(press|Press|Hit|hit) V\b/g, (m) => (m[0] === m[0]!.toUpperCase() ? "Press X" : "press X"))
    .replace(/\bHold V\b/g, "Hold X")
    .replace(/\bV slashes\b/g, "X slashes")
    .replace(/\b(press|Press) B\b/g, (m) => (m[0] === "P" ? "Press X" : "press X"))
    .replace(/\bHold B\b/g, "Hold X")
    .replace(/\bB swings\b/g, "X swings")
    .replace(/\bHold R\b/g, "Hold RS")
    .replace(/\bR holds your shield\b/g, "RS (click the right stick) holds your shield")
    .replace(/A S D F G H · O away/g, "B for the harp · B away")
    .replace(/W \/ S or up \/ down · A or Space to pick/g, "D-pad up / down · A to pick")
    .replace(/W \/ S or 1-\d+ · A or Space to pick/g, "D-pad up / down · A to pick")
    .replace(/Left \/ right or click to look\. The gold ring is the one you’re on\./g, "D-pad left / right · A to look. The gold ring is the one you’re on.")
    .replace(/H or F to look at the menu/g, "Press A to look at the menu")
    .replace(/Tap Yes or No/g, "D-pad · A to pick")
    .replace(/Tap an answer/g, "D-pad · A to pick")
    .replace(/Tap a ware to look at it\./g, "D-pad left / right · A to look.")
    .replace(/Tap Menu\. Prove it first\./g, "Press Start. Prove it first.")
    .replace(/Tap the notes · Song away/g, "B for the harp · B away")
    .replace(/Type the answer/g, "D-pad the numbers · A to prove")
    .replace(/Tap numbers/g, "D-pad the numbers");
}

export const XBOX_LABEL: Record<string, string> = {
  jump: "Y",
  interact: "A",
  attack: "X",
  mountBurst: "B",
  back: "B",
  item: "B",
  target: "LT",
  bow: "RT",
  menu: "Start",
  shield: "RS",
  sprint: "A (hold)",
  wheel: "RB",
};

export type BrowserPadLike = {
  connected: boolean;
  mapping?: string;
  buttons?: readonly ({ pressed?: boolean; value?: number } | null | undefined)[];
  axes?: readonly number[];
} | null | undefined;

/**
 * Pick the active controller from navigator.getGamepads().
 * Prefers a connected pad with mapping === "standard"; if none is marked standard (some Xbox
 * Wireless/Nano controllers on Chromium report mapping === ""), falls back to the first connected
 * pad that exposes buttons or axes, using the standard Xbox button/axis indices.
 */
export function pickPrimaryPad<T extends BrowserPadLike>(pads: Iterable<T> | ArrayLike<T> | null | undefined): NonNullable<T> | null {
  const list = Array.from(pads ?? []).filter((p): p is NonNullable<T> => Boolean(p && p.connected));
  const std = list.find((p) => p.mapping === "standard");
  if (std) return std;
  return list.find((p) => (p.buttons?.length ?? 0) > 0 || (p.axes?.length ?? 0) > 0) ?? null;
}

export function sampleFromBrowserPad(gp: BrowserPadLike): PadSample {
  if (!gp || !gp.connected) return emptySample();
  return {
    connected: true,
    buttons: Array.from(gp.buttons ?? [], (b) => Boolean(b?.pressed || (typeof b?.value === "number" && b.value > 0.5))),
    axes: [gp.axes?.[0] ?? 0, gp.axes?.[1] ?? 0, gp.axes?.[2] ?? 0, gp.axes?.[3] ?? 0],
  };
}

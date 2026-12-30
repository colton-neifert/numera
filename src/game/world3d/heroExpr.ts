/**
 * NUM-57 HERO_EXPRESSIONS (Kal t1251u): one small expression + hand-gesture system for the current hero
 * (heroProposal.tsx). Pure data and maths only (no React, no three.js objects), so the rig, cutscenes and tests share
 * it, and nothing here allocates per frame.
 *
 * - Expressions: neutral, happy, surprised, scared, determined, squint, hurt. Each is a FacePose (brow lift / tilt,
 *   eye openness and width, iris size, and mouth shape weights). The live face is a weighted blend of all seven, the
 *   weights easing toward the one wanted, so changes never pop.
 * - Gestures: wave, reach, fists, handsOut (surprised hands out, knees bent), shieldFace (left hand up in front of the
 *   face) and cower (both arms up over the face). Weights ease the same way; heroProposal turns them into arm IK.
 * - Tall grass (Kal's ask): walking through tall grass blends in the shieldFace gesture (left hand up in front of his
 *   face), a slight squint and the head turned back a little; it eases out on leaving the grass and gives way to sword
 *   swings, bow aim, climbing and the other arm poses (they win at once, the shield comes back gently after).
 * - Cutscenes: setHeroCue(expr, gesture) each frame (StoryCine does it for shots with expr / gesture / act "cheer"),
 *   or live.heroExpr = "surprised" etc. for a scripted hold.
 */

export const HERO_EXPRS = ["neutral", "happy", "surprised", "scared", "determined", "squint", "hurt"] as const;
export type HeroExprName = (typeof HERO_EXPRS)[number];
export const HERO_GESTURES = ["wave", "reach", "fists", "handsOut", "shieldFace", "cower"] as const;
export type HeroGesture = (typeof HERO_GESTURES)[number] | "none";

/** One face shape. Brow units are head-space metres (the brow card is 4.4 cm wide); tilt + = inner ends down (cross). */
export type FacePose = {
  browY: number;
  browTilt: number;
  /** Eye card height (1 = the painted eye as drawn, 0.2 = squeezed shut). */
  eyeOpen: number;
  /** Eye card width. */
  eyeWide: number;
  /** Iris size (1 = painted; smaller shows more white, the cartoon "shocked" look). */
  iris: number;
  /** Mouth weights (0..1): corners up, corners down, a round open "o", an open smile, a clenched wide grimace. */
  smile: number;
  frown: number;
  mouthO: number;
  grin: number;
  grimace: number;
};
export const FACE_KEYS = ["browY", "browTilt", "eyeOpen", "eyeWide", "iris", "smile", "frown", "mouthO", "grin", "grimace"] as const;

const P = (browY: number, browTilt: number, eyeOpen: number, eyeWide: number, iris: number, smile: number, frown: number, mouthO: number, grin: number, grimace: number): FacePose => ({ browY, browTilt, eyeOpen, eyeWide, iris, smile, frown, mouthO, grin, grimace });

export const EXPR_POSES: Record<HeroExprName, Readonly<FacePose>> = {
  //               browY    tilt   open  wide  iris  smile frown  O     grin  grim
  neutral: P(0, 0, 1, 1, 1, 0, 0, 0, 0, 0),
  happy: P(0.0026, -0.12, 0.8, 1.02, 1, 0.75, 0, 0, 0.6, 0),
  surprised: P(0.0062, -0.06, 1.24, 1.06, 0.7, 0, 0, 1, 0, 0),
  scared: P(0.0046, -0.4, 1.18, 1.04, 0.66, 0, 0.55, 0.25, 0, 0.6),
  determined: P(-0.0024, 0.34, 0.78, 1, 1, 0, 0.3, 0, 0, 0),
  squint: P(-0.0018, 0.16, 0.5, 1.03, 1, 0, 0.2, 0, 0, 0.15),
  hurt: P(-0.0008, -0.3, 0.22, 1.04, 1, 0, 0.35, 0, 0, 0.9),
};

/** What the rig needs to know this frame (filled from live by heroExprLive.ts, or by hand in tests). */
export type ExprInputs = {
  /** Cutscene / probe expression ("" = gameplay). Old Brief-7 names are mapped (excited -> happy, worried -> scared...). */
  scripted: string;
  cueExpr: HeroExprName | "";
  cueGesture: HeroGesture;
  hurt: boolean;
  happy: boolean;
  /** 0..1 sudden jolt (camera trauma, a blast close by, a splash fright). */
  startle: number;
  /** Ongoing big shake (earthquake, boss stomp). */
  quake: boolean;
  /** Swinging, charging, drawing the bow, climbing, locked on: a set, determined face. */
  fight: boolean;
  /** NUM-144 (Kal: "When swinging, look mad."): swinging or spin-attacking: an angry face, brows down and in. */
  mad: boolean;
  /** Locked on with empty hands: fists up. */
  fistsUp: boolean;
  /** 0..1 how deep in tall grass he is (0 when standing still or not on the ground). */
  grass: number;
  /** The arms are busy (sword swing, bow, climb, shield up, carrying, riding, gliding, swimming, ledge...): no gesture. */
  armsBusy: boolean;
  /** Free to bend the knees (grounded, not riding / swimming / climbing). */
  legsFree: boolean;
  /** Eyes may blink. */
  blink: boolean;
};

export function newInputs(): ExprInputs {
  return { scripted: "", cueExpr: "", cueGesture: "none", hurt: false, happy: false, startle: 0, quake: false, fight: false, fistsUp: false, grass: 0, mad: false, armsBusy: false, legsFree: true, blink: true };
}

const OLD: Record<string, HeroExprName> = {
  excited: "happy",
  laughing: "happy",
  forced: "happy",
  worried: "scared",
  sad: "hurt",
  angry: "determined",
  curious: "neutral",
  sleepy: "squint",
  confused: "neutral",
  embarrassed: "happy",
};
export function exprName(s: string): HeroExprName | "" {
  if (!s) return "";
  if ((HERO_EXPRS as readonly string[]).includes(s)) return s as HeroExprName;
  return OLD[s] ?? "";
}

/** The expression gameplay (or a cutscene) wants right now. Pure. */
export function pickHeroExpr(i: ExprInputs, timers: { hurtHold: number; happyHold: number; startleHold: number }): HeroExprName {
  const s = exprName(i.scripted);
  if (s) return s;
  if (i.cueExpr) return i.cueExpr;
  if (i.hurt || timers.hurtHold > 0) return "hurt";
  if (i.quake) return "scared";
  if (timers.startleHold > 0) return "surprised";
  if (i.happy || timers.happyHold > 0) return "happy";
  if (i.fight) return "determined";
  if (i.grass > 0.25) return "squint";
  return "neutral";
}

/** The gesture wanted right now (before arm-busy suppression of gameplay gestures). Pure. */
export function pickHeroGesture(i: ExprInputs, expr: HeroExprName, timers: { startleHold: number }): HeroGesture {
  if (i.cueGesture !== "none") return i.cueGesture;
  if (i.armsBusy) return "none";
  if (i.quake) return "cower";
  if (expr === "surprised" && timers.startleHold > 0) return "handsOut";
  if (i.fistsUp) return "fists";
  return "none";
}

const NE = HERO_EXPRS.length;
const NG = HERO_GESTURES.length;
/** Ease rates (1/s): faces change quickly, arms a little slower; the grass shield gives way fast and returns gently. */
export const RATE = { face: 9, faceHurt: 22, gesture: 6, shieldIn: 4.5, shieldOut: 14, grass: 3 } as const;

export type HeroFaceState = {
  expr: HeroExprName;
  gesture: HeroGesture;
  /** Blend weights, one per HERO_EXPRS (sum ~1). */
  w: Float32Array;
  /** Gesture weights, one per HERO_GESTURES (cutscene / gameplay gestures; the grass shield is separate). */
  gw: Float32Array;
  /** The tall-grass face shield 0..1 (left hand up, squint, head back). */
  shield: number;
  /** Smoothed grass depth. */
  grass: number;
  /** Blended face this frame (with blink and the grass squint folded in). */
  face: FacePose;
  hurtHold: number;
  happyHold: number;
  startleHold: number;
  blinkIn: number;
  blinkT: number;
  /** Seconds the gestures have been on (wave rhythm). */
  t: number;
  /** QA: expression switches and grass shields started. */
  switches: number;
  shields: number;
  /** NUM-144: mad-face blend 0..1 (swinging / spinning). */
  mad: number;
};

export function newHeroFace(): HeroFaceState {
  const w = new Float32Array(NE);
  w[0] = 1;
  return { expr: "neutral", gesture: "none", w, gw: new Float32Array(NG), shield: 0, grass: 0, face: { ...EXPR_POSES.neutral }, hurtHold: 0, happyHold: 0, startleHold: 0, blinkIn: 2.5, blinkT: -1, t: 0, switches: 0, shields: 0, mad: 0 };
}

/** The one live hero face (the rig reads it, StoryCine / probes write cues). */
/** NUM-144: mad face while swinging / spinning: brows pulled down and angled in (cross), eyes narrowed, mouth set. */
export const MAD = { browY: -0.0052, browTilt: 0.62, eyeOpen: 0.7, frown: 0.55, grimace: 0.45 } as const;

export const heroFace = newHeroFace();

/** Cutscene hook: hold an expression and/or gesture while this keeps being called (expires after hold seconds). */
export const heroCue = { expr: "" as HeroExprName | "", gesture: "none" as HeroGesture, left: 0 };
export function setHeroCue(expr: HeroExprName | "", gesture: HeroGesture = "none", hold = 0.25) {
  heroCue.expr = expr;
  heroCue.gesture = gesture;
  heroCue.left = hold;
}
export function clearHeroCue() {
  heroCue.expr = "";
  heroCue.gesture = "none";
  heroCue.left = 0;
}

const ease = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const BLINK_S = 0.14;

/**
 * Advance the face one frame. Allocation-free. Returns the state for chaining.
 * Blink order: a blink (when allowed) briefly closes the eyes on top of whatever expression is showing.
 */
export function stepHeroFace(st: HeroFaceState, i: ExprInputs, dt: number, rnd: () => number = Math.random): HeroFaceState {
  dt = Math.max(0, Math.min(0.1, dt));
  st.t += dt;
  // Short holds so a one-frame event still reads (a hit, a pickup, a jolt).
  st.hurtHold = i.hurt ? 0.5 : Math.max(0, st.hurtHold - dt);
  st.happyHold = i.happy ? 1.1 : Math.max(0, st.happyHold - dt);
  st.startleHold = i.startle > 0.45 ? Math.max(st.startleHold, 0.9) : Math.max(0, st.startleHold - dt);
  const expr = pickHeroExpr(i, st);
  if (expr !== st.expr) {
    st.expr = expr;
    st.switches++;
  }
  // Expression weights ease toward one-hot (a hurt flinch snaps faster).
  const k = ease(expr === "hurt" ? RATE.faceHurt : RATE.face, dt);
  let sum = 0;
  for (let e = 0; e < NE; e++) {
    const target = HERO_EXPRS[e] === expr ? 1 : 0;
    st.w[e] = st.w[e]! + (target - st.w[e]!) * k;
    sum += st.w[e]!;
  }
  // Gestures.
  const g = pickHeroGesture(i, expr, st);
  st.gesture = g;
  const kg = ease(RATE.gesture, dt);
  for (let n = 0; n < NG; n++) {
    const target = HERO_GESTURES[n] === g ? 1 : 0;
    st.gw[n] = st.gw[n]! + (target - st.gw[n]!) * kg;
    if (st.gw[n]! < 1e-4) st.gw[n] = 0;
  }
  // Tall-grass shield: the grass depth is smoothed, then the shield follows it unless the arms are busy or a cutscene
  // gesture owns them (those win quickly; the shield eases back in after).
  st.grass += (i.grass - st.grass) * ease(RATE.grass, dt);
  if (st.grass < 1e-4) st.grass = 0;
  const blocked = i.armsBusy || i.cueGesture !== "none" || g !== "none" || exprName(i.scripted) !== "";
  const want = blocked ? 0 : Math.min(1, Math.max(0, (st.grass - 0.15) / 0.45));
  const before = st.shield;
  st.shield += (want - st.shield) * ease(want > st.shield ? RATE.shieldIn : RATE.shieldOut, dt);
  if (st.shield < 1e-4) st.shield = 0;
  if (before < 0.5 && st.shield >= 0.5) st.shields++;
  // Blend the face.
  const f = st.face;
  for (const key of FACE_KEYS) {
    let v = 0;
    for (let e = 0; e < NE; e++) v += EXPR_POSES[HERO_EXPRS[e]!][key] * st.w[e]!;
    f[key] = sum > 1e-6 ? v / sum : EXPR_POSES.neutral[key];
  }
  // The grass shield brings its own slight squint (on top of any other face, never wider than the squint).
  // NUM-144: the mad face while swinging / spinning eases in fast and out gently, on top of the fight face.
  const madWant = i.mad && !i.hurt && st.hurtHold <= 0 && exprName(i.scripted) === "" && !i.cueExpr ? 1 : 0;
  st.mad += (madWant - st.mad) * ease(madWant > st.mad ? 18 : 6, dt);
  if (st.mad < 1e-3) st.mad = 0;
  if (st.mad > 0) {
    const m = st.mad;
    f.browY += (MAD.browY - f.browY) * m;
    f.browTilt += (MAD.browTilt - f.browTilt) * m;
    f.eyeOpen += (MAD.eyeOpen - f.eyeOpen) * m;
    f.frown += (MAD.frown - f.frown) * m;
    f.grimace += (MAD.grimace - f.grimace) * m;
    f.smile *= 1 - m;
    f.grin *= 1 - m;
  }
  if (st.shield > 0) {
    const sq = EXPR_POSES.squint;
    const s = st.shield * 0.7;
    f.eyeOpen = Math.min(f.eyeOpen, f.eyeOpen + (sq.eyeOpen - f.eyeOpen) * s);
    f.browTilt += (sq.browTilt - f.browTilt) * s * 0.6;
    f.browY += (sq.browY - f.browY) * s * 0.6;
  }
  // Blink.
  if (!i.blink) {
    st.blinkT = -1;
  } else if (st.blinkT >= 0) {
    st.blinkT += dt;
    if (st.blinkT >= BLINK_S) {
      st.blinkT = -1;
      st.blinkIn = 2.2 + rnd() * 3.6;
    }
  } else {
    st.blinkIn -= dt;
    if (st.blinkIn <= 0 && expr !== "hurt") st.blinkT = 0;
  }
  if (st.blinkT >= 0) {
    const u = st.blinkT / BLINK_S;
    const close = 1 - Math.abs(u * 2 - 1); // 0 -> 1 -> 0
    f.eyeOpen *= 1 - 0.85 * close;
  }
  return st;
}

/** Weight of one gesture (0..1) in a state; shieldFace includes the tall-grass shield. */
export function gestureW(st: HeroFaceState, g: HeroGesture): number {
  if (g === "none") return 0;
  const n = (HERO_GESTURES as readonly string[]).indexOf(g);
  const base = n < 0 ? 0 : st.gw[n]!;
  return g === "shieldFace" ? Math.min(1, base + st.shield) : base;
}

/** Head offset (radians, head joint local: x + = tilt back, y + = turn to his left) for the current gestures. */
export function headTurn(st: HeroFaceState, out: { x: number; y: number; z: number }) {
  const sh = gestureW(st, "shieldFace");
  const cw = gestureW(st, "cower");
  const ho = gestureW(st, "handsOut");
  // Shielding: the head tips back a little and turns away from the raised left hand (toward his right).
  out.x = 0.2 * sh - 0.22 * cw - 0.08 * ho;
  out.y = -0.24 * sh;
  out.z = 0.06 * sh;
  return out;
}

/** Knee bend (0..1) for the current gestures: surprised hands-out and cowering crouch a little. */
export function kneeBend(st: HeroFaceState) {
  return Math.min(1, gestureW(st, "handsOut") * 0.9 + gestureW(st, "cower") * 0.7);
}

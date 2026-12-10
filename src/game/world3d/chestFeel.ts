import { live } from "./live";

/**
 * Run 154 OOT_CHESTS (Payton): two ways to open a chest, timed like Ocarina of Time.
 * - Big chest (weapons and key items): bend, grip the lid with both hands and heave it up slowly, light beams pour
 *   out, the hero hops back with his legs kicked out, then holds the find over his head with the full fanfare.
 * - Small chest: a quick kick pops the lid with a little jingle, then the find is held overhead.
 * Pure curves here (tested in scripts/chest-feel.test.mjs); actors.tsx turns them into joint angles.
 */
export type ChestKind = "big" | "small";
export const CHEST_TIMES: Record<ChestKind, { lid0: number; lid1: number; beams: number; reveal: number; end: number }> = {
  // Run 436 BIG_CHEST_DIG (Payton): after the heave he digs in the chest and pulls the find up, so the reveal is later.
  big: { lid0: 0.4, lid1: 1.25, beams: 1.05, reveal: 3.0, end: 5.6 },
  // Run 444 SMALL_KICK_SHORT (Payton): kick it open and show the find, about 1.5 s in all (was 2.7 s).
  small: { lid0: 0.3, lid1: 0.42, beams: 0.34, reveal: 0.62, end: 1.5 },
};

export function chestKindOf(c: { kind?: ChestKind } | null | undefined): ChestKind {
  return c?.kind ?? "small";
}

/** True while the hero is still opening (before he holds the find up). */
export function chestPosing() {
  const c = live.chestOpen;
  return Boolean(c) && c!.t < CHEST_TIMES[chestKindOf(c)].reveal;
}

const sm = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};

/** Lid opening 0..1 for a chest of this kind at time t (big: slow heave; small: pops past open, settles back). */
export function lidOpen(kind: ChestKind, t: number) {
  const T = CHEST_TIMES[kind];
  const u = (t - T.lid0) / (T.lid1 - T.lid0);
  if (kind === "big") return sm(u);
  if (u <= 0) return 0;
  if (u < 1) return u * 1.12;
  return 1 + 0.12 * Math.exp(-(u - 1) * 3) * Math.cos((u - 1) * 6);
}

/** Beam strength 0..1 (fades in fast, out after the reveal). */
export function beamAmt(kind: ChestKind, t: number) {
  const T = CHEST_TIMES[kind];
  if (t < T.beams) return 0;
  const inn = Math.min(1, (t - T.beams) / 0.25);
  const out = 1 - sm((t - T.reveal - 0.6) / 1.1);
  return inn * out * (kind === "big" ? 1 : 0.55);
}

export type ChestPose = {
  arm: number;
  fore: number;
  lean: number;
  knee: number;
  /** Root lift (m) for the hop. */
  hop: number;
  /** Legs: x pitch per leg (positive = forward) and z splay (outward). */
  legL: number;
  legR: number;
  splay: number;
};

/** Big chest: bend 0-0.35, two-hand heave 0.35-1.25 (straining, leaning back), hop with legs out 1.3-1.85. */
export function bigChestPose(t: number): ChestPose {
  const down = sm(t / 0.35);
  const heave = sm((t - 0.4) / 0.85);
  const hopU = (t - 1.3) / 0.55;
  const hopOn = hopU > 0 && hopU < 1;
  const hop = hopOn ? Math.sin(hopU * Math.PI) * 0.42 : 0;
  const legs = hopOn ? Math.sin(hopU * Math.PI) : 0;
  const strain = heave * (1 - heave) * 4; // peaks mid-lift
  // Run 436 BIG_CHEST_DIG (Payton): 1.9-2.45 s he leans in and digs in the open chest (arms reach down and forward,
  // a little rummage), 2.45-3.0 s he pulls the find up in front of him with both hands held above the chest.
  const dig = sm((t - 1.9) / 0.55);
  const pull = sm((t - 2.45) / 0.55);
  const rummage = dig * (1 - pull) * Math.sin(t * 11) * 0.08;
  return {
    // (dig 1.55: measured, the arms come down from the overhead hop to hands ~0.45-0.6 m up, down in the open chest)
    arm: -0.15 + down * 1.05 + heave * 1.25 + (hopOn ? legs * 0.5 : 0) - dig * 1.55 * (1 - pull) + pull * 0.1 + rummage,
    fore: -0.1 + heave * 0.55 + dig * 0.35 * (1 - pull) + pull * 0.9,
    lean: -down * 0.36 * (1 - heave) + heave * 0.12 * (1 - legs) + strain * 0.05 - dig * 0.32 * (1 - pull * 0.6),
    knee: down * 0.45 * (1 - heave * 0.7) + (hopU > -0.15 && hopU < 0 ? 0.3 : 0),
    hop,
    legL: legs * 0.55,
    legR: legs * 0.55,
    splay: legs * 0.62,
  };
}

/** Small chest: wind up 0-0.14, kick 0.14-0.34 (right leg swings forward into the chest), recover by 0.6. */
export function smallChestPose(t: number): ChestPose {
  const wind = sm(t / 0.14);
  const kick = sm((t - 0.14) / 0.2);
  const back = sm((t - 0.36) / 0.24);
  const legR = (-0.35 * wind + 1.6 * kick) * (1 - back) - 0.35 * wind * (1 - kick);
  return {
    arm: -0.15 + kick * 0.35 * (1 - back),
    fore: 0.2,
    lean: (0.06 * wind + 0.14 * kick) * (1 - back),
    knee: 0,
    hop: 0,
    legL: -0.08 * kick * (1 - back),
    legR,
    splay: 0,
  };
}

export function chestPose(kind: ChestKind, t: number) {
  return kind === "big" ? bigChestPose(t) : smallChestPose(t);
}

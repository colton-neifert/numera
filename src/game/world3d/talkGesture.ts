import type { Expression } from "./expression";

/**
 * Run 71: small talking gestures for villagers. Which gesture plays comes from the line itself (lineExpr's
 * expression plus a few words), so a sad line puts a hand to the chest, an excited one opens both hands, a
 * question or a direction points, a worried one clasps the hands, and plain lines "explain" with one open hand.
 * The hand moves on soft beats with small nods; everything eases in over the first ~0.35 s of each line and stays
 * small and friendly (no big swings, no fists aimed at the player).
 */
export type GestureKind = "explain" | "open" | "chest" | "point" | "clasp" | "shake";
export type V3 = [number, number, number];
export type TalkPose = { kind: GestureKind; rArm: V3; rFore: V3; lArm: V3; lFore: V3; head: V3; lean: number };

export function gestureFor(line: string, expr: Expression | null): GestureKind {
  const t = line.toLowerCase();
  if (expr === "sad" || expr === "forced" || expr === "embarrassed") return "chest";
  if (expr === "worried") return "clasp";
  if (expr === "angry") return "shake";
  if (expr === "excited" || expr === "happy" || expr === "laughing") return "open";
  if (/\b(north|south|east|west|over there|that way|up the|down the|past the|behind the)\b/.test(t)) return "point";
  if (expr === "curious") return "point";
  return "explain";
}

const ease = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};

/** t: seconds since this line started; seed: per-villager offset so two talkers don't move in step. */
export function talkPose(kind: GestureKind, t: number, seed = 0, yes = false): TalkPose {
  const e = ease(t / 0.35);
  const s = t + seed;
  // Soft beat: a short tick about every 0.7 s, shaped so it rises and settles rather than bouncing.
  const beat = Math.pow(Math.max(0, Math.sin(s * 4.5)), 3);
  // Nods ride the same beats; a "yes" line opens with one clear nod.
  const yesNod = yes ? Math.sin(Math.min(1, t / 0.6) * Math.PI) * 0.16 : 0;
  const nod = beat * 0.05 + yesNod;
  const rest: V3 = [0.16, 0, -0.2];
  const mix = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
  const idleR: V3 = [0.08, 0.05, 0.12];
  const idleF: V3 = [-0.16, -0.04, -0.05];
  let rArm: V3, rFore: V3, lArm: V3, lFore: V3, head: V3, lean = 0.04;
  switch (kind) {
    case "open":
      rArm = [-0.55 - beat * 0.1, -0.15, 0.55];
      lArm = [-0.55 - Math.pow(Math.max(0, Math.sin(s * 4.5 + 1.2)), 3) * 0.1, 0.15, -0.55];
      rFore = [-0.55, 0, 0.1];
      lFore = [-0.55, 0, -0.1];
      head = [-0.08 + nod, 0, Math.sin(s * 1.3) * 0.04];
      lean = 0.0;
      break;
    case "chest":
      rArm = [-0.75, 0.35, 0.05];
      rFore = [-1.55 - beat * 0.05, 0.25, 0];
      lArm = rest;
      lFore = [-0.2, 0, 0];
      head = [0.03 + nod * 0.4, 0.06, 0.05];
      lean = 0.08;
      break;
    case "point":
      // Point out to the side and a little up, then let it drift back down while talking.
      rArm = [-1.15 + Math.sin(s * 1.1) * 0.06, -0.2, 0.75];
      rFore = [-0.15, 0, 0];
      lArm = rest;
      lFore = [-0.2, 0, 0];
      head = [-0.04 + nod * 0.5, 0.22, 0];
      break;
    case "clasp":
      rArm = [-0.55, 0.45, -0.05];
      lArm = [-0.55, -0.45, 0.05];
      rFore = [-1.0 + Math.sin(s * 6) * 0.05, 0, 0];
      lFore = [-1.0 - Math.sin(s * 6) * 0.05, 0, 0];
      head = [0.04 + nod * 0.5, 0, Math.sin(s * 0.9) * 0.05];
      lean = 0.06;
      break;
    case "shake":
      rArm = [-0.85 - beat * 0.18, 0.1, 0.3];
      rFore = [-0.9, 0, 0];
      lArm = [0.2, 0, -0.25];
      lFore = [-0.3, 0, 0];
      head = [-0.02 + nod, Math.sin(s * 5) * 0.05, 0];
      break;
    default:
      // Explain: one open hand in front of the chest, ticking down on the beats.
      rArm = [-0.7 - beat * 0.12, 0.12, 0.26];
      rFore = [-0.32 - beat * 0.18, 0, 0.06];
      lArm = rest;
      lFore = [-0.18, 0, 0];
      head = [-0.06 + nod, 0.1, 0];
  }
  // Run 87: the hero and villagers face -z, so a negative shoulder pitch swings the hand BACK (Payton saw arms
  // flung behind the body). The gestures above were written as if -x were forward; mirror them front-to-back
  // (negate pitch and twist, keep the sideways lift) so hands come forward toward the listener. Arms left at rest
  // and the shake's lowered fist stay as they are.
  const fwd = (v: V3): V3 => [-v[0], -v[1], v[2]];
  const rFwd = rArm !== rest, lFwd = lArm !== rest && kind !== "shake";
  return {
    kind,
    rArm: mix(idleR, rFwd ? fwd(rArm) : rArm),
    rFore: mix(idleF, rFwd ? fwd(rFore) : rFore),
    lArm: mix(rest, lFwd ? fwd(lArm) : lArm),
    lFore: mix([-0.18, 0, 0], lFwd ? fwd(lFore) : lFore),
    head: mix([0, 0, 0], head),
    lean,
  };
}

export const isYes = (line: string) => /^\s*(yes|yep|yeah|right|of course|sure)\b/i.test(line);

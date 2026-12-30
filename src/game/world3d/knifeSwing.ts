/**
 * NUM-144 (Kal: "Fix all your sword swings to look like real ones."): the one-handed knife swings / throws.
 *
 * The old knife swings wound the arm back until the blade pointed straight BEHIND him, and the follow-throughs
 * carried it round behind his back again. Each knife swing now winds up with the blade UP (beside or over the
 * head), cuts across the front of his body, and finishes out to the side or in front, never behind him.
 *
 *   kind 0, flip +1: high right -> across to the left
 *   kind 0, flip -1: high left  -> across to the right
 *   kind 1 (moving):  overhead chop straight down in front
 *   kind 2:           low -> rising up across the front
 *   kind 3:           overhead
 *
 * Same rig notes as heavySword.ts: the hero faces local -Z, +X is his right.
 */
// Same curve as swingCurve.ts (kept local so node tests can import this file directly).
function swingCurve(t: number) {
  const wind = t < 0.24 ? t / 0.24 : Math.max(0, 1 - (t - 0.24) / 0.16);
  const hit = t < 0.24 ? 0 : Math.min(1, (t - 0.24) / 0.32);
  const cut = hit * hit * (3 - 2 * hit);
  const over = t > 0.56 && t < 0.8 ? Math.sin(((t - 0.56) / 0.24) * Math.PI) * 0.08 : 0;
  const r = t > 0.7 ? Math.min(1, (t - 0.7) / 0.3) : 0;
  const rec = r * r * (3 - 2 * r);
  return { wind, ease: (cut + over) * (1 - rec * 0.45) };
}

export type KnifePose = {
  rArm: [number, number, number];
  rFore: number;
  lArm: [number, number, number];
  lFore: number;
  torso: [number, number, number];
  rootY: number;
  rootX: number;
};

type V = [number, number, number];
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const l3 = (a: V, b: V, u: number): V => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const smooth = (u: number) => u * u * (3 - 2 * u);

// Ready: knife out in front.
const READY: KnifePose = { rArm: [0.8, 0.07, 0.03], rFore: -0.23, lArm: [-0.35, 0.28, -0.42], lFore: -0.38, torso: [0.04, 0, 0], rootY: 0, rootX: 0.03 };

function mix(a: KnifePose, b: KnifePose, u: number): KnifePose {
  return {
    rArm: l3(a.rArm, b.rArm, u),
    rFore: lerp(a.rFore, b.rFore, u),
    lArm: l3(a.lArm, b.lArm, u),
    lFore: lerp(a.lFore, b.lFore, u),
    torso: l3(a.torso, b.torso, u),
    rootY: lerp(a.rootY, b.rootY, u),
    rootX: lerp(a.rootX, b.rootX, u),
  };
}

type Swing = { wind: KnifePose; mid?: KnifePose; end: KnifePose };

const K0_POS: Swing = {
  // blade up over the right shoulder
  wind: { rArm: [3.1, -0.05, -0.05], rFore: -0.9, lArm: [-0.35, 0.28, -0.42], lFore: -0.38, torso: [0.04, -0.5, 0.04], rootY: -0.28, rootX: 0.03 },
  // across the front
  mid: { rArm: [1.0, 0.2, -0.1], rFore: -0.4, lArm: [-0.6, 0.28, -0.42], lFore: -0.38, torso: [0.0, 0.05, 0.02], rootY: 0.05, rootX: 0.03 },
  // finishes out to the left, in front
  end: { rArm: [1.75, 0.7, -0.5], rFore: -0.75, lArm: [-0.9, 0.28, -0.42], lFore: -0.38, torso: [0.04, 0.65, 0.04], rootY: 0.5, rootX: 0.03 },
};
const K0_NEG: Swing = {
  wind: { rArm: [2.65, -0.5, -0.35], rFore: -0.75, lArm: [-0.35, -0.28, 0.42], lFore: -0.38, torso: [0.04, 0.5, -0.04], rootY: 0.28, rootX: 0.03 },
  mid: { rArm: [1.0, -0.2, 0.1], rFore: -0.4, lArm: [-0.6, -0.28, 0.42], lFore: -0.38, torso: [0.0, -0.05, -0.02], rootY: -0.05, rootX: 0.03 },
  end: { rArm: [1.45, -0.8, -0.2], rFore: -0.75, lArm: [-0.9, -0.28, 0.42], lFore: -0.38, torso: [0.04, -0.65, -0.04], rootY: -0.5, rootX: 0.03 },
};
const K1: Swing = {
  // overhead, blade up
  wind: { rArm: [2.8, 1.45, 0.4], rFore: -0.9, lArm: [-0.85, 0.28, -0.22], lFore: -0.4, torso: [-0.28, 0, 0], rootY: 0, rootX: -0.1 },
  end: { rArm: [0.9, -0.3, 0.2], rFore: -0.5, lArm: [-0.85, 0.28, -0.22], lFore: -0.4, torso: [0.34, 0.28, 0], rootY: 0.18, rootX: 0.16 },
};
const K2: Swing = {
  wind: { rArm: [2.35, -0.2, -1.7], rFore: -0.9, lArm: [-0.35, 0.22, 0.62], lFore: -0.45, torso: [0.06, -0.4, 0.04], rootY: -0.22, rootX: 0.05 },
  end: { rArm: [-1.4, 0.6, 2.2], rFore: -1.5, lArm: [-0.8, 0.22, 0.62], lFore: -0.45, torso: [0.38, 0.65, 0.04], rootY: 0.4, rootX: 0.19 },
};
const K3: Swing = {
  wind: { rArm: [2.8, 1.45, 0.4], rFore: -0.9, lArm: [-1.95, -0.08, -0.18], lFore: -0.6, torso: [-0.4, 0, 0], rootY: 0, rootX: -0.18 },
  end: { rArm: [0.9, -0.3, 0.2], rFore: -0.5, lArm: [0.35, -0.08, -0.18], lFore: -0.2, torso: [0.65, 0, 0], rootY: 0, rootX: 0.37 },
};

/** Knife pose for swing `kind` at progress t (0..1); `flip` alternates the side slash (kind 0). */
export function knifePose(kind: number, t: number, flip = 1): KnifePose {
  const s = kind === 3 ? K3 : kind >= 2 ? K2 : kind === 1 ? K1 : flip < 0 ? K0_NEG : K0_POS;
  const { wind, ease } = swingCurve(t);
  // start -> wind-up
  if (t < 0.24) return mix(READY, s.wind, smooth(Math.min(1, t / 0.24)) * (wind > 0 ? 1 : 1));
  // wind-up -> follow-through, passing the middle key (if any) half way
  const u = Math.max(0, Math.min(1, ease));
  let p: KnifePose;
  if (s.mid) p = u < 0.5 ? mix(s.wind, s.mid, smooth(u * 2)) : mix(s.mid, s.end, smooth(u * 2 - 1));
  else p = mix(s.wind, s.end, smooth(u));
  // recovery back toward ready
  if (t > 0.72) p = mix(p, READY, smooth(Math.min(1, (t - 0.72) / 0.28)));
  return p;
}

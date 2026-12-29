/**
 * Hero swimming (-z rig). Negative root x tips him forward onto his chest; positive arm x reaches forward
 * (3 rad is beyond the head); positive head x lifts the face; negative shin x bends the knee.
 */
type R = [number, number, number];
const mix = (a: number, b: number, m: number) => a + (b - a) * m;
const mr = (a: R, b: R, m: number): R => [mix(a[0], b[0], m), mix(a[1], b[1], m), mix(a[2], b[2], m)];

export type SwimPose = {
  rootX: number; rootY: number; rootZ: number;
  torso: R; head: R;
  lArm: R; rArm: R; lFore: R; rFore: R;
  lLeg: R; rLeg: R; lShin: number; rShin: number;
};

/** m: 0 treading upright, 1 front crawl. phase: stroke phase. t: slow treading phase. */
export function surfaceSwimPose(m: number, phase: number, t: number): SwimPose {
  const e = Math.sin(t * 1.35), kick = Math.cos(t * 1.35);
  const s = Math.sin(phase);
  // Alternating strokes: one arm reaches past the head while the other pulls down in front of the chest.
  const arm = (q: number) => 2.35 + 0.68 * q;
  // Lift the recovering arm out of the water, then lower it into the water at each multiple of π.
  const recoveryLift = (ph: number) => {
    const u = (((ph % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / Math.PI;
    if (u >= 1) return 0;
    return u < 0.75 ? Math.sin((u / 0.75) * Math.PI / 2) : Math.cos(((u - 0.75) / 0.25) * Math.PI / 2);
  };
  const liftL = recoveryLift(phase), liftR = recoveryLift(phase + Math.PI);
  const fk = Math.sin(phase * 3);
  const breathe = swimBreath(1, phase);
  const roll = Math.sin(phase) * 0.10 * m;
  return {
    rootX: mix(-0.08, -Math.PI / 2, m),
    // The hero's own position is 1 m under the surface. Pivot near the waist so the body rises as it tips over.
    rootY: uprightToCrawlY(m) + Math.sin(t * 0.7) * 0.02 * (1 - m) + Math.sin(phase * 2) * 0.008 * m,
    rootZ: 0.78 * m,
    torso: [0, roll, 0],
    head: [1.45 * m, -0.45 * breathe * m - roll * 0.5, 0],
    lArm: mr([0.45 + 0.15 * e, 0, -0.85], [arm(s), -0.65 * liftL, -0.30 - 0.3 * liftL], m),
    rArm: mr([0.45 - 0.15 * e, 0, 0.85], [arm(-s), 0.65 * liftR, 0.30 + 0.3 * liftR], m),
    lFore: mr([0.95, 0, 0.15], [0.18 + 0.4 * (1 - s) / 2, 0, 0], m),
    rFore: mr([0.95, 0, -0.15], [0.18 + 0.4 * (1 + s) / 2, 0, 0], m),
    lLeg: mr([0.18 + 0.22 * e, 0, -0.04], [0.16 * fk, 0, -0.04], m),
    rLeg: mr([0.18 - 0.22 * e, 0, 0.04], [-0.16 * fk, 0, 0.04], m),
    lShin: -mix(0.32 + 0.18 * (1 + kick) / 2, 0.06 + 0.10 * (1 + fk) / 2, m),
    rShin: -mix(0.32 + 0.18 * (1 - kick) / 2, 0.06 + 0.10 * (1 - fk) / 2, m),
  };
}

function uprightToCrawlY(m: number): number {
  // Compensate for the waist dropping as the rig rotates about the feet.
  const a0 = -0.08, a = mix(a0, -Math.PI / 2, m), h = 0.82;
  const waist = mix(1.02, 1.04, m);
  return waist - h * Math.cos(a);
}

/** Underwater: flat and face down, alternating flutter kicks with nearly straight legs. */
export function divePose(u: number, t: number, moving = 1): SwimPose {
  const e = Math.sin(t * 2.2);
  const fk = Math.sin(t * 5.4) * mix(0.45, 1, moving);
  const sw = Math.max(0, e) * mix(0.35, 1, moving);
  const arm = 2.95 - sw * 0.85;
  const spread = 0.28 + sw * 0.55;
  const rootX = mix(-0.08, -Math.PI / 2, u);
  return {
    rootX,
    rootY: mix(1.02, 0.72, u) - 0.82 * Math.cos(rootX) + Math.sin(t * 0.5) * 0.02,
    rootZ: 0.78 * u,
    torso: [0, 0, 0],
    head: [1.25, 0, 0],
    lArm: [arm, 0, -spread], rArm: [arm, 0, spread],
    lFore: [0.2 + 0.45 * sw, 0, 0], rFore: [0.2 + 0.45 * sw, 0, 0],
    lLeg: [0.16 * fk, 0, -0.04],
    rLeg: [-0.16 * fk, 0, 0.04],
    lShin: -(0.06 + 0.10 * (1 + fk) / 2),
    rShin: -(0.06 + 0.10 * (1 - fk) / 2),
  };
}

export function swimBreath(m: number, phase: number) {
  const TAU = Math.PI * 2;
  const bt = (((phase % (TAU * 2)) + TAU * 2) % (TAU * 2)) / (TAU * 2);
  return (bt > 0.55 && bt < 0.85 ? Math.sin(((bt - 0.55) / 0.3) * Math.PI) : 0) * m;
}

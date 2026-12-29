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

/** Dimensions of the visible hero (heroProposal.tsx), in the animated root's parent space. */
export type SwimBody = {
  /** Parent-space metres per visible-rig unit. */
  unit: number;
  /** Visible rig origin along the root's up axis. */
  offset: number;
  legH: number;
  chestDepth: number;
  /** World metres per parent-space metre. */
  outer: number;
};

export const DEFAULT_SWIM_BODY: Readonly<SwimBody> = { unit: 1.2, offset: -0.165, legH: 1, chestDepth: 1, outer: 1 };

const HIP = 0.84 * 0.932;
const torsoY = (y: number) => HIP + (y - 0.84) * 0.9757333333333335;
/** Upper chest, just below the shoulder joints (1.19). */
const TREAD_CHEST = torsoY(1.15);
/** A gentle upward slope lifts the head clear of the water without lifting the back out of it. */
const CRAWL_TILT = 0.19;

export function swimBodyFor(tall = 1, legH = 1, chestDepth = 1): SwimBody {
  return { unit: 1.2 * tall, offset: -0.165, legH, chestDepth, outer: 1 };
}

type Vec = { x: number; y: number; z: number };
type RigNode = {
  name: string;
  parent: RigNode | null;
  children: RigNode[];
  position: Vec;
  scale: Vec;
  userData: Record<string, any>;
};

/** Read this hero's own visible rig, including his age, chosen leg length and any surrounding scale. */
export function readSwimBody(root: RigNode | null, bodyLift: RigNode | null): SwimBody {
  if (!root || !bodyLift) return DEFAULT_SWIM_BODY;
  let vis = root.userData.swimVis as RigNode | undefined;
  if (!vis) {
    // The new hero is a few short levels below bodyLift; only follow those wrappers.
    for (const a of bodyLift.children) {
      for (const b of a.children) {
        for (const c of b.children) if (c.name === "nhRoot") vis = c;
      }
    }
    if (!vis) return DEFAULT_SWIM_BODY;
    root.userData.swimVis = vis;
  }
  const torso = vis.children.find((c) => c.name === "nhTorso");
  const leg = vis.children.find((c) => c.name === "nhLeg0");
  if (!torso || !leg) return DEFAULT_SWIM_BODY;

  let offset = 0, chain = 1;
  // Accumulate the vertical offsets between the root and the visible rig.
  const chainNodes: RigNode[] = [];
  for (let n: RigNode | null = vis; n && n !== root; n = n.parent) chainNodes.unshift(n);
  chain = root.scale.y;
  for (const n of chainNodes) {
    offset += n.position.y * chain;
    chain *= n.scale.y;
  }
  const stand = root.parent;
  const outer = stand?.scale.y || 1;
  const depth = torso.children[0]?.scale.z || 1;
  // nhLeg position includes the same lift as the torso, and does not change with animation offsets.
  const legH = 1 + (leg.position.y - HIP) / HIP;
  return { unit: chain, offset, legH, chestDepth: depth, outer };
}

const smooth = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
export function swimBlend(speed: number): number {
  return smooth(Math.abs(speed) / 2.6);
}

/** m: 0 treading upright, 1 front crawl. phase: stroke phase. t: slow treading phase. */
export function surfaceSwimPose(m: number, phase: number, t: number, body: SwimBody = DEFAULT_SWIM_BODY): SwimPose {
  const e = Math.sin(t * 1.35), kick = Math.cos(t * 1.35);
  const fk = Math.sin(phase * 3);
  const breathe = swimBreath(1, phase);
  const roll = Math.sin(phase) * 0.07 * m;
  // Each hand is above the surface during recovery, enters at the end of that half-cycle (waterFx splashes there),
  // and pulls underwater toward the chest during the other half.
  const crawlArm = (ph: number, sd: -1 | 1): { arm: R; fore: R } => {
    const tau = Math.PI * 2;
    const q = (((ph % tau) + tau) % tau);
    const u = q / Math.PI;
    const lift = u < 1 ? Math.sin(Math.PI * u) : 0;
    let pitch: number;
    if (u < 1) pitch = 2.7 - 0.35 * Math.cos(Math.PI * u) + 0.45 * lift;
    else {
      const v = u - 1;
      pitch = 2.7 + 0.35 * Math.cos(Math.PI * v) - 0.15 * Math.sin(Math.PI * v);
    }
    const bend = 0.1 + 0.22 * Math.abs(Math.sin(q));
    return { arm: [pitch, sd * 0.5 * lift, sd * (0.1 + 0.1 * lift)], fore: [bend, 0, 0] };
  };
  const cl = crawlArm(phase, -1), cr = crawlArm(phase + Math.PI, 1);

  // Treading: forearms sweep out and forward just under the surface.
  const treadArm = (sd: -1 | 1, q: number): R => [1.34 + 0.07 * q, 0, sd * (0.72 + 0.16 * kick * sd)];
  return {
    rootX: mix(-0.08, -Math.PI / 2 + CRAWL_TILT, m),
    rootY: uprightToCrawlY(m, body, roll) +
      (Math.sin(t * 0.7) * 0.01 * (1 - m) + Math.sin(phase * 2) * 0.006 * m) / body.outer,
    rootZ: 0.78 * m * (body.unit / 1.2),
    torso: [0, roll, 0],
    // Lift the head to breathe; the mouth must clear the surface during each breath.
    head: [(1.8 + 0.18 * breathe) * m, -0.45 * breathe * m - roll * 0.5, 0],
    lArm: mr(treadArm(-1, e), cl.arm, m),
    rArm: mr(treadArm(1, -e), cr.arm, m),
    lFore: mr([0.35, 0, 0.05], cl.fore, m),
    rFore: mr([0.35, 0, -0.05], cr.fore, m),
    lLeg: mr([0.18 + 0.22 * e, 0, -0.04], [-CRAWL_TILT + 0.025 + 0.085 * fk, 0, -0.04], m),
    rLeg: mr([0.18 - 0.22 * e, 0, 0.04], [-CRAWL_TILT + 0.025 - 0.085 * fk, 0, 0.04], m),
    lShin: -mix(0.32 + 0.18 * (1 + kick) / 2, 0.06 + 0.10 * (1 + fk) / 2, m),
    rShin: -mix(0.32 + 0.18 * (1 - kick) / 2, 0.06 + 0.10 * (1 - fk) / 2, m),
  };
}

function uprightToCrawlY(m: number, body: SwimBody, _roll: number): number {
  // The hero's own position is 1 m under the surface. Move the anchor from the upper chest to the back as he tips over.
  const a = mix(-0.08, -Math.PI / 2 + CRAWL_TILT, m);
  const legLift = (body.legH - 1) * HIP;
  const backY = torsoY(1.06), backZ = 0.162 * 0.68 * body.chestDepth;
  const y = body.offset + body.unit * (legLift + mix(TREAD_CHEST, backY, m));
  const z = body.unit * mix(0, backZ, m);
  return 1 / body.outer - (y * Math.cos(a) - z * Math.sin(a));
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

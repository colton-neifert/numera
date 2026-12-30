/** NUM-186: the hero on his knees during knee ball. */
import * as THREE from "three";
import { kneeLive, registerKneePosesReset, setKneeStandingUp } from "./kneeBallLive";
import { live } from "./live";
import { heightAt } from "./field";
import { heroOf, holderOf } from "./kneeBallSim";
import { BALL_R } from "./kneeBallRules";
import { KneeOverlay, groundKneeling, reachArm, shiftWorldY } from "./kneeOverlay";
import { applyKneeGround, calibrateKnees, easeKnee, kneeTransitionLift, stepKneeBlend, type GroundLeg } from "./kneeGround";

type R = { current: THREE.Group | null };
export type KneeJointName = "torso" | "head" | "lArm" | "rArm" | "lFore" | "rFore" | "lLeg" | "rLeg" | "lShin" | "rShin" | "lBoot" | "rBoot";
export type KneeJoints = Record<KneeJointName, R>;
export type KneePoseArgs = {
  gait: number; speed: number; hold: boolean; throwT: number; catchT: number; tackleT: number; stunT: number; t: number; seed: number; burst?: number; callT?: number;
};
export type KneePoser = (j: KneeJoints, p: KneePoseArgs) => void;

export const KNEE_JOINTS: KneeJointName[] = ["torso", "head", "lArm", "rArm", "lFore", "rFore", "lLeg", "rLeg", "lShin", "rShin", "lBoot", "rBoot"];

export function heroKneeActive() {
  return Boolean(kneeLive.playing && kneeLive.match && kneeLive.match.heroIn);
}

export function heroKneePose(t: number): KneePoseArgs | null {
  const m = kneeLive.match;
  if (!m || !heroKneeActive()) return null;
  const h = heroOf(m);
  const hold = holderOf(m) === h;
  const tackle = h.reach > 0 && h.tackleCd > 1.2 && !hold;
  const threw = !hold && !tackle && h.throwCd > 0 && m.ball.thrownBy === h.id;
  // Reaching for a pass just before it arrives.
  const incoming =
    !hold && m.ball.mode === "flight" && m.ball.thrownBy !== h.id &&
    Math.hypot(m.ball.x - h.x, m.ball.z - h.z) < 2.4;
  return {
    gait: h.gait,
    speed: h.speed,
    hold,
    throwT: threw ? Math.min(0.6, h.throwCd) : 0,
    catchT: !tackle && !threw ? (h.reach > 0 ? h.reach : incoming ? 0.3 : 0) : 0,
    tackleT: tackle ? h.reach : 0,
    stunT: h.stun,
    t,
    seed: h.id + 1,
    burst: h.burstT > 0 ? Math.min(1, h.burstT / 0.2) : 0,
    callT: h.callT,
  };
}

export type HeroKneeRefs = KneeJoints & {
  root: R;
  lHand: R;
  rHand: R;
  chest?: R;
  blob?: R;
};

export type VisibleKneeRig = {
  root: R;
  torso: R;
  head: R;
  arm: R[];
  fore: R[];
  hand: R[];
  leg: R[];
  shin: R[];
  boot: R[];
  open: R[];
  fist: R[];
  mudra: R[];
  cap: R[];
  shoulders: THREE.Vector3[];
  mounts: R[];
};

/** Palms of the visible hero, in each wrist's own space. */
export const KNEE_PALM = new THREE.Vector3(0, -0.06, -0.015);
const LEGACY_PALM = new THREE.Vector3(0, -0.065, -0.015);

type Driver = {
  overlay: KneeOverlay;
  visible: KneeOverlay;
  rig: (() => VisibleKneeRig) | null;
  args: KneePoseArgs | null;
  refs: HeroKneeRefs;
  seals: number;
  phase?: number;
  lastT?: number;
  weight?: number;
  legs?: GroundLeg[];
  legsKey?: THREE.Object3D;
  level?: number;
  visibleLegs?: GroundLeg[];
};

const drivers = new Map<THREE.Object3D, Driver>();
/** Last posed hero; the ball mesh reads his palms. */
let current: Driver | null = null;

function driverFor(refs: HeroKneeRefs): Driver | null {
  const key = refs.root.current;
  if (!key) return null;
  let d = drivers.get(key);
  if (!d) {
    d = { overlay: new KneeOverlay(), visible: new KneeOverlay(), rig: null, args: null, refs, seals: 0 };
    drivers.set(key, d);
  }
  d.refs = refs;
  return d;
}

function setArms(
  space: THREE.Object3D,
  arms: { arm: THREE.Object3D; fore: THREE.Object3D; hand: THREE.Object3D }[],
  args: KneePoseArgs,
  palm: THREE.Vector3,
) {
  if (!args.hold && args.catchT <= 0 && args.tackleT <= 0) return;
  if (args.stunT > 0 && !args.hold) return;
  if (args.throwT > 0) return;
  space.updateWorldMatrix(true, true);
  const scale = space.getWorldScale(new THREE.Vector3());
  const k = Math.abs(scale.x) || 1;
  const radius = BALL_R / k;
  const mid = arms[0]!.arm.position.clone().add(arms[1]!.arm.position).multiplyScalar(0.5);
  const len = arms.reduce((sum, a) => sum + a.fore.position.length() + palm.clone().multiply(a.hand.scale).add(a.hand.position).length(), 0) / 2;

  // The torso leans; build targets in an upright frame through the shoulders so the ball stays level in front.
  const q = space.getWorldQuaternion(new THREE.Quaternion());
  const rootQ = new THREE.Quaternion();
  let base: THREE.Object3D | null = space;
  // Use the yaw of the hero: extract forward from the space, flatten it.
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
  fwd.normalize();
  const yaw = Math.atan2(-fwd.x, -fwd.z);
  rootQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const inv = q.clone().invert();
  const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(rootQ).applyQuaternion(inv);
  void base;
  base = null;

  for (let i = 0; i < 2; i++) {
    const a = arms[i]!;
    const side = i === 0 ? -1 : 1;
    let x: number, y: number, z: number;
    if (args.tackleT > 0) {
      const w = Math.min(1, args.tackleT / 0.12);
      x = 0.2 + 0.02;
      y = -len * 0.35;
      z = -len * (0.65 + 0.3 * w);
    } else if (args.hold) {
      // Palms on the two sides of the ball, a little behind its centre line is unnecessary: exactly beside it.
      x = radius + 0.018 / k;
      y = -len * 0.48;
      const forward = args.catchT > 0 ? 0.08 * Math.min(1, args.catchT / 0.15) : 0;
      z = -(0.3 / k + radius * 0.55) * 1.0;
      // Distance sideways from each shoulder to its palm.
      const shoulderHalf = Math.abs(a.arm.position.distanceTo(mid));
      const lateral = x - shoulderHalf;
      const reach = len * 0.93;
      const avail = Math.sqrt(Math.max(0.0001, reach * reach - y * y - lateral * lateral));
      z = -Math.min(-z + forward * len, avail);
    } else {
      const w = Math.min(1, args.catchT / 0.15);
      x = radius + 0.06 / k;
      y = -len * (0.55 - 0.25 * w);
      z = -len * (0.55 + 0.25 * w);
      const m = kneeLive.match;
      if (m && m.ball.mode === "flight" && m.ball.y < 0.75) y -= len * 0.2 * w;
    }
    const target = mid.clone().add(dir(x * side, y, z));
    const beforeA = a.arm.quaternion.clone();
    const beforeF = a.fore.quaternion.clone();
    reachArm(a.arm, a.fore, a.hand, palm, target, dir(side * 1, -0.65, 0.35));
    // Blend reaching in and out; holding always keeps both hands on the ball.
    if (!args.hold) {
      const w = Math.min(1, Math.max(args.catchT, args.tackleT) / 0.15);
      a.arm.quaternion.copy(beforeA.slerp(a.arm.quaternion, w));
      a.fore.quaternion.copy(beforeF.slerp(a.fore.quaternion, w));
    }
  }
}

export function applyHeroKnee(
  refs: HeroKneeRefs,
  gear: { current: THREE.Object3D | null }[],
  poser: KneePoser,
  t: number,
  delta?: number,
) {
  const liveArgs = heroKneePose(t);
  const existing = refs.root.current ? drivers.get(refs.root.current) : undefined;
  if (!liveArgs && (!existing || !existing.phase || !existing.args || existing.phase <= 0)) return false;
  const d = driverFor(refs);
  const root = refs.root.current;
  if (!d || !root) return false;
  if (d.visible.active || d.overlay.active) restoreHeroKnee(refs);

  const prev = d.lastT;
  const dt = delta ?? (prev === undefined ? 0 : Math.max(0, t - prev));
  d.lastT = t;
  d.phase = stepKneeBlend(d.phase ?? 0, liveArgs ? 1 : 0, dt);
  if (!liveArgs && d.phase <= 0) {
    d.phase = 0;
    d.weight = 0;
    d.lastT = undefined;
    d.level = undefined;
    d.args = null;
    if (![...drivers.values()].some((other) => (other.phase ?? 0) > 0)) setKneeStandingUp(false);
    return false;
  }
  const args = liveArgs ?? { ...d.args!, speed: 0, hold: false, throwT: 0, catchT: 0, tackleT: 0, stunT: 0, t };
  d.weight = easeKnee(d.phase);
  d.args = args;
  current = d;

  const o = d.overlay;
  o.save(root);
  for (const n of KNEE_JOINTS) o.save(refs[n].current);
  o.save(refs.lHand.current);
  o.save(refs.rHand.current);
  o.save(refs.chest?.current);
  o.save(refs.blob?.current);

  poser(refs, args);
  const sourceGround = (() => {
    const legs = [
      [refs.lLeg.current, refs.lShin.current, refs.lBoot.current],
      [refs.rLeg.current, refs.rShin.current, refs.rBoot.current],
    ];
    if (d.rig || legs.some((l) => l.some((o) => !o))) return null;
    const key = legs[0]![1]!;
    if (!d.legs || d.legsKey !== key) {
      d.legs = legs.map(([hip, shin, boot]) => ({ hip: hip!, shin: shin!, boot: boot! }));
      d.legsKey = key;
    }
    return calibrateKnees(root, d.legs);
  })();
  refs.lHand.current?.quaternion.identity();
  refs.rHand.current?.quaternion.identity();
  refs.chest?.current?.quaternion.identity();

  // Upright: no leftover roll, riding tilt or spin. Keep the turn of the body itself.
  root.rotation.set(0, 0, 0);

  const torso = refs.torso.current;
  if (torso && refs.lArm.current && refs.rArm.current && refs.lFore.current && refs.rFore.current && refs.lHand.current && refs.rHand.current) {
    setArms(torso, [
      { arm: refs.lArm.current, fore: refs.lFore.current, hand: refs.lHand.current },
      { arm: refs.rArm.current, fore: refs.rFore.current, hand: refs.rHand.current },
    ], args, LEGACY_PALM);
  }
  for (const g of gear) o.hide(g.current);

  const shins = [refs.lShin.current, refs.rShin.current].filter((s): s is THREE.Group => Boolean(s));
  let dy: number;
  if (sourceGround) {
    dy = applyKneeGround(sourceGround, groundLevel(d));
    shiftWorldY(root, dy);
  } else dy = groundKneeling(root, shins, groundLevel(d), 0.065, false);

  d.level = groundLevel(d);
  const w = d.weight ?? 1;
  if (w < 1) o.blend(w, refs.blob?.current ? [refs.blob.current] : []);
  let sourceLift = 0;
  if (sourceGround && w > 0 && w < 1) {
    sourceLift = kneeTransitionLift(sourceGround, groundLevel(d));
    shiftWorldY(root, sourceLift);
  }

  if (d.rig) applyVisible(d);
  // Keep the contact shadow on the ground when the body goes down.
  if (refs.blob?.current) {
    const total = d.rig ? lastVisibleDelta + dy * w : dy * w + sourceLift;
    shiftWorldY(refs.blob.current, -total);
  }
  o.seal();
  return true;
}

let lastVisibleDelta = 0;

function groundLevel(d: Driver) {
  // After a normal exit the hero stands beside the flag man, whose ground can differ from the pitch.
  if (!heroKneeActive()) {
    const ground = heightAt(live.x, live.z);
    if (Number.isFinite(ground)) return ground;
    if (d.level !== undefined) return d.level;
  }
  return kneeLive.level;
}

function applyVisible(d: Driver) {
  lastVisibleDelta = 0;
  const v = d.rig?.();
  const args = d.args;
  if (!v || !args || !v.root.current || !v.torso.current) return;
  d.visible.restore();
  const o = d.visible;
  const src = d.refs;
  o.save(v.root.current);
  const pairs: [THREE.Group | null, THREE.Group | null][] = [
    [v.torso.current, src.torso.current],
    [v.head.current, src.head.current],
  ];
  const named = [
    [v.arm, src.lArm, src.rArm],
    [v.fore, src.lFore, src.rFore],
    [v.hand, src.lHand, src.rHand],
    [v.leg, src.lLeg, src.rLeg],
    [v.shin, src.lShin, src.rShin],
    [v.boot, src.lBoot, src.rBoot],
  ] as const;
  for (const [mine, l, r] of named) {
    pairs.push([mine[0]?.current ?? null, l.current], [mine[1]?.current ?? null, r.current]);
  }
  for (const [mine, from] of pairs) {
    if (mine && from) {
      o.save(mine);
      mine.quaternion.copy(from.quaternion);
    }
  }
  for (let i = 0; i < 2; i++) {
    const a = v.arm[i]?.current;
    const sh = v.shoulders[i];
    if (a && sh) a.position.copy(sh);
  }
  const arms = [0, 1].map((i) => ({
    arm: v.arm[i]?.current,
    fore: v.fore[i]?.current,
    hand: v.hand[i]?.current,
  }));
  if (arms.every((a) => a.arm && a.fore && a.hand)) {
    setArms(v.torso.current, arms as { arm: THREE.Object3D; fore: THREE.Object3D; hand: THREE.Object3D }[], args, KNEE_PALM);
  }
  for (let i = 0; i < 2; i++) {
    const c = v.cap[i]?.current;
    const a = v.arm[i]?.current;
    if (c && a) {
      o.save(c);
      c.position.copy(a.position);
      c.quaternion.identity().slerp(a.quaternion, 0.5);
    }
    const open = v.open[i]?.current, fist = v.fist[i]?.current, mudra = v.mudra[i]?.current;
    if (open && fist) {
      o.setVisible(open, true);
      o.setVisible(fist, false);
    }
    if (mudra) o.setVisible(mudra, false);
  }
  for (const mount of v.mounts) for (const c of mount.current?.children ?? []) o.hide(c);

  const shins = v.shin.map((s) => s.current).filter((s): s is THREE.Group => Boolean(s));
  const w = d.weight ?? 1;
  // The visible hero is a child of the source root, which has already been lowered.
  // Fit his own legs independently to the pitch.
  const complete = [0, 1].every((i) => v.leg[i]?.current && v.shin[i]?.current && v.boot[i]?.current);
  let ground = null;
  if (complete) {
    if (!d.visibleLegs || d.visibleLegs[0]!.hip !== v.leg[0]!.current) {
      d.visibleLegs = [0, 1].map((i) => ({ hip: v.leg[i]!.current!, shin: v.shin[i]!.current!, boot: v.boot[i]!.current! }));
    }
    // Apply the full kneeling rotations to the visible joints; blend afterwards.
    for (let i = 0; i < 2; i++) {
      const fromLeg = i === 0 ? src.lLeg.current : src.rLeg.current;
      const leg = d.visibleLegs[i]!.hip;
      if (fromLeg) leg.rotation.set(poseThigh(args, i), 0, i === 0 ? 0.03 : -0.03);
    }
    ground = calibrateKnees(v.root.current, d.visibleLegs);
  }
  if (ground) {
    const full = applyKneeGround(ground, groundLevel(d));
    lastVisibleDelta = full * w;
    shiftWorldY(v.root.current, lastVisibleDelta);
  } else {
    lastVisibleDelta = groundKneeling(v.root.current, shins, groundLevel(d), 0.06, false) * w;
  }
  if (w < 1) {
    const from = new Map<THREE.Object3D, THREE.Quaternion>();
    const map = (mine: THREE.Object3D | null | undefined, original: THREE.Object3D | null | undefined) => {
      const q = d.overlay.savedQuaternion(original);
      if (mine && q) from.set(mine, q);
    };
    map(v.torso.current, src.torso.current);
    map(v.head.current, src.head.current);
    for (let i = 0; i < 2; i++) {
      map(v.arm[i]?.current, (i === 0 ? src.lArm : src.rArm).current);
      map(v.fore[i]?.current, (i === 0 ? src.lFore : src.rFore).current);
      map(v.hand[i]?.current, (i === 0 ? src.lHand : src.rHand).current);
      map(v.leg[i]?.current, (i === 0 ? src.lLeg : src.rLeg).current);
      map(v.shin[i]?.current, (i === 0 ? src.lShin : src.rShin).current);
      map(v.boot[i]?.current, (i === 0 ? src.lBoot : src.rBoot).current);
    }
    o.blend(w, [v.root.current], from);
    if (ground && w > 0) {
      const lift = kneeTransitionLift(ground, groundLevel(d));
      shiftWorldY(v.root.current, lift);
      lastVisibleDelta += lift;
    }
  }
  o.seal();
}

function poseThigh(p: KneePoseArgs, i: number) {
  const move = Math.min(1, p.speed / 1.2);
  return 0.1 * (1 - move) + Math.sin(p.gait) * 0.24 * move * (i === 0 ? 1 : -1);
}

export function registerVisibleKneeHero(sourceRoot: THREE.Object3D, refs: HeroKneeRefs, rig: () => VisibleKneeRig) {
  let d = drivers.get(sourceRoot);
  if (!d) {
    d = { overlay: new KneeOverlay(), visible: new KneeOverlay(), rig, args: null, refs, seals: 0 };
    drivers.set(sourceRoot, d);
  }
  d.rig = rig;
  const mine = d;
  return () => {
    mine.visible.restore();
    if (mine.rig === rig) mine.rig = null;
  };
}

export function visibleKneeRegistered(sourceRoot: THREE.Object3D | null) {
  return Boolean(sourceRoot && drivers.get(sourceRoot)?.rig);
}

export function beginVisibleKnee(sourceRoot: THREE.Object3D | null) {
  if (sourceRoot) drivers.get(sourceRoot)?.visible.restore();
}

export function endVisibleKnee(sourceRoot: THREE.Object3D | null) {
  if (!sourceRoot) return;
  const d = drivers.get(sourceRoot);
  if (!d) return;
  if (d.overlay.active && (d.phase ?? 0) > 0) {
    // Source root already lowered; the visible body only corrects the remaining difference.
    const delta = (() => {
      applyVisible(d);
      return lastVisibleDelta;
    })();
    void delta;
  } else d.visible.restore();
}

/** True while the hero is kneeling or easing back up after a normal finish or quit. */
export function heroKneeTransition(root: THREE.Object3D | null) {
  return Boolean(root && (drivers.get(root)?.phase ?? 0) > 0);
}

/** Restore the base pose and forget the kneeling transition (load, death, travel, unmount). */
export function resetKneeRoot(root: THREE.Object3D | null) {
  if (!root) return;
  const d = drivers.get(root);
  if (!d) return;
  restoreDriver(d);
  d.phase = 0;
  d.weight = 0;
  d.lastT = undefined;
  d.level = undefined;
  d.args = null;
  if (current === d) current = null;
}

/** Put back everything the kneeling overlay changed. */
export function restoreHeroKnee(refs: Pick<HeroKneeRefs, "root">) {
  const root = refs.root.current;
  if (!root) return;
  const d = drivers.get(root);
  if (d) restoreDriver(d);
}

function restoreDriver(d: Driver) {
  d.visible.restore();
  d.overlay.restore();
}

registerKneePosesReset(() => {
  for (const root of drivers.keys()) resetKneeRoot(root);
});

export function restoreKneeRoot(root: THREE.Object3D | null, forget = false) {
  if (!root) return;
  const d = drivers.get(root);
  if (!d) return;
  restoreDriver(d);
  if (forget) {
    drivers.delete(root);
    if (current === d) current = null;
  }
}

/** World midpoint between the hero's palms, or null when he is not drawn kneeling yet. */
export function heroBallPoint(out: THREE.Vector3): THREE.Vector3 | null {
  const d = current;
  if (!d || !heroKneeActive() || !d.overlay.active) return null;
  const v = d.rig?.();
  const useVisible = Boolean(v && d.visible.active && v.hand[0]?.current && v.hand[1]?.current);
  const l = useVisible ? v!.hand[0]!.current : d.refs.lHand.current;
  const r = useVisible ? v!.hand[1]!.current : d.refs.rHand.current;
  if (!l || !r) return null;
  const palm = useVisible ? KNEE_PALM : LEGACY_PALM;
  l.updateWorldMatrix(true, false);
  r.updateWorldMatrix(true, false);
  const a = l.localToWorld(palm.clone());
  const b = r.localToWorld(palm.clone());
  return out.copy(a).add(b).multiplyScalar(0.5);
}

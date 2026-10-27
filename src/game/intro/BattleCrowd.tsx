import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { flipPose } from "../world3d/fangFlip";

/**
 * Run 154 DAD_BATTLE redo (Payton): the two armies are alive. Every soldier and Fang is an articulated instanced
 * figure (legs, body, arms, head; one draw call per part per tier) driven each frame from the battle clock:
 *  - the charge: each unit sets off on its own beat, accelerates to its own top speed and strides with legs whose
 *    phase comes from the distance actually covered, so feet never slide and nobody runs in place or in lockstep;
 *  - the melee: front ranks pair up and duel (wind-up and strike, shield blocks, staggers, knock-downs and getting
 *    back up, bloodless); ranks behind press and brandish;
 *  - some Fangs do real tucked backflips during the charge (shared with the in-game Fangs, fangFlip.ts).
 * Near units (the middle of the field) get faces, hair, helmets or bare heads, beards, varied tunics, builds and
 * shields; lizard and gray-wolf Fangs vary in shade, build, crest/ears. Far units use a cheaper part set and are
 * re-posed every third frame (staggered), so the whole field stays iPad-fast.
 */
type Kind = 0 | 1 | 2; // soldier, lizard, wolf
type Unit = {
  x: number;
  z: number;
  s: number;
  wide: number;
  seed: number;
  kind: Kind;
  dir: 1 | -1; // +1 runs toward -z (soldiers), -1 toward +z (Fangs)
  goal: number;
  delay: number;
  vmax: number;
  acc: number;
  stride: number;
  period: number;
  phase: number;
  flipAt: number;
  front: boolean;
};

const rnd = (seed: number, k: number) => Math.abs(Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1;
export const MEET = 1.5;
const RANK = 1.7;

function layout(side: 1 | -1, near: number, far: number, avoid: (x: number, z: number) => boolean): Unit[] {
  const out: Unit[] = [];
  let seed = side > 0 ? 1 : 50000;
  let row = 0;
  for (let z = near; Math.abs(z) < far; z += side * 2.1 * (1 + Math.abs(z) / 80), row++) {
    const half = 46 + Math.abs(z) * 2.6;
    const step = 1.9 * (1 + Math.abs(z) / 70);
    for (let x = -half; x <= half; x += step) {
      seed++;
      const jx = x + (rnd(seed, 1) - 0.5) * 1.1;
      const jz = z + (rnd(seed, 2) - 0.5) * 1.0;
      if (avoid(jx, jz)) continue;
      const kind: Kind = side > 0 ? 0 : rnd(seed, 11) < 0.62 ? 1 : 2;
      const dir = side > 0 ? 1 : -1;
      // Rows close up into a tight melee: rank k stops k*RANK behind the meeting line (plus a little jitter).
      const goal = MEET + dir * (0.75 + Math.min(row, 24) * RANK * (0.9 + rnd(seed, 12) * 0.25)) + (rnd(seed, 13) - 0.5) * 0.5;
      out.push({
        x: jx,
        z: jz,
        s: 0.86 + rnd(seed, 3) * 0.3,
        wide: 0.85 + rnd(seed, 14) * 0.35,
        seed,
        kind,
        dir: dir as 1 | -1,
        goal,
        delay: rnd(seed, 15) * 0.35 + row * 0.035,
        vmax: (kind === 2 ? 7.2 : 5.6) + rnd(seed, 16) * 2.6,
        acc: 5 + rnd(seed, 17) * 4,
        stride: 1.25 + rnd(seed, 18) * 0.45,
        period: 1.0 + rnd(seed, 19) * 0.8,
        phase: rnd(seed, 20),
        flipAt: kind !== 0 && rnd(seed, 21) < 0.07 ? 0.6 + rnd(seed, 22) * 2.4 : -1,
        front: row < 3,
      });
    }
  }
  return out;
}

/** Distance covered `tc` s after setting off: accelerate to vmax, cruise, ease the last metre to the goal. */
function travel(u: Unit, tc: number) {
  const D = Math.abs(u.goal - u.z);
  if (tc <= 0) return { d: 0, v: 0, arrive: Infinity };
  const ta = u.vmax / u.acc;
  const da = 0.5 * u.acc * ta * ta;
  let d: number;
  let v: number;
  if (tc < ta) {
    d = 0.5 * u.acc * tc * tc;
    v = u.acc * tc;
  } else {
    d = da + u.vmax * (tc - ta);
    v = u.vmax;
  }
  const arrive = D <= da ? Math.sqrt((2 * D) / u.acc) : ta + (D - da) / u.vmax;
  if (d >= D) return { d: D, v: 0, arrive };
  if (D - d < 1.2) v *= 0.35 + 0.65 * ((D - d) / 1.2);
  return { d, v, arrive };
}

type Pose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number; // body pitch (+ forward)
  fall: number; // knock-down pitch about the feet (back)
  legL: number;
  legR: number;
  armL: number;
  armR: number;
  armRz: number;
  head: number;
  sy: number;
  flip: number; // flip rotation about the middle
};

function pose(u: Unit, t: number, out: Pose) {
  const tc = t - u.delay;
  const tr = travel(u, tc);
  const r = (k: number) => rnd(u.seed, k);
  out.x = u.x;
  out.z = u.z - u.dir * tr.d;
  out.y = 0;
  out.yaw = u.dir > 0 ? 0 : Math.PI;
  out.fall = 0;
  out.flip = 0;
  out.sy = 1;
  out.armRz = 0;
  out.head = 0;
  const run = Math.min(1, tr.v / 6);
  if (tc <= 0) {
    // Ready, weapons up, a little restless (each on its own breath).
    const b = Math.sin(t * (1.6 + r(30)) + r(31) * 6);
    out.lean = 0.05;
    out.legL = 0.05;
    out.legR = -0.05;
    out.armR = 0.8 + b * 0.12 - (r(32) < 0.3 ? 3.0 : 0);
    out.armL = 0.7;
    out.y = 0;
    return;
  }
  if (tc < tr.arrive) {
    // Stride from distance covered: no sliding feet.
    const ph = (tr.d / u.stride) * Math.PI;
    const sw = Math.sin(ph) * (0.25 + 0.6 * run);
    out.legL = sw;
    out.legR = -sw;
    out.armL = 0.6 - sw * 0.4;
    out.armR = 0.7 + sw * 0.5;
    out.lean = 0.12 + 0.28 * run;
    out.y = Math.abs(Math.cos(ph)) * 0.1 * run;
    if (u.flipAt > 0) {
      const fu = (tc - u.flipAt) / 1.05;
      if (fu > 0 && fu < 1) {
        const f = flipPose(fu, 1.9, 0.85);
        out.y = f.y;
        out.flip = f.rot;
        out.sy = f.sy;
        out.legL = out.legR = -1.2 * f.tuck;
        out.armL = out.armR = 1.2 * f.tuck + 0.3;
      }
    }
    return;
  }
  // Melee: one action per cycle, chosen per unit per cycle.
  const ft = tc - tr.arrive;
  const c = ft / u.period + u.phase;
  const n = Math.floor(c);
  const k = c - n;
  const pick = rnd(u.seed * 7 + n, 40);
  out.legL = 0.25;
  out.legR = -0.2;
  out.lean = 0.15;
  out.armL = 0.8;
  out.armR = 0.7;
  out.x += Math.sin(t * 1.3 + r(41) * 6) * 0.15;
  out.yaw += (r(42) - 0.5) * 0.5;
  const front = u.front || pick < 0.5;
  if (!front) {
    // Pressing behind: brandish, shout, shuffle.
    out.armR = -2.2 - Math.sin(t * (3 + r(43) * 2) + r(44) * 6) * 0.5;
    out.y = Math.abs(Math.sin(t * 4 + r(45) * 6)) * 0.06;
    return;
  }
  const prevDown = rnd(u.seed * 7 + n - 1, 40) > 0.94;
  if (prevDown) {
    // Getting back up from last cycle's knock-down.
    const g = Math.min(1, k / 0.55);
    out.fall = 1.45 * (1 - g * g * (3 - 2 * g));
    out.legL = 0.9 * (1 - g);
    out.legR = 0.5 * (1 - g);
    return;
  }
  if (pick < 0.56) {
    // Attack: wind up over the shoulder, a fast strike, recover.
    if (k < 0.38) out.armR = 0.7 - (k / 0.38) * 3.3;
    else if (k < 0.5) out.armR = -2.6 + ((k - 0.38) / 0.12) * 3.9;
    else out.armR = 1.3 - ((k - 0.5) / 0.5) * 0.6;
    out.armRz = k > 0.38 && k < 0.6 ? -0.5 : 0;
    out.lean = k > 0.38 && k < 0.6 ? 0.42 : 0.12;
    out.z -= u.dir * (k > 0.38 && k < 0.6 ? 0.3 : 0);
  } else if (pick < 0.8) {
    // Block: shield (or forearm) up, braced back.
    const b = Math.sin(Math.min(1, k / 0.25) * Math.PI * 0.5) * (k > 0.8 ? (1 - k) / 0.2 : 1);
    out.armL = 0.8 + b * 0.9;
    out.lean = 0.1 - b * 0.2;
    out.legL = 0.4;
  } else if (pick < 0.94) {
    // Stagger: knocked back a step, arms flung.
    const s = Math.sin(Math.min(1, k / 0.6) * Math.PI);
    out.lean = -0.4 * s;
    out.z += u.dir * 0.55 * s;
    out.armL = -0.4 - s * 0.9;
    out.armR = -0.3 - s * 0.9;
    out.head = 0.3 * s;
  } else {
    // Knock-down: over onto the back (soft, no blood), lies there into the next cycle.
    const g = Math.min(1, k / 0.22);
    out.fall = 1.45 * g * g;
    out.legL = 0.9 * g;
    out.legR = 0.5 * g;
    out.armL = -1.4 * g;
    out.armR = -1.6 * g;
    out.z += u.dir * 0.5 * g;
  }
}

type Bone = "root" | "body" | "head" | "legL" | "legR" | "armL" | "armR" | "tail";
type Part = { geo: THREE.BufferGeometry; bone: Bone; at: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number]; color: (r: (k: number) => number) => string; hide?: (r: (k: number) => number) => boolean };

const HIP = 0.62;
const SHO = 1.3;
const NECK = 1.42;
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
function rotM(m: THREE.Matrix4, x: number, y: number, z: number, px = 0, py = 0, pz = 0) {
  _e.set(x, y, z, "YXZ");
  _q.setFromEuler(_e);
  return m.compose(_v.set(px, py, pz), _q, ONE);
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

class Rig {
  root = new THREE.Matrix4();
  body = new THREE.Matrix4();
  head = new THREE.Matrix4();
  legL = new THREE.Matrix4();
  legR = new THREE.Matrix4();
  armL = new THREE.Matrix4();
  armR = new THREE.Matrix4();
  tail = new THREE.Matrix4();
  private t = new THREE.Matrix4();
  private t2 = new THREE.Matrix4();
  set(u: Unit, p: Pose) {
    // Root: position, yaw, knock-down about the feet, then the flip about the middle, then size.
    rotM(this.root, 0, p.yaw, 0, p.x, p.y, p.z);
    if (p.fall) this.root.multiply(rotM(this.t, p.fall, 0, 0));
    if (p.flip) {
      this.root.multiply(this.t.makeTranslation(0, 0.85, 0));
      this.root.multiply(rotM(this.t2, p.flip, 0, 0));
      this.root.multiply(this.t.makeTranslation(0, -0.85, 0));
    }
    this.root.multiply(this.t.makeScale(u.s * u.wide, u.s * p.sy, u.s));
    // Body pitches forward about the hips (game forward is -z: forward lean is a negative x turn).
    this.body.copy(this.root).multiply(this.t.makeTranslation(0, HIP, 0)).multiply(rotM(this.t2, -p.lean, 0, 0)).multiply(this.t.makeTranslation(0, -HIP, 0));
    this.head.copy(this.body).multiply(this.t.makeTranslation(0, NECK, 0)).multiply(rotM(this.t2, p.head, 0, 0));
    this.legL.copy(this.root).multiply(rotM(this.t, -p.legL, 0, 0, -0.12, HIP, 0));
    this.legR.copy(this.root).multiply(rotM(this.t, -p.legR, 0, 0, 0.12, HIP, 0));
    this.armL.copy(this.body).multiply(rotM(this.t, p.armL, 0, 0.12, -0.33, SHO, 0));
    this.armR.copy(this.body).multiply(rotM(this.t, p.armR, 0, -0.12 + p.armRz, 0.33, SHO, 0));
    this.tail.copy(this.body).multiply(rotM(this.t, -1.1 + Math.sin(p.legL * 2) * 0.2, Math.sin(p.legL) * 0.4, 0, 0, 0.7, 0.18));
  }
}

function Tier({ units, parts, t, every }: { units: Unit[]; parts: Part[]; t: { current: number }; every: number }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const mats = useMemo(() => parts.map(() => new THREE.MeshLambertMaterial({ color: "#ffffff" })), [parts]);
  const locals = useMemo(
    () => parts.map((p) => new THREE.Matrix4().compose(new THREE.Vector3(...p.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))), new THREE.Vector3(...(p.scale ?? [1, 1, 1])))),
    [parts],
  );
  const hidden = useMemo(() => parts.map((p) => units.map((u) => (p.hide ? p.hide((k) => rnd(u.seed, k)) : false))), [parts, units]);
  const frame = useRef(0);
  const rig = useMemo(() => new Rig(), []);
  const ps = useMemo<Pose>(() => ({ x: 0, y: 0, z: 0, yaw: 0, lean: 0, fall: 0, legL: 0, legR: 0, armL: 0, armR: 0, armRz: 0, head: 0, sy: 1, flip: 0 }), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useLayoutEffect(() => {
    const c = new THREE.Color();
    parts.forEach((p, pi) => {
      const im = refs.current[pi];
      if (!im) return;
      units.forEach((u, i) => im.setColorAt(i, c.set(p.color((k) => rnd(u.seed, k)))));
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    });
    frame.current = 0;
  }, [units, parts]);
  useFrame(() => {
    const f = frame.current++;
    const all = f < 2;
    for (let i = 0; i < units.length; i++) {
      if (!all && every > 1 && (i + f) % every !== 0) continue;
      const u = units[i]!;
      pose(u, t.current, ps);
      rig.set(u, ps);
      for (let pi = 0; pi < parts.length; pi++) {
        const im = refs.current[pi];
        if (!im) continue;
        if (hidden[pi]![i]) {
          ZERO.toArray(im.instanceMatrix.array as Float32Array, i * 16);
          continue;
        }
        m.multiplyMatrices(rig[parts[pi]!.bone], locals[pi]!);
        m.toArray(im.instanceMatrix.array as Float32Array, i * 16);
      }
    }
    for (const im of refs.current) if (im) im.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {parts.map((p, i) => (
        <instancedMesh key={i} ref={(el) => { refs.current[i] = el; }} args={[p.geo, mats[i], units.length]} frustumCulled={false} />
      ))}
    </>
  );
}

const TUNICS = ["#4a5a6a", "#5a4a3a", "#3a4a5a", "#6a5a4a", "#4a3a3a", "#3a5040", "#5a5a62", "#6a3a3a", "#3a3a5a", "#5a6a4a"];
const HELMS = ["#9aa0a8", "#8a9098", "#b0a890", "#7a8088", "#a8acb4", "#8a7a5a"];
const SKINS = ["#e8c4a0", "#d8a880", "#c08a60", "#8a5a3a", "#f0d0b0", "#a8784e"];
const HAIRS = ["#2a1a10", "#5a3a1a", "#8a5a2a", "#c8a060", "#1a1a1a", "#7a3a1a", "#9a9a9a"];
const SHIELDS = ["#8a3030", "#30508a", "#7a6a30", "#5a5a62", "#3a6a3a", "#6a3a6a"];
const LIZ = ["#3e6a34", "#4a7a38", "#2e5a30", "#56803c", "#3a6044", "#5a7a2e"];
const WOLF = ["#7a7a80", "#6a6a70", "#8a8a8e", "#5a5a60", "#9a9498"];
const pick = <T,>(a: T[], u: number) => a[Math.floor(u * a.length) % a.length]!;

export function BattleCrowd({ t }: { t: { current: number } }) {
  const geo = useMemo(
    () => ({
      leg: new THREE.BoxGeometry(0.17, 0.62, 0.18).translate(0, -0.31, 0),
      body: new THREE.CylinderGeometry(0.25, 0.3, 0.78, 7).translate(0, 0.39, 0),
      arm: new THREE.BoxGeometry(0.11, 0.58, 0.12).translate(0, -0.29, 0),
      head: new THREE.SphereGeometry(0.19, 8, 6),
      hair: new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helm: new THREE.SphereGeometry(0.225, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55),
      eyes: new THREE.BoxGeometry(0.17, 0.045, 0.03),
      beard: new THREE.BoxGeometry(0.17, 0.1, 0.06),
      blade: new THREE.BoxGeometry(0.05, 0.85, 0.02).translate(0, -0.42, 0),
      shield: new THREE.CylinderGeometry(0.27, 0.27, 0.05, 8),
      lzBody: new THREE.CapsuleGeometry(0.28, 0.5, 2, 7).translate(0, 0.5, 0),
      lzHead: new THREE.BoxGeometry(0.28, 0.24, 0.48),
      lzEyes: new THREE.BoxGeometry(0.3, 0.05, 0.05),
      tail: new THREE.ConeGeometry(0.15, 1.0, 5).translate(0, -0.5, 0),
      bushy: new THREE.ConeGeometry(0.2, 0.8, 6).translate(0, -0.4, 0),
      crest: new THREE.ConeGeometry(0.07, 0.3, 4),
      ear: new THREE.ConeGeometry(0.06, 0.18, 4),
      claw: new THREE.ConeGeometry(0.06, 0.34, 4).translate(0, -0.17, 0),
    }),
    [],
  );
  // Soldier: near tier has faces, hair (bare-headed ~30%), helmets, beards; far tier the essentials.
  const bare = (r: (k: number) => number) => r(8) < 0.3;
  const soldierNear = useMemo<Part[]>(
    () => [
      { geo: geo.leg, bone: "legL", at: [0, 0, 0], color: (r) => (r(5) < 0.5 ? "#3d4a62" : "#4a3a2a") },
      { geo: geo.leg, bone: "legR", at: [0, 0, 0], color: (r) => (r(5) < 0.5 ? "#3d4a62" : "#4a3a2a") },
      { geo: geo.body, bone: "body", at: [0, HIP, 0], color: (r) => pick(TUNICS, r(6)) },
      { geo: geo.arm, bone: "armL", at: [0, 0, 0], color: (r) => pick(TUNICS, r(6)) },
      { geo: geo.arm, bone: "armR", at: [0, 0, 0], color: (r) => pick(TUNICS, r(6)) },
      { geo: geo.head, bone: "head", at: [0, 0.2, 0], color: (r) => pick(SKINS, r(7)) },
      { geo: geo.hair, bone: "head", at: [0, 0.22, 0.02], scale: [1.02, 1, 1.05], color: (r) => pick(HAIRS, r(9)) },
      { geo: geo.helm, bone: "head", at: [0, 0.25, 0], color: (r) => pick(HELMS, r(10)), hide: bare },
      { geo: geo.eyes, bone: "head", at: [0, 0.22, -0.17], color: () => "#1a1410" },
      { geo: geo.beard, bone: "head", at: [0, 0.1, -0.16], color: (r) => pick(HAIRS, r(9)), hide: (r) => r(12) > 0.35 },
      { geo: geo.blade, bone: "armR", at: [0, -0.55, -0.05], rot: [1.2, 0, 0], color: (r) => (r(13) < 0.8 ? "#d8dce4" : "#8a6a3a") },
      { geo: geo.shield, bone: "armL", at: [0, -0.42, -0.1], rot: [Math.PI / 2, 0, 0], color: (r) => pick(SHIELDS, r(14)), hide: (r) => r(15) < 0.15 },
    ],
    [geo],
  );
  const soldierFar = useMemo<Part[]>(() => [soldierNear[0]!, soldierNear[1]!, soldierNear[2]!, soldierNear[4]!, soldierNear[5]!, { ...soldierNear[7]!, hide: undefined }, soldierNear[10]!], [soldierNear]);
  const fangNear = useMemo<Part[]>(() => {
    const wolf = (r: (k: number) => number) => r(11) >= 0.62;
    const lizard = (r: (k: number) => number) => r(11) < 0.62;
    const skin = (r: (k: number) => number) => (wolf(r) ? pick(WOLF, r(6)) : pick(LIZ, r(6)));
    return [
      { geo: geo.leg, bone: "legL", at: [0, 0, 0], scale: [1.4, 1, 1.3], color: skin },
      { geo: geo.leg, bone: "legR", at: [0, 0, 0], scale: [1.4, 1, 1.3], color: skin },
      { geo: geo.lzBody, bone: "body", at: [0, HIP - 0.1, 0], color: skin },
      { geo: geo.arm, bone: "armL", at: [0, 0, 0], scale: [1.3, 1.05, 1.3], color: skin },
      { geo: geo.arm, bone: "armR", at: [0, 0, 0], scale: [1.3, 1.05, 1.3], color: skin },
      { geo: geo.lzHead, bone: "head", at: [0, 0.16, -0.12], scale: [1, 1, 1.0], color: (r) => (wolf(r) ? pick(WOLF, r(7)) : pick(LIZ, r(7))) },
      { geo: geo.lzEyes, bone: "head", at: [0, 0.24, -0.2], color: (r) => (wolf(r) ? "#e8c040" : "#e8e040") },
      { geo: geo.crest, bone: "head", at: [0, 0.36, 0.02], color: () => "#a8b860", hide: wolf },
      { geo: geo.ear, bone: "head", at: [-0.1, 0.36, 0.04], color: (r) => pick(WOLF, r(7)), hide: lizard },
      { geo: geo.ear, bone: "head", at: [0.1, 0.36, 0.04], color: (r) => pick(WOLF, r(7)), hide: lizard },
      { geo: geo.tail, bone: "tail", at: [0, 0, 0], color: skin, hide: wolf },
      { geo: geo.bushy, bone: "tail", at: [0, 0, 0], color: skin, hide: lizard },
      { geo: geo.blade, bone: "armR", at: [0, -0.55, -0.05], rot: [1.2, 0, 0], color: () => "#8a8e96", hide: (r) => r(16) < 0.4 },
      { geo: geo.claw, bone: "armL", at: [0, -0.58, -0.04], rot: [0.5, 0, 0], color: () => "#efe6cc" },
    ];
  }, [geo]);
  const fangFar = useMemo<Part[]>(() => [fangNear[0]!, fangNear[1]!, fangNear[2]!, fangNear[4]!, fangNear[5]!, fangNear[10]!, fangNear[11]!], [fangNear]);

  // Close-up actors stand at |x| < 9, z 8..17 (soldiers) and z -9..-14 (Fangs): keep that ground clear.
  const tiers = useMemo(() => {
    const sAll = layout(1, 9, 140, (x, z) => Math.abs(x) < 9 && z < 17);
    const fAll = layout(-1, -10, 140, (x, z) => Math.abs(x) < 9 && z > -15);
    const near = (u: Unit) => Math.abs(u.z) < 34 && Math.abs(u.x) < 40;
    return { sNear: sAll.filter(near), sFar: sAll.filter((u) => !near(u)), fNear: fAll.filter(near), fFar: fAll.filter((u) => !near(u)) };
  }, []);
  return (
    <>
      <Tier units={tiers.sNear} parts={soldierNear} t={t} every={1} />
      <Tier units={tiers.fNear} parts={fangNear} t={t} every={1} />
      <Tier units={tiers.sFar} parts={soldierFar} t={t} every={3} />
      <Tier units={tiers.fFar} parts={fangFar} t={t} every={3} />
    </>
  );
}

export function crowdCount() {
  return layout(1, 9, 140, (x, z) => Math.abs(x) < 9 && z < 17).length + layout(-1, -10, 140, (x, z) => Math.abs(x) < 9 && z > -15).length;
}

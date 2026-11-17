/**
 * Run 245 (night block): the GIANT MOSSY BEETLE, Green Forest's boss (Payton's temple plan, docs/temple-plan.md).
 * Bloodless bug: a mossy green shell with bark-brown edges, a forked horn, two stubby tan jaws, six legs.
 * It uses the same fight rules as every temple warden (FoeBody in WorldCanvas); only the body, name and tip are new.
 * Foes face -z in this game, so the model is built facing +z and turned half way round. Poses come from the shared FangPose set: tell/hiss/yell rear up and open the shell halves, swipe butts forward,
 * sit/lean is the tired window (belly low, legs splayed), guard tucks in, walk/chase/gallop scurry.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const BEETLE_WORLD = "grove";
export const BEETLE_NAME = "Giant Mossy Beetle";
export const BEETLE_TIP =
  "That's the Giant Mossy Beetle! Its shell pops open right before it butts you. Hop back, then hit it when it plops down tired.";

/** True when this foe is Green Forest's boss (the warden at the end of the temple). */
export function isBeetleBoss(worldId: string, kind: string) {
  return worldId === BEETLE_WORLD && kind === "warden";
}

const SHELL = "#2f6a52";
const SHELL_DARK = "#24543f";
const BARK = "#4a3422";
const MOSS = "#b4d860";
const MOSS_DARK = "#8cb446";
const JAW = "#d2bd8a";
const HORN = "#8a6a3a";
const HEAD = "#6e5230";
const EYE = "#e8f070";

/** Half shells: the cut plane is x = 0 (right half has x >= 0). */
function halfShell(right: boolean) {
  return new THREE.SphereGeometry(0.62, 20, 12, right ? Math.PI / 2 : -Math.PI / 2, Math.PI);
}
const SHELL_R = halfShell(true);
const SHELL_L = halfShell(false);

type LegSpec = { z: number; side: 1 | -1; phase: number; len: number };
const LEGS: LegSpec[] = [
  { z: 0.55, side: 1, phase: 0, len: 1 },
  { z: 0.55, side: -1, phase: Math.PI, len: 1 },
  { z: 0.05, side: 1, phase: Math.PI, len: 1.12 },
  { z: 0.05, side: -1, phase: 0, len: 1.12 },
  { z: -0.5, side: 1, phase: 0, len: 1.05 },
  { z: -0.5, side: -1, phase: Math.PI, len: 1.05 },
];

const TUFTS: [number, number, number, number, number][] = [
  // x, z, size, flatten, shade (0 light, 1 dark)
  [0.0, 0.1, 0.2, 0.45, 0],
  [-0.28, 0.4, 0.16, 0.5, 1],
  [0.3, -0.1, 0.18, 0.45, 0],
  [-0.22, -0.35, 0.17, 0.5, 0],
  [0.2, -0.5, 0.14, 0.5, 1],
  [0.05, 0.55, 0.13, 0.5, 0],
  [-0.4, 0.0, 0.12, 0.55, 1],
];

export function MossyBeetle({
  pose = "walk",
  poseRef,
  act,
  seed = 0,
}: {
  pose?: FangPose;
  poseRef?: MutableRefObject<FangPose>;
  act?: FighterAct;
  seed?: number;
}) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const shellL = useRef<THREE.Group>(null);
  const shellR = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const feel = useRef({ phase: seed * 1.3, open: 0, rear: 0, low: 0, butt: 0, tuck: 0, shake: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const scurry = now === "chase" || now === "gallop" ? 13 : now === "walk" || now === "swipe" ? 6.2 : now === "tell" || now === "hiss" || now === "yell" ? 10 : 1.4;
    f.phase += dt * scurry;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.open = ease(f.open, warn ? 1 : 0, 9);
    f.rear = ease(f.rear, warn ? 1 : 0, 7);
    f.low = ease(f.low, tired ? 1 : now === "guard" ? 0.6 : 0, 6);
    f.butt = ease(f.butt, now === "swipe" ? 1 : 0, 14);
    f.tuck = ease(f.tuck, now === "guard" ? 1 : 0, 8);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 10);

    const t = f.phase;
    if (root.current) {
      root.current.position.y = -f.low * 0.2 + (now === "idle" ? Math.sin(t * 1.4) * 0.015 : Math.abs(Math.sin(t * 0.5)) * 0.03);
      root.current.rotation.z = f.shake * Math.sin(t * 40) * 0.08;
    }
    if (body.current) {
      body.current.rotation.x = -f.rear * 0.42 + f.butt * 0.22;
      body.current.position.z = f.butt * 0.28;
      body.current.scale.set(1 + f.low * 0.06, 1 - f.low * 0.12, 1 + f.low * 0.04);
    }
    const pop = f.open * 0.55 - f.tuck * 0.05;
    if (shellR.current) shellR.current.rotation.z = -pop;
    if (shellL.current) shellL.current.rotation.z = pop;
    if (head.current) {
      head.current.rotation.x = f.butt * 0.5 - f.rear * 0.15 + f.low * 0.35 + Math.sin(t * 0.8) * 0.03;
      head.current.position.y = f.low * -0.06;
    }
    LEGS.forEach((L, i) => {
      const g = legs.current[i];
      if (!g) return;
      const swing = Math.sin(t + L.phase) * (scurry > 3 ? 0.45 : 0.05);
      const lift = Math.max(0, Math.cos(t + L.phase)) * (scurry > 3 ? 0.25 : 0);
      g.rotation.y = swing * 0.8;
      g.rotation.z = L.side * (0.08 + f.low * 0.3 - f.tuck * 0.3 - lift);
    });
  });

  return (
    <group rotation={[0, Math.PI, 0]}>
    <group ref={root} scale={1.3}>
      <group ref={body}>
        {/* belly + bark-brown under rim */}
        <mesh position={[0, 0.42, 0]} scale={[1.02, 0.5, 1.24]} castShadow>
          <sphereGeometry args={[0.6, 16, 10]} />
          <meshLambertMaterial color={BARK} />
        </mesh>
        {/* two shell halves that pop open */}
        <group ref={shellR} position={[0.0, 0.5, 0]}>
          <mesh geometry={SHELL_R} position={[0, 0.0, 0]} scale={[1, 0.92, 1.25]} castShadow>
            <meshLambertMaterial color={SHELL} side={THREE.DoubleSide} />
          </mesh>
          {TUFTS.filter((_, i) => i % 2 === 0).map(([x, z, s, fl, sh], i) => (
            <mesh key={i} position={[Math.abs(x) + 0.06, 0.5 - Math.abs(x) * 0.6 - Math.abs(z) * 0.12, z]} scale={[1, fl, 1]}>
              <sphereGeometry args={[s, 8, 6]} />
              <meshLambertMaterial color={sh ? MOSS_DARK : MOSS} />
            </mesh>
          ))}
        </group>
        <group ref={shellL} position={[0.0, 0.5, 0]}>
          <mesh geometry={SHELL_L} position={[0, 0.0, 0]} scale={[1, 0.92, 1.25]} castShadow>
            <meshLambertMaterial color={SHELL_DARK} side={THREE.DoubleSide} />
          </mesh>
          {TUFTS.filter((_, i) => i % 2 === 1).map(([x, z, s, fl, sh], i) => (
            <mesh key={i} position={[-Math.abs(x) - 0.06, 0.5 - Math.abs(x) * 0.6 - Math.abs(z) * 0.12, z]} scale={[1, fl, 1]}>
              <sphereGeometry args={[s, 8, 6]} />
              <meshLambertMaterial color={sh ? MOSS_DARK : MOSS} />
            </mesh>
          ))}
        </group>
        {/* the back seam, so it reads as two shell halves */}
        <mesh position={[0, 1.06, -0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.55, 1]}>
          <cylinderGeometry args={[0.018, 0.018, 0.9, 6]} />
          <meshLambertMaterial color={BARK} />
        </mesh>
        {/* head */}
        <group ref={head} position={[0, 0.55, 0.82]}>
          <mesh scale={[1.05, 0.9, 1]} castShadow>
            <sphereGeometry args={[0.36, 14, 10]} />
            <meshLambertMaterial color={HEAD} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.18, 0.12, 0.27]}>
                <sphereGeometry args={[0.095, 8, 6]} />
                <meshBasicMaterial color={EYE} toneMapped={false} />
              </mesh>
              <mesh position={[s * 0.19, 0.12, 0.35]}>
                <sphereGeometry args={[0.045, 6, 5]} />
                <meshBasicMaterial color="#1c2610" />
              </mesh>
              <mesh position={[s * 0.13, -0.08, 0.42]} rotation={[Math.PI / 2, 0, s * -0.55]} castShadow>
                <coneGeometry args={[0.09, 0.42, 7]} />
                <meshLambertMaterial color={JAW} />
              </mesh>
              <mesh position={[s * 0.1, 0.34, 0.08]} rotation={[-0.3, 0, s * 0.35]}>
                <cylinderGeometry args={[0.012, 0.012, 0.5, 5]} />
                <meshLambertMaterial color={BARK} />
              </mesh>
              <mesh position={[s * 0.18, 0.6, 0.0]}>
                <sphereGeometry args={[0.04, 6, 5]} />
                <meshLambertMaterial color={MOSS} />
              </mesh>
            </group>
          ))}
          {/* forked horn */}
          <mesh position={[0, 0.27, 0.18]} rotation={[0.7, 0, 0]} castShadow>
            <coneGeometry args={[0.07, 0.4, 7]} />
            <meshLambertMaterial color={HORN} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={`f${s}`} position={[s * 0.07, 0.42, 0.34]} rotation={[0.9, 0, s * -0.5]}>
              <coneGeometry args={[0.035, 0.2, 6]} />
              <meshLambertMaterial color={HORN} />
            </mesh>
          ))}
        </group>
      </group>
      {/* six legs (outside the body group so rearing does not lift the feet off the ground) */}
      {LEGS.map((L, i) => (
        <group key={i} position={[L.side * 0.52, 0.5, L.z * 0.9]}>
          <group ref={(g) => { legs.current[i] = g; }} scale={[L.side, 1, 1]}>
            <Limb a={[0, 0]} b={[0.4 * L.len, 0.16]} r0={0.085} r1={0.07} color={SHELL_DARK} />
            <Limb a={[0.4 * L.len, 0.16]} b={[0.66 * L.len, -0.5]} r0={0.07} r1={0.045} color={BARK} />
          </group>
        </group>
      ))}
    </group>
    </group>
  );
}

/** A tapered stick between two points in the leg's x/y plane. */
function Limb({ a, b, r0, r1, color }: { a: [number, number]; b: [number, number]; r0: number; r1: number; color: string }) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  return (
    <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]} rotation={[0, 0, -Math.atan2(dx, dy)]} castShadow>
      <cylinderGeometry args={[r1, r0, len, 7]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

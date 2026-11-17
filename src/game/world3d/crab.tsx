/**
 * Run 246 (night block): the GIANT CRAB, Blue Lake's boss (Payton's temple plan). Bloodless: a coral-orange shell with
 * pale spots, stalk eyes, two big pincers, eight sideways-bent legs. Same fight rules as every temple warden; only the
 * body, name and tip are new (see templeBoss.tsx). Built facing +z and turned round, because foes face -z here.
 * Poses: tell/hiss/yell raise both pincers high (the warning), swipe snaps a pincer forward, sit/lean flops flat (the
 * tired window), guard tucks the pincers in front, walk/chase/gallop scuttle.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const CRAB_NAME = "Giant Crab";
export const CRAB_TIP =
  "That's the Giant Crab! It lifts both claws high right before it snaps. Hop back, then hit it when it flops down tired.";

const SHELL = "#f06c3a";
const SHELL_DARK = "#b84a2a";
const BELLY = "#f0d8a8";
const SPOT = "#f6c8a0";
const EYE = "#fff6c8";

const CLAWS = [1, -1] as const;
const LEG_Z = [0.5, 0.17, -0.17, -0.5];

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

export function GiantCrab({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const arms = useRef<(THREE.Group | null)[]>([]);
  const snaps = useRef<(THREE.Group | null)[]>([]);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const eyes = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 1.1, up: 0, low: 0, snap: 0, tuck: 0, shake: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const scurry = now === "chase" || now === "gallop" ? 14 : now === "walk" || now === "swipe" ? 7 : now === "tell" || now === "hiss" || now === "yell" ? 9 : 1.6;
    f.phase += dt * scurry;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.up = ease(f.up, warn ? 1 : 0, 9);
    f.low = ease(f.low, tired ? 1 : 0, 6);
    f.snap = ease(f.snap, now === "swipe" ? 1 : 0, 16);
    f.tuck = ease(f.tuck, now === "guard" ? 1 : 0, 8);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 10);
    const t = f.phase;
    if (root.current) {
      root.current.position.y = -f.low * 0.16 + Math.abs(Math.sin(t * 0.6)) * (scurry > 3 ? 0.04 : 0.01);
      root.current.rotation.z = f.shake * Math.sin(t * 40) * 0.08;
    }
    if (body.current) body.current.scale.set(1 + f.low * 0.08, 1 - f.low * 0.18, 1 + f.low * 0.06);
    CLAWS.forEach((s, i) => {
      const a = arms.current[i];
      const sn = snaps.current[i];
      if (a) {
        // raised: arm swings up and outward; swipe: arm punches forward (+z) and across; guard: pulled in front of the face
        a.rotation.z = s * (-0.2 - f.up * 1.15 + f.tuck * 0.6);
        a.rotation.x = -f.up * 0.25 + (i === 0 ? f.snap * -0.9 : 0) - f.tuck * 0.2;
        a.rotation.y = s * (f.tuck * -0.7 + (i === 0 ? -f.snap * 0.6 : 0));
      }
      if (sn) sn.rotation.z = s * (0.14 + (f.up > 0.5 || f.snap > 0.5 ? 0.12 + Math.abs(Math.sin(t * 9)) * 0.38 : 0.08));
    });
    LEGS_REF.forEach((L, i) => {
      const g = legs.current[i];
      if (!g) return;
      const swing = Math.sin(t + L.ph) * (scurry > 3 ? 0.3 : 0.03);
      const lift = Math.max(0, Math.cos(t + L.ph)) * (scurry > 3 ? 0.2 : 0);
      g.rotation.y = swing;
      g.rotation.z = L.side * (0.05 + f.low * 0.35 - lift);
    });
    if (eyes.current) eyes.current.position.y = 0.05 + f.up * 0.08 - f.low * 0.04;
  });

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root} scale={1.35}>
        <group ref={body}>
          <mesh position={[0, 0.3, 0]} scale={[1.45, 0.5, 1.05]} castShadow>
            <sphereGeometry args={[0.55, 18, 10]} />
            <meshLambertMaterial color={BELLY} />
          </mesh>
          <mesh position={[0, 0.5, 0]} scale={[1.5, 0.55, 1.12]} castShadow>
            <sphereGeometry args={[0.55, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshLambertMaterial color={SHELL} />
          </mesh>
          {/* shell rim + spots */}
          <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.5, 1.12, 1]}>
            <torusGeometry args={[0.55, 0.05, 6, 24]} />
            <meshLambertMaterial color={SHELL_DARK} />
          </mesh>
          {[[-0.35, 0.2], [0.25, 0.28], [0, -0.1], [-0.2, -0.3], [0.4, -0.15]].map(([x, z], i) => (
            <mesh key={i} position={[x! * 1.25, 0.84 - Math.hypot(x!, z!) * 0.28, z! * 1.0]} scale={[1, 0.4, 1]}>
              <sphereGeometry args={[0.1 + (i % 2) * 0.03, 8, 6]} />
              <meshLambertMaterial color={SPOT} />
            </mesh>
          ))}
          {/* stalk eyes + little mouth bar at the front (+z) */}
          <group ref={eyes} position={[0, 0.05, 0]}>
            {CLAWS.map((s) => (
              <group key={s} position={[s * 0.2, 0.86, 0.5]}>
                <mesh position={[0, 0.07, 0]}>
                  <cylinderGeometry args={[0.025, 0.03, 0.2, 6]} />
                  <meshLambertMaterial color={SHELL_DARK} />
                </mesh>
                <mesh position={[0, 0.2, 0.02]}>
                  <sphereGeometry args={[0.085, 8, 6]} />
                  <meshBasicMaterial color={EYE} toneMapped={false} />
                </mesh>
                <mesh position={[0, 0.2, 0.09]}>
                  <sphereGeometry args={[0.04, 6, 5]} />
                  <meshBasicMaterial color="#20150f" />
                </mesh>
              </group>
            ))}
          </group>
          {/* arms with pincers */}
          {CLAWS.map((s, i) => (
            <group key={s} position={[s * 0.72, 0.55, 0.38]}>
              <group ref={(g) => { arms.current[i] = g; }}>
                <Limb a={[0, 0]} b={[s * 0.4, 0.04]} r0={0.1} r1={0.085} color={SHELL_DARK} />
                <group position={[s * 0.4, 0.04, 0.0]}>
                  <mesh position={[s * 0.14, 0, 0.12]} scale={[1.3, 0.85, 1.0]} castShadow>
                    <sphereGeometry args={[0.2, 12, 8]} />
                    <meshLambertMaterial color={SHELL} />
                  </mesh>
                  <group ref={(g) => { snaps.current[i] = g; }} position={[s * 0.3, 0, 0.18]}>
                    <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <coneGeometry args={[0.1, 0.4, 8]} />
                      <meshLambertMaterial color={SHELL} />
                    </mesh>
                  </group>
                  <mesh position={[s * 0.3, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                    <coneGeometry args={[0.08, 0.34, 8]} />
                    <meshLambertMaterial color={SHELL_DARK} />
                  </mesh>
                </group>
              </group>
            </group>
          ))}
        </group>
        {/* legs: 4 per side, bent out then down, not part of the body group */}
        {LEGS_REF.map((L, i) => (
          <group key={i} position={[L.side * 0.7, 0.45, L.z * 0.85]}>
            <group ref={(g) => { legs.current[i] = g; }} scale={[L.side, 1, 1]}>
              <Limb a={[0, 0]} b={[0.34, 0.08]} r0={0.06} r1={0.05} color={SHELL_DARK} />
              <Limb a={[0.34, 0.08]} b={[0.56, -0.45]} r0={0.05} r1={0.035} color={SHELL} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

const LEGS_REF = LEG_Z.flatMap((z, k) => [
  { z, side: 1 as const, ph: k * 1.1 },
  { z, side: -1 as const, ph: k * 1.1 + Math.PI },
]);

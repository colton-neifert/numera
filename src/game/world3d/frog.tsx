/**
 * Run 250 (night block): the GIANT FROG, Reed Crypt's boss (Payton's plan, bloodless). A huge round green frog with
 * a pale belly, big bulgy eyes, a wide grin, and a throat that puffs up. Same fight rules as every temple warden;
 * only body, name and tip are new (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = crouches low and puffs his throat into a giant balloon (a loud croak is coming);
 * swipe = big forward hop with a long pink tongue lash; sit/lean = flops flat on his belly, tired and gulping;
 * guard = hunkers down with eyes squeezed small; hurt = wobbles his big head. Walking is a slow squat-and-hop.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const FROG_NAME = "Giant Frog";
export const FROG_TIP =
  "That's the Giant Frog! His throat puffs up big right before a long tongue lash and a hop. Hop out of the way, then hit him when he flops down to catch his breath.";

const SKIN = "#5fae4a";
const SKIN_DARK = "#3f8a3a";
const BELLY = "#e7efb8";
const SPOT = "#2f6e32";

export function GiantFrog({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const throat = useRef<THREE.Mesh>(null);
  const tongue = useRef<THREE.Mesh>(null);
  const eyeL = useRef<THREE.Mesh>(null);
  const eyeR = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, puff: 0, lash: 0, flop: 0, guard: 0, wob: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 6 : now === "walk" || now === "swipe" ? 3.5 : now === "tell" || now === "hiss" || now === "yell" ? 10 : 1.4;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.puff = ease(f.puff, warn ? 1 : 0, 8);
    f.lash = ease(f.lash, now === "swipe" ? 1 : 0, 16);
    f.flop = ease(f.flop, tired ? 1 : 0, 6);
    f.guard = ease(f.guard, now === "guard" ? 1 : 0, 8);
    f.wob = act === "hurt" ? 1 : ease(f.wob, 0, 9);
    const t = f.phase;
    const hopping = stride > 3 && !warn;
    const hop = hopping ? Math.max(0, Math.sin(t)) : 0;
    if (root.current) {
      root.current.position.y = hop * 0.55 - f.flop * 0.25 - f.puff * 0.12 - f.guard * 0.15;
      root.current.rotation.z = Math.sin(t * 32) * 0.08 * f.wob;
      root.current.scale.set(1 + f.flop * 0.12, 1 - f.flop * 0.3 - f.guard * 0.15, 1 + f.flop * 0.12);
    }
    if (body.current) body.current.rotation.x = -hop * 0.25 + f.lash * 0.25 + f.puff * 0.1;
    if (throat.current) {
      const s = 0.55 + f.puff * 1.0 + Math.sin(t * 1.4) * 0.04 + (tired ? Math.max(0, Math.sin(t * 5)) * 0.2 : 0);
      throat.current.scale.set(s, s, s);
    }
    if (tongue.current) tongue.current.scale.set(1, 1, 0.01 + f.lash * 1);
    const blink = f.guard > 0.5 ? 0.25 : 1;
    if (eyeL.current) eyeL.current.scale.set(1, blink, 1);
    if (eyeR.current) eyeR.current.scale.set(1, blink, 1);
    if (legR.current) legR.current.rotation.x = hop * 0.7 - f.flop * 0.4;
    if (legL.current) legL.current.rotation.x = hop * 0.7 - f.flop * 0.4;
  });

  const leg = (side: 1 | -1, ref: typeof legR) => (
    <group ref={ref} position={[side * 0.8, 0.55, -0.4]}>
      <mesh position={[side * 0.15, 0, -0.1]} scale={[0.9, 0.8, 1.5]} castShadow>
        <sphereGeometry args={[0.5, 12, 10]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      <mesh position={[side * 0.2, -0.4, 0.5]} scale={[1.3, 0.25, 1.6]} castShadow>
        <sphereGeometry args={[0.35, 10, 8]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
    </group>
  );
  const eye = (side: 1 | -1, ref: typeof eyeL) => (
    <group position={[side * 0.42, 1.28, 0.55]}>
      <mesh castShadow>
        <sphereGeometry args={[0.3, 12, 10]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <mesh ref={ref} position={[0, 0.02, 0.18]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshLambertMaterial color="#fff6c8" />
      </mesh>
      <mesh position={[0, 0.02, 0.37]}>
        <sphereGeometry args={[0.1, 8, 6]} />
        <meshBasicMaterial color="#1a2a14" />
      </mesh>
    </group>
  );

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {leg(1, legR)}
        {leg(-1, legL)}
        <group ref={body} position={[0, 0.2, 0]}>
          {/* big round body */}
          <mesh position={[0, 0.85, -0.1]} scale={[1.35, 1.0, 1.4]} castShadow>
            <sphereGeometry args={[0.9, 18, 14]} />
            <meshLambertMaterial color={SKIN} />
          </mesh>
          <mesh position={[0, 0.65, 0.5]} scale={[0.95, 0.8, 0.7]}>
            <sphereGeometry args={[0.8, 14, 10]} />
            <meshLambertMaterial color={BELLY} />
          </mesh>
          {/* dark warty spots */}
          {[[-0.6, 1.5, -0.3], [0.5, 1.6, -0.5], [0.0, 1.7, -0.9], [-0.9, 1.2, -0.7], [0.95, 1.15, -0.2]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} scale={[1, 0.5, 1]}>
              <sphereGeometry args={[0.17 + (i % 2) * 0.05, 8, 6]} />
              <meshLambertMaterial color={SPOT} />
            </mesh>
          ))}
          {/* front arms */}
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.95, 0.5, 0.75]}>
              <mesh scale={[0.6, 1.2, 0.6]} castShadow>
                <sphereGeometry args={[0.3, 10, 8]} />
                <meshLambertMaterial color={SKIN_DARK} />
              </mesh>
              <mesh position={[0, -0.35, 0.15]} scale={[1.2, 0.3, 1.3]}>
                <sphereGeometry args={[0.28, 10, 8]} />
                <meshLambertMaterial color={SKIN} />
              </mesh>
            </group>
          ))}
          {/* head: wide flat with a big grin */}
          <group position={[0, 0.2, 0.7]}>
            <mesh position={[0, 0.85, 0.2]} scale={[1.25, 0.7, 1.0]} castShadow>
              <sphereGeometry args={[0.7, 16, 12]} />
              <meshLambertMaterial color={SKIN} />
            </mesh>
            {eye(1, eyeR)}
            {eye(-1, eyeL)}
            <mesh position={[0, 0.7, 0.85]} scale={[1.1, 0.07, 0.35]}>
              <sphereGeometry args={[0.6, 14, 8]} />
              <meshBasicMaterial color="#3a1626" />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.14, 0.95, 0.9]}>
                <sphereGeometry args={[0.03, 6, 4]} />
                <meshBasicMaterial color="#1a2a14" />
              </mesh>
            ))}
            {/* puffing throat sac */}
            <mesh ref={throat} position={[0, 0.5, 0.75]}>
              <sphereGeometry args={[0.55, 14, 12]} />
              <meshLambertMaterial color={BELLY} />
            </mesh>
            {/* tongue (grows forward on the lash) */}
            <mesh ref={tongue} position={[0, 0.68, 1.0]}>
              <boxGeometry args={[0.16, 0.06, 2.4]} />
              <meshLambertMaterial color="#e86a8a" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * Run 251 (night block): the ROCK GIANT, Cinder Pit's boss (Payton's plan, bloodless). A huge friendly-scary stone
 * brute stacked from grey boulders: block head with glowing orange eyes, mossless cracked chest with an ember glow,
 * big boulder fists, short stubby legs. Same fight rules as every temple warden; only body, name and tip are new
 * (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = raises both fists overhead and the chest glows bright (a slam is coming); swipe = fists
 * crash down; sit/lean = sits down with a rumble, glow dims, tired; guard = crosses stone arms; hurt = shakes, bits fall.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const ROCKGIANT_NAME = "Rock Giant";
export const ROCKGIANT_TIP =
  "That's the Rock Giant! His chest glows bright and he lifts both fists right before a big slam. Step aside, then hit him when he sits down to rest.";

const ROCK = "#8a8580";
const ROCK_DARK = "#6a6560";
const ROCK_LIGHT = "#a8a29a";

export function RockGiant({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, rise: 0, slam: 0, sit: 0, cross: 0, shake: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 6 : now === "walk" || now === "swipe" ? 3.2 : now === "tell" || now === "hiss" || now === "yell" ? 10 : 1.2;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.rise = ease(f.rise, warn ? 1 : 0, 9);
    f.slam = ease(f.slam, now === "swipe" ? 1 : 0, 15);
    f.sit = ease(f.sit, tired ? 1 : 0, 6);
    f.cross = ease(f.cross, now === "guard" ? 1 : 0, 8);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 9);
    const t = f.phase;
    const walking = stride > 3 && !warn;
    if (root.current) {
      root.current.position.y = -f.sit * 0.6 + (walking ? Math.abs(Math.sin(t)) * 0.06 : 0) + Math.sin(t * 40) * 0.03 * f.shake;
      root.current.rotation.z = (walking ? Math.sin(t) * 0.04 : 0) + Math.sin(t * 36) * 0.07 * f.shake;
    }
    if (torso.current) torso.current.rotation.x = f.slam * 0.5 - f.rise * 0.18 + f.sit * 0.2;
    if (head.current) head.current.rotation.x = -f.rise * 0.25 + f.sit * 0.4;
    if (glow.current) {
      const m = glow.current.material as THREE.MeshBasicMaterial;
      m.color.set(tired ? "#a85a20" : "#ff8a2a").multiplyScalar(0.55 + f.rise * 0.7 + Math.sin(t * 2) * 0.08 - f.sit * 0.3);
    }
    if (armR.current) {
      armR.current.rotation.x = (walking ? Math.sin(t) * 0.35 : 0) - f.rise * 2.9 - f.slam * 2.0 - f.cross * 0.9 + f.sit * 0.5;
      armR.current.rotation.z = -0.1 - f.cross * 0.5;
    }
    if (armL.current) {
      armL.current.rotation.x = (walking ? -Math.sin(t) * 0.35 : 0) - f.rise * 2.9 - f.slam * 0.4 - f.cross * 0.9 + f.sit * 0.5;
      armL.current.rotation.z = 0.1 + f.cross * 0.5;
    }
    if (legR.current) legR.current.rotation.x = (walking ? Math.sin(t) * 0.4 : 0) - f.sit * 1.3;
    if (legL.current) legL.current.rotation.x = (walking ? -Math.sin(t) * 0.4 : 0) - f.sit * 1.3;
  });

  const arm = (side: 1 | -1, ref: typeof armR) => (
    <group ref={ref} position={[side * 1.05, 1.15, 0]} rotation={[0, 0, side * -0.1]}>
      <mesh position={[0, -0.5, 0]} scale={[1, 1.5, 1]} castShadow>
        <dodecahedronGeometry args={[0.32, 0]} />
        <meshLambertMaterial color={ROCK} flatShading />
      </mesh>
      <mesh position={[0, -1.15, 0.05]} castShadow>
        <dodecahedronGeometry args={[0.46, 0]} />
        <meshLambertMaterial color={ROCK_DARK} flatShading />
      </mesh>
    </group>
  );
  const leg = (side: 1 | -1, ref: typeof legR) => (
    <group ref={ref} position={[side * 0.4, 0.7, 0]}>
      <mesh position={[0, -0.3, 0]} scale={[1, 1.3, 1]} castShadow>
        <dodecahedronGeometry args={[0.36, 0]} />
        <meshLambertMaterial color={ROCK_DARK} flatShading />
      </mesh>
      <mesh position={[0, -0.68, 0.12]} scale={[1.1, 0.55, 1.6]} castShadow>
        <dodecahedronGeometry args={[0.3, 0]} />
        <meshLambertMaterial color={ROCK} flatShading />
      </mesh>
    </group>
  );

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {leg(1, legR)}
        {leg(-1, legL)}
        <group ref={torso} position={[0, 0.75, 0]}>
          <mesh position={[0, 0.7, 0]} scale={[1.3, 1.2, 1.0]} castShadow>
            <dodecahedronGeometry args={[0.85, 1]} />
            <meshLambertMaterial color={ROCK} flatShading />
          </mesh>
          {[[-0.6, 1.3, 0.2], [0.55, 1.4, -0.1], [0.0, 1.55, -0.3], [-0.7, 0.4, 0.3], [0.75, 0.5, 0.2]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} rotation={[i, i * 2, 0]} castShadow>
              <dodecahedronGeometry args={[0.28 + (i % 2) * 0.08, 0]} />
              <meshLambertMaterial color={i % 2 ? ROCK_LIGHT : ROCK_DARK} flatShading />
            </mesh>
          ))}
          {/* glowing ember crack on the chest */}
          <mesh ref={glow} position={[0, 0.75, 0.82]} scale={[0.5, 0.75, 0.15]}>
            <octahedronGeometry args={[0.5, 0]} />
            <meshBasicMaterial color="#ff8a2a" />
          </mesh>
          {arm(1, armR)}
          {arm(-1, armL)}
          <group ref={head} position={[0, 1.8, 0.1]}>
            <mesh scale={[1.15, 0.95, 1.0]} castShadow>
              <dodecahedronGeometry args={[0.5, 0]} />
              <meshLambertMaterial color={ROCK_LIGHT} flatShading />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh position={[s * 0.19, 0.06, 0.45]}>
                  <sphereGeometry args={[0.09, 8, 6]} />
                  <meshBasicMaterial color="#ffb040" />
                </mesh>
                <mesh position={[s * 0.2, 0.2, 0.46]} rotation={[0, 0, s * -0.35]}>
                  <boxGeometry args={[0.22, 0.08, 0.1]} />
                  <meshLambertMaterial color={ROCK_DARK} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, -0.18, 0.46]}>
              <boxGeometry args={[0.3, 0.07, 0.08]} />
              <meshBasicMaterial color="#3a2218" />
            </mesh>
            <mesh position={[0, 0.5, 0]} rotation={[0.4, 0.5, 0.2]}>
              <dodecahedronGeometry args={[0.2, 0]} />
              <meshLambertMaterial color={ROCK_DARK} flatShading />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * Run 248 (night block): the MOUNTAIN YETI, High Ridge's boss (Payton's plan, bloodless). A big shaggy white-blue
 * furry brute with a round belly, a blue face with big friendly-scary eyes, two little horns, long dangling arms and
 * big flat feet. Same fight rules as every temple warden; only body, name and tip are new (templeBoss.tsx).
 * Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = stands tall, thumps both fists up and roars (mouth wide, chest puffs); swipe = big arm swing
 * forward; sit/lean = plops down on his bottom, tired and puffing; guard = arms crossed over the chest; hurt = shakes
 * his shaggy head.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const YETI_NAME = "Mountain Yeti";
export const YETI_TIP =
  "That's the Mountain Yeti! He stands tall and roars right before a big arm swing. Hop back, then hit him when he plops down to catch his breath.";

const FUR = "#eef4fa";
const FUR_SHADE = "#c3d3e6";
const FACE = "#8fb8e8";
const HORN = "#e9dfc4";

function Tufts({ r, n, y = 0, seed = 0, size = 0.16 }: { r: number; n: number; y?: number; seed?: number; size?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + seed;
        return (
          <mesh key={i} position={[Math.cos(a) * r, y + ((i * 37) % 5) * 0.06, Math.sin(a) * r]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[size * 0.5, size * 1.5, 6]} />
            <meshLambertMaterial color={i % 2 ? FUR : FUR_SHADE} />
          </mesh>
        );
      })}
    </>
  );
}

export function MountainYeti({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, roar: 0, chop: 0, sit: 0, cross: 0, shake: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 8 : now === "walk" || now === "swipe" ? 4.5 : now === "tell" || now === "hiss" || now === "yell" ? 14 : 1.4;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.roar = ease(f.roar, warn ? 1 : 0, 9);
    f.chop = ease(f.chop, now === "swipe" ? 1 : 0, 14);
    f.sit = ease(f.sit, tired ? 1 : 0, 6);
    f.cross = ease(f.cross, now === "guard" ? 1 : 0, 8);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 9);
    const t = f.phase;
    const walking = stride > 3 && !warn;
    if (root.current) {
      root.current.position.y = -f.sit * 0.55 + (walking ? Math.abs(Math.sin(t)) * 0.08 : Math.sin(t * 1.2) * 0.02) + (warn ? Math.abs(Math.sin(t)) * 0.06 : 0);
      root.current.rotation.z = (walking ? Math.sin(t) * 0.05 : 0);
      const puff = 1 + f.roar * 0.1 + Math.sin(t * 1.2) * 0.01;
      root.current.scale.set(puff, 1 - f.sit * 0.12, puff);
    }
    if (torso.current) torso.current.rotation.x = f.chop * 0.5 - f.roar * 0.22 + f.sit * 0.2;
    if (head.current) {
      head.current.rotation.x = f.roar * -0.3 + f.sit * 0.35;
      head.current.rotation.y = f.shake * Math.sin(t * 32) * 0.35;
    }
    if (mouth.current) mouth.current.scale.set(1, 0.25 + f.roar * 1.2 + f.sit * 0.3 + (now === "idle" ? Math.max(0, Math.sin(t * 2.5)) * 0.2 : 0), 1);
    if (armR.current) {
      armR.current.rotation.x = (walking ? Math.sin(t) * 0.4 : 0) - f.roar * 2.7 - f.chop * 2.2 - f.cross * 0.9 + f.sit * 0.4;
      armR.current.rotation.z = -0.12 - f.cross * 0.6 - f.chop * 0.3;
    }
    if (armL.current) {
      armL.current.rotation.x = (walking ? -Math.sin(t) * 0.4 : 0) - f.roar * 2.7 - f.cross * 0.9 + f.sit * 0.4;
      armL.current.rotation.z = 0.12 + f.cross * 0.6;
    }
    if (legR.current) legR.current.rotation.x = (walking ? Math.sin(t) * 0.5 : 0) - f.sit * 1.35;
    if (legL.current) legL.current.rotation.x = (walking ? -Math.sin(t) * 0.5 : 0) - f.sit * 1.35;
  });

  const arm = (side: 1 | -1, ref: typeof armR) => (
    <group ref={ref} position={[side * 0.78, 1.0, 0]} rotation={[0, 0, side * -0.12]}>
      <mesh position={[0, -0.5, 0]} scale={[1, 1.6, 1]} castShadow>
        <sphereGeometry args={[0.3, 10, 8]} />
        <meshLambertMaterial color={FUR} />
      </mesh>
      <mesh position={[0, -1.05, 0.05]} castShadow>
        <sphereGeometry args={[0.34, 10, 8]} />
        <meshLambertMaterial color={FUR_SHADE} />
      </mesh>
      <group position={[0, -0.25, 0]}>
        <Tufts r={0.28} n={6} y={-0.2} seed={side} size={0.14} />
      </group>
    </group>
  );
  const leg = (side: 1 | -1, ref: typeof legR) => (
    <group ref={ref} position={[side * 0.32, 0.6, 0]}>
      <mesh position={[0, -0.3, 0]} scale={[1, 1.4, 1]} castShadow>
        <sphereGeometry args={[0.3, 10, 8]} />
        <meshLambertMaterial color={FUR} />
      </mesh>
      <mesh position={[0, -0.62, 0.15]} scale={[1.1, 0.5, 1.8]} castShadow>
        <sphereGeometry args={[0.25, 10, 8]} />
        <meshLambertMaterial color={FUR_SHADE} />
      </mesh>
    </group>
  );

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {leg(1, legR)}
        {leg(-1, legL)}
        <group ref={torso} position={[0, 0.7, 0]}>
          {/* big round shaggy body */}
          <mesh position={[0, 0.65, 0]} scale={[1.15, 1.25, 1.0]} castShadow>
            <sphereGeometry args={[0.8, 16, 12]} />
            <meshLambertMaterial color={FUR} />
          </mesh>
          <mesh position={[0, 0.5, 0.45]} scale={[0.8, 0.9, 0.45]}>
            <sphereGeometry args={[0.7, 12, 10]} />
            <meshLambertMaterial color={FUR_SHADE} />
          </mesh>
          <group position={[0, 0.9, 0]}>
            <Tufts r={0.78} n={10} y={0} size={0.2} />
          </group>
          <group position={[0, 0.2, 0]}>
            <Tufts r={0.85} n={10} y={0} seed={0.3} size={0.2} />
          </group>
          {arm(1, armR)}
          {arm(-1, armL)}
          {/* head */}
          <group ref={head} position={[0, 1.75, 0.1]}>
            <mesh scale={[1.1, 0.95, 1.0]} castShadow>
              <sphereGeometry args={[0.46, 14, 12]} />
              <meshLambertMaterial color={FUR} />
            </mesh>
            <mesh position={[0, -0.04, 0.3]} scale={[0.85, 0.8, 0.5]}>
              <sphereGeometry args={[0.4, 12, 10]} />
              <meshLambertMaterial color={FACE} />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh position={[s * 0.17, 0.08, 0.5]}>
                  <sphereGeometry args={[0.085, 10, 8]} />
                  <meshLambertMaterial color="#ffffff" />
                </mesh>
                <mesh position={[s * 0.17, 0.08, 0.57]}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                  <meshBasicMaterial color="#1b2a44" />
                </mesh>
                <mesh position={[s * 0.19, 0.2, 0.52]} rotation={[0, 0, s * -0.4]}>
                  <boxGeometry args={[0.16, 0.045, 0.05]} />
                  <meshLambertMaterial color={FUR_SHADE} />
                </mesh>
                <mesh position={[s * 0.3, 0.46, 0.0]} rotation={[0, 0, s * -0.5]}>
                  <coneGeometry args={[0.075, 0.3, 7]} />
                  <meshLambertMaterial color={HORN} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, -0.02, 0.55]}>
              <sphereGeometry args={[0.07, 8, 6]} />
              <meshLambertMaterial color="#5f8ccc" />
            </mesh>
            <mesh ref={mouth} position={[0, -0.18, 0.52]}>
              <sphereGeometry args={[0.13, 10, 8]} />
              <meshBasicMaterial color="#4a1d2e" />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.06, -0.11, 0.62]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.025, 0.07, 5]} />
                <meshLambertMaterial color="#fffaf0" />
              </mesh>
            ))}
            {/* shaggy hair tufts on top */}
            <group position={[0, 0.3, 0]}>
              <Tufts r={0.3} n={7} y={0.1} seed={0.5} size={0.16} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * MALVERAK_BOSS: the king in the castle keep, the last fight of the main story (Payton: a once-good king who got
 * greedy). Bloodless. Dark iron armor, a deep red cape, a tall gold crown with a glowing purple stone, and a big
 * greatsword. Same fight rules as every warden (FoeBody in WorldCanvas); this file is only body, name and tip.
 * Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = sword raised high over his head, crown stone flares (a swing is coming);
 * swipe = big chop forward; sit/lean = he kneels, leaning on the sword with the crown askew (hit him now);
 * guard = sword held across his chest; hurt = shakes.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const MALVERAK_NAME = "King Malverak";
export const MALVERAK_TIP =
  "It's King Malverak! When he lifts his big sword high and his crown glows, a chop is coming. Hop aside, then hit him when he kneels to catch his breath.";

const IRON = "#3a3d4a";
const IRON_LIGHT = "#5a5f72";
const CAPE = "#7a1d2c";
const CAPE_TRIM = "#c9a227";
const GOLD = "#e8c040";
const STONE = "#b070ff";
const SKIN = "#d9a77e";

export function MalverakBoss({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const gem = useRef<THREE.MeshBasicMaterial>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const cape = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, up: 0, chop: 0, kneel: 0, guard: 0, shake: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 9 : now === "walk" || now === "swipe" ? 5 : now === "tell" || now === "hiss" || now === "yell" ? 10 : 1.5;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.up = ease(f.up, warn ? 1 : 0, 8);
    f.chop = ease(f.chop, now === "swipe" ? 1 : 0, 16);
    f.kneel = ease(f.kneel, tired ? 1 : 0, 6);
    f.guard = ease(f.guard, now === "guard" ? 1 : 0, 9);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 9);
    const t = f.phase;
    const walking = stride > 3 && !warn;
    if (root.current) {
      root.current.position.y = -f.kneel * 0.55 + (walking ? Math.abs(Math.sin(t)) * 0.06 : Math.sin(t * 1.3) * 0.015);
      root.current.rotation.z = f.shake * Math.sin(t * 36) * 0.06;
    }
    if (torso.current) {
      torso.current.rotation.x = f.chop * 0.5 - f.up * 0.25 + f.kneel * 0.38;
      torso.current.rotation.z = walking ? Math.sin(t) * 0.05 : 0;
    }
    if (head.current) head.current.rotation.x = f.kneel * 0.35 - f.up * 0.15;
    if (crown.current) crown.current.rotation.z = f.kneel * 0.5 + f.shake * Math.sin(t * 30) * 0.15;
    if (gem.current) gem.current.color.set(STONE).multiplyScalar(1 + f.up * 1.2 + Math.sin(t * 0.8) * 0.1);
    // right arm holds the greatsword: over the head for the tell, chopping forward on the swipe
    if (armR.current) {
      armR.current.rotation.x = -0.2 - f.up * 2.8 - f.chop * 1.0 - f.guard * 1.3 + (walking ? Math.sin(t) * 0.25 : 0) + f.kneel * 0.9;
      armR.current.rotation.z = -0.15 - f.guard * 0.4;
    }
    if (armL.current) {
      armL.current.rotation.x = -0.15 - f.up * 2.2 - f.chop * 0.9 - f.guard * 1.3 + (walking ? -Math.sin(t) * 0.25 : 0) + f.kneel * 0.5;
      armL.current.rotation.z = 0.15 + f.guard * 0.4;
    }
    if (legR.current) legR.current.rotation.x = (walking ? Math.sin(t) * 0.45 : 0) - f.kneel * 1.5;
    if (legL.current) legL.current.rotation.x = (walking ? -Math.sin(t) * 0.45 : 0) - f.kneel * 0.3;
    if (cape.current) cape.current.rotation.x = 0.12 + (walking ? Math.abs(Math.sin(t)) * 0.12 : 0) + f.up * 0.25;
  });

  const limb = (r: number, len: number, color: string) => (
    <mesh position={[0, -len / 2, 0]} castShadow>
      <cylinderGeometry args={[r, r * 0.88, len, 8]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        <group ref={torso} position={[0, 1.25, 0]}>
          {/* chest plate and belly */}
          <mesh position={[0, 0.3, 0]} scale={[1.15, 1, 0.8]} castShadow>
            <boxGeometry args={[0.7, 0.65, 0.5]} />
            <meshLambertMaterial color={IRON} />
          </mesh>
          <mesh position={[0, -0.12, 0]} scale={[1.05, 1, 0.8]}>
            <boxGeometry args={[0.62, 0.3, 0.5]} />
            <meshLambertMaterial color={IRON_LIGHT} />
          </mesh>
          <mesh position={[0, 0.34, 0.26]}>
            <octahedronGeometry args={[0.1, 0]} />
            <meshBasicMaterial color={GOLD} toneMapped={false} />
          </mesh>
          {/* shoulder plates */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.46, 0.56, 0]} scale={[1, 0.7, 1]} castShadow>
              <sphereGeometry args={[0.22, 10, 8]} />
              <meshLambertMaterial color={IRON_LIGHT} />
            </mesh>
          ))}
          {/* cape on the back (-z is behind; we face +z) */}
          <group ref={cape} position={[0, 0.6, -0.28]}>
            <mesh position={[0, -0.7, -0.04]} scale={[1, 1, 0.1]} castShadow>
              <boxGeometry args={[1.0, 1.7, 1]} />
              <meshLambertMaterial color={CAPE} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -1.54, -0.05]} scale={[1, 1, 0.12]}>
              <boxGeometry args={[1.02, 0.08, 1]} />
              <meshLambertMaterial color={CAPE_TRIM} />
            </mesh>
          </group>
          {/* right arm + greatsword */}
          <group ref={armR} position={[0.52, 0.55, 0]} rotation={[0, 0, -0.15]}>
            {limb(0.1, 0.55, IRON)}
            <group position={[0, -0.55, 0]} rotation={[0.25, 0, 0]}>
              {limb(0.09, 0.5, IRON_LIGHT)}
              <mesh position={[0, -0.55, 0]}>
                <sphereGeometry args={[0.1, 8, 6]} />
                <meshLambertMaterial color={IRON} />
              </mesh>
              <group position={[0, -0.55, 0]} rotation={[-1.25, 0, 0]}>
                <mesh position={[0, 0.0, 0]}>
                  <cylinderGeometry args={[0.04, 0.04, 0.4, 6]} />
                  <meshLambertMaterial color="#5a3a22" />
                </mesh>
                <mesh position={[0, 0.22, 0]}>
                  <boxGeometry args={[0.5, 0.07, 0.1]} />
                  <meshLambertMaterial color={GOLD} />
                </mesh>
                <mesh position={[0, 1.15, 0]} castShadow>
                  <boxGeometry args={[0.16, 1.7, 0.05]} />
                  <meshStandardMaterial color="#c4ccd8" metalness={0.6} roughness={0.35} />
                </mesh>
                <mesh position={[0, 2.06, 0]} rotation={[0, 0, Math.PI / 4]}>
                  <boxGeometry args={[0.113, 0.113, 0.05]} />
                  <meshStandardMaterial color="#c4ccd8" metalness={0.6} roughness={0.35} />
                </mesh>
              </group>
            </group>
          </group>
          {/* left arm */}
          <group ref={armL} position={[-0.52, 0.55, 0]} rotation={[0, 0, 0.15]}>
            {limb(0.1, 0.55, IRON)}
            <group position={[0, -0.55, 0]} rotation={[0.25, 0, 0]}>
              {limb(0.09, 0.5, IRON_LIGHT)}
              <mesh position={[0, -0.55, 0]}>
                <sphereGeometry args={[0.1, 8, 6]} />
                <meshLambertMaterial color={IRON} />
              </mesh>
            </group>
          </group>
          {/* legs */}
          {[
            { ref: legR, x: 0.2 },
            { ref: legL, x: -0.2 },
          ].map((l, i) => (
            <group key={i} ref={l.ref} position={[l.x, -0.32, 0]}>
              {limb(0.12, 0.6, IRON)}
              <group position={[0, -0.6, 0]}>
                {limb(0.1, 0.55, IRON_LIGHT)}
                <mesh position={[0, -0.58, 0.08]} scale={[1, 0.5, 1.8]}>
                  <sphereGeometry args={[0.13, 8, 6]} />
                  <meshLambertMaterial color={IRON} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
        {/* head with a tall gold crown */}
        <group ref={head} position={[0, 2.2, 0.02]}>
          <mesh castShadow>
            <sphereGeometry args={[0.28, 14, 10]} />
            <meshLambertMaterial color={SKIN} />
          </mesh>
          {/* stern brow and a gray beard */}
          <mesh position={[0, -0.18, 0.12]} scale={[1, 1.1, 0.8]}>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshLambertMaterial color="#8a8d96" />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.1, 0.05, 0.25]}>
              <sphereGeometry args={[0.04, 6, 5]} />
              <meshBasicMaterial color="#f2d36a" toneMapped={false} />
            </mesh>
          ))}
          <group ref={crown} position={[0, 0.27, 0]}>
            <mesh>
              <cylinderGeometry args={[0.26, 0.3, 0.14, 10]} />
              <meshLambertMaterial color={GOLD} />
            </mesh>
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.sin(a) * 0.25, 0.2, Math.cos(a) * 0.25]}>
                  <coneGeometry args={[0.07, 0.3, 5]} />
                  <meshLambertMaterial color={GOLD} />
                </mesh>
              );
            })}
            <mesh position={[0, 0.02, 0.3]}>
              <octahedronGeometry args={[0.07, 0]} />
              <meshBasicMaterial ref={gem} color={STONE} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

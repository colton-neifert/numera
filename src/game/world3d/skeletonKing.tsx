/**
 * Run 247 (night block): the SILLY SKELETON KING, Night Grave's boss (Payton: spooky, but not too scary, a little
 * funny). Bloodless bones: a big grinning skull with a too-small gold crown that wobbles, a purple cape, a rib cage of
 * bars, a big scepter topped with a gold ball. Same fight rules as every temple warden; only body, name and tip are new
 * (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = jaw drops wide, rattles and the scepter goes up; swipe = scepter chop forward; sit/lean = he
 * flops into a heap with the crown askew (the tired window); guard = arms crossed; hurt = skull pops up and wobbles.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const SKELETON_NAME = "Silly Skeleton King";
export const SKELETON_TIP =
  "That's the Silly Skeleton King! His jaw drops open and he rattles right before he swings his scepter. Hop back, then hit him when he flops into a heap.";

const BONE = "#efe8d4";
const BONE_DARK = "#c9bfa4";
const CAPE = "#6a2f86";
const CAPE_TRIM = "#c9a227";
const GOLD = "#e8c040";
const GLOW = "#9af0d0";

function Bone({ len, r = 0.05, color = BONE, pos, rot }: { len: number; r?: number; color?: string; pos?: [number, number, number]; rot?: [number, number, number] }) {
  return (
    <group position={pos} rotation={rot}>
      <mesh position={[0, -len / 2, 0]} castShadow>
        <cylinderGeometry args={[r, r * 0.85, len, 7]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[0, -len, 0]}>
        <sphereGeometry args={[r * 1.35, 8, 6]} />
        <meshLambertMaterial color={color} />
      </mesh>
    </group>
  );
}

export function SillySkeletonKing({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const skull = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const cape = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, open: 0, up: 0, chop: 0, heap: 0, cross: 0, shake: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 11 : now === "walk" || now === "swipe" ? 6 : now === "tell" || now === "hiss" || now === "yell" ? 18 : 1.6;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.open = ease(f.open, warn ? 1 : 0, 12);
    f.up = ease(f.up, warn ? 1 : 0, 8);
    f.chop = ease(f.chop, now === "swipe" ? 1 : 0, 16);
    f.heap = ease(f.heap, tired ? 1 : 0, 7);
    f.cross = ease(f.cross, now === "guard" ? 1 : 0, 8);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 9);
    const t = f.phase;
    const walking = stride > 3 && !warn;
    if (root.current) {
      root.current.position.y = -f.heap * 0.62 + (walking ? Math.abs(Math.sin(t)) * 0.07 : Math.sin(t * 1.3) * 0.015);
      root.current.rotation.z = f.shake * Math.sin(t * 36) * 0.07;
      root.current.scale.y = 1 - f.heap * 0.28;
    }
    if (torso.current) {
      torso.current.rotation.x = f.chop * 0.45 - f.up * 0.2 + f.heap * 0.4;
      torso.current.rotation.z = (walking ? Math.sin(t) * 0.06 : 0) + (warn ? Math.sin(t * 2) * 0.05 : 0);
    }
    if (jaw.current) jaw.current.rotation.x = f.open * (0.55 + Math.sin(t * 2) * 0.12) + f.heap * 0.2 + (now === "idle" ? Math.max(0, Math.sin(t * 3)) * 0.1 : 0);
    if (skull.current) {
      skull.current.position.y = 2.0 + f.shake * 0.08 + f.heap * -0.1;
      skull.current.rotation.z = f.heap * 0.4 + f.shake * Math.sin(t * 30) * 0.15 + Math.sin(t * 0.7) * 0.03;
      skull.current.rotation.x = f.heap * 0.3 - f.up * 0.15;
    }
    if (crown.current) crown.current.rotation.z = Math.sin(t * (walking ? 1 : 0.5)) * 0.1 + f.heap * 0.55 + f.shake * Math.sin(t * 30) * 0.2;
    // right arm holds the scepter: up for the tell, chopping forward on the swipe
    if (armR.current) {
      armR.current.rotation.x = -0.1 - f.up * 2.6 - f.chop * 1.4 - f.cross * 1.0 + (walking ? Math.sin(t) * 0.35 : 0);
      armR.current.rotation.z = -0.15 - f.cross * 0.7;
    }
    if (armL.current) {
      armL.current.rotation.x = -0.1 - f.up * 1.8 - f.cross * 1.0 + (walking ? -Math.sin(t) * 0.35 : 0) - f.heap * 0.6;
      armL.current.rotation.z = 0.15 + f.cross * 0.7;
    }
    if (legR.current) legR.current.rotation.x = (walking ? Math.sin(t) * 0.5 : 0) - f.heap * 1.3;
    if (legL.current) legL.current.rotation.x = (walking ? -Math.sin(t) * 0.5 : 0) - f.heap * 0.8;
    if (cape.current) cape.current.rotation.x = 0.14 + (walking ? Math.abs(Math.sin(t)) * 0.12 : 0) + f.up * 0.2;
  });

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        <group ref={torso} position={[0, 1.2, 0]}>
          {/* spine + rib cage made of bars */}
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.06, 0.07, 0.8, 8]} />
            <meshLambertMaterial color={BONE_DARK} />
          </mesh>
          {[0.42, 0.26, 0.1].map((y, i) => (
            <mesh key={i} position={[0, y, 0.0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]}>
              <torusGeometry args={[0.3 - i * 0.03, 0.035, 6, 14]} />
              <meshLambertMaterial color={BONE} />
            </mesh>
          ))}
          <mesh position={[0, -0.18, 0]} scale={[1.25, 0.6, 0.9]}>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshLambertMaterial color={BONE_DARK} />
          </mesh>
          {/* cape on the back (-z is behind; we face +z) */}
          <group ref={cape} position={[0, 0.55, -0.22]}>
            <mesh position={[0, -0.6, -0.04]} scale={[1, 1, 0.12]} castShadow>
              <boxGeometry args={[0.9, 1.3, 1]} />
              <meshLambertMaterial color={CAPE} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -1.24, -0.05]} scale={[1, 1, 0.14]}>
              <boxGeometry args={[0.92, 0.07, 1]} />
              <meshLambertMaterial color={CAPE_TRIM} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.3, 0.0, 0.1]}>
                <sphereGeometry args={[0.17, 8, 6]} />
                <meshLambertMaterial color={CAPE} />
              </mesh>
            ))}
          </group>
          {/* arms hang from shoulders (rotated PI so bones point down) */}
          <group ref={armR} position={[0.4, 0.5, 0.0]} rotation={[0, 0, -0.15]}>
            <Bone len={0.5} r={0.05} />
            <group position={[0, -0.5, 0]} rotation={[0.3, 0, 0]}>
              <Bone len={0.5} r={0.045} />
              {/* scepter */}
              <group position={[0, -0.5, 0.0]} rotation={[-1.2, 0, 0]}>
                <mesh position={[0, 0.55, 0]}>
                  <cylinderGeometry args={[0.035, 0.035, 1.5, 7]} />
                  <meshLambertMaterial color="#7a5a34" />
                </mesh>
                <mesh position={[0, 1.35, 0]} castShadow>
                  <sphereGeometry args={[0.2, 12, 9]} />
                  <meshLambertMaterial color={GOLD} />
                </mesh>
                <mesh position={[0, 1.35, 0.17]}>
                  <sphereGeometry args={[0.05, 6, 5]} />
                  <meshBasicMaterial color={GLOW} toneMapped={false} />
                </mesh>
              </group>
            </group>
          </group>
          <group ref={armL} position={[-0.4, 0.5, 0.0]} rotation={[0, 0, 0.15]}>
            <Bone len={0.5} r={0.05} />
            <group position={[0, -0.5, 0]} rotation={[0.3, 0, 0]}>
              <Bone len={0.5} r={0.045} />
            </group>
          </group>
          {/* legs */}
          <group ref={legR} position={[0.17, -0.3, 0]} rotation={[0, 0, 0]}>
            <Bone len={0.45} r={0.055} />
            <group position={[0, -0.45, 0]}>
              <Bone len={0.45} r={0.05} />
              <mesh position={[0, -0.47, 0.08]} scale={[1, 0.5, 1.8]}>
                <sphereGeometry args={[0.1, 8, 6]} />
                <meshLambertMaterial color={BONE} />
              </mesh>
            </group>
          </group>
          <group ref={legL} position={[-0.17, -0.3, 0]} rotation={[0, 0, 0]}>
            <Bone len={0.45} r={0.055} />
            <group position={[0, -0.45, 0]}>
              <Bone len={0.45} r={0.05} />
              <mesh position={[0, -0.47, 0.08]} scale={[1, 0.5, 1.8]}>
                <sphereGeometry args={[0.1, 8, 6]} />
                <meshLambertMaterial color={BONE} />
              </mesh>
            </group>
          </group>
        </group>
        {/* big goofy skull */}
        <group ref={skull} position={[0, 2.0, 0.02]}>
          <mesh scale={[1.12, 1.0, 1.05]} castShadow>
            <sphereGeometry args={[0.38, 16, 12]} />
            <meshLambertMaterial color={BONE} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.16, 0.05, 0.3]}>
              <mesh scale={[1, 1.15, 0.5]}>
                <sphereGeometry args={[0.115, 10, 8]} />
                <meshLambertMaterial color="#1b1620" />
              </mesh>
              <mesh position={[s * 0.01, -0.01, 0.045]}>
                <sphereGeometry args={[0.04, 6, 5]} />
                <meshBasicMaterial color={GLOW} toneMapped={false} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, -0.07, 0.36]} rotation={[0, 0, Math.PI / 4]} scale={[0.7, 1, 0.5]}>
            <boxGeometry args={[0.09, 0.09, 0.09]} />
            <meshLambertMaterial color="#1b1620" />
          </mesh>
          {/* teeth + hinged jaw */}
          <group ref={jaw} position={[0, -0.22, 0.12]}>
            <mesh position={[0, -0.07, 0.12]} scale={[1, 0.5, 1]} castShadow>
              <boxGeometry args={[0.46, 0.16, 0.34]} />
              <meshLambertMaterial color={BONE_DARK} />
            </mesh>
            {[-0.16, -0.08, 0, 0.08, 0.16].map((x) => (
              <mesh key={x} position={[x, 0.0, 0.27]}>
                <boxGeometry args={[0.055, 0.075, 0.03]} />
                <meshLambertMaterial color="#fffaf0" />
              </mesh>
            ))}
          </group>
          {/* too-small gold crown that wobbles */}
          <group ref={crown} position={[0.04, 0.37, 0]}>
            <mesh>
              <cylinderGeometry args={[0.21, 0.24, 0.1, 10]} />
              <meshLambertMaterial color={GOLD} />
            </mesh>
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(a) * 0.19, 0.12, Math.sin(a) * 0.19]}>
                  <coneGeometry args={[0.055, 0.15, 6]} />
                  <meshLambertMaterial color={GOLD} />
                </mesh>
              );
            })}
          </group>
        </group>
      </group>
    </group>
  );
}

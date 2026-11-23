/**
 * Run 271: the ROCK GIANT, Cinder Pit's boss — redesigned as a jagged lava golem (Payton: the old
 * round icosahedron-potato body with cartoon eyes was "dumb and goofy"). Same fight rules as every
 * temple warden; only the body changed (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = raises both fists overhead and the ember-core crystal blazes (a slam is coming);
 * swipe = fists crash down; sit/lean = sits down with a rumble, glow dims, tired; guard = crosses stone arms;
 * hurt = shakes, bits fall.
 * No sphere or box primitives — angular cylinders, cones, tetrahedrons, octahedrons and tubes only.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const ROCKGIANT_NAME = "Rock Giant";
export const ROCKGIANT_TIP =
  "That's the Rock Giant! His chest glows bright and he lifts both fists right before a big slam. Step aside, then hit him when he sits down to rest.";

const OBSIDIAN = "#4a4038";
const BASALT = "#5c5248";
const STONE = "#72665c";
const ASH = "#8e8276";
const SLATE = "#3e3832";

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function crack(pts: [number, number, number][], r = 0.035) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), 12, r, 5, false);
}
const TORSO_CRACKS = [
  crack([[-0.15, 0.55, 0.55], [-0.05, 0.85, 0.62], [0.12, 1.15, 0.58], [0.22, 1.45, 0.42]], 0.055),
  crack([[0.35, 0.5, 0.45], [0.55, 0.85, 0.38], [0.72, 1.2, 0.22], [0.85, 1.45, 0.05]], 0.045),
  crack([[-0.4, 0.45, 0.4], [-0.62, 0.8, 0.28], [-0.85, 1.15, 0.1], [-0.95, 1.4, -0.05]], 0.045),
  crack([[-0.2, 0.3, 0.5], [0.05, 0.2, 0.52], [0.28, 0.35, 0.48]], 0.04),
  crack([[0.1, 1.5, 0.3], [0.0, 1.7, 0.18], [-0.08, 1.9, 0.05]], 0.035),
];
const ARM_CRACK_R = crack([[0, -0.15, 0.18], [0.05, -0.5, 0.2], [-0.04, -0.85, 0.16], [0.02, -1.15, 0.12]], 0.03);
const ARM_CRACK_L = crack([[0, -0.15, 0.18], [-0.05, -0.5, 0.2], [0.04, -0.85, 0.16], [-0.02, -1.15, 0.12]], 0.03);
const HEAD_CRACKS = [
  crack([[-0.08, 0.1, 0.38], [0.0, 0.0, 0.42], [0.1, -0.12, 0.4], [0.06, -0.28, 0.34]], 0.04),
  crack([[-0.22, 0.25, 0.3], [-0.12, 0.35, 0.28], [0.05, 0.4, 0.26]], 0.022),
];

export function RockGiant({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Group>(null);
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
      const intensity = 0.55 + f.rise * 0.85 + Math.sin(t * 2.2) * 0.1 - f.sit * 0.32;
      const color = tired ? "#a83a10" : "#ff6a18";
      glow.current.scale.setScalar(1 + f.rise * 0.18);
      glow.current.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material && "color" in o.material) {
          const m = o.material as THREE.MeshBasicMaterial;
          if (m.isMeshBasicMaterial) m.color.set(color).multiplyScalar(intensity);
        }
      });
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

  const plate = (pos: [number, number, number], rot: [number, number, number], r: number, h: number, color: string, seg = 5, scale?: [number, number, number]) => (
    <mesh position={pos} rotation={rot} scale={scale} castShadow>
      <cylinderGeometry args={[r, r * 0.72, h, seg]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  );
  const shard = (pos: [number, number, number], rot: [number, number, number], r: number, color: string) => (
    <mesh position={pos} rotation={rot} castShadow>
      <tetrahedronGeometry args={[r, 0]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  );

  const fist = (side: 1 | -1) => (
    <group position={[0, -1.55, 0.08]}>
      <mesh scale={[1.15, 0.85, 1.2]} castShadow>
        <cylinderGeometry args={[0.32, 0.38, 0.5, 6]} />
        <meshLambertMaterial color={OBSIDIAN} flatShading />
      </mesh>
      {[-0.18, 0, 0.18].map((x, i) => (
        <mesh key={i} position={[x, -0.28, 0.16]} rotation={[0.4, 0, 0]} castShadow>
          <tetrahedronGeometry args={[0.16 + (i === 1 ? 0.04 : 0), 0]} />
          <meshLambertMaterial color={i % 2 ? BASALT : SLATE} flatShading />
        </mesh>
      ))}
      {[-0.2, 0, 0.2].map((x, i) => (
        <mesh key={`k${i}`} position={[x, -0.18, 0.28]} rotation={[1.1, side * 0.1, 0]} castShadow>
          <coneGeometry args={[0.07, 0.2, 5]} />
          <meshLambertMaterial color={ASH} flatShading />
        </mesh>
      ))}
    </group>
  );
  const arm = (side: 1 | -1, ref: typeof armR, crackGeo: THREE.TubeGeometry) => (
    <group ref={ref} position={[side * 1.15, 1.25, 0]} rotation={[0, 0, side * -0.12]}>
      {/* massive craggy forearm hanging from a plated shoulder */}
      <mesh position={[0, -0.15, 0]} rotation={[0.1, 0, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.32, 0.7, 6]} />
        <meshLambertMaterial color={STONE} flatShading />
      </mesh>
      <mesh position={[0, -0.85, 0.04]} rotation={[0.08, 0, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.36, 0.85, 6]} />
        <meshLambertMaterial color={BASALT} flatShading />
      </mesh>
      {plate([side * 0.18, -0.4, 0.12], [0.4, side * 0.4, 0], 0.22, 0.16, SLATE, 5)}
      {plate([side * 0.16, -0.9, 0.14], [0.5, side * 0.3, 0], 0.2, 0.14, OBSIDIAN, 6)}
      {shard([side * 0.22, -0.65, 0.18], [0.6, side * 0.5, 0.2], 0.16, STONE)}
      <mesh geometry={crackGeo} position={[0, 0, 0]}>
        <meshBasicMaterial color="#ff6a18" />
      </mesh>
      {fist(side)}
    </group>
  );
  const leg = (side: 1 | -1, ref: typeof legR) => (
    <group ref={ref} position={[side * 0.42, 0.72, 0]}>
      <mesh position={[0, -0.15, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.34, 0.7, 6]} />
        <meshLambertMaterial color={BASALT} flatShading />
      </mesh>
      <mesh position={[0, -0.62, 0.04]} castShadow>
        <cylinderGeometry args={[0.24, 0.3, 0.55, 6]} />
        <meshLambertMaterial color={SLATE} flatShading />
      </mesh>
      {plate([side * 0.12, -0.35, 0.16], [0.5, side * 0.2, 0], 0.18, 0.12, STONE, 5)}
      <group position={[0, -0.92, 0.12]}>
        <mesh scale={[1.25, 0.4, 1.7]} castShadow>
          <cylinderGeometry args={[0.26, 0.3, 0.28, 6]} />
          <meshLambertMaterial color={STONE} flatShading />
        </mesh>
        {[-0.16, 0, 0.16].map((x, i) => (
          <mesh key={i} position={[x, -0.06, 0.28]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[0.08, 0.22, 5]} />
            <meshLambertMaterial color={OBSIDIAN} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  );

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {leg(1, legR)}
        {leg(-1, legL)}
        <group ref={torso} position={[0, 0.7, 0]}>
          {/* angular volcanic torso — tapered hexagonal pillar, not a potato */}
          <mesh position={[0, 0.95, 0]} rotation={[0.04, Math.PI / 12, 0]} castShadow>
            <cylinderGeometry args={[0.62, 0.85, 1.7, 6]} />
            <meshLambertMaterial color={BASALT} flatShading />
          </mesh>
          {/* sharp craggy basalt shoulder plates */}
          {plate([0.92, 1.58, 0.08], [0.3, 0, -0.55], 0.52, 0.3, OBSIDIAN, 5, [1.25, 1, 0.9])}
          {plate([-0.92, 1.58, 0.08], [0.3, 0, 0.55], 0.52, 0.3, OBSIDIAN, 5, [1.25, 1, 0.9])}
          {shard([1.28, 1.78, 0.12], [0.4, 0.6, -0.3], 0.36, SLATE)}
          {shard([-1.28, 1.78, 0.12], [0.4, -0.6, 0.3], 0.36, SLATE)}
          {plate([0.7, 1.15, 0.28], [0.6, 0.3, -0.2], 0.28, 0.16, STONE, 6)}
          {plate([-0.7, 1.15, 0.28], [0.6, -0.3, 0.2], 0.28, 0.16, STONE, 6)}
          {/* back / chest plating */}
          {plate([0, 1.35, -0.45], [-0.5, 0.2, 0], 0.42, 0.18, SLATE, 6)}
          {plate([0.4, 0.85, -0.4], [-0.4, 0.5, 0], 0.28, 0.14, OBSIDIAN, 5)}
          {plate([-0.4, 0.85, -0.4], [-0.4, -0.5, 0], 0.28, 0.14, OBSIDIAN, 5)}
          {plate([0, 0.45, 0.55], [0.8, 0, 0], 0.38, 0.14, STONE, 6)}
          {shard([0.55, 0.4, 0.4], [0.8, 0.4, 0], 0.22, ASH)}
          {shard([-0.5, 0.38, 0.42], [0.8, -0.4, 0], 0.2, ASH)}
          {/* magma cracks / veins */}
          <group ref={glow}>
            {TORSO_CRACKS.map((g, i) => (
              <mesh key={i} geometry={g}>
                <meshBasicMaterial color="#ff6a18" />
              </mesh>
            ))}
            {/* jagged ember-core crystal in the chest — blazes before a slam */}
            <mesh position={[0, 0.88, 0.78]} rotation={[0.25, 0.35, 0.12]} castShadow>
              <octahedronGeometry args={[0.38, 0]} />
              <meshBasicMaterial color="#ffb030" />
            </mesh>
            <mesh position={[0.16, 1.05, 0.9]} rotation={[0.8, 0.5, 0.2]}>
              <tetrahedronGeometry args={[0.2, 0]} />
              <meshBasicMaterial color="#ffd060" />
            </mesh>
            <mesh position={[-0.18, 0.7, 0.88]} rotation={[0.4, -0.6, 0.3]}>
              <tetrahedronGeometry args={[0.18, 0]} />
              <meshBasicMaterial color="#ff8a2a" />
            </mesh>
            <mesh position={[0.0, 0.88, 1.08]} rotation={[1.2, 0.15, 0]}>
              <coneGeometry args={[0.1, 0.38, 5]} />
              <meshBasicMaterial color="#ffe080" />
            </mesh>
            <mesh position={[0.22, 0.82, 0.92]} rotation={[0.6, 0.8, 0.4]}>
              <tetrahedronGeometry args={[0.14, 0]} />
              <meshBasicMaterial color="#ffc040" />
            </mesh>
          </group>
          {/* cracked stone socket around the crystal */}
          {[-1, 1].map((s) => (
            <group key={s}>
              {plate([s * 0.28, 0.85, 0.62], [1.0, s * 0.4, 0], 0.16, 0.1, OBSIDIAN, 4)}
              {shard([s * 0.22, 1.05, 0.68], [0.4, s * 0.7, 0], 0.12, SLATE)}
            </group>
          ))}
          {arm(1, armR, ARM_CRACK_R)}
          {arm(-1, armL, ARM_CRACK_L)}
          {/* fierce head: recessed lava eyes under a jagged brow ridge */}
          <group ref={head} position={[0, 1.95, 0.08]}>
            <mesh position={[0, 0.05, 0]} rotation={[0.08, Math.PI / 10, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.48, 0.72, 6]} />
              <meshLambertMaterial color={ASH} flatShading />
            </mesh>
            {plate([0, 0.28, 0.32], [0.85, 0, 0], 0.4, 0.18, OBSIDIAN, 6, [1.15, 1, 0.7])}
            {/* jagged brow spikes */}
            {[-0.22, 0, 0.22].map((x, i) => (
              <mesh key={i} position={[x, 0.38, 0.28]} rotation={[-0.7, 0, 0]} castShadow>
                <coneGeometry args={[0.08, i === 1 ? 0.28 : 0.2, 5]} />
                <meshLambertMaterial color={SLATE} flatShading />
              </mesh>
            ))}
            {shard([0.32, 0.22, 0.3], [0.5, 0.6, 0], 0.14, BASALT)}
            {shard([-0.32, 0.22, 0.3], [0.5, -0.6, 0], 0.14, BASALT)}
            {/* recessed sockets + glowing lava-slit eyes */}
            {[-1, 1].map((s) => (
              <group key={s} position={[s * 0.18, 0.08, 0.38]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.09, 0.12, 0.14, 6]} />
                  <meshLambertMaterial color={OBSIDIAN} flatShading />
                </mesh>
                <mesh position={[0, 0.01, 0.06]} scale={[0.45, 1.1, 0.35]}>
                  <octahedronGeometry args={[0.1, 0]} />
                  <meshBasicMaterial color="#ffb030" />
                </mesh>
                <mesh position={[0, 0.01, 0.08]} scale={[0.18, 0.9, 0.2]}>
                  <octahedronGeometry args={[0.08, 0]} />
                  <meshBasicMaterial color="#ffe080" />
                </mesh>
              </group>
            ))}
            {/* grim magma-fissure mouth, not a cartoon o */}
            {HEAD_CRACKS.map((g, i) => (
              <mesh key={i} geometry={g}>
                <meshBasicMaterial color="#ff6a18" />
              </mesh>
            ))}
            {shard([0.15, 0.55, -0.05], [0.2, 0.5, 0.3], 0.16, OBSIDIAN)}
            {shard([-0.12, 0.52, 0.02], [-0.1, -0.4, 0.2], 0.14, SLATE)}
          </group>
        </group>
      </group>
    </group>
  );
}

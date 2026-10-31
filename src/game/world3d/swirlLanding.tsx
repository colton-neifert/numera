// Brief 20 phase 9a (Payton, approved brief 20 section 7.2): the Reed Crypt's first room, "Swirl Landing". The pond
// swirl drops you from far above into a round pool of blue-green stone; a slow waterfall (the swirl, still turning)
// pours down into it from a shaft of daylight. Splash down, swim to the steps. No way back up the swirl: the Reed
// Crypt keeps you in until its guardian is beaten (order.sealedIn). Walkable water (live.swim) and a real dip in the
// floor (heightAt via setDungeonFloor). iPad: one merged rim mesh, a water disc, a few animated basic meshes, no lights.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { MARSH_BY_POND } from "../order";
import { useGame } from "../store";
import { splashAt } from "./fx";
import { setDungeonFloor } from "./field";
import { live } from "./live";
import { pondDisc, waterMaterial } from "./lush/water";
import { lamb } from "./mats";
import { rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { POOL_BED, POOL_HOLE, POOL_SURF, SWIRL_POOL, marshFloor } from "./swirlPool";

export { SWIRL_POOL, POOL_BED, POOL_SURF, marshFloor, inSwirlPool } from "./swirlPool";
/** Set by the spawn when he comes down the swirl; the next touch-down splashes. */
export const swirlFall = { on: false };

function fallGeo() {
  // a slow, twisting curtain: an open cylinder with vertical streaks in its vertex colours (alpha)
  const H = 26;
  const g = new THREE.CylinderGeometry(0.75, 1.05, H, 24, 12, true);
  g.translate(0, H / 2, 0);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const t = p.getY(i) / H;
    const streak = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(a * 5 + t * 6)), 2);
    const fade = Math.min(1, (1 - t) * 1.6) * Math.min(1, t * 12 + 0.25);
    col.push(0.6 * streak, 0.82 * streak, 0.95 * streak, 0.55 * fade * streak);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return g;
}

function foamGeo() {
  const g = new THREE.RingGeometry(0.6, 2.1, 36, 3);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const r = (Math.hypot(p.getX(i), p.getZ(i)) - 0.6) / 1.5;
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const k = Math.pow(Math.max(0, Math.sin(a * 4 + r * 5)), 2);
    col.push(0.85, 0.95, 1, (1 - r) * (0.35 + k * 0.5));
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return g;
}

export function SwirlLanding() {
  const shown = useGame((s) => MARSH_BY_POND || s.worldsCleared.includes("marsh"));
  const fall = useMemo(fallGeo, []);
  const foam = useMemo(foamGeo, []);
  const water = useMemo(() => pondDisc(SWIRL_POOL.r - 0.05, SWIRL_POOL.r - 0.05, () => 1, 36), []);
  // the stone surround: the square cut out of the deck, minus the pool itself
  const surround = useMemo(() => {
    const H = POOL_HOLE;
    const sh = new THREE.Shape();
    sh.moveTo(-H, -H);
    sh.lineTo(H, -H);
    sh.lineTo(H, H);
    sh.lineTo(-H, H);
    sh.lineTo(-H, -H);
    const hole = new THREE.Path();
    hole.absarc(0, 0, SWIRL_POOL.r, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const g = new THREE.ShapeGeometry(sh, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const fallA = useRef<THREE.Mesh>(null);
  const fallB = useRef<THREE.Mesh>(null);
  const foamM = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  // the pool is a real dip in the floor while the Reed Crypt is mounted
  useEffect(() => {
    if (!shown) return;
    setDungeonFloor(marshFloor);
    return () => setDungeonFloor(null);
  }, [shown]);
  const fallMatA = useRef<THREE.MeshBasicMaterial>(null);
  const fallMatB = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime;
    // The follow camera can swing in under the fall while he swims; fade the curtain and the light shaft out
    // round the lens so the screen never washes white.
    const dc = Math.hypot(camera.position.x - (SWIRL_POOL.x + 0.2), camera.position.z - (SWIRL_POOL.z + 0.6));
    const near = Math.min(1, Math.max(0, (dc - 1.6) / 2.6));
    if (fallMatA.current) fallMatA.current.opacity = near;
    if (fallMatB.current) fallMatB.current.opacity = near;
    if (fallA.current) fallA.current.rotation.y -= dt * 0.9;
    if (fallB.current) fallB.current.rotation.y += dt * 0.55;
    if (foamM.current) {
      foamM.current.rotation.y -= dt * 1.4;
      foamM.current.scale.setScalar(1 + Math.sin(t * 2.3) * 0.05);
    }
    if (beam.current) beam.current.opacity = (0.09 + Math.sin(t * 0.7) * 0.02) * near;
    if (swirlFall.on && live.grounded && !live.roomWarp) {
      swirlFall.on = false;
      sfx.splash();
      splashAt(live.x, live.z, POOL_SURF, true);
      live.trauma = Math.min(1, live.trauma + 0.15);
    }
  });
  if (!shown) return null;
  const rimN = 18;
  return (
    <group position={[SWIRL_POOL.x, 0, SWIRL_POOL.z]}>
      <StaticMerge>
        {/* the pool's stone basin: dark wet sides, a mossy bed */}
        <mesh position={[0, POOL_BED - 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[SWIRL_POOL.r, 32]} />
          {lamb("#1f4a48", { kind: "stone" })}
        </mesh>
        <mesh position={[0, (POOL_BED + 0.02) / 2, 0]}>
          <cylinderGeometry args={[SWIRL_POOL.r, SWIRL_POOL.r, Math.abs(POOL_BED) + 0.02, 32, 1, true]} />
          {lamb("#2a5550", { kind: "stone", side: THREE.BackSide })}
        </mesh>
        {/* wet blue-green flagstones round the pool, where the deck is cut away */}
        <mesh geometry={surround} position={[0, 0.045, 0]} receiveShadow>
          {lamb("#3f6e66", { kind: "stone" })}
        </mesh>
        {/* the step shelf on the south side */}
        <mesh position={[0, -0.38 - 0.2, -(SWIRL_POOL.r - 0.65)]}>
          <boxGeometry args={[3.8, 0.4, 1.3]} />
          {lamb("#4a7a70", { kind: "stone" })}
        </mesh>
        {/* a rim of blue-green stones, with a gap at the steps */}
        {Array.from({ length: rimN }, (_, i) => {
          const a = (i / rimN) * Math.PI * 2;
          if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.42) return null;
          const r = SWIRL_POOL.r + 0.35;
          return (
            <mesh key={i} geometry={rockGeo(0.42 + (i % 3) * 0.08, i % 6)} position={[Math.sin(a) * r, 0.1, Math.cos(a) * r]} scale={[1.25, 0.55, 1]} castShadow receiveShadow>
              {lamb(i % 2 ? "#5a8a80" : "#4a7a74", { kind: "stone" })}
            </mesh>
          );
        })}
        {/* moss and lily pads */}
        {[[-2.2, 1.4], [1.9, 2.3], [2.6, -0.4]].map(([x, z], i) => (
          <mesh key={`l${i}`} position={[x!, POOL_SURF + 0.02, z!]} rotation={[-Math.PI / 2, 0, i]}>
            <circleGeometry args={[0.42, 10, 0.4, Math.PI * 1.8]} />
            {lamb("#3e8a3a", { side: THREE.DoubleSide })}
          </mesh>
        ))}
      </StaticMerge>
      <mesh geometry={water} position={[0, POOL_SURF, 0]}>
        <primitive object={waterMaterial("calm")} attach="material" />
      </mesh>
      {/* the swirl, still turning, pouring down from far above */}
      <mesh ref={fallA} geometry={fall} position={[0.2, POOL_SURF, 0.6]}>
        <meshBasicMaterial ref={fallMatA} vertexColors transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={fallB} geometry={fall} position={[0.2, POOL_SURF, 0.6]} scale={[0.7, 1, 0.7]}>
        <meshBasicMaterial ref={fallMatB} vertexColors transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={foamM} geometry={foam} position={[0.2, POOL_SURF + 0.03, 0.6]}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
      {/* daylight down the shaft */}
      <mesh position={[0.2, 13, 0.6]}>
        <cylinderGeometry args={[1.2, 1.9, 26, 16, 1, true]} />
        <meshBasicMaterial ref={beam} color="#d8f4ff" transparent opacity={0.09} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

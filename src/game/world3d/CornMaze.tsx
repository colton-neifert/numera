/**
 * NUM-97 CORN_MAZE: Farmer Barnaby's Golden Corn Maze & Cozy Farmstead in the meadow overworld.
 * iPad-safe: uses THREE.InstancedMesh for all cornstalks, golden corn cobs, tassels, and leaves,
 * with lightweight standard/basic materials and zero dynamic lights. Every piece sits on heightAt(x, z).
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { heightAt } from "./field";
import {
  CORN_MAZE_CELL,
  CORN_MAZE_COLS,
  CORN_MAZE_ROW_COUNT,
  CORN_MAZE_WALL_H,
  FARMER_AT,
  FARMSTEAD_FENCES,
  FINISH_ARCH_AT,
  START_ARCH_AT,
  cellCenter,
  isWallCell,
} from "./cornMazeRules";

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

type StalkSample = { x: number; y: number; z: number; h: number; yaw: number; leanX: number; leanZ: number; cobY: number; cobYaw: number };

function buildStalkSamples(): StalkSample[] {
  const list: StalkSample[] = [];
  const sub = 2; // 2x2 stalks per 3.2m wall cell + 2 inner jittered stalks = 6 dense stalks per cell
  let seed = 9701;
  for (let r = 0; r < CORN_MAZE_ROW_COUNT; r++) {
    for (let c = 0; c < CORN_MAZE_COLS; c++) {
      if (!isWallCell(c, r)) continue;
      const center = cellCenter(c, r);
      const offsets: [number, number][] = [];
      for (let ix = 0; ix < sub; ix++) {
        for (let iz = 0; iz < sub; iz++) {
          const ox = (ix - 0.5) * (CORN_MAZE_CELL * 0.44) + (hash01(seed++) - 0.5) * 0.45;
          const oz = (iz - 0.5) * (CORN_MAZE_CELL * 0.44) + (hash01(seed++) - 0.5) * 0.45;
          offsets.push([ox, oz]);
        }
      }
      // Two extra middle stalks to make the corn wall lush and solid-looking
      offsets.push([(hash01(seed++) - 0.5) * 0.7, (hash01(seed++) - 0.5) * 0.7]);
      offsets.push([(hash01(seed++) - 0.5) * 1.1, (hash01(seed++) - 0.5) * 1.1]);

      for (const [ox, oz] of offsets) {
        const x = center.x + ox;
        const z = center.z + oz;
        const y = heightAt(x, z);
        const h = CORN_MAZE_WALL_H * (0.9 + hash01(seed++) * 0.2);
        const yaw = hash01(seed++) * Math.PI * 2;
        const leanX = (hash01(seed++) - 0.5) * 0.08;
        const leanZ = (hash01(seed++) - 0.5) * 0.08;
        const cobY = h * (0.48 + hash01(seed++) * 0.2);
        const cobYaw = hash01(seed++) * Math.PI * 2;
        list.push({ x, y, z, h, yaw, leanX, leanZ, cobY, cobYaw });
      }
    }
  }
  return list;
}

function WoodArch({
  x,
  z,
  label,
  golden = false,
}: {
  x: number;
  z: number;
  label: "start" | "finish";
  golden?: boolean;
}) {
  const yL = heightAt(x - 1.75, z);
  const yR = heightAt(x + 1.75, z);
  const yMid = Math.max(yL, yR);
  const postH = 3.8;
  const beamY = yMid + postH;

  return (
    <group name={`corn-maze-arch-${label}`}>
      {/* Left & right rustic timber posts */}
      <mesh position={[x - 1.75, yL + postH / 2 - 0.1, z]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.2, postH + 0.2, 8]} />
        <meshStandardMaterial color="#6e4726" roughness={0.92} />
      </mesh>
      <mesh position={[x + 1.75, yR + postH / 2 - 0.1, z]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.2, postH + 0.2, 8]} />
        <meshStandardMaterial color="#6e4726" roughness={0.92} />
      </mesh>
      {/* Top crossbeam + angled timber braces */}
      <mesh position={[x, beamY, z]} castShadow receiveShadow>
        <boxGeometry args={[4.3, 0.28, 0.34]} />
        <meshStandardMaterial color={golden ? "#8c5c22" : "#784d28"} roughness={0.86} />
      </mesh>
      <mesh position={[x - 1.35, beamY - 0.42, z]} rotation={[0, 0, -0.7]}>
        <boxGeometry args={[0.9, 0.14, 0.18]} />
        <meshStandardMaterial color="#5e3a1e" roughness={0.92} />
      </mesh>
      <mesh position={[x + 1.35, beamY - 0.42, z]} rotation={[0, 0, 0.7]}>
        <boxGeometry args={[0.9, 0.14, 0.18]} />
        <meshStandardMaterial color="#5e3a1e" roughness={0.92} />
      </mesh>

      {/* Banner board */}
      <mesh position={[x, beamY + 0.48, z]} castShadow>
        <boxGeometry args={[2.7, 0.62, 0.12]} />
        <meshStandardMaterial
          color={golden ? "#ffd84a" : "#b87a38"}
          emissive={golden ? "#f2a91e" : "#2a1608"}
          emissiveIntensity={golden ? 0.65 : 0.08}
          roughness={golden ? 0.35 : 0.85}
        />
      </mesh>

      {/* Finish Arch: glowing golden banner halo & twin golden lanterns */}
      {golden ? (
        <>
          <mesh position={[x, beamY + 0.48, z]}>
            <boxGeometry args={[2.95, 0.82, 0.26]} />
            <meshBasicMaterial color="#ffe878" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          {/* Hanging golden pennant */}
          <mesh position={[x, beamY - 0.52, z]}>
            <coneGeometry args={[0.55, 0.85, 4]} />
            <meshStandardMaterial color="#ffe25a" emissive="#ffb820" emissiveIntensity={0.75} roughness={0.35} />
          </mesh>
          {[-1.35, 1.35].map((dx, i) => (
            <group key={i} position={[x + dx, beamY - 0.38, z]}>
              <mesh>
                <cylinderGeometry args={[0.14, 0.12, 0.34, 6]} />
                <meshStandardMaterial color="#fff29a" emissive="#ffbe2e" emissiveIntensity={1.1} roughness={0.25} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.36, 8, 8]} />
                <meshBasicMaterial color="#ffe26a" transparent opacity={0.32} depthWrite={false} blending={THREE.AdditiveBlending} />
              </mesh>
            </group>
          ))}
        </>
      ) : (
        /* Start Arch: cozy warm lantern hanging from the right side */
        <group position={[x + 1.3, beamY - 0.38, z]}>
          <mesh>
            <cylinderGeometry args={[0.12, 0.1, 0.28, 6]} />
            <meshStandardMaterial color="#ffe49a" emissive="#f29a2e" emissiveIntensity={0.85} roughness={0.35} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.28, 8, 8]} />
            <meshBasicMaterial color="#ffd06a" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function HayBale({ x, z, yOff = 0, yaw = 0 }: { x: number; z: number; yOff?: number; yaw?: number }) {
  const y = heightAt(x, z) + 0.42 + yOff;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.84, 0.9]} />
        <meshStandardMaterial color="#e0b84c" roughness={0.95} />
      </mesh>
      {/* Twine straps */}
      {[-0.36, 0.36].map((sx, i) => (
        <mesh key={i} position={[sx, 0, 0]}>
          <boxGeometry args={[0.05, 0.87, 0.93]} />
          <meshStandardMaterial color="#7a4c22" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function SplitRailFence({ ax, az, bx, bz }: { ax: number; az: number; bx: number; bz: number }) {
  const len = Math.hypot(bx - ax, bz - az);
  const segs = Math.max(1, Math.round(len / 2.2));
  const yaw = Math.atan2(bx - ax, bz - az);
  const posts: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const px = ax + (bx - ax) * t;
    const pz = az + (bz - az) * t;
    posts.push({ x: px, y: heightAt(px, pz), z: pz });
  }
  const mx = (ax + bx) * 0.5;
  const mz = (az + bz) * 0.5;
  const my = heightAt(mx, mz);

  return (
    <group>
      {posts.map((p, i) => (
        <mesh key={i} position={[p.x, p.y + 0.55, p.z]} castShadow receiveShadow>
          <cylinderGeometry args={[0.075, 0.09, 1.15, 6]} />
          <meshStandardMaterial color="#6e4a2a" roughness={0.95} />
        </mesh>
      ))}
      {[0.42, 0.82].map((ry, i) => (
        <mesh key={i} position={[mx, my + ry, mz]} rotation={[0, yaw, 0]} castShadow>
          <boxGeometry args={[0.08, 0.1, len]} />
          <meshStandardMaterial color="#825a34" roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}

export function CornMaze() {
  const stalks = useMemo(() => buildStalkSamples(), []);
  const stalkRef = useRef<THREE.InstancedMesh | null>(null);
  const leafRef = useRef<THREE.InstancedMesh | null>(null);
  const cobRef = useRef<THREE.InstancedMesh | null>(null);
  const tasselRef = useRef<THREE.InstancedMesh | null>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const sMesh = stalkRef.current;
    const lMesh = leafRef.current;
    const cMesh = cobRef.current;
    const tMesh = tasselRef.current;
    if (!sMesh || !lMesh || !cMesh || !tMesh) return;

    stalks.forEach((s, i) => {
      // Main tall golden-green cornstalk
      dummy.position.set(s.x, s.y + s.h * 0.5 - 0.08, s.z);
      dummy.rotation.set(s.leanX, s.yaw, s.leanZ);
      dummy.scale.set(1, s.h, 1);
      dummy.updateMatrix();
      sMesh.setMatrixAt(i, dummy.matrix);

      // Lush arching corn leaf blades around mid-stalk
      dummy.position.set(s.x, s.y + s.h * 0.54, s.z);
      dummy.rotation.set(0.28 + s.leanX, s.yaw + 0.7, s.leanZ);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lMesh.setMatrixAt(i, dummy.matrix);

      // Bright yellow corn cob tucked beside the stalk
      const cx = s.x + Math.cos(s.cobYaw) * 0.18;
      const cz = s.z + Math.sin(s.cobYaw) * 0.18;
      dummy.position.set(cx, s.y + s.cobY, cz);
      dummy.rotation.set(0.32, s.cobYaw, 0.25);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cMesh.setMatrixAt(i, dummy.matrix);

      // Golden tassel crowning the top of each stalk
      dummy.position.set(s.x + s.leanZ * s.h * 0.5, s.y + s.h + 0.12, s.z + s.leanX * s.h * 0.5);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tMesh.setMatrixAt(i, dummy.matrix);
    });

    sMesh.instanceMatrix.needsUpdate = true;
    lMesh.instanceMatrix.needsUpdate = true;
    cMesh.instanceMatrix.needsUpdate = true;
    tMesh.instanceMatrix.needsUpdate = true;
  }, [stalks]);

  const count = stalks.length;
  const lanternX = FARMER_AT.x - 1.5;
  const lanternZ = FARMER_AT.z - 0.8;
  const lanternY = heightAt(lanternX, lanternZ);

  return (
    <group name="corn-maze-farmstead">
      {/* Instanced tall golden-green cornstalks */}
      <instancedMesh ref={stalkRef} args={[undefined, undefined, count]} castShadow receiveShadow frustumCulled={false}>
        <cylinderGeometry args={[0.065, 0.095, 1, 5]} />
        <meshStandardMaterial color="#7ea038" roughness={0.88} />
      </instancedMesh>

      {/* Instanced corn leaf tufts */}
      <instancedMesh ref={leafRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <coneGeometry args={[0.52, 0.95, 4]} />
        <meshStandardMaterial color="#9bb23c" roughness={0.86} />
      </instancedMesh>

      {/* Instanced bright yellow corn cobs */}
      <instancedMesh ref={cobRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <capsuleGeometry args={[0.085, 0.28, 3, 5]} />
        <meshStandardMaterial color="#ffd838" emissive="#c48a10" emissiveIntensity={0.18} roughness={0.62} />
      </instancedMesh>

      {/* Instanced golden-tan tassels atop the stalks */}
      <instancedMesh ref={tasselRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <coneGeometry args={[0.14, 0.42, 4]} />
        <meshStandardMaterial color="#e8c458" roughness={0.82} />
      </instancedMesh>

      {/* Rustic wooden Start Arch & glowing golden Finish Arch */}
      <WoodArch x={START_ARCH_AT.x} z={START_ARCH_AT.z} label="start" />
      <WoodArch x={FINISH_ARCH_AT.x} z={FINISH_ARCH_AT.z} label="finish" golden />

      {/* Cozy Farmstead outside the Start Arch: split-rail fences, stacked hay bales, lantern post */}
      {FARMSTEAD_FENCES.map((f, i) => (
        <SplitRailFence key={i} {...f} />
      ))}

      {/* Stacked golden hay bales flanking the entrance yard */}
      <HayBale x={START_ARCH_AT.x - 6.4} z={START_ARCH_AT.z - 2.2} yaw={0.18} />
      <HayBale x={START_ARCH_AT.x - 5.1} z={START_ARCH_AT.z - 2.5} yaw={-0.12} />
      <HayBale x={START_ARCH_AT.x - 5.8} z={START_ARCH_AT.z - 2.35} yOff={0.84} yaw={0.05} />
      <HayBale x={START_ARCH_AT.x + 5.6} z={START_ARCH_AT.z - 2.6} yaw={-0.25} />
      <HayBale x={START_ARCH_AT.x + 6.9} z={START_ARCH_AT.z - 3.1} yaw={0.22} />

      {/* Warm farmstead lantern post beside Farmer Barnaby */}
      <group position={[lanternX, lanternY, lanternZ]}>
        <mesh position={[0, 1.35, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 2.7, 6]} />
          <meshStandardMaterial color="#5c3a1e" roughness={0.92} />
        </mesh>
        <mesh position={[0.25, 2.55, 0]}>
          <boxGeometry args={[0.55, 0.08, 0.08]} />
          <meshStandardMaterial color="#5c3a1e" roughness={0.92} />
        </mesh>
        <mesh position={[0.45, 2.32, 0]}>
          <cylinderGeometry args={[0.12, 0.1, 0.28, 6]} />
          <meshStandardMaterial color="#fff0a0" emissive="#f4a028" emissiveIntensity={1.0} roughness={0.3} />
        </mesh>
        <mesh position={[0.45, 2.32, 0]}>
          <sphereGeometry args={[0.3, 8, 8]} />
          <meshBasicMaterial color="#ffd86e" transparent opacity={0.26} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
    </group>
  );
}

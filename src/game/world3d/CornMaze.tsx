/**
 * NUM-97 CORN_MAZE: Farmer Barnaby's Golden Corn Maze & Cozy Farmstead in the meadow overworld.
 * iPad-safe: uses THREE.InstancedMesh for all cornstalks, golden corn cobs, tassels, and leaves,
 * with lightweight standard/basic materials and zero dynamic lights. Every piece sits on heightAt(x, z).
 */
import { useEffect, useMemo } from "react";
import { heightAt } from "./field";
import { createCornHedges } from "./cornMazeHedges";
import {
  FARMER_AT,
  FARMSTEAD_FENCES,
  FINISH_ARCH_AT,
  START_ARCH_AT,
} from "./cornMazeRules";

function CornHedges() {
  const hedges = useMemo(() => createCornHedges(), []);
  useEffect(() => () => hedges.dispose(), [hedges]);
  return (
    <>
      <primitive object={hedges.bodyMesh} />
      <primitive object={hedges.leafMesh} />
    </>
  );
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
  const lanternX = FARMER_AT.x - 1.5;
  const lanternZ = FARMER_AT.z - 0.8;
  const lanternY = heightAt(lanternX, lanternZ);

  return (
    <group name="corn-maze-farmstead">
      <CornHedges />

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

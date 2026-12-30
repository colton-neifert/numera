/**
 * NUM-97 / NUM-207: Farmer Barnaby's Bush Maze & Cozy Farmstead in the meadow overworld.
 * The maze itself is one giant squared leafy bush (bushMaze.ts).
 * iPad-safe: a single solid mass plus one leaf mesh,
 * with lightweight standard/basic materials and zero dynamic lights. Every piece sits on heightAt(x, z).
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CORN_MAZE_AREA, mazeBlend, mazeCamera } from "./mazeCamera";
import { heightAt } from "./field";
import { createBushMaze } from "./bushMaze";
import {
  FARMER_AT,
  FARMSTEAD_FENCES,
  FINISH_ARCH_AT,
  START_ARCH_AT,
} from "./cornMazeRules";

function BushHedge() {
  const hedges = useMemo(() => createBushMaze(), []);
  useEffect(() => () => hedges.dispose(), [hedges]);
  return (
    <>
      <primitive object={hedges.bodyMesh} />
      <primitive object={hedges.leafMesh} />
    </>
  );
}

function signTexture(text: string, golden: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#4b2e17";
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = golden ? "#ffe060" : "#fff0c9";
    g.fillRect(10, 10, 492, 140);
    g.strokeStyle = golden ? "#b97816" : "#9a6532";
    g.lineWidth = 5;
    g.strokeRect(19, 19, 474, 122);
    g.fillStyle = "#3d2412";
    g.font = "900 108px 'Trebuchet MS', Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 256, 85, 450);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function ArchSigns({ y, label }: { y: number; label: "start" | "finish" }) {
  const top = useRef<THREE.Mesh>(null);
  const assets = useMemo(() => {
    const golden = label === "finish";
    const texture = signTexture(golden ? "EXIT" : "START", golden);
    const w = 5.8, d = 1.85;
    const geometry = new THREE.BufferGeometry();
    // World-aligned overhead sign: screen right is +Z and screen up is +X.
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
      -d / 2, 0, -w / 2, -d / 2, 0, w / 2, d / 2, 0, w / 2, d / 2, 0, -w / 2,
    ], 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const overhead = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    const standing = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    const vertical = new THREE.PlaneGeometry(2.65, 0.6);
    return { texture, geometry, overhead, standing, vertical };
  }, [label]);
  useEffect(() => () => {
    assets.texture.dispose(); assets.geometry.dispose(); assets.overhead.dispose();
    assets.standing.dispose(); assets.vertical.dispose();
  }, [assets]);
  const inward = label === "start" ? 0.65 : -0.65;
  useFrame(() => {
    const m = top.current;
    if (!m) return;
    const w = mazeCamera.shown?.id === CORN_MAZE_AREA.id ? mazeBlend(mazeCamera) : 0;
    m.visible = w > 0.35;
    assets.overhead.opacity = Math.min(1, Math.max(0, (w - 0.35) / 0.5));
  });
  return (
    <>
      <mesh ref={top} name={"corn-maze-sign-" + label} rotation={[0, -Math.PI / 2, 0]}
        position={[0, y + 1.0, inward]}
        geometry={assets.geometry} material={assets.overhead} renderOrder={3}
        userData={{ noCull: true, noCamHit: true, noCamFade: true }} visible={false} frustumCulled={false} />
      <mesh position={[0, y + 0.48, 0.145]} geometry={assets.vertical} material={assets.standing} />
      <mesh position={[0, y + 0.48, -0.145]} rotation={[0, Math.PI, 0]} geometry={assets.vertical} material={assets.standing} />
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
  const yL = heightAt(x, z + 1.75);
  const yR = heightAt(x, z - 1.75);
  const yMid = Math.max(yL, yR);
  const postH = 3.8;
  const beamY = yMid + postH;

  return (
    <group name={`corn-maze-arch-${label}`} position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
      <group position={[0, 0, 0]}><ArchSigns y={beamY} label={label} /></group>
      {/* Left & right rustic timber posts */}
      <mesh position={[-1.75, yL + postH / 2 - 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.2, postH + 0.2, 8]} />
        <meshStandardMaterial color="#6e4726" roughness={0.92} />
      </mesh>
      <mesh position={[1.75, yR + postH / 2 - 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.2, postH + 0.2, 8]} />
        <meshStandardMaterial color="#6e4726" roughness={0.92} />
      </mesh>
      {/* Top crossbeam + angled timber braces */}
      <mesh position={[0, beamY, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.3, 0.28, 0.34]} />
        <meshStandardMaterial color={golden ? "#8c5c22" : "#784d28"} roughness={0.86} />
      </mesh>
      <mesh position={[-1.35, beamY - 0.42, 0]} rotation={[0, 0, -0.7]}>
        <boxGeometry args={[0.9, 0.14, 0.18]} />
        <meshStandardMaterial color="#5e3a1e" roughness={0.92} />
      </mesh>
      <mesh position={[1.35, beamY - 0.42, 0]} rotation={[0, 0, 0.7]}>
        <boxGeometry args={[0.9, 0.14, 0.18]} />
        <meshStandardMaterial color="#5e3a1e" roughness={0.92} />
      </mesh>

      {/* Banner board */}
      <mesh position={[0, beamY + 0.48, 0]} castShadow>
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
          <mesh position={[0, beamY + 0.48, 0]}>
            <boxGeometry args={[2.95, 0.82, 0.26]} />
            <meshBasicMaterial color="#ffe878" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          {/* Hanging golden pennant */}
          <mesh position={[0, beamY - 0.52, 0]}>
            <coneGeometry args={[0.55, 0.85, 4]} />
            <meshStandardMaterial color="#ffe25a" emissive="#ffb820" emissiveIntensity={0.75} roughness={0.35} />
          </mesh>
          {[-1.35, 1.35].map((dx, i) => (
            <group key={i} position={[dx, beamY - 0.38, 0]}>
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
        <group position={[1.3, beamY - 0.38, 0]}>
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
  const lanternX = FARMER_AT.x - 0.8;
  const lanternZ = FARMER_AT.z + 1.5;
  const lanternY = heightAt(lanternX, lanternZ);

  return (
    <group name="corn-maze-farmstead">
      <BushHedge />

      {/* Rustic wooden Start Arch & glowing golden Finish Arch */}
      <WoodArch x={START_ARCH_AT.x} z={START_ARCH_AT.z} label="start" />
      <WoodArch x={FINISH_ARCH_AT.x} z={FINISH_ARCH_AT.z} label="finish" golden />

      {/* Cozy Farmstead outside the Start Arch: split-rail fences, stacked hay bales, lantern post */}
      {FARMSTEAD_FENCES.map((f, i) => (
        <SplitRailFence key={i} {...f} />
      ))}

      {/* Stacked golden hay bales flanking the entrance yard */}
      <HayBale x={START_ARCH_AT.x - 2.2} z={START_ARCH_AT.z + 6.4} yaw={0.18 + Math.PI / 2} />
      <HayBale x={START_ARCH_AT.x - 2.5} z={START_ARCH_AT.z + 5.1} yaw={-0.12 + Math.PI / 2} />
      <HayBale x={START_ARCH_AT.x - 2.35} z={START_ARCH_AT.z + 5.8} yOff={0.84} yaw={0.05 + Math.PI / 2} />
      <HayBale x={START_ARCH_AT.x - 2.6} z={START_ARCH_AT.z - 5.6} yaw={-0.25 + Math.PI / 2} />
      <HayBale x={START_ARCH_AT.x - 3.1} z={START_ARCH_AT.z - 6.9} yaw={0.22 + Math.PI / 2} />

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

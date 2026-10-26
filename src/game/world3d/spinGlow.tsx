import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

/** Run 150 SPIN_LEVELS: the sword glows while charging, blue, then yellow, then red (a soft halo at the blade). */
const COL = ["#000000", "#5aa8ff", "#ffd84a", "#ff4a3a"];
export function SpinGlow() {
  const g = useRef<THREE.Group>(null);
  const core = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const dim = useRef<THREE.Mesh>(null);
  const dimMat = useRef<THREE.MeshBasicMaterial>(null);
  const dimNow = useRef(0);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const { camera } = useThree();
  useFrame((_, dt) => {
    // Run 150 SPIN_RING: the release draws a big glowing circle on the ground, sized to the hit and colored by level.
    if (ring.current && ringMat.current) {
      const on = live.spinning && live.slash;
      ring.current.visible = Boolean(on);
      if (on) {
        const u = Math.min(1, live.spinU);
        const r = live.slash!.r ?? 2;
        ring.current.position.set(live.x, live.y + 0.12, live.z);
        ring.current.scale.setScalar(r * (0.35 + u * 0.65));
        ringMat.current.color.set(COL[Math.max(1, live.spinLvl)]!);
        ringMat.current.opacity = 0.85 * (1 - u * 0.8);
      }
    }
    // The world darkens while charging: a black veil just in front of the camera (the glow draws over it).
    dimNow.current += (chargeDim() - dimNow.current) * Math.min(1, dt * 6);
    if (dim.current && dimMat.current) {
      dim.current.visible = dimNow.current > 0.01;
      dim.current.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.3));
      dim.current.quaternion.copy(camera.quaternion);
      dimMat.current.opacity = dimNow.current;
    }
    if (!g.current) return;
    const lvl = live.charging ? live.chargeLvl : 0;
    g.current.visible = lvl > 0;
    if (!lvl) return;
    const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
    const rx = -fz, rz = fx;
    g.current.position.set(live.x + rx * 0.55 - fx * 0.45, live.y + 1.25, live.z + rz * 0.55 - fz * 0.45);
    const pulse = 1 + Math.sin(live.playT * 14) * 0.12;
    g.current.scale.setScalar((0.6 + lvl * 0.25) * pulse);
    core.current?.color.set(COL[lvl]!);
    halo.current?.color.set(COL[lvl]!);
  });
  return (
    <>
      <mesh ref={dim} visible={false} renderOrder={998} frustumCulled={false}>
        <planeGeometry args={[4, 4]} />
        <meshBasicMaterial ref={dimMat} color="#000008" transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={997}>
        <ringGeometry args={[0.82, 1, 48]} />
        <meshBasicMaterial ref={ringMat} color="#5aa8ff" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <group ref={g} visible={false}>
        <mesh renderOrder={999}>
          <sphereGeometry args={[0.12, 10, 8]} />
          <meshBasicMaterial ref={core} color="#5aa8ff" toneMapped={false} depthTest={false} />
        </mesh>
        <mesh renderOrder={999}>
          <sphereGeometry args={[0.32, 12, 10]} />
          <meshBasicMaterial ref={halo} color="#5aa8ff" transparent opacity={0.35} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

/** Screen dim while charging (the world darkens around the glowing sword). DOM overlay, reads `live` each frame. */
export function chargeDim() {
  return live.charging ? [0, 0.2, 0.33, 0.45][live.chargeLvl] ?? 0 : 0;
}

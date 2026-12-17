import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

/** Run 150 SPIN_LEVELS: the world dims while charging. Run 158: the glow itself is on the blade now (actors.tsx BLADE_GLOW). */
export function SpinGlow() {
  // NUM-93 (Kal t1487u): charging a spin no longer darkens the screen (the blade's own glow and sparks stay).
  return null;
}
/** Old charge veil, no longer mounted. */
export function OldSpinVeil() {
  const dim = useRef<THREE.Mesh>(null);
  const dimMat = useRef<THREE.MeshBasicMaterial>(null);
  const dimNow = useRef(0);
  const { camera } = useThree();
  useFrame((_, dt) => {
    // Run 158 SWING_TRAIL (Payton): the glowing ground circle at a spin release is gone; the blade's own trail draws the spin.
    // The world darkens while charging: a black veil just in front of the camera (the glow draws over it).
    dimNow.current += (chargeDim() - dimNow.current) * Math.min(1, dt * 6);
    if (dim.current && dimMat.current) {
      dim.current.visible = dimNow.current > 0.01;
      dim.current.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.3));
      dim.current.quaternion.copy(camera.quaternion);
      dimMat.current.opacity = dimNow.current;
    }
  });
  return (
    <>
      <mesh ref={dim} visible={false} renderOrder={998} frustumCulled={false}>
        <planeGeometry args={[4, 4]} />
        <meshBasicMaterial ref={dimMat} color="#000008" transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}

/** Screen dim while charging (the world darkens around the glowing sword). DOM overlay, reads `live` each frame. */
export function chargeDim() {
  // NUM-93: no screen dim while charging.
  void live;
  return 0;
}

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { firefliesCalled } from "../whistle";

/**
 * Run 397: the whistle's fireflies, seen inside dungeons too (Run 396 only lit the hall; the bugs themselves were only
 * drawn in the meadow woods). One instanced draw, unlit, no shadows: iPad-safe.
 */
export function WhistleFireflies() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 14;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    m.visible = firefliesCalled();
    if (!m.visible) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const a = t * 0.7 + i * 0.45;
      const r = 0.8 + (i % 5) * 0.22;
      dummy.position.set(live.x + Math.cos(a) * r, live.y + 1.2 + Math.sin(t * 2.2 + i) * 0.3, live.z + Math.sin(a * 1.13) * r);
      dummy.scale.setScalar(0.05 + (i % 3) * 0.012);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffe56a" toneMapped={false} />
    </instancedMesh>
  );
}

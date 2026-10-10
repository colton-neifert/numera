import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useDisposable } from "./useDisposable";

/** A fixed pool of 18 feathers (one InstancedMesh, one draw). spawnFeathers reuses the oldest slots. */
const N = 18;
const pool = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, spin: 0, ph: 0 }));
let next = 0;
let live = 0;
export const featherStats = { spawned: 0 };

export function spawnFeathers(x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const f = pool[next]!;
    next = (next + 1) % N;
    const a = Math.random() * Math.PI * 2;
    f.x = x;
    f.y = y;
    f.z = z;
    f.vx = Math.cos(a) * (0.6 + Math.random() * 0.8);
    f.vz = Math.sin(a) * (0.6 + Math.random() * 0.8);
    f.vy = 1.1 + Math.random() * 0.9;
    f.life = 1.5 + Math.random() * 0.6;
    f.spin = (Math.random() - 0.5) * 8;
    f.ph = Math.random() * 6;
    featherStats.spawned++;
  }
  live = N;
}

export function HenFeathers() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => {
    const g = new THREE.PlaneGeometry(0.07, 0.16);
    g.translate(0, 0.08, 0);
    return g;
  }, []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt0) => {
    const m = mesh.current;
    if (!m) return;
    if (live <= 0) {
      if (m.visible) m.visible = false;
      return;
    }
    m.visible = true;
    const dt = Math.min(dt0, 0.05);
    let any = 0;
    for (let i = 0; i < N; i++) {
      const f = pool[i]!;
      if (f.life > 0) {
        f.life -= dt;
        f.vy = Math.max(-0.45, f.vy - 4.2 * dt);
        f.vx *= Math.exp(-dt * 1.6);
        f.vz *= Math.exp(-dt * 1.6);
        f.ph += dt * 5;
        f.x += (f.vx + Math.sin(f.ph) * 0.35) * dt;
        f.y += f.vy * dt;
        f.z += (f.vz + Math.cos(f.ph * 0.8) * 0.35) * dt;
        tmp.position.set(f.x, f.y, f.z);
        tmp.rotation.set(Math.sin(f.ph) * 0.9, f.spin * f.life, Math.cos(f.ph) * 0.6);
        tmp.scale.setScalar(Math.min(1, f.life * 2));
        any++;
      } else tmp.scale.setScalar(0);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (!any) live = 0;
  });
  return (
    <instancedMesh ref={mesh} args={[geo, undefined, N]} frustumCulled={false} visible={false} name="henFeathers">
      <meshLambertMaterial color="#fbf7ee" side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

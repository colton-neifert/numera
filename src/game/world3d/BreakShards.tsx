import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { playClip } from "../audio";
import { wearState } from "../weaponWear";

/**
 * Run 488 SHARDS (Kal weapons wishlist 3): when a sword breaks it shatters into blue glass-like shards that burst out,
 * spin, fall and fade. One instanced mesh (iPad-safe), plus the cartoony glass-shatter clip sword-shatter.
 */
type Shard = { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; s: number; t: number; ground: number };
const shards: Shard[] = [];
const N = 18;
const LIFE = 1.5;
export const shardStats = { bursts: 0 };
if (typeof window !== "undefined") (window as unknown as { __shards?: unknown }).__shards = { shards, shardStats };

export function burstShards(x: number, y: number, z: number) {
  const ground = heightAt(x, z);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.random() * 0.3;
    const sp = 1.6 + Math.random() * 2.2;
    shards.push({ x, y, z, vx: Math.cos(a) * sp, vy: 2.2 + Math.random() * 2.6, vz: Math.sin(a) * sp, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, s: 0.65 + Math.random() * 0.5, t: 0, ground });
  }
  while (shards.length > N * 2) shards.shift();
  shardStats.bursts++;
  playClip("sword-shatter", 0.85, { rate: 0.97 + Math.random() * 0.06 });
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

export function BreakShards() {
  const geo = useMemo(() => {
    const g = new THREE.TetrahedronGeometry(0.075, 0);
    g.scale(0.7, 1.5, 0.35);
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#5fb8ff", emissive: "#1d5fa8", emissiveIntensity: 0.45, transparent: true, opacity: 0.88, flatShading: true }), []);
  const inst = useRef<THREE.InstancedMesh>(null);
  const seen = useRef<unknown>(null);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    const b = wearState.brokeAt;
    if (b && b !== seen.current) {
      seen.current = b;
      const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
      burstShards(live.x + fx * 0.55, live.y + 1.15, live.z + fz * 0.55);
    }
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]!;
      s.t += dt;
      s.vy -= 11 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rx += dt * 9; s.ry += dt * 7;
      const gy = Math.max(s.ground, heightAt(s.x, s.z));
      if (s.y < gy + 0.05) { s.y = gy + 0.05; s.vy = 0; s.vx *= 0.6; s.vz *= 0.6; }
      if (s.t > LIFE) shards.splice(i, 1);
    }
    const m = inst.current;
    if (!m) return;
    for (let i = 0; i < N * 2; i++) {
      const s = shards[i];
      const k = s ? s.s * Math.min(1, (LIFE - s.t) / 0.4) : 0.0001;
      _m.compose(s ? _p.set(s.x, s.y, s.z) : _p.set(0, -999, 0), _q.setFromEuler(_e.set(s ? s.rx : 0, s ? s.ry : 0, s ? s.rz : 0)), _s.setScalar(Math.max(0.0001, k)));
      m.setMatrixAt(i, _m);
    }
    m.count = N * 2;
    m.instanceMatrix.needsUpdate = true;
    m.visible = shards.length > 0;
  });
  return <instancedMesh ref={inst} args={[geo, mat, N * 2]} frustumCulled={false} />;
}

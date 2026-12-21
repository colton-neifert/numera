import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { debrisGeo, debrisShapeFor, woodDebrisShape, type DebrisShape } from "./debrisShapes";

/**
 * NUM-110 SHAPED_DEBRIS: one shared pooled burst for breakables that had no debris of their own (the bottle on the post,
 * dungeon clay pots, the crate smashed by the rolling barrel, the crate stack). Each burst throws the shaped pieces
 * from debrisShapes.ts for its category (bottle -> jagged glass shards, pot -> clay potsherds, crate/barrel ->
 * splintered planks + splinters, ...), never little squares. Mount <DebrisBursts /> once per world.
 */
type Piece = {
  shape: DebrisShape;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number;
  spin: number; t: number; size: number; floor: number;
};

const SHAPES: DebrisShape[] = ["blade", "glass", "clay", "plank", "splinter", "leaf", "chip"];
const POOL = 96;
const LIFE = 1.15;
const pieces: Piece[] = [];
export const debrisBurstStats = { bursts: 0, byShape: {} as Record<string, number> };
if (typeof window !== "undefined") (window as unknown as { __debrisBursts?: unknown }).__debrisBursts = { pieces, debrisBurstStats };

const SIZE: Record<DebrisShape, number> = { blade: 0.22, glass: 0.2, clay: 0.3, plank: 0.42, splinter: 0.3, leaf: 0.24, chip: 0.2 };

/** Burst shaped debris for `category` (see DEBRIS_FOR) at a world point; `floorY` is the ground under it. */
export function burstDebris(category: string, x: number, y: number, z: number, floorY = y - 0.3, n?: number) {
  const wood = ["crate", "box", "barrel"].includes(category);
  const count = n ?? (wood ? 12 : category === "bottle" || category === "glass" ? 11 : 9);
  for (let k = 0; k < count; k++) {
    const shape = wood ? woodDebrisShape(k) : debrisShapeFor(category);
    const a = (k / count) * Math.PI * 2 + Math.random() * 0.5;
    const sp = 1.3 + Math.random() * 2.0;
    pieces.push({
      shape,
      x: x + (Math.random() - 0.5) * 0.2, y: y + Math.random() * 0.2, z: z + (Math.random() - 0.5) * 0.2,
      vx: Math.cos(a) * sp, vy: 2.4 + Math.random() * 2.2, vz: Math.sin(a) * sp,
      rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
      spin: 5 + Math.random() * 5, t: 0, size: SIZE[shape] * (0.8 + Math.random() * 0.4), floor: floorY,
    });
    debrisBurstStats.byShape[shape] = (debrisBurstStats.byShape[shape] ?? 0) + 1;
  }
  while (pieces.length > POOL) pieces.shift();
  debrisBurstStats.bursts++;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

export function DebrisBursts() {
  const refs = useRef<Partial<Record<DebrisShape, THREE.InstancedMesh | null>>>({});
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]!;
      p.t += dt;
      if (p.t > LIFE) { pieces.splice(i, 1); continue; }
      p.vy -= 11 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += dt * p.spin; p.ry += dt * p.spin * 0.6;
      if (p.y < p.floor + 0.02) { p.y = p.floor + 0.02; p.vy = Math.abs(p.vy) > 1.2 ? -p.vy * 0.3 : 0; p.vx *= 0.7; p.vz *= 0.7; }
    }
    const counts: Partial<Record<DebrisShape, number>> = {};
    for (const p of pieces) {
      const m = refs.current[p.shape];
      if (!m) continue;
      const i = counts[p.shape] ?? 0;
      if (i >= POOL) continue;
      const fade = p.t < LIFE - 0.4 ? 1 : Math.max(0, (LIFE - p.t) / 0.4);
      // glass shards glint-spin fast; sherds and planks tumble end over end
      _e.set(p.rx, p.ry, p.rz + p.rx * 0.3);
      _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e), _s.setScalar(p.size * fade));
      m.setMatrixAt(i, _m);
      counts[p.shape] = i + 1;
    }
    for (const s of SHAPES) {
      const m = refs.current[s];
      if (!m) continue;
      m.count = counts[s] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      m.visible = m.count > 0;
    }
  });
  const mat = (s: DebrisShape) =>
    s === "glass" ? (
      <meshPhongMaterial color="#bfeee0" emissive="#2f8f78" emissiveIntensity={0.25} specular="#ffffff" shininess={140} vertexColors transparent opacity={0.82} side={THREE.DoubleSide} flatShading />
    ) : (
      <meshLambertMaterial color={COLOR[s]} vertexColors side={THREE.DoubleSide} flatShading={s === "chip"} />
    );
  return (
    <group>
      {SHAPES.map((s) => (
        <instancedMesh key={s} ref={(el) => { refs.current[s] = el; }} args={[debrisGeo(s), undefined, POOL]} frustumCulled={false} visible={false}>
          {mat(s)}
        </instancedMesh>
      ))}
    </group>
  );
}

const COLOR: Record<DebrisShape, string> = {
  blade: "#86cc4e",
  glass: "#bfeee0",
  clay: "#c0703f",
  plank: "#a8703a",
  splinter: "#c08a4a",
  leaf: "#4f9a34",
  chip: "#8e8e88",
};

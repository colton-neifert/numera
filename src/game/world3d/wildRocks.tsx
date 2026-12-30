import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { castleFieldD, CASTLE_FIELD, heightAt, wildBumpAt, wildRock } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { live } from "./live";
import { inTown } from "./newTownRules";
import { wildRockInBushMaze } from "./cornMazeRules";

/**
 * Run 472 WILD_ROCKS (Payton: "scatter rock decorations widely"): loose boulders and rock heaps over the open wild land.
 * Three InstancedMeshes (one per rock shape, so three draw calls in all, however many rocks), refilled only when the
 * hero has moved 30 m. The scatter is a fixed jittered grid in the world, so a rock never moves; it is denser on
 * rocky ground and absent near paths, houses, water, villages and the foe camps. Browser (island) land only, no
 * collision (the biggest is about 1.4 m, the hero just walks past or over it).
 */
const SPACING = 6;
const RADIUS = 100;
const SNAP = 30;
const PER = 260;
const SHAPES = [0, 2, 4];

function hash(i: number, j: number, k: number) {
  const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

export function WildRocks() {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef({ x: 1e9, z: 1e9 });
  const geos = useMemo(() => SHAPES.map((v) => rockGeo(1, v)), []);
  const mat = fieldRockMaterial("#8d867a");
  const o = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.visible = !live.house && !live.dungeon;
    if (!g.visible) return;
    const gx = Math.round(live.x / SNAP) * SNAP;
    const gz = Math.round(live.z / SNAP) * SNAP;
    if (gx === last.current.x && gz === last.current.z) return;
    last.current = { x: gx, z: gz };
    const counts = [0, 0, 0];
    const i0 = Math.floor((gx - RADIUS) / SPACING);
    const i1 = Math.ceil((gx + RADIUS) / SPACING);
    const j0 = Math.floor((gz - RADIUS) / SPACING);
    const j1 = Math.ceil((gz + RADIUS) / SPACING);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const px = (i + 0.15 + hash(i, j, 1) * 0.7) * SPACING;
        const pz = (j + 0.15 + hash(i, j, 2) * 0.7) * SPACING;
        if (Math.hypot(px - gx, pz - gz) > RADIUS) continue;
        const bw = wildBumpAt(px, pz);
        if (bw < 0.6) continue;
        if (castleFieldD(px, pz) < CASTLE_FIELD.r + 8) continue;
        if (wildRockInBushMaze(px, pz)) continue; // NUM-217: keep the bush maze and its lanes clear
        if (inTown(px, pz, 6)) continue; // NUM-185: no loose rocks littering the new town or its knee ball field
        const y = heightAt(px, pz);
        if (y < 0.6) continue;
        const sl = Math.hypot(heightAt(px + 1.5, pz) - heightAt(px - 1.5, pz), heightAt(px, pz + 1.5) - heightAt(px, pz - 1.5)) / 3;
        const rocky = wildRock(px, pz, sl);
        if (hash(i, j, 3) > 0.2 + rocky * 0.8) continue;
        const sh = Math.floor(hash(i, j, 4) * 3);
        const c = counts[sh]!;
        if (c >= PER) continue;
        const big = hash(i, j, 5);
        const s = 0.35 + big * big * 1.05 + (hash(i, j, 6) > 0.9 ? 0.45 : 0);
        o.position.set(px, y - s * 0.25, pz);
        o.rotation.set(0, hash(i, j, 7) * 6.28, 0);
        o.scale.set(s * (1 + hash(i, j, 8) * 0.35), s * (0.7 + hash(i, j, 9) * 0.45), s);
        o.updateMatrix();
        meshes.current[sh]!.setMatrixAt(c, o.matrix);
        counts[sh] = c + 1;
      }
    }
    for (let k = 0; k < 3; k++) {
      const m = meshes.current[k];
      if (!m) continue;
      m.count = counts[k]!;
      m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={group}>
      {SHAPES.map((_, k) => (
        <instancedMesh key={k} ref={(m) => { meshes.current[k] = m; }} args={[geos[k], mat, PER]} frustumCulled={false} receiveShadow />
      ))}
    </group>
  );
}

import { useEffect, useMemo, useRef } from "react";
import { rockGeo } from "./rockMat";
import { signTex } from "./castleYard";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, pathU } from "./field";
import { live } from "./live";
import { chaseStep, makeChase } from "./animalCalm";
import { lamb } from "./mats";
import { useGame } from "../store";
import { sampleH } from "./lush/grid";
import { waterU } from "./lush/waterRuns";
import { LushForest, type TreeSpec } from "./lush/trees";

/** Wide valley east of the town road. Open grass, a few marks, cliffs on the horizon. */
export const FIELD_AT = { x: 62, z: -16 };

const RUIN = { x: 150, z: -70 };
const MILL = { x: 180, z: 40 };
// East of the brook (which runs north-south at x ~80-98 here), so the deer never wanders into the water.
const DEER_HOME = { x: 113, z: -10 };

type Solid = { kind: "c"; x: number; z: number; r: number } | { kind: "b"; x: number; z: number; hx: number; hz: number };

/** Solid parts of the field landmarks (world space). Rubble, sacks, the cart wheel and the deer stay walk-through. */
const FIELD_SOLIDS: Solid[] = (() => {
  const out: Solid[] = [];
  // Windmill: stone plinth (r 2.5) and the door step in front of it.
  out.push({ kind: "c", x: MILL.x, z: MILL.z, r: 2.5 });
  // Ruin walls (see wallBlocks: 0.62 m columns from (-3.1, -2.6)).
  out.push({ kind: "b", x: RUIN.x, z: RUIN.z - 2.6, hx: 3.1, hz: 0.32 });
  out.push({ kind: "b", x: RUIN.x - 3.1, z: RUIN.z - 2.6 + 2.17, hx: 0.32, hz: 2.17 });
  out.push({ kind: "b", x: RUIN.x + 3.1, z: RUIN.z - 2.6 + 0.93, hx: 0.32, hz: 0.93 });
  // Arch piers (the opening between them stays walkable).
  out.push({ kind: "b", x: RUIN.x - 1.15, z: RUIN.z + 2.6, hx: 0.25, hz: 0.28 });
  out.push({ kind: "b", x: RUIN.x + 1.15, z: RUIN.z + 2.6, hx: 0.25, hz: 0.28 });
  // Fallen column lies along (-0.77, 0.64) through (2.7, 1.8).
  for (const t of [-0.8, 0, 0.8]) out.push({ kind: "c", x: RUIN.x + 2.7 - 0.765 * t, z: RUIN.z + 1.8 + 0.644 * t, r: 0.32 });
  return out;
})();

export function collideFieldProps(nx: number, nz: number, rad = 0.42): { x: number; z: number } | null {
  if (Math.hypot(nx - MILL.x, nz - MILL.z) > 6 && Math.hypot(nx - RUIN.x, nz - RUIN.z) > 7) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  for (const s of FIELD_SOLIDS) {
    if (s.kind === "c") {
      const dx = x - s.x;
      const dz = z - s.z;
      const d = Math.hypot(dx, dz);
      const r = s.r + rad;
      if (d < r) {
        const u = d < 1e-4 ? 1 : d;
        x = s.x + ((d < 1e-4 ? 1 : dx) / u) * r;
        z = s.z + ((d < 1e-4 ? 0 : dz) / u) * r;
        hit = true;
      }
    } else {
      const hx = s.hx + rad;
      const hz = s.hz + rad;
      const dx = x - s.x;
      const dz = z - s.z;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        if (hx - Math.abs(dx) < hz - Math.abs(dz)) x = s.x + Math.sign(dx || 1) * hx;
        else z = s.z + Math.sign(dz || 1) * hz;
        hit = true;
      }
    }
  }
  return hit ? { x, z } : null;
}

export function OaksteadField() {
  const seen = useRef(false);
  useFrame(() => {
    if (seen.current) return;
    if (Math.hypot(live.x - FIELD_AT.x, live.z - FIELD_AT.z) < 28 && Math.hypot(live.x - 0, live.z + 108) > 70) {
      seen.current = true;
      if (!useGame.getState().quests?.map_field) {
        useGame.getState().setQuest("map_field", 1);
        live.banner = "Mill Vale"; // Run 153: "Oakstead Field" is now the castle field
        live.bannerMs = 2200;
      }
    }
  });
  const pond = heightAt(-70, 20);
  const sign = heightAt(16, -62);
  return (
    <group>
      <group position={[16, sign, -62]}>
        <mesh position={[0, 0.7, 0]}>
          <boxGeometry args={[0.12, 1.4, 0.9]} />
          {lamb("#efe6d4")}
        </mesh>
        {/* Run 43: the board was blank; paint the field name on both faces. */}
        {[1, -1].map((f) => (
          <mesh key={f} position={[0.061 * f, 1.05, 0]} rotation={[0, (f * Math.PI) / 2, 0]}>
            <planeGeometry args={[0.84, 0.18]} />
            <meshBasicMaterial map={signTex("Mill Vale", "#5a4630")} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, 0.35, 0]}>
          <boxGeometry args={[0.16, 0.7, 0.16]} />
          {lamb("#6a5340", { kind: "wood" })}
        </mesh>
      </group>
      <group position={[-70, pond, 20]}>
        {/* Sits a hair under the rim so the sloped bank never shows a floating edge. */}
        <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[7.5, 14]} />
          {lamb("#3a88a8")}
        </mesh>
      </group>
      <FieldRuin />
      <FieldMill />
      <FieldCopses />
      <FieldDeer />
      {/* Run 209: a second deer on the west Field, so deer (plural) wander both sides. */}
      <FieldDeer home={{ x: -118, z: -24 }} bed={{ x: -124, z: -78 }} />
      {/* Run 318 WOODS_FAUNA (Payton): deer wander the pond woods and the West woods (they bed down in the trees). */}
      <FieldDeer home={{ x: -122, z: -140 }} bed={{ x: -130, z: -168 }} />
      <FieldDeer home={{ x: -178, z: 14 }} bed={{ x: -190, z: 32 }} />
    </group>
  );
}

/* ------------------------------------------------------------------ copses */

/** Small stands of the meadow's own tree silhouettes (was: stamped cones). */
function FieldCopses() {
  const spots = useMemo(() => {
    const kinds: TreeSpec["kind"][] = ["oak", "pine", "wide", "tall", "crooked", "young", "pine", "short"];
    const out: TreeSpec[] = [];
    const centres: [number, number][] = [
      // East bank of the brook (the old cone stand at 90,-90 sat in the water).
      [104, -86],
      [-40, 55],
      [30, 70],
    ];
    centres.forEach(([cx, cz], ci) => {
      for (let n = 0; n < 6; n++) {
        const a = n * 1.9 + ci * 0.7;
        const r = 2.4 + (n % 3) * 2.3;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r * 0.8;
        if (waterU(x, z, 2.2) > 0 || pathU(x, z) > 0.3) continue;
        const kind = kinds[(n * 3 + ci * 5) % kinds.length]!;
        const s = (kind === "young" ? 1.6 : kind === "short" ? 1.4 : 1.25) + ((n * 7 + ci) % 4) * 0.12;
        out.push({ x, z, s, kind, y: sampleH(x, z) - 0.05, seed: 900 + ci * 31 + n * 7 });
      }
    });
    return out;
  }, []);
  return <LushForest spots={spots} castShadow={live.quality === "high"} />;
}

/* -------------------------------------------------------------------- ruin */

type Block = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; rz: number; c: number };

/** A wall of coursed stone, its top broken along `profile` (column heights). */
function wallBlocks(out: Block[], ox: number, oz: number, dirX: number, dirZ: number, profile: number[], seed: number) {
  const W = 0.62;
  const C = 0.42;
  const ry = Math.atan2(dirX, dirZ) + Math.PI / 2;
  profile.forEach((h, i) => {
    const lx = ox + dirX * (i + 0.5) * W;
    const lz = oz + dirZ * (i + 0.5) * W;
    const rows = Math.max(1, Math.ceil(h / C));
    // Run 93: a 0.2-0.3 m stub sunk the full 0.25 m vanished under the grass; low stubs sink less so they still show.
    const base = sampleH(RUIN.x + lx, RUIN.z + lz) - sampleH(RUIN.x, RUIN.z) - (rows === 1 ? Math.min(0.25, h * 0.35) : 0.25);
    for (let r = 0; r < rows; r++) {
      const k = Math.sin(seed * 12.9 + i * 7.3 + r * 3.1) * 0.5 + 0.5;
      const top = r === rows - 1;
      const sy = top ? Math.max(0.18, h - r * C) : C - 0.03;
      const shift = (r % 2 ? 0.16 : -0.08) * (k - 0.3);
      out.push({
        x: lx + dirX * shift,
        y: base + r * C + sy / 2,
        z: lz + dirZ * shift,
        sx: W - 0.04 - (top ? k * 0.12 : 0),
        sy,
        sz: 0.58 - k * 0.06,
        ry: ry + (top ? (k - 0.5) * 0.25 : (k - 0.5) * 0.04),
        rz: top ? (k - 0.5) * 0.18 : 0,
        c: k,
      });
    }
  });
}

function FieldRuin() {
  const y0 = sampleH(RUIN.x, RUIN.z);
  const blocks = useMemo(() => {
    const b: Block[] = [];
    // Back wall: tall at one end, broken down to a stub, rising again.
    wallBlocks(b, -3.1, -2.6, 1, 0, [1.7, 2.3, 2.5, 2.1, 1.3, 0.6, 0.3, 0.7, 1.5, 1.9], 1);
    // West wall runs forward and crumbles away.
    wallBlocks(b, -3.1, -2.6, 0, 1, [2.4, 2.0, 1.5, 0.9, 0.4, 0.2, 0.25], 2);
    // East wall stub.
    wallBlocks(b, 3.1, -2.6, 0, 1, [1.4, 0.8, 0.35], 3);
    return b;
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    const ca = new THREE.Color("#a49a88");
    const cb = new THREE.Color("#7e7568");
    const col = new THREE.Color();
    blocks.forEach((k, i) => {
      d.position.set(k.x, k.y, k.z);
      d.rotation.set(0, k.ry, k.rz);
      d.scale.set(k.sx, k.sy, k.sz);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, col.copy(ca).lerp(cb, k.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [blocks]);
  // Arch voussoirs on a half circle; the right shoulder has fallen.
  const arch = useMemo(() => {
    const out: { x: number; y: number; a: number }[] = [];
    const R = 1.15;
    for (let i = 0; i <= 8; i++) {
      if (i >= 6) continue;
      const a = Math.PI - (i / 8) * Math.PI;
      out.push({ x: Math.cos(a) * R, y: Math.sin(a) * R, a });
    }
    return out;
  }, []);
  const archBase = sampleH(RUIN.x, RUIN.z + 2.6) - y0;
  const rubble: [number, number, number, number][] = [
    [1.6, 3.6, 0.32, 0.4],
    [2.1, 3.1, 0.22, 1.3],
    [0.6, 4.1, 0.26, 2.2],
    [-1.4, -1.6, 0.3, 0.7],
    [1.2, -1.9, 0.24, 2.9],
    [2.4, 0.4, 0.36, 1.1],
    [-2.2, 1.9, 0.28, 0.2],
    [3.6, -1.2, 0.3, 1.8],
    [-3.9, 0.6, 0.22, 2.6],
  ];
  return (
    <group position={[RUIN.x, y0, RUIN.z]}>
      <instancedMesh ref={ref} args={[undefined, undefined, blocks.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        {lamb("#ffffff", { kind: "stone" })}
      </instancedMesh>
      {/* Old flagstone floor showing through the grass. */}
      {[
        [-1.2, -1.2, 0.2],
        [0.3, -1.6, 0.9],
        [1.5, -0.6, 0.4],
        [-0.4, 0.2, 1.4],
        [0.9, 0.9, 0.1],
        [-1.9, 0.7, 0.6],
      ].map(([x, z, r], i) => (
        <mesh key={`f${i}`} position={[x!, sampleH(RUIN.x + x!, RUIN.z + z!) - y0 + 0.03, z!]} rotation={[-Math.PI / 2, 0, r!]} receiveShadow>
          <circleGeometry args={[0.55 + (i % 2) * 0.15, 5]} />
          {lamb("#9a917f", { kind: "stone" })}
        </mesh>
      ))}
      {/* Standing arch at the old doorway. */}
      <group position={[0, archBase, 2.6]}>
        {[-1.15, 1.15].map((s, i) => (
          <mesh key={s} position={[s, (i ? 1.0 : 1.3) - 0.2, 0]} castShadow>
            <boxGeometry args={[0.5, i ? 2.0 : 2.6, 0.55]} />
            {lamb(i ? "#8e8576" : "#a09684", { kind: "stone" })}
          </mesh>
        ))}
        <group position={[0, 2.35, 0]}>
          {arch.map((v, i) => (
            <mesh key={i} position={[v.x, v.y - 0.1, 0]} rotation={[0, 0, v.a - Math.PI / 2]} castShadow>
              <boxGeometry args={[0.46, 0.42, 0.52]} />
              {lamb(i % 2 ? "#958b7a" : "#a89e8a", { kind: "stone" })}
            </mesh>
          ))}
        </group>
      </group>
      {/* Fallen column. */}
      <group position={[2.7, sampleH(RUIN.x + 2.7, RUIN.z + 1.8) - y0 + 0.24, 1.8]} rotation={[0, 0.7, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.26, 0.28, 2.2, 7]} />
          {lamb("#b0a692", { kind: "stone" })}
        </mesh>
        <mesh position={[0, 1.16, 0]} castShadow>
          <boxGeometry args={[0.66, 0.16, 0.66]} />
          {lamb("#9c927f", { kind: "stone" })}
        </mesh>
      </group>
      {rubble.map(([x, z, r, rot], i) => (
        <mesh geometry={rockGeo(r)} key={`r${i}`} position={[x, sampleH(RUIN.x + x, RUIN.z + z) - y0 + r * 0.35, z]} rotation={[rot, rot * 1.7, 0]} scale={[1, 0.7, 1.1]} castShadow>
          {lamb(i % 2 ? "#a48965" : "#b59e82", { kind: "stone" })}
        </mesh>
      ))}
      {/* Moss and ivy on the broken tops. */}
      {[
        [-2.5, 2.4, -2.6, 0.5],
        [-1.3, 2.55, -2.6, 0.4],
        [-3.1, 2.3, -1.9, 0.45],
        [2.2, 1.9, -2.6, 0.35],
      ].map(([x, y, z, r], i) => (
        <mesh key={`m${i}`} position={[x!, y! - 0.25 + (sampleH(RUIN.x + x!, RUIN.z + z!) - y0), z!]} scale={[1, 0.35, 0.8]}>
          <icosahedronGeometry args={[r!, 0]} />
          {lamb(i % 2 ? "#4f7a30" : "#5e8a38", { kind: "leaf" })}
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------- mill */

function FieldMill() {
  const y0 = sampleH(MILL.x, MILL.z) - 0.2;
  const sails = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (sails.current) sails.current.rotation.z += dt * 0.45;
  });
  const stone = "#9a9080";
  return (
    // Faces the village (west/south-west) so the sails read from the road.
    <group position={[MILL.x, y0, MILL.z]} rotation={[0, -2.1, 0]}>
      {/* Run 554A (NUM-95): a buried fieldstone footing, so the far (coarser) terrain never shows a gap under the
          mill from across the field (Kal saw it hover beside the jail). */}
      <mesh position={[0, -1.0, 0]} name="millFooting">
        <cylinderGeometry args={[2.5, 2.6, 2.0, 8]} />
        {lamb("#7e7668", { kind: "stone" })}
      </mesh>
      {/* Fieldstone base with a plinth. */}
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.35, 2.5, 0.5, 8]} />
        {lamb("#7e7668", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.9, 2.1, 2.2, 8]} />
        {lamb(stone, { kind: "stone" })}
      </mesh>
      {/* Wooden gallery round the top of the stone. */}
      <mesh position={[0, 2.72, 0]} castShadow>
        <cylinderGeometry args={[2.3, 2.3, 0.14, 8]} />
        {lamb("#6a4a2e", { kind: "wood" })}
      </mesh>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return (
          <mesh key={i} position={[Math.sin(a) * 2.2, 3.05, Math.cos(a) * 2.2]}>
            <boxGeometry args={[0.08, 0.6, 0.08]} />
            {lamb("#5a3e26", { kind: "wood" })}
          </mesh>
        );
      })}
      <mesh position={[0, 3.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.2, 0.04, 4, 8]} />
        {lamb("#5a3e26", { kind: "wood" })}
      </mesh>
      {/* Whitewashed tower, tapering. */}
      <mesh position={[0, 5.0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.25, 1.75, 4.6, 8]} />
        {lamb("#e6dcc6", { kind: "plaster" })}
      </mesh>
      {/* Thatch-red cap. */}
      <mesh position={[0, 8.05, 0]} castShadow>
        <coneGeometry args={[1.62, 1.8, 8]} />
        {lamb("#8e3e2a", { kind: "shingle" })}
      </mesh>
      <mesh position={[0, 7.3, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.22, 8]} />
        {lamb("#5a3e26", { kind: "wood" })}
      </mesh>
      {/* Door, step and windows on the village side. */}
      <mesh position={[0, 1.0, 1.98]}>
        <boxGeometry args={[0.95, 1.6, 0.14]} />
        {lamb("#5e3c22", { kind: "wood" })}
      </mesh>
      {/* Boarded shut (this mill has no interior): two crossed planks so the door reads as sealed, not fake. */}
      {[0.62, -0.62].map((r) => (
        <mesh key={r} position={[0, 1.0, 2.07]} rotation={[0, 0, r]}>
          <boxGeometry args={[1.25, 0.16, 0.06]} />
          {lamb("#8a6a44", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 1.86, 2.0]}>
        <boxGeometry args={[1.15, 0.14, 0.18]} />
        {lamb("#7a7062", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.12, 2.5]} receiveShadow>
        <boxGeometry args={[1.3, 0.24, 0.7]} />
        {lamb("#857b6c", { kind: "stone" })}
      </mesh>
      {[
        [0, 4.6, 1.55],
        [0, 6.2, 1.36],
      ].map(([x, y, z], i) => (
        <group key={i} position={[x!, y!, z!]}>
          <mesh>
            <boxGeometry args={[0.46, 0.6, 0.12]} />
            {lamb("#2a2018")}
          </mesh>
          <mesh position={[0, -0.34, 0.04]}>
            <boxGeometry args={[0.6, 0.08, 0.14]} />
            {lamb("#6a4a2e", { kind: "wood" })}
          </mesh>
        </group>
      ))}
      {/* Axle and turning sails, on the front of the cap. */}
      <mesh position={[0, 7.75, 1.45]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.8, 6]} />
        {lamb("#4a3420", { kind: "wood" })}
      </mesh>
      <group ref={sails} position={[0, 7.75, 1.9]}>
        <mesh>
          <cylinderGeometry args={[0.28, 0.28, 0.3, 8]} />
          {lamb("#3e2c1c", { kind: "wood" })}
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI) / 2 + 0.3]}>
            <mesh position={[0, 2.25, 0.05]} castShadow>
              <boxGeometry args={[0.14, 4.5, 0.12]} />
              {lamb("#6a4a2e", { kind: "wood" })}
            </mesh>
            {/* Lattice frame with canvas. */}
            <mesh position={[0.42, 2.7, 0.1]} castShadow>
              <boxGeometry args={[0.72, 3.3, 0.04]} />
              {lamb("#efe4cc", { kind: "cloth" })}
            </mesh>
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[0.42, 1.15 + k * 0.78, 0.14]}>
                <boxGeometry args={[0.8, 0.06, 0.05]} />
                {lamb("#5a3e26", { kind: "wood" })}
              </mesh>
            ))}
            <mesh position={[0.8, 2.7, 0.13]}>
              <boxGeometry args={[0.06, 3.3, 0.05]} />
              {lamb("#5a3e26", { kind: "wood" })}
            </mesh>
          </group>
        ))}
      </group>
      {/* Grain sacks and a spare cart wheel by the door. */}
      {[
        [-1.3, 2.35, 0.2],
        [-1.75, 2.0, 0.9],
        [-1.45, 2.25, 0.5],
      ].map(([x, z, r], i) => (
        <mesh key={`s${i}`} position={[x!, 0.32 + (i === 2 ? 0.42 : 0), z!]} rotation={[0, r!, i === 2 ? 1.3 : 0]} scale={[1, 1.15, 0.85]} castShadow>
          <sphereGeometry args={[0.34, 7, 5]} />
          {lamb("#d8c49a", { kind: "cloth" })}
        </mesh>
      ))}
      <group position={[1.55, 0.62, 1.95]} rotation={[0.2, 0.5, 0]}>
        <mesh>
          <torusGeometry args={[0.55, 0.06, 4, 10]} />
          {lamb("#5a3e26", { kind: "wood" })}
        </mesh>
        {[0, 1, 2].map((k) => (
          <mesh key={k} rotation={[0, 0, (k * Math.PI) / 3]}>
            <boxGeometry args={[1.08, 0.05, 0.05]} />
            {lamb("#6a4a2e", { kind: "wood" })}
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------- deer */

const DEER_SPOTS: [number, number][] = [
  [0, 0],
  [4.5, 2.5],
  [2, -4],
  [-3.5, -1.5],
  [-1, 4],
];

/** Where the deer beds down for the night: tucked into the east-bank copse, out of the open field. */
const DEER_BED = { x: 108, z: -82 };

type DeerMode = "graze" | "look" | "walk" | "flee" | "away" | "return" | "bed";

function wrapA(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * A low-poly deer. By day it grazes, looks up and ambles between a few spots; walking up never spooks it
 * (Run 177 ANIMAL_CALM) — only an unbroken run straight at it from afar makes it bound away, keep its
 * distance, then wander back. At night it walks to the copse and beds down (legs folded, head up).
 */
function FieldDeer({ home = DEER_HOME, bed = DEER_BED }: { home?: { x: number; z: number }; bed?: { x: number; z: number } }) {
  const root = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Mesh>(null);
  const ears = useRef<(THREE.Group | null)[]>([]);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const body = useRef<THREE.Group>(null);
  const st = useRef({
    x: home.x,
    z: home.z,
    yaw: 0.6,
    mode: "graze" as DeerMode,
    t: 0,
    dur: 4.5,
    next: 1,
    phase: 0,
    neck: 0.9,
    tx: 0,
    tz: 0,
    lie: 0,
    lift: 0,
    tailUp: 0,
    chase: makeChase(),
  });
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = st.current;
    const g = root.current;
    if (!g) return;
    const time = clock.elapsedTime;
    const dHero = Math.hypot(live.x - s.x, live.z - s.z);
    // Only think when someone could see it (it still gets home at night while you're away).
    if (dHero > 160) {
      if (live.night && s.mode !== "bed") {
        s.x = bed.x;
        s.z = bed.z;
        s.mode = "bed";
        s.lie = 1;
        g.position.set(s.x, sampleH(s.x, s.z) - 0.52, s.z);
      }
      return;
    }
    s.t += dt;
    const set = (m: DeerMode, dur = 99) => {
      s.mode = m;
      s.t = 0;
      s.dur = dur;
    };
    // Run 177 ANIMAL_CALM: walking (or a short dash) up never spooks it; only an unbroken run from afar.
    const chased = chaseStep(s.chase, dt, dHero, live.groundSpeed);
    if (chased && s.mode !== "flee") {
      const away = Math.atan2(s.x - live.x, s.z - live.z) + (Math.random() - 0.5) * 0.6;
      // Run off, but stay in the field near home (no bolting into the brook or the ridge).
      let tx = s.x + Math.sin(away) * 30;
      let tz = s.z + Math.cos(away) * 30;
      const hx = tx - home.x;
      const hz = tz - home.z;
      const hd = Math.hypot(hx, hz);
      if (hd > 36) {
        tx = home.x + (hx / hd) * 36;
        tz = home.z + (hz / hd) * 36;
      }
      s.tx = Math.max(103, tx);
      s.tz = tz;
      set("flee", 5);
      s.tailUp = 1;
    }
    if (live.night && (s.mode === "graze" || s.mode === "look" || s.mode === "walk" || s.mode === "away")) {
      s.tx = bed.x;
      s.tz = bed.z;
      set("return");
    }
    if (!live.night && s.mode === "bed") set("look", 1.5);
    const near = dHero < 7 && !chased;
    if (near && (s.mode === "graze" || s.mode === "walk")) set("look", 2.5);
    if (s.t > s.dur && !(near && s.mode === "look")) {
      if (s.mode === "graze") set("look", 1.6 + Math.random() * 1.6);
      else if (s.mode === "look") {
        if (Math.random() < 0.55) {
          s.next = (s.next + 1 + Math.floor(Math.random() * 3)) % DEER_SPOTS.length;
          const [ox, oz] = DEER_SPOTS[s.next]!;
          s.tx = home.x + ox;
          s.tz = home.z + oz;
          set("walk");
        } else set("graze", 3.5 + Math.random() * 4);
      } else if (s.mode === "away") {
        s.tx = home.x + DEER_SPOTS[0]![0];
        s.tz = home.z + DEER_SPOTS[0]![1];
        set("return");
      }
    }
    // Locomotion toward (tx, tz).
    let speed = 0;
    let gait: "walk" | "bound" | null = null;
    if (s.mode === "walk" || s.mode === "return" || s.mode === "flee") {
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const d = Math.hypot(dx, dz);
      const arrive = s.mode === "flee" ? 1.2 : 0.3;
      if (d < arrive) {
        if (s.mode === "flee") set("away", 18 + Math.random() * 20);
        else if (s.mode === "return" && live.night) set("bed");
        else set("graze", 4 + Math.random() * 4);
      } else {
        const da = wrapA(Math.atan2(dx, dz) - s.yaw);
        const turn = s.mode === "flee" ? 5 : 2.2;
        s.yaw = wrapA(s.yaw + da * Math.min(1, dt * turn));
        const top = s.mode === "flee" ? 7.5 : s.mode === "return" ? 1.3 : 0.85;
        speed = top * Math.max(0.25, Math.cos(da)) * (s.mode === "flee" ? Math.min(1, s.t * 3 + 0.3) : 1);
        s.x += Math.sin(s.yaw) * speed * dt;
        s.z += Math.cos(s.yaw) * speed * dt;
        gait = s.mode === "flee" ? "bound" : "walk";
        s.phase += dt * (gait === "bound" ? 9.5 : 6.2);
      }
    }
    if (s.mode === "away") {
      // Keeps an eye on you from a distance.
      const da = wrapA(Math.atan2(live.x - s.x, live.z - s.z) - s.yaw);
      if (dHero < 40) s.yaw = wrapA(s.yaw + da * Math.min(1, dt * 0.8));
    }
    s.tailUp = Math.max(0, s.tailUp - dt * (s.mode === "flee" ? 0 : 0.4));
    // Head turns toward a nearby hero.
    if (head.current) {
      let want = 0;
      if ((near || s.mode === "away") && dHero < 40) want = Math.max(-0.9, Math.min(0.9, wrapA(Math.atan2(live.x - s.x, live.z - s.z) - s.yaw)));
      head.current.rotation.y += (want - head.current.rotation.y) * Math.min(1, dt * 4);
    }
    // Bedding down: lower the body, fold the legs.
    const wantLie = s.mode === "bed" ? 1 : 0;
    s.lie += (wantLie - s.lie) * Math.min(1, dt * 1.2);
    const lieY = -0.5 * s.lie;
    // Bounds arc the whole body.
    const bound = gait === "bound" ? Math.max(0, Math.sin(s.phase)) : 0;
    s.lift += (bound * 0.42 - s.lift) * Math.min(1, dt * 18);
    g.position.set(s.x, sampleH(s.x, s.z) - 0.02 + s.lift + lieY, s.z);
    g.rotation.y = s.yaw;
    g.rotation.x = gait === "bound" ? -Math.cos(s.phase) * 0.12 : 0;
    const wantNeck =
      s.mode === "graze" ? 0.95 : s.mode === "bed" ? -0.55 : s.mode === "flee" ? -0.2 : s.mode === "look" || s.mode === "away" ? -0.75 : -0.35;
    s.neck += (wantNeck - s.neck) * Math.min(1, dt * (s.mode === "flee" ? 6 : 2.4));
    if (neck.current) neck.current.rotation.x = s.neck + (s.mode === "graze" ? Math.sin(time * 3.1) * 0.05 : 0);
    if (head.current) head.current.rotation.x = s.mode === "graze" ? 0.55 : 0.15 - s.neck * 0.25;
    legs.current.forEach((l, i) => {
      if (!l) return;
      const front = i < 2;
      let want = 0;
      if (gait === "walk") want = Math.sin(s.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.45;
      else if (gait === "bound") {
        // Front pair reach forward while the hind pair push back, then they swap: a springy bound.
        const c = Math.cos(s.phase);
        want = front ? -0.75 * c : 0.75 * c;
      }
      // Tucked under the body when lying down (fore legs fold back, hind legs forward, both shortened).
      want = want * (1 - s.lie) + (front ? 1.25 : -1.2) * s.lie;
      l.rotation.x += (want - l.rotation.x) * Math.min(1, dt * (gait === "bound" ? 20 : 12));
      l.scale.y = 1 - 0.5 * s.lie;
    });
    if (body.current) body.current.position.y = gait === "walk" ? Math.abs(Math.sin(s.phase)) * 0.03 : Math.sin(time * (s.mode === "bed" ? 0.9 : 1.6)) * 0.008;
    if (tail.current) tail.current.rotation.x = -0.6 - s.tailUp * 0.9 + (Math.sin(time * 9) > 0.92 ? 0.5 : 0) + Math.sin(time * 1.3) * 0.05;
    ears.current.forEach((e, i) => {
      if (!e) return;
      const flick = Math.sin(time * 0.9 + i * 2.4) > 0.96 ? 0.5 : 0;
      const alert = s.mode === "flee" || s.mode === "away" ? -0.35 : 0;
      e.rotation.z = (i ? -1 : 1) * (0.7 + flick + alert);
    });
  });
  const coat = "#9c6a3c";
  const belly = "#dcc4a0";
  const dark = "#3a2a1c";
  const hipY = 0.66;
  const legPos: [number, number][] = [
    [-0.13, 0.36],
    [0.13, 0.36],
    [-0.13, -0.36],
    [0.13, -0.36],
  ];
  return (
    <group ref={root} name="fieldDeer" scale={1.5}>
      <group ref={body}>
        {/* Barrel and chest. */}
        <mesh position={[0, 0.86, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.18, 0.86, 7]} />
          {lamb(coat)}
        </mesh>
        <mesh position={[0, 0.88, 0.36]} scale={[1, 1.05, 1.1]} castShadow>
          <icosahedronGeometry args={[0.22, 0]} />
          {lamb(coat)}
        </mesh>
        <mesh position={[0, 0.88, -0.38]} castShadow>
          <icosahedronGeometry args={[0.2, 0]} />
          {lamb(coat)}
        </mesh>
        <mesh position={[0, 0.74, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.85, 1, 0.6]}>
          <cylinderGeometry args={[0.16, 0.14, 0.7, 6]} />
          {lamb(belly)}
        </mesh>
        {/* White rump and tail. */}
        <mesh position={[0, 0.9, -0.55]} scale={[1, 1.1, 0.5]}>
          <icosahedronGeometry args={[0.13, 0]} />
          {lamb("#f2ead8")}
        </mesh>
        <mesh ref={tail} position={[0, 0.98, -0.6]}>
          <coneGeometry args={[0.06, 0.18, 5]} />
          {lamb(coat)}
        </mesh>
        {/* Neck → head. */}
        <group ref={neck} position={[0, 0.98, 0.42]}>
          <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 0.46, 6]} />
            {lamb(coat)}
          </mesh>
          <group ref={head} position={[0, 0, 0.44]}>
            <mesh position={[0, 0.02, 0.04]} castShadow>
              <icosahedronGeometry args={[0.12, 0]} />
              {lamb(coat)}
            </mesh>
            <mesh position={[0, -0.02, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.075, 0.24, 6]} />
              {lamb("#8a5c34")}
            </mesh>
            <mesh position={[0, -0.03, 0.3]}>
              <sphereGeometry args={[0.032, 5, 4]} />
              {lamb("#1a120c")}
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={`e${s}`} position={[s * 0.085, 0.05, 0.09]}>
                <sphereGeometry args={[0.022, 5, 4]} />
                {lamb("#120c08", { kind: "eye" })}
              </mesh>
            ))}
            {[-1, 1].map((s, i) => (
              <group
                key={`ear${s}`}
                ref={(el) => {
                  ears.current[i] = el;
                }}
                position={[s * 0.08, 0.1, -0.02]}
                rotation={[0, 0, s * 0.7]}
              >
                <mesh position={[0, 0.09, 0]} scale={[1, 1, 0.45]}>
                  <coneGeometry args={[0.05, 0.18, 5]} />
                  {lamb(coat)}
                </mesh>
              </group>
            ))}
            {/* Small antlers: a beam and two tines each side. */}
            {[-1, 1].map((s) => (
              <group key={`a${s}`} position={[s * 0.05, 0.12, 0.0]} rotation={[-0.35, 0, s * -0.35]}>
                <mesh position={[0, 0.12, 0]}>
                  <cylinderGeometry args={[0.012, 0.018, 0.24, 4]} />
                  {lamb("#d8c8a4")}
                </mesh>
                <mesh position={[0, 0.12, 0.04]} rotation={[0.9, 0, 0]}>
                  <cylinderGeometry args={[0.008, 0.012, 0.11, 4]} />
                  {lamb("#d8c8a4")}
                </mesh>
                <mesh position={[s * 0.03, 0.22, 0.02]} rotation={[0.5, 0, s * -0.6]}>
                  <cylinderGeometry args={[0.008, 0.012, 0.1, 4]} />
                  {lamb("#d8c8a4")}
                </mesh>
              </group>
            ))}
          </group>
        </group>
      </group>
      {legPos.map(([x, z], i) => (
        <group
          key={i}
          ref={(el) => {
            legs.current[i] = el;
          }}
          position={[x, hipY + 0.06, z]}
        >
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.04, 0.36, 5]} />
            {lamb(coat)}
          </mesh>
          <mesh position={[0, -0.47, 0]}>
            <cylinderGeometry args={[0.032, 0.026, 0.3, 5]} />
            {lamb("#8a5c34")}
          </mesh>
          <mesh position={[0, -0.66, 0.01]}>
            <boxGeometry args={[0.055, 0.07, 0.07]} />
            {lamb(dark)}
          </mesh>
        </group>
      ))}
    </group>
  );
}

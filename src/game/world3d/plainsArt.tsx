import { useLayoutEffect, useMemo, useRef } from "react";
import { rockGeo } from "./rockMat";
import { flowerHeadGeo } from "./pathProps";
import * as THREE from "three";
import { sampleH } from "./lush/grid";
import { lamb } from "./mats";
import { live } from "./live";
import { LushForest, type TreeSpec } from "./lush/trees";

/**
 * The western plains outside the heartland ridge (west of -260,-20) were one flat green carpet. A few purposeful landmarks
 * break it up without clutter: a ruined watchtower, a ring of standing stones, rock outcrops, tree clumps,
 * flower patches and a worn trail of flagstones joining them. Everything repeated is instanced (a dozen draw
 * calls in all), no lights, so it stays cheap on iPad.
 */

const TOWER = { x: -338, z: -52 };
const RING = { x: -302, z: 8, r: 6.2 };
const INNER_TREE = { x: -204, z: -30 };
const INNER_STONE = { x: -199, z: -36 };
const RUIN = { x: -192, z: 22 };

type Inst = [x: number, z: number, sx: number, sy: number, sz: number, ry: number, rx?: number, lift?: number];

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function Instanced({ items, geo, color, kind, flat, shadow }: { items: Inst[]; geo: THREE.BufferGeometry; color: string; kind?: "stone" | "wood"; flat?: boolean; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    items.forEach(([x, z, sx, sy, sz, ry, rx = 0, lift = 0], i) => {
      d.position.set(x, sampleH(x, z) + lift, z);
      d.rotation.set(rx, ry, 0);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} castShadow={shadow && live.quality === "high"} receiveShadow>
      {lamb(color, { kind, flat })}
    </instancedMesh>
  );
}

const GEO = {
  rock: rockGeo(1, 3), // Run 158 BRIEF19_ROCKS
  stone: (() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    return g;
  })(),
  slab: new THREE.CylinderGeometry(1, 1, 0.12, 6),
  bloom: flowerHeadGeo().clone().scale(10, 13, 10), // Run 158 sweep: petals, not an octahedron gem
  stem: (() => {
    const g = new THREE.ConeGeometry(1, 1, 4);
    g.translate(0, 0.5, 0);
    return g;
  })(),
};

function useLayout() {
  return useMemo(() => {
    const r = rnd(9127);
    // Standing stones: a broken ring, one fallen, a lintel across the tallest pair.
    const stones: Inst[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      if (i === 6) continue;
      const a = (i / n) * Math.PI * 2;
      const h = 2.4 + r() * 1.3 + (i === 0 || i === 1 ? 0.6 : 0);
      stones.push([RING.x + Math.cos(a) * RING.r, RING.z + Math.sin(a) * RING.r, 0.9 + r() * 0.3, h, 0.6, -a + Math.PI / 2, (r() - 0.5) * 0.12, -0.2]);
    }
    const fallen: Inst[] = [[RING.x + Math.cos((6 / n) * Math.PI * 2) * (RING.r + 1.2), RING.z + Math.sin((6 / n) * Math.PI * 2) * (RING.r + 1.2), 0.95, 2.8, 0.6, 0.6, Math.PI / 2 - 0.08, 0.15]];
    const a0 = 0;
    const a1 = (1 / n) * Math.PI * 2;
    const lintel: Inst[] = [[RING.x + Math.cos((a0 + a1) / 2) * RING.r * 0.985, RING.z + Math.sin((a0 + a1) / 2) * RING.r * 0.985, 0.7, 0.55, RING.r * 0.95, -(a0 + a1) / 2, 0, 3.15]];
    // Rock outcrops: a big anchor rock with smaller ones tumbled around it.
    const outcrops: [number, number, number][] = [
      [-360, -8, 2.6],
      [-316, -90, 2.2],
      [-282, -40, 1.8],
      [-370, -96, 2.0],
    ];
    const rocks: Inst[] = [];
    const rocksPale: Inst[] = [];
    outcrops.forEach(([x, z, s]) => {
      rocks.push([x, z, s * 1.2, s * 0.9, s, r() * 6, 0, s * 0.25]);
      for (let k = 0; k < 6; k++) {
        const a = r() * Math.PI * 2;
        const d = s * (1.2 + r() * 1.3);
        const ss = s * (0.25 + r() * 0.35);
        (k % 2 ? rocksPale : rocks).push([x + Math.cos(a) * d, z + Math.sin(a) * d, ss * 1.1, ss * 0.8, ss, r() * 6, 0, ss * 0.2]);
      }
    });
    // Tumbled blocks at the tower foot.
    for (let k = 0; k < 7; k++) {
      const a = 0.6 + k * 0.5 + r() * 0.3;
      const d = 3.2 + r() * 2.2;
      rocksPale.push([TOWER.x + Math.cos(a) * d, TOWER.z + Math.sin(a) * d, 0.45 + r() * 0.3, 0.32, 0.4 + r() * 0.2, r() * 3, 0, 0.12]);
    }
    // Flower patches: tight drifts, not confetti.
    const patches: [number, number, number][] = [
      [-325, -22, 5],
      [-308, -60, 4],
      [-346, 10, 4.5],
      [-294, 22, 3.5],
      [-332, -36, 3],
    ];
    const blooms: Inst[][] = [[], [], []];
    const stems: Inst[] = [];
    patches.forEach(([x, z, rad], pi) => {
      for (let k = 0; k < 34; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * rad;
        const fx = x + Math.cos(a) * d;
        const fz = z + Math.sin(a) * d * 0.7;
        const h = 0.28 + r() * 0.22;
        stems.push([fx, fz, 0.025, h, 0.025, 0]);
        blooms[(pi + (k % 3 === 0 ? 1 : 0)) % 3]!.push([fx, fz, 0.09, 0.07, 0.09, r() * 3, 0, h]);
      }
    });
    // A worn trail: flagstones from the open plain past the stones to the tower door.
    const trail: Inst[] = [];
    const pts: [number, number][] = [
      [-278, -26],
      [-284, -14],
      [-296, -2],
      [-310, -12],
      [-322, -30],
      [-332, -46],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i]!;
      const [x1, z1] = pts[i + 1]!;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.floor(len / 1.15);
      for (let k = 0; k < steps; k++) {
        if (r() < 0.18) continue;
        const t = k / steps;
        const side = (r() - 0.5) * 0.9;
        const nx = -(z1 - z0) / len;
        const nz = (x1 - x0) / len;
        // Flat and sunk: tops sit a finger above the grass instead of standing proud like stepping tiles.
        trail.push([x0 + (x1 - x0) * t + nx * side, z0 + (z1 - z0) * t + nz * side, 0.38 + r() * 0.16, 0.45, 0.32 + r() * 0.12, r() * 3, 0, -0.012]);
      }
    }
    // Tree clumps: a few groups so the eye has somewhere to go.
    const trees: TreeSpec[] = [];
    const clumps: [number, number, number, "oak" | "pine"][] = [
      [-352, -66, 5, "oak"],
      [-276, -72, 4, "pine"],
      [-362, 46, 5, "pine"],
      [-322, 34, 3, "oak"],
      [-282, 6, 3, "oak"],
    ];
    clumps.forEach(([x, z, count, kind], ci) => {
      for (let k = 0; k < count; k++) {
        const a = k * 2.2 + ci;
        const d = k === 0 ? 0 : 3.5 + r() * 3;
        const tx = x + Math.cos(a) * d;
        const tz = z + Math.sin(a) * d;
        trees.push({ x: tx, z: tz, s: (k === 0 ? 1.9 : 1.3 + r() * 0.5) * (kind === "pine" ? 1.15 : 1), kind: k % 3 === 2 ? (kind === "oak" ? "pine" : "oak") : kind, y: sampleH(tx, tz) - 0.05, seed: 4000 + ci * 31 + k * 7 });
      }
    });
    // Inside the ridge (the walkable west plain): a lone oak by a leaning standing stone, and a stub of ruined
    // wall with a fallen block, so the open grass on the way to the West Gate has something to walk to.
    trees.push({ x: INNER_TREE.x, z: INNER_TREE.z, s: 2.3, kind: "oak", y: sampleH(INNER_TREE.x, INNER_TREE.z) - 0.05, seed: 4711 });
    trees.push({ x: INNER_TREE.x - 5, z: INNER_TREE.z + 3, s: 0.9, kind: "bush", y: sampleH(INNER_TREE.x - 5, INNER_TREE.z + 3) - 0.05, seed: 4712 });
    const innerStones: Inst[] = [
      [INNER_STONE.x, INNER_STONE.z, 1.0, 3.1, 0.7, 0.4, 0.09, -0.25],
      [INNER_STONE.x + 1.6, INNER_STONE.z + 0.9, 0.6, 1.2, 0.5, 1.1, -0.05, -0.15],
    ];
    const wall: Inst[] = [];
    for (let k = 0; k < 6; k++) {
      const h = [1.9, 2.4, 1.6, 1.1, 0.7, 0.4][k]!;
      wall.push([RUIN.x + k * 1.25, RUIN.z + k * 0.35, 1.25, h, 0.75, -0.27, 0, -0.1]);
    }
    wall.push([RUIN.x + 3.2, RUIN.z + 2.4, 1.1, 0.6, 0.8, 0.9, 0.2, -0.05]);
    for (let k = 0; k < 28; k++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 3;
      const fx = INNER_TREE.x + 3 + Math.cos(a) * d;
      const fz = INNER_TREE.z - 2 + Math.sin(a) * d;
      const h = 0.26 + r() * 0.2;
      stems.push([fx, fz, 0.025, h, 0.025, 0]);
      blooms[k % 3]!.push([fx, fz, 0.09, 0.07, 0.09, r() * 3, 0, h]);
    }
    return { stones: [...stones, ...fallen, ...innerStones], lintel, rocks, rocksPale, blooms, stems, trail, trees, wall };
  }, []);
}

function Watchtower() {
  const y = sampleH(TOWER.x, TOWER.z);
  // A round tower snapped off at different heights, door facing the trail, a few corbels still on.
  const ring = useMemo(() => {
    const out: { a: number; h: number }[] = [];
    for (let i = 0; i < 10; i++) out.push({ a: (i / 10) * Math.PI * 2, h: 6.2 + Math.sin(i * 1.9) * 1.6 + (i % 3 === 0 ? 1.4 : 0) });
    return out;
  }, []);
  return (
    <group position={[TOWER.x, y, TOWER.z]} rotation={[0, 0.5, 0]}>
      <mesh position={[0, 0.5, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[3.0, 3.3, 1.2, 10]} />
        {lamb("#8a8478", { kind: "stone", flat: true })}
      </mesh>
      <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.35, 2.6, 5.2, 10, 1, true]} />
        {lamb("#b0a690", { kind: "stone", flat: true, side: THREE.DoubleSide })}
      </mesh>
      {ring.map(({ a, h }, i) => (
        <mesh key={i} position={[Math.cos(a) * 2.38, h - (h - 5.8) / 2, Math.sin(a) * 2.38]} rotation={[0, -a, 0]} castShadow>
          <boxGeometry args={[0.7, Math.max(0.3, h - 5.8), 1.45]} />
          {lamb(i % 2 ? "#a89e88" : "#b8ae98", { kind: "stone", flat: true })}
        </mesh>
      ))}
      {[0.3, 1.5, 2.6].map((a, i) => (
        <mesh key={`c${i}`} position={[Math.cos(a) * 2.7, 5.5, Math.sin(a) * 2.7]} rotation={[0, -a, 0]} castShadow>
          <boxGeometry args={[0.5, 0.35, 0.6]} />
          {lamb("#8a8070", { kind: "stone", flat: true })}
        </mesh>
      ))}
      {/* Doorway (dark) and lintel facing the trail, plus an arrow slit higher up. */}
      <mesh position={[0, 1.95, -2.5]}>
        <boxGeometry args={[1.25, 2.3, 0.3]} />
        {lamb("#1e1a16")}
      </mesh>
      <mesh position={[0, 3.2, -2.55]} castShadow>
        <boxGeometry args={[1.7, 0.36, 0.42]} />
        {lamb("#8a8070", { kind: "stone", flat: true })}
      </mesh>
      <mesh position={[1.3, 4.6, -2.1]} rotation={[0, -0.55, 0]}>
        <boxGeometry args={[0.2, 0.9, 0.3]} />
        {lamb("#1e1a16")}
      </mesh>
      {/* Ivy creeping up one side so it reads as old. */}
      {[0, 1, 2, 3].map((k) => (
        <mesh key={`iv${k}`} position={[Math.cos(2.2) * 2.5, 1.4 + k * 1.05, Math.sin(2.2) * 2.5]} rotation={[0, -2.2, 0]} scale={[0.25, 0.9 - k * 0.12, 0.9 - k * 0.1]}>
          <dodecahedronGeometry args={[1, 0]} />
          {lamb(k % 2 ? "#3f7a3a" : "#4a8a40", { flat: true })}
        </mesh>
      ))}
      {/* A tattered pennant on a leaning pole, the one splash of colour. */}
      <group position={[-1.4, 7.4, 1.1]} rotation={[0.08, 0, -0.12]}>
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 2.4, 5]} />
          {lamb("#4a3428", { kind: "wood" })}
        </mesh>
        <mesh position={[0.48, 1.95, 0]}>
          <boxGeometry args={[0.95, 0.5, 0.03]} />
          {lamb("#b0402e", { side: THREE.DoubleSide })}
        </mesh>
      </group>
    </group>
  );
}

export function PlainsLandmarks() {
  const L = useLayout();
  return (
    <group>
      <Watchtower />
      <Instanced items={L.stones} geo={GEO.stone} color="#9a968c" kind="stone" flat shadow />
      <Instanced items={L.wall} geo={GEO.stone} color="#a69e8e" kind="stone" flat shadow />
      <Instanced items={L.lintel} geo={GEO.stone} color="#8e8a80" kind="stone" flat shadow />
      <Instanced items={L.rocks} geo={GEO.rock} color="#80786c" kind="stone" flat shadow />
      <Instanced items={L.rocksPale} geo={GEO.rock} color="#a49c8c" kind="stone" flat shadow />
      <Instanced items={L.trail} geo={GEO.slab} color="#a69a82" kind="stone" flat />
      <Instanced items={L.stems} geo={GEO.stem} color="#3f7a3a" />
      <Instanced items={L.blooms[0]!} geo={GEO.bloom} color="#f0d050" />
      <Instanced items={L.blooms[1]!} geo={GEO.bloom} color="#e88aa8" />
      <Instanced items={L.blooms[2]!} geo={GEO.bloom} color="#f4f0e8" />
      <LushForest spots={L.trees} castShadow={live.quality === "high"} />
    </group>
  );
}

/** Solid tower, standing stones and the big outcrop rocks. */
const SOLIDS: [number, number, number][] = [
  [INNER_TREE.x, INNER_TREE.z, 0.7],
  [INNER_STONE.x, INNER_STONE.z, 0.7],
  ...Array.from({ length: 4 }, (_, k) => [RUIN.x + k * 1.25, RUIN.z + k * 0.35, 0.8] as [number, number, number]),
  [TOWER.x, TOWER.z, 3.4],
  [-360, -8, 2.9],
  [-316, -90, 2.5],
  [-282, -40, 2.1],
  [-370, -96, 2.3],
  ...Array.from({ length: 9 }, (_, i) => i)
    .filter((i) => i !== 6)
    .map((i) => [RING.x + Math.cos((i / 9) * Math.PI * 2) * RING.r, RING.z + Math.sin((i / 9) * Math.PI * 2) * RING.r, 0.75] as [number, number, number]),
];

export function collidePlains(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || live.dungeon) return null;
  if (nx > -180 || nx < -390 || nz > 70 || nz < -110) return null;
  for (const [cx, cz, r] of SOLIDS) {
    const dx = nx - cx;
    const dz = nz - cz;
    const d = Math.hypot(dx, dz);
    if (d < r && d > 0.0001) return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
  }
  return null;
}

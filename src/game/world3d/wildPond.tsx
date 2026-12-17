import { useMemo } from "react";
import { rockGeo } from "./rockMat";
import { flowerHeadGeo } from "./pathProps";
import * as THREE from "three";
import { fieldHeight, WILD_POND, wildPondQ, wildPondY } from "./field";
import { Instanced, seeded, type Inst } from "./hushWood";

/**
 * Run 136: the Wild Pond's shore. With its new basin (field.ts wildPondBasin) it needed an edge that reads as a pond,
 * not a cut-out: reed clumps and stones along the wavy shore, lily pads (a few in flower) on the water.
 * Visual only (no colliders). Instanced: one draw per part.
 */
const REED_GEO = new THREE.ConeGeometry(0.05, 1, 4).translate(0, 0.5, 0);
const HEAD_GEO = new THREE.CylinderGeometry(0.06, 0.06, 0.22, 5).translate(0, 0.11, 0);
const STONE_GEO = rockGeo(0.5, 4); // Run 158 BRIEF19_ROCKS
const PAD_GEO = new THREE.CylinderGeometry(0.5, 0.5, 0.03, 9, 1, false, 0.35, Math.PI * 2 - 0.7);
// Run 158 sweep: a real flower head (cupped petals), not a faceted gem-like ball.
const BLOOM_GEO = flowerHeadGeo();

/** The angle-th point where the shore line (q = qWant) crosses, found by walking out along the ray. */
function shoreAt(a: number, qWant: number) {
  let lo = 0;
  let hi = 40;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (wildPondQ(WILD_POND.x + Math.cos(a) * m, WILD_POND.z + Math.sin(a) * m) < qWant) lo = m;
    else hi = m;
  }
  return { x: WILD_POND.x + Math.cos(a) * lo, z: WILD_POND.z + Math.sin(a) * lo };
}

export function WildPondShore() {
  const L = useMemo(() => {
    const rnd = seeded(1360);
    const S = wildPondY();
    const reeds: Inst[] = [];
    const heads: Inst[] = [];
    const stones: Inst[] = [];
    const pads: Inst[] = [];
    const blooms: Inst[] = [];
    // Reed clumps: 14 around the shore, gaps between them so the water edge still shows.
    for (let c = 0; c < 14; c++) {
      const a = (c / 14) * Math.PI * 2 + rnd() * 0.25;
      const p = shoreAt(a, 0.97 + rnd() * 0.06);
      const n = 6 + Math.floor(rnd() * 6);
      for (let i = 0; i < n; i++) {
        const x = p.x + (rnd() - 0.5) * 1.6;
        const z = p.z + (rnd() - 0.5) * 1.6;
        if (wildPondQ(x, z) < 0.96) continue;
        const h = 0.9 + rnd() * 0.8;
        const y = Math.max(S - 0.1, fieldHeight(x, z)) - 0.05;
        const lean = rnd() * Math.PI * 2;
        reeds.push({ x, y, z, sx: 1, sy: h, sz: 1, ry: lean, c: rnd() < 0.3 ? "#8a9a4a" : rnd() < 0.5 ? "#5a7a34" : "#6e8a3c" });
        if (rnd() < 0.35) heads.push({ x, y: y + h * 0.82, z, sx: 1, sy: 1, sz: 1, ry: lean, c: "#6a4a2a" });
      }
    }
    // Stones on the bank, in small groups.
    for (let g = 0; g < 9; g++) {
      const a = (g / 9) * Math.PI * 2 + 0.2 + rnd() * 0.3;
      const p = shoreAt(a, 1.02 + rnd() * 0.08);
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const x = p.x + (rnd() - 0.5) * 1.4;
        const z = p.z + (rnd() - 0.5) * 1.4;
        const s = 0.35 + rnd() * 0.5;
        stones.push({ x, y: fieldHeight(x, z) + s * 0.15, z, sx: s * 1.3, sy: s * 0.7, sz: s, ry: rnd() * 6, c: rnd() < 0.5 ? "#ab8d6f" : "#9a7a5a" });
      }
    }
    // Lily pads in two loose patches on open water, clear of the deep middle's edge so they never sit on the shore.
    for (const [ca, cr] of [[0.9, 0.6], [3.6, 0.55]] as [number, number][]) {
      const cx = WILD_POND.x + Math.cos(ca) * cr * 15.5 * 0.85;
      const cz = WILD_POND.z + Math.sin(ca) * cr * 15.5 * 0.85;
      for (let i = 0; i < 9; i++) {
        const x = cx + (rnd() - 0.5) * 4.2;
        const z = cz + (rnd() - 0.5) * 4.2;
        if (wildPondQ(x, z) > 0.86) continue;
        const s = 0.55 + rnd() * 0.5;
        pads.push({ x, y: S + 0.025, z, sx: s, sy: 1, sz: s, ry: rnd() * 6, c: rnd() < 0.5 ? "#4a7a34" : "#5a8a3a" });
        if (rnd() < 0.25) blooms.push({ x: x + 0.1, y: S + 0.08, z, sx: 1, sy: 0.7, sz: 1, ry: 0, c: rnd() < 0.5 ? "#f0d8e8" : "#fff4e0" });
      }
    }
    return { reeds, heads, stones, pads, blooms };
  }, []);
  return (
    <group>
      <Instanced geo={REED_GEO} list={L.reeds} color="#ffffff" />
      <Instanced geo={HEAD_GEO} list={L.heads} color="#ffffff" />
      <Instanced geo={STONE_GEO} list={L.stones} color="#ffffff" cast />
      <Instanced geo={PAD_GEO} list={L.pads} color="#ffffff" />
      <Instanced geo={BLOOM_GEO} list={L.blooms} color="#ffffff" />
    </group>
  );
}

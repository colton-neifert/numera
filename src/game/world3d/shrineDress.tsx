import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { lamb } from "./mats";
import { Instanced, type Inst } from "./hushWood";
import { live } from "./live";

/**
 * Run 123: the Sun Shrine (house.tsx SumShrine, hut "sum-shrine" at (-82,12), 16.8 x 5.2 x 36 m body, flat 17.6 x 36.8
 * slab on top, door on the +z end) read as a flat-roofed shoebox with a blank 36 m wall facing west. This adds a
 * pitched tile roof with gables (a gold sun in the front one), a stepped plinth, pilasters, a cornice and tall
 * windows along both long walls. Purely visual and hugging the walls (<= 0.45 m out), so the shrine's collision and
 * its door are untouched. 7 draws.
 */
export const SHRINE = { x: -82, z: 12, hx: 8.4, hz: 18, h: 5.2 };
const EAVE = 5.875; // top of the existing flat roof slab
const RISE = 3.6;
const OVER = 0.7; // eave overhang past the slab

function roofGeo() {
  // Two sloped planes + two gable triangles as one prism over the slab (ridge along z).
  const w = SHRINE.hx + 0.4 + OVER;
  const L = SHRINE.hz + 0.4 + OVER;
  const t = 0.32;
  const p: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
  const y0 = EAVE - 0.1;
  const yr = EAVE + RISE;
  // slopes (top faces), wound to face out/up
  quad([-w, y0, L], [0, yr, L], [0, yr, -L], [-w, y0, -L]);
  quad([w, y0, -L], [0, yr, -L], [0, yr, L], [w, y0, L]);
  // undersides of the overhang (so the eaves have thickness from below)
  quad([-w, y0 - t, -L], [0, yr - t, -L], [0, yr - t, L], [-w, y0 - t, L]);
  quad([w, y0 - t, L], [0, yr - t, L], [0, yr - t, -L], [w, y0 - t, -L]);
  // eave edges
  quad([-w, y0 - t, L], [-w, y0, L], [-w, y0, -L], [-w, y0 - t, -L]);
  quad([w, y0 - t, -L], [w, y0, -L], [w, y0, L], [w, y0 - t, L]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

function gableGeo() {
  // Gable walls, set just inside the roof ends: front faces +z, back faces -z.
  const w = SHRINE.hx + 0.4;
  const z = SHRINE.hz + 0.35;
  const y0 = EAVE - 0.1;
  const yr = EAVE + RISE - 0.25;
  const p = [-w, y0, z, w, y0, z, 0, yr, z, w, y0, -z, -w, y0, -z, 0, yr, -z];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

function useParts() {
  return useMemo(() => {
    const { x, z, hx, hz } = SHRINE;
    const y = heightAt(x, z);
    const stone: Inst[] = []; // pilasters, plinth, cornice, sills (unit box)
    const glass: Inst[] = []; // windows (gold, like the front ones)
    const frame: Inst[] = []; // dark window reveals
    const box = (list: Inst[], px: number, py: number, pz: number, sx: number, sy: number, sz: number, c?: string) =>
      list.push({ x: px, y: py, z: pz, sx, sy, sz, ry: 0, c });
    // stepped plinth all round (the door end keeps its own steps; the plinth stops short of the door there)
    box(stone, x, y + 0.2, z - 0.4, hx * 2 + 0.9, 0.4, hz * 2 + 0.1, "#857e72");
    box(stone, x, y + 0.5, z - 0.2, hx * 2 + 0.45, 0.25, hz * 2 + 0.2, "#8e877a");
    // cornice under the eave on the long walls
    for (const s of [-1, 1]) box(stone, x + s * (hx + 0.12), y + 5.0, z, 0.36, 0.34, hz * 2 + 0.3, "#8e877a");
    // pilasters and windows along both long walls
    const bays = 6;
    for (const s of [-1, 1]) {
      const wx = x + s * hx;
      for (let i = 0; i <= bays; i++) {
        const pz = z - hz + 0.3 + ((hz * 2 - 0.6) * i) / bays;
        box(stone, wx + s * 0.16, y + 2.6, pz, 0.34, 5.0, 0.62, i % 2 ? "#7f786c" : "#878074");
      }
      for (let i = 0; i < bays; i++) {
        const pz = z - hz + 0.3 + ((hz * 2 - 0.6) * (i + 0.5)) / bays;
        box(frame, wx + s * 0.06, y + 2.85, pz, 0.14, 2.3, 1.45);
        box(glass, wx + s * 0.1, y + 2.85, pz, 0.08, 2.0, 1.15);
        box(stone, wx + s * 0.18, y + 1.62, pz, 0.32, 0.16, 1.7, "#968f82");
      }
    }
    // back (-z) end: two windows so no face is blank
    for (const ox of [-4.8, 4.8]) {
      box(frame, x + ox, y + 3.0, z - hz - 0.06, 1.45, 2.0, 0.14);
      box(glass, x + ox, y + 3.0, z - hz - 0.1, 1.15, 1.7, 0.08);
    }
    return { y, stone, glass, frame };
  }, []);
}

export function ShrineDress() {
  const { y, stone, glass, frame } = useParts();
  const geo = useMemo(() => ({ roof: roofGeo(), gable: gableGeo(), unit: new THREE.BoxGeometry(1, 1, 1), ridge: new THREE.BoxGeometry(0.5, 0.4, SHRINE.hz * 2 + 2.4) }), []);
  const { x, z, hz } = SHRINE;
  const root = useRef<THREE.Group>(null);
  // Same rule as house.tsx Houses: inside any house the exteriors are hidden (the shrine hall is built in place).
  useFrame(() => {
    if (root.current) root.current.visible = !(live.house && live.house !== "yours" && !live.doorUse);
  });
  return (
    <group ref={root}>
      <group position={[x, y, z]}>
        <mesh geometry={geo.roof} castShadow receiveShadow>
          {lamb("#8a4632", { side: THREE.DoubleSide })}
        </mesh>
        <mesh geometry={geo.gable} castShadow receiveShadow>
          {lamb("#7f786c", { side: THREE.DoubleSide })}
        </mesh>
        <mesh geometry={geo.ridge} position={[0, EAVE + RISE + 0.05, 0]} castShadow>
          {lamb("#5e3226")}
        </mesh>
        {/* the gold sun in the front gable */}
        <mesh position={[0, EAVE + 1.35, hz + 0.42]}>
          <circleGeometry args={[0.95, 16]} />
          {lamb("#d9b030", { emissive: "#c9a227", emit: 0.35 })}
        </mesh>
        <mesh position={[0, EAVE + 1.35, hz + 0.4]}>
          <ringGeometry args={[1.1, 1.45, 12]} />
          {lamb("#c09028", { emissive: "#c9a227", emit: 0.2 })}
        </mesh>
      </group>
      <Instanced geo={geo.unit} list={stone} color="#ffffff" cast />
      <Instanced geo={geo.unit} list={frame} color="#3a3128" />
      <Instanced geo={geo.unit} list={glass} color="#c9a227" />
    </group>
  );
}

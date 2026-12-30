import { rockDetailMaterial, rockSolidMaterial, smoothByPosition, subdivideRock, rockGeo } from "./rockMat";
import { payOnce } from "./discovery";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Mountain } from "./mountain";
import { StaticMerge } from "./staticMerge";
import { ISLAND_ON, ISLE_PASSES, islePassAt, islePassNotch } from "./island/islandShape";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { LushRiver } from "./lush/water";
import { WEST_BROOK } from "./lush/waterRuns";
import { SpringHead } from "./waterArt";
import { useGame } from "../store";
import { sfx } from "../audio";
import {
  OPENINGS,
  OUTER_CREST,
  RIDGE_C,
  RIDGE_RX,
  RIDGE_RZ,
  RIDGE_THICK,
  RIDGE_CREST,
  angDiff,
  ellipseR,
  ridgeAngle,
  ridgeDist,
  type Opening,
} from "./ridgeData";
import { HUB_EXIT_IDS } from "./fieldHub";
import { HubSigns } from "./hubSigns";
import { useDisposable } from "./useDisposable";
import { RING_WALLS } from "./openWorld";

function yawOut(a: number) {
  return Math.PI / 2 - a;
}

function hash2(i: number, j: number) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Smooth 1-D value noise around the ring (period = n samples), so crest heights roll instead of stepping. */
function ringNoise(t: number, n: number, seed: number) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash2(((i % n) + n) % n, seed);
  const b = hash2((((i + 1) % n) + n) % n, seed);
  return a + (b - a) * u;
}

// Run 158 OOT_CANYON: rock tones warmed to the canyon-wall brown/tan so the outer ridge matches the new border.
const R_GRASS = new THREE.Color("#5c9a38");
const R_GRASS2 = new THREE.Color("#78a845");
const R_ROCK = new THREE.Color("#a8875c"); // Run 177: warmer OoT canyon tan
const R_ROCK2 = new THREE.Color("#8f6f48");
const R_DARK = new THREE.Color("#6a5238");
const R_EARTH = new THREE.Color("#a67a4e");
const R_RUST = new THREE.Color("#a0583a");
const R_SAND = new THREE.Color("#d2bc96");
const R_TAN = new THREE.Color("#c4a678");

/**
 * The heartland ring as one faceted ridge: rolling grassy shoulders, crags of warm rock, and real slopes
 * down to the field. It replaces the old 16 m cliff blocks, which read as a town wall. The inner foot sits
 * on the collision line (rad − thick − 0.6), so you walk right up to the rock.
 */
export function ridgeGeo() {
  const pos: number[] = [];
  const col: number[] = [];
  const T = RIDGE_THICK;
  // Radial offsets from the ellipse line, inner foot → outer foot, with each row's share of the crest.
  // Inner face as an intentional stepped cliff: wall, ledge, wall, ledge, crest. `pair` ties each ledge's back edge
  // to its wall top (same radial jitter, near-same height) so ledges read as level shelves, not random facets.
  // The feet are unchanged (inner foot on the collision line), so walking bounds don't move.
  const ROWS: { d: number; k: number; pair?: number; jy: number }[] = [
    // Run 148 RIDGE_FOOT (playtest): the foot sat 0.8 m inside the collision line (rad - T - 0.6), so the face was already
    // 2-3 m tall where the hero stops and he walked half into the rock (east of the castle). Foot on his front edge now.
    { d: -T - 0.2, k: -0.08, jy: 0 },
    { d: -T * 0.84, k: 0.4, jy: 0.5 },
    { d: -T * 0.62, k: 0.44, pair: 1, jy: 0.2 },
    { d: -T * 0.46, k: 0.76, jy: 0.5 },
    { d: -T * 0.24, k: 0.8, pair: 3, jy: 0.2 },
    { d: T * 0.12, k: 1, jy: 0.4 },
    { d: T * 0.6, k: 0.66, jy: 0.6 },
    { d: T + 1.6, k: -0.08, jy: 0 },
  ];
  const STEP = 0.034;
  const N = Math.round((Math.PI * 2) / STEP);
  // Run 177 CLIFF_SOLID: ridge runs closer to the arch so strip ends meet solid pier fills.
  const blocked = (a: number) =>
    OPENINGS.some((o) => Math.abs(angDiff(a, o.a)) < (o.kind === "climb" ? o.half : o.half - 0.008)) || !!islePassAt(a, 0.004);
  const tmp = new THREE.Color();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    const ny = Math.abs(e1.cross(e2).normalize().y);
    const cy = (a.y + b.y + c.y) / 3;
    const ground = (heightAt(a.x, a.z) + heightAt(c.x, c.z)) * 0.5;
    const rel = cy - ground;
    const rnd = hash2(Math.round(a.x * 2.1 + c.z), Math.round(b.z * 1.7 - c.x));
    // Run 177 CLIFF_SOLID: rock faces stay rock; grass only on high crest shelves (not every ledge band).
    if (ny > 0.82 && rel > 11) tmp.copy(R_GRASS).lerp(R_GRASS2, rnd);
    else if (ny > 0.7 && rel > 13) tmp.copy(R_ROCK).lerp(R_GRASS, 0.28 + rnd * 0.15);
    else if (rel < 3.5) tmp.copy(R_EARTH).lerp(R_ROCK2, rnd);
    else tmp.copy(R_ROCK).lerp(rnd > 0.55 ? R_DARK : R_ROCK2, rnd * 0.55);
    if (!(ny > 0.82 && rel > 11) && rel >= 1.2) {
      // Soft warm variation by height — no hard stripe bands.
      const by = rel + Math.sin(a.x * 0.04 + a.z * 0.03) * 0.8;
      const u = Math.min(1, Math.max(0, by / 18));
      tmp.lerp(R_TAN, 0.12 + u * 0.18);
      if (rnd > 0.72) tmp.lerp(R_RUST, 0.12);
      if (rnd < 0.18) tmp.lerp(R_DARK, 0.15);
    }
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };
  const vert = (a: number, r: number, i: number) => {
    const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
    const row = ROWS[r]!;
    const t = (a / (Math.PI * 2)) * N;
    const foot = r === 0 || r === ROWS.length - 1;
    // Radial jitter was ±1.6 m per vertex, row by row, which pinched or stretched faces into long shards.
    const jr = foot ? 0 : (hash2(i, row.pair ?? r) - 0.5) * 0.85; // CLIFF_SOLID: less radial pinch/fold seams
    const dd = rad + row.d + jr;
    const x = RIDGE_C.x + Math.cos(a) * dd;
    const z = RIDGE_C.z + Math.sin(a) * dd;
    const base = heightAt(x, z);
    // Crest rolls between 13 and 30 m, with the odd crag.
    // Smooth crest: a slow roll plus a broad crag swell, no per-column spikes. Steps keep their height ratio.
    const crag = Math.max(0, ringNoise(t / 2.4, Math.ceil(N / 2.4), 77) - 0.7) / 0.3;
    const H = 14 + ringNoise(t / 7, Math.ceil(N / 7), 5) * 11 + ringNoise(t / 3.2, Math.ceil(N / 3.2), 9) * 3 + crag * crag * 5;
    // Island Plan Phase 2 (flag): the crest saddles down to the ground into each island pass, so the cut reads as a
    // worn gap in the same rock (no arch, no end caps showing). n = 0 at the pass edge, 1 a ramp away.
    const n = ISLAND_ON ? islePassNotch(a) : 1;
    const y = foot ? base - 1.2 : n < 1 ? base - 1.6 * (1 - n) + (H * row.k + (hash2(i, r + 31) - 0.5) * 2 * row.jy) * n : base + H * row.k + (hash2(i, r + 31) - 0.5) * 2 * row.jy;
    return new THREE.Vector3(x, y, z);
  };
  const strip = (angles: number[]) => {
    const g = angles.map((a) => ROWS.map((_, r) => vert(a, r, Math.round(a / STEP))));
    for (let i = 0; i < g.length - 1; i++)
      for (let r = 0; r < ROWS.length - 1; r++) {
        const p = g[i]![r]!, q = g[i + 1]![r]!, u = g[i + 1]![r + 1]!, v = g[i]![r + 1]!;
        // Rows run outward and angle grows along the ring, so (p, q, v) faces up.
        if ((i + r) % 2) {
          tri(p, q, v);
          tri(q, u, v);
        } else {
          tri(p, u, v);
          tri(p, q, u);
        }
      }
    // Run 177 CLIFF_SOLID: skip thin end-cap sheets (they read as floating paper at openings).
    // Arch pier/lintel solids own the cut faces now.
  };
  // Start inside the first opening so every strip runs gap to gap.
  const o0 = OPENINGS[0]!;
  let run: number[] = [];
  for (let k = 0; k <= N; k++) {
    const a = o0.a + k * STEP;
    if (blocked(a)) {
      if (run.length > 1) strip(run);
      run = [];
    } else run.push(a);
  }
  if (run.length > 1) strip(run);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  // Run 177 CLIFF_SOLID: moderate bulges (big amp punched deep creases / see-through folds).
  // Run 279 (iPad, flag only): on low graphics the island build subdivides the ring once, not twice (~1/4 the
  // ~330k triangles); the bulge noise is the same, just sampled coarser. Flag off keeps two levels.
  const levels = ISLAND_ON && live.quality !== "high" ? 1 : 2;
  const fine = subdivideRock(geo, { levels, amp: 3.8, freq: 0.055, ground: heightAt });
  smoothByPosition(fine, 34);
  fine.computeBoundingSphere();
  return fine;
}

function RidgeRocks() {
  const geo = useDisposable(ridgeGeo, []);
  useLayoutEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow castShadow={live.quality === "high"}>
      <primitive object={rockDetailMaterial(0.07, 1.25)} attach="material" />
    </mesh>
  );
}

/**
 * Look pass 3 CLIFFS: faceted boulders bedded along the inner foot of the ring cliff (half sunk, mostly inside the
 * wall so they don't block the walk line), so the wall meets the meadow with fallen rock instead of a clean seam.
 * Three instanced shapes, a few hundred rocks; fewer on the low tier.
 */
function RidgeFootBoulders() {
  const meshes = useMemo(() => {
    const low = live.quality !== "high";
    const items: { x: number; y: number; z: number; s: number; r: number; v: number; t: number }[][] = [[], [], []];
    const blocked = (a: number) =>
      OPENINGS.some((o) => Math.abs(angDiff(a, o.a)) < o.half + 0.01) || !!islePassAt(a, 0.01);
    const STEP = 0.018;
    let i = 0;
    for (let a = 0; a < Math.PI * 2; a += STEP, i++) {
      if (blocked(a)) continue;
      const h = hash2(i, 41);
      if (h > (low ? 0.38 : 0.62)) continue;
      const n = h < 0.12 ? 3 : h < 0.3 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const s = 0.55 + Math.pow(hash2(i, 43 + k), 2) * 1.05;
        const aa = a + (hash2(i, 47 + k) - 0.5) * STEP * 1.6;
        const rad = ellipseR(aa, RIDGE_RX, RIDGE_RZ) - RIDGE_THICK - 0.2 + s * 0.45 + k * 0.4;
        const x = RIDGE_C.x + Math.cos(aa) * rad;
        const z = RIDGE_C.z + Math.sin(aa) * rad;
        const v = Math.floor(hash2(i, 51 + k) * 3);
        items[v]!.push({ x, z, y: heightAt(x, z) - s * 0.28, s, r: hash2(i, 53 + k) * 6.28, v, t: hash2(i, 57 + k) });
      }
    }
    const mat = rockSolidMaterial("#9a8a76", 0.075, 1.15);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    return items.map((list, v) => {
      const m = new THREE.InstancedMesh(rockGeo(1, v + 1), mat, Math.max(1, list.length));
      m.count = list.length;
      list.forEach((b, j) => {
        o.position.set(b.x, b.y, b.z);
        o.rotation.set((b.t - 0.5) * 0.5, b.r, (b.t - 0.5) * 0.3);
        o.scale.set(b.s * (1 + b.t * 0.3), b.s * (0.75 + b.t * 0.2), b.s);
        o.updateMatrix();
        m.setMatrixAt(j, o.matrix);
        m.setColorAt(j, c.setRGB(0.9 + b.t * 0.2, 0.88 + b.t * 0.18, 0.86 + b.t * 0.16));
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      m.castShadow = !low;
      m.receiveShadow = true;
      m.name = "ridge:footBoulders";
      return m;
    });
  }, []);
  useLayoutEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return (
    <group>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}

/**
 * Run 177 ARCH_ROCK: the arch piers / tunnel walls / lintels were plain boxes (flat faces, straight edges). Each is
 * now a subdivided box pushed by smooth noise into a rough rock slab — same footprint (overlaps keep the passage
 * sealed), no boxy silhouette. Cached by size.
 */
const SLABS = new Map<string, THREE.BufferGeometry>();
function slab(w: number, h: number, d: number) {
  const k = `${w.toFixed(1)}:${h.toFixed(1)}:${d.toFixed(1)}`;
  let g = SLABS.get(k);
  if (g) return g;
  const seg = (v: number) => Math.max(2, Math.min(10, Math.round(v / 2.2)));
  const b = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d));
  const amp = Math.min(0.9, Math.min(w, h, d) * 0.12);
  g = subdivideRock(b.toNonIndexed(), { levels: 1, amp, freq: 0.16 });
  smoothByPosition(g, 55);
  g.computeBoundingSphere();
  SLABS.set(k, g);
  return g;
}

function Arch({ o, r, thick = RIDGE_THICK }: { o: Opening; r: number; thick?: number }) {
  if (o.kind === "climb") return null;
  const x = RIDGE_C.x + Math.cos(o.a) * r;
  const z = RIDGE_C.z + Math.sin(o.a) * r;
  const y = heightAt(x, z);
  const open = Math.max(8, r * (o.half - 0.016) * 2 * 0.9);
  const depth = thick * 2.05;
  const h = o.kind === "cave" ? 6.2 : o.kind === "river" ? 7.2 : 8.4;
  const stone = o.kind === "brick" ? "#9c8468" : o.kind === "hollow" ? "#8c7358" : "#8d7b68";
  const pier = open * 0.5 + 2.55;
  // Run 177 CLIFF_SOLID: solid fill volumes first (no sky slits), then dressed rock lumps on the surface.
  const ry = yawOut(o.a);
  const worldOf = (lx: number, lz: number) => ({
    wx: x + lx * Math.cos(ry) + lz * Math.sin(ry),
    wz: z - lx * Math.sin(ry) + lz * Math.cos(ry),
  });
  const groundAt = (lx: number, lz: number) => {
    const { wx, wz } = worldOf(lx, lz);
    return heightAt(wx, wz) - y;
  };
  const sit = (lx: number, lz: number, rad: number) => groundAt(lx, lz) + rad * 0.45;
  const pierFill = (s: number) => {
    const lx = s * pier;
    const samples = [-0.4, -0.15, 0.15, 0.4].map((t) => groundAt(lx, depth * t));
    const foot = Math.min(...samples) - 2.2;
    const top = h + 2.2;
    const midY = (foot + top) * 0.5;
    const tall = top - foot;
    return (
      <group key={`pf${s}`}>
        {/* Solid pier block — sealed volume. */}
        <mesh position={[lx, midY, 0]} castShadow receiveShadow>
          <primitive object={slab(6.4, tall, depth * 1.05)} attach="geometry" />
          <primitive object={rockSolidMaterial("#8a7252")} attach="material" />
        </mesh>
        <mesh position={[lx + s * 3.2, midY * 0.92, 0]} castShadow receiveShadow>
          <primitive object={slab(5.5, tall * 0.95, depth * 1.05)} attach="geometry" />
          <primitive object={rockSolidMaterial("#9a8268")} attach="material" />
        </mesh>
        <mesh position={[lx + s * 5.8, midY * 0.88, 0]} castShadow receiveShadow>
          <primitive object={slab(4.2, tall * 0.9, depth * 1.0)} attach="geometry" />
          <primitive object={rockSolidMaterial("#8a7252")} attach="material" />
        </mesh>
        {/* Surface dress rocks (fully overlapping the solid). */}
        {[0, 0.22, 0.44, 0.66, 0.88].map((u, i) => (
          <mesh
            key={`pd${i}`}
            geometry={rockGeo(2.4 + hash2(i, 5) * 0.35, i + (s > 0 ? 3 : 0))}
            position={[lx + (hash2(i, 7) - 0.5) * 0.5, foot + tall * u, (hash2(i, 3) - 0.5) * depth * 0.15]}
            scale={[1.8, 1.5, depth / 5.5]}
            rotation={[0.05 * (hash2(i, 9) - 0.5), s * 0.35, 0.04 * (hash2(i, 11) - 0.5)]}
            castShadow
            receiveShadow
          >
            {lamb(i % 2 ? stone : "#9a8268", { kind: "stone" })}
          </mesh>
        ))}
        <mesh
          geometry={rockGeo(3.5, 4 + (s > 0 ? 1 : 0))}
          position={[s * (pier + 1.8), groundAt(s * (pier + 1.8), 0) + 2.5, 0]}
          scale={[1.5, 1.65, depth / 5]}
          rotation={[0.1, s * 0.5, 0.05 * s]}
          castShadow
          receiveShadow
        >
          <primitive object={rockSolidMaterial("#8a7252")} attach="material" />
        </mesh>
      </group>
    );
  };
  return (
    <group position={[x, y, z]} rotation={[0, yawOut(o.a), 0]}>
      {pierFill(-1)}
      {pierFill(1)}
      {/* Inner tunnel walls: sealed faces of the passage (meet lintel, no sky slits). */}
      {[-1, 1].map((s) => {
        const lx = s * (open * 0.5 + 0.35);
        const foot = groundAt(lx, 0) - 2.0;
        const top = h + 3.2; // overlaps lintel so no sky slot at the join
        const midY = (foot + top) * 0.5;
        return (
          <group key={`iw${s}`}>
            <mesh position={[lx, midY, 0]} castShadow receiveShadow>
              <primitive object={slab(3.2, top - foot, depth * 1.1)} attach="geometry" />
              <primitive object={rockSolidMaterial("#8a7252")} attach="material" />
            </mesh>
            {/* Corner plugs at lintel join. */}
            <mesh position={[lx, h + 0.4, 0]} castShadow receiveShadow>
              <primitive object={slab(4.0, 3.5, depth * 1.1)} attach="geometry" />
              <primitive object={rockSolidMaterial("#9a8268")} attach="material" />
            </mesh>
          </group>
        );
      })}
      {/* Solid lintel / vault plug — one sealed span. */}
      <mesh position={[0, h * 0.92, 0]} castShadow receiveShadow>
        <primitive object={slab(open + 6.6, 5.6, depth * 1.12)} attach="geometry" />
        <primitive object={rockSolidMaterial(stone)} attach="material" />
      </mesh>
      <mesh position={[0, h * 1.2, depth * 0.04]} castShadow receiveShadow>
        <primitive object={slab(open + 5.0, 4.0, depth * 1.0)} attach="geometry" />
        <primitive object={rockSolidMaterial("#9a8268")} attach="material" />
      </mesh>
      {/* Vault dress rocks overlapping the solid lintel. */}
      {Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI * (1 - i / 6);
        const rad = open * 0.42;
        const px = Math.cos(a) * rad;
        const py = h * 0.78 + Math.sin(a) * rad * 0.28;
        return (
          <mesh
            key={`v${i}`}
            geometry={rockGeo(1.8 + (i % 3) * 0.12, i)}
            position={[px, py, (hash2(i, 13) - 0.5) * depth * 0.06]}
            scale={[1.5, 1.15, depth / 3.4]}
            rotation={[0.03, 0.04 * (i - 3), a - Math.PI / 2]}
            castShadow
            receiveShadow
          >
            {lamb(i % 2 ? stone : "#9a8268", { kind: "stone" })}
          </mesh>
        );
      })}
      {[-0.5, 0, 0.5].map((u, i) => (
        <mesh
          key={`c${i}`}
          geometry={rockGeo(3.0 + i * 0.2, 5 + i)}
          position={[u * open * 0.25, h + 1.4 + i * 0.4, (i - 1) * depth * 0.05]}
          scale={[open / 7 + 1.5, 1.3, depth / 4.2]}
          rotation={[0.04 * (i - 1), 0.12 * u, 0.03 * (i - 1)]}
          castShadow
          receiveShadow
        >
          {lamb(i === 2 ? "#8a7252" : "#9a8268", { kind: "stone" })}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh geometry={rockGeo(3.6)} key={`glen${s}`} position={[s * (open * 0.5 + 2.4), sit(s * (open * 0.5 + 2.4), depth * 0.35 + 7, 3.6), depth * 0.35 + 7]} rotation={[0.2, s * 0.35, s * 0.18]} castShadow>
          {lamb("#a48c70", { kind: "stone" })}
        </mesh>
      ))}
      <mesh geometry={rockGeo(3.1)} position={[open * 0.5 + 2.4, sit(open * 0.5 + 2.4, depth * 0.4 + 12, 3.1), depth * 0.4 + 12]} rotation={[0.35, 0.1, 0]} castShadow>
        {lamb("#9d7c5c", { kind: "stone" })}
      </mesh>
      {/* Run 192: the three thin floating "brick course" bands that hung in the gap read as stray beams — removed. */}
      {/* Run 196: the flat dark slab in the hollow gap read as a floating beam — removed. */}
    </group>
  );
}

/**
 * A walk through an opening ends in a short pocket (collideRidge stops you 20 m past the wall). That stop was an
 * invisible line on open grass; now a rockfall closes the pocket, so the edge of the Heartland reads as rock.
 */
export const POCKET = 20;
function Rockfall({ o }: { o: Opening }) {
  const rocks = useMemo(() => {
    if (o.kind === "climb") return [];
    const out: { x: number; y: number; z: number; s: number; ry: number; c: string }[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - 0.5;
      const a = o.a + u * 2 * o.half * 1.05;
      const r0 = ellipseR(a, RIDGE_RX, RIDGE_RZ) + RIDGE_THICK + POCKET + 1.2 + hash2(i, 7) * 1.4;
      const x = RIDGE_C.x + Math.cos(a) * r0;
      const z = RIDGE_C.z + Math.sin(a) * r0;
      const edge = Math.abs(u) * 2;
      const s = 2.6 + hash2(i, 3) * 1.6 + edge * 1.8;
      out.push({ x, y: heightAt(x, z) + s * 0.45, z, s, ry: hash2(i, 9) * 6, c: hash2(i, 5) > 0.5 ? "#8d7b68" : "#a48c70" });
      if (i % 2 === 0) {
        const r1 = r0 + 2.4;
        const x1 = RIDGE_C.x + Math.cos(a) * r1;
        const z1 = RIDGE_C.z + Math.sin(a) * r1;
        out.push({ x: x1, y: heightAt(x1, z1) + s * 1.1, z: z1, s: s * 0.8, ry: hash2(i, 11) * 6, c: "#7a6a58" });
      }
    }
    return out;
  }, [o]);
  return (
    <group>
      {rocks.map((r, i) => (
        <mesh geometry={rockGeo(r.s)} key={i} position={[r.x, r.y, r.z]} rotation={[r.ry * 0.3, r.ry, 0.2]} scale={[1, 0.82, 1]} castShadow receiveShadow>
          {lamb(r.c, { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

/**
 * Island Plan Phase 2 (flag): fallen rock at the foot of each pass's saddle walls, so the cut reads as weathered
 * (talus banks along both sides, none in the walking line). Same chiselled rock as the rockfalls; StaticMerge'd.
 */
function PassTalus() {
  const rocks = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; ry: number; c: string }[] = [];
    ISLE_PASSES.forEach((p, pi) => {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const h = hash2(pi * 31 + i, side + 4);
          const a = p.a + side * (p.half + 0.004 + h * 0.03);
          const rr = ellipseR(a, RIDGE_RX, RIDGE_RZ) + (i / 8 - 0.5) * RIDGE_THICK * 2.6 + (hash2(i, pi) - 0.5) * 3;
          const x = RIDGE_C.x + Math.cos(a) * rr;
          const z = RIDGE_C.z + Math.sin(a) * rr;
          const sz = 1.3 + hash2(i, pi + side * 7) * 2.2 + h * 1.2;
          out.push({ x, y: heightAt(x, z) + sz * 0.25, z, s: sz, ry: hash2(i, pi + 13) * 6, c: h > 0.5 ? "#8d7b68" : "#a48c70" });
        }
      }
    });
    return out;
  }, []);
  return (
    <group>
      {rocks.map((r, i) => (
        <mesh geometry={rockGeo(r.s, i % 6)} key={i} position={[r.x, r.y, r.z]} rotation={[r.ry * 0.3, r.ry, 0.2]} scale={[1, 0.78, 1]} castShadow receiveShadow>
          {lamb(r.c, { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

const BACKDROP = [
  { a: 0.4, d: 690, h: 96 },
  { a: 1.1, d: 740, h: 120 },
  { a: 1.8, d: 710, h: 88 },
  { a: 2.5, d: 760, h: 110 },
  { a: 3.3, d: 700, h: 92 },
  { a: 4.2, d: 750, h: 104 },
  { a: 5.2, d: 720, h: 86 },
  { a: 5.9, d: 780, h: 118 },
];

export function Ridges() {
  const was = useRef(ridgeDist(0, -108));
  const got = useRef(false);
  useFrame(() => {
    const d = ridgeDist(live.x, live.z);
    const a = ridgeAngle(live.x, live.z);
    const bands = [{ rx: RIDGE_RX, rz: RIDGE_RZ, thick: RIDGE_THICK, list: OPENINGS }];
    for (const b of RING_WALLS ? bands : []) {
      const rad = ellipseR(a, b.rx, b.rz);
      if (was.current < rad && d > rad + b.thick - 1) {
        const o = b.list.find((n) => Math.abs(angDiff(a, n.a)) < n.half);
        if (o) {
          live.banner = o.name;
          live.objective = "The cliff was the wall. This is the other side.";
        }
      }
    }
    was.current = d;
    const north = OPENINGS[0]!;
    const northR = ellipseR(north.a, RIDGE_RX, RIDGE_RZ);
    const open = Math.max(8, northR * (north.half - 0.016) * 2 * 0.9);
    const depth = RIDGE_THICK * 2.05;
    const yaw = Math.PI / 2 - north.a;
    const lx = open * 0.32;
    const lz = -depth * 0.15;
    const bx = RIDGE_C.x + Math.cos(north.a) * northR;
    const bz = RIDGE_C.z + Math.sin(north.a) * northR;
    const ax = bx + lx * Math.cos(yaw) + lz * Math.sin(yaw);
    const az = bz - lx * Math.sin(yaw) + lz * Math.cos(yaw);
    if (RING_WALLS && !got.current && !useGame.getState().quests?.passGold && Math.hypot(live.x - ax, live.z - az) < 1.6) {
      got.current = true;
      useGame.getState().setQuest("passGold", 1);
      payOnce("ridges#1", 12);
      live.banner = "A cache in the side of the pass.";
      sfx.secretFound();
    }
  });
  // Run 471 OPEN_WORLD: no ring rock, arches, rockfalls or pass signs; the west brook and its springs stay.
  if (!RING_WALLS)
    return (
      <group>
        <LushRiver pts={WEST_BROOK} w={2.6} bank={0.35} />
        <SpringHead pts={WEST_BROOK} half={1.3} bank={0.35} />
        <SpringHead pts={WEST_BROOK} half={1.3} bank={0.35} sink />
      </group>
    );
  return (
    <group>
      <RidgeRocks />
      <RidgeFootBoulders />
      <HubSigns />
      <LushRiver pts={WEST_BROOK} w={2.6} bank={0.35} />
      <SpringHead pts={WEST_BROOK} half={1.3} bank={0.35} />
      <SpringHead pts={WEST_BROOK} half={1.3} bank={0.35} sink />
      {/* Run 278 (iPad): each arch / rockfall is ~25 static rock pieces; bake each into a few draw calls
          (StaticMerge: same look, one mesh per material setup), so a view along the ridge stops costing ~400 calls. */}
      {OPENINGS.map((o) => (
        <StaticMerge key={o.id}>
          <Arch o={o} r={ellipseR(o.a, RIDGE_RX, RIDGE_RZ)} />
        </StaticMerge>
      ))}
      {/* Run 116: cave openings lead into the hidden west (no rockfall). Run 177 FIELD_HUB: north/east/south/west
          fade-load real areas, so their rockfall dead-ends are gone too. */}
      {OPENINGS.filter((o) => o.kind !== "cave" && !HUB_EXIT_IDS.has(o.id)).map((o) => (
        <StaticMerge key={`r${o.id}`}>
          <Rockfall o={o} />
        </StaticMerge>
      ))}
      {ISLAND_ON && (
        <StaticMerge>
          <PassTalus />
        </StaticMerge>
      )}
      {/* Island Plan Phase 1: the real island's mountains replace these painted backdrop peaks when the flag is on. */}
      {!ISLAND_ON && BACKDROP.map((p) => (
        <Mountain key={p.a} seed={Math.round(p.a * 10)} r={46} h={p.h} position={[Math.cos(p.a) * p.d, -p.h * 0.15, Math.sin(p.a) * p.d]} rotation={p.a * 2} rock="#d2b07a" snow="#ecd6a8" />
      ))}
    </group>
  );
}

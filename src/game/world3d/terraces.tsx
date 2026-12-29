import { ChimneyTop } from "./chimneyTop";
import { useMemo } from "react";
import { rockGeo } from "./rockMat";
import * as THREE from "three";
import { Instanced, type Inst } from "./hushWood";
import { sampleH } from "./lush/grid";
import { live } from "./live";
import { lamb } from "./mats";
import { LushTree } from "./lush/trees";
import { TerraceStairs, type StairFlightSpec } from "./terraceStairs";
import { HEARTH_STAIR_STYLE } from "./terraceStairStyles";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { StaticMerge } from "./staticMerge";
import { rockSolidMaterial } from "./rockMat";

/**
 * West of Oakstead: a flat lawn, two stair runs, two terraces, then a walled field.
 * Collision height is a smooth ramp. The steps are only the visible treads.
 */

const MID = 2.2;
const TOP = 4.0;


// Run 538: one import + a direct re-export from the source module. The old `export { terraceLift }` of a separately
// imported binding failed in the Vite dev server ("Export 'terraceLift' is not defined").
import { COTTAGES, WALL, WALLS, terraceLift, type Box } from "./terraceWalls";

export { COTTAGES, WALL, WALLS, terraceLift } from "./terraceWalls";
/** The stair runs (not the flat terraces): too steep and narrow to ride up. */
const STAIRS: [number, number, number, number][] = [
  [-56, -46, -108.4, -105.2],
  [-68.6, -65.2, -102, -93],
  [-68, -64, -81.5, -74.5],
  [-91.3, -88.7, -78, -72.2],
];
export function onTerraceStairs(x: number, z: number, pad = 0.4) {
  return STAIRS.some(([a, b, c, d]) => x > a - pad && x < b + pad && z > c - pad && z < d + pad);
}

function pushOut(nx: number, nz: number, b: Box) {
  const dx = nx - b.x;
  const dz = nz - b.z;
  const hx = b.hx + 0.42;
  const hz = b.hz + 0.42;
  if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return null;
  if (hx - Math.abs(dx) < hz - Math.abs(dz)) {
    return { x: b.x + Math.sign(dx || 1) * hx, z: nz };
  }
  return { x: nx, z: b.z + Math.sign(dz || 1) * hz };
}

export function collideTerrace(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || live.y > sampleH(nx, nz) + terraceLift(nx, nz) + 2.4) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  for (const b of COTTAGES) {
    const p = pushOut(x, z, b);
    if (p) {
      x = p.x;
      z = p.z;
      hit = true;
    }
  }
  for (const b of WALLS) {
    const p = pushOut(x, z, b);
    if (p) {
      x = p.x;
      z = p.z;
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

function Slab({ x, z, hx, hz, h }: { x: number; z: number; hx: number; hz: number; h: number }) {
  const y = sampleH(x, z);
  // NUM-127: the terrace body stays as the walking surface, but its tan sides are faced with dry-stone masonry
  // (slabSideStones) and its top is grass, so no blank tan wall shows.
  return (
    <group>
      <mesh position={[x, y + h * 0.5 - 0.03, z]} receiveShadow>
        <boxGeometry args={[hx * 2 - 0.5, h, hz * 2 - 0.5]} />
        {lamb("#8a7a60")}
      </mesh>
      <mesh position={[x, y + h - 0.03, z]} receiveShadow>
        <boxGeometry args={[hx * 2 - 0.02, 0.06, hz * 2 - 0.02]} />
        {lamb("#6f9a45", { kind: "leaf" })}
      </mesh>
    </group>
  );
}

/** Gable roof prism: ridge along x, slopes facing +-z. Split so the pointed gable ends can be plaster. */
function gableGeo(len: number, h: number, span: number, part: "slopes" | "ends") {
  const g = new THREE.BufferGeometry();
  const L = len / 2, S = span / 2;
  // NUM-127: every triangle wound outward (the first version faced inward, so the roof's outside vanished).
  const ends = [
    // -x gable, faces -x
    -L, 0, -S, -L, 0, S, -L, h, 0,
    // +x gable, faces +x
    L, 0, -S, L, h, 0, L, 0, S,
  ];
  const slopes = [
    // -z slope, faces -z and up
    -L, 0, -S, L, h, 0, L, 0, -S, -L, 0, -S, -L, h, 0, L, h, 0,
    // +z slope, faces +z and up
    -L, 0, S, L, 0, S, L, h, 0, -L, 0, S, L, h, 0, -L, h, 0,
    // underside, faces down
    -L, 0, -S, L, 0, -S, L, 0, S, -L, 0, -S, L, 0, S, -L, 0, S,
  ];
  g.setAttribute("position", new THREE.Float32BufferAttribute(part === "ends" ? ends : slopes, 3));
  g.computeVertexNormals();
  return g;
}
const GABLE = gableGeo(4.25, 1.25, 3.75, "slopes");
const GABLE_ENDS = gableGeo(4.25, 1.25, 3.75, "ends");
const BEAM = "#5a3c24";
const BEAM_DARK = "#46301c";

function CottageWindow({ x, y, z, ry = 0 }: { x: number; y: number; z: number; ry?: number }) {
  return (
    <group position={[x, y, z]} rotation={[0, ry, 0]}>
      {/* recessed dark opening, glass set back, timber frame and a stone sill */}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[0.62, 0.62, 0.12]} />
        {lamb("#241a12")}
      </mesh>
      <mesh position={[0, 0, -0.0]}>
        <boxGeometry args={[0.5, 0.5, 0.04]} />
        {lamb("#7fa8c4", { emissive: "#ffb860", emit: 0.06 })}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`j${s}`} position={[s * 0.31, 0, 0.03]}>
          <boxGeometry args={[0.09, 0.7, 0.1]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.33, 0.03]}>
        <boxGeometry args={[0.72, 0.09, 0.1]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.34, 0.06]}>
        <boxGeometry args={[0.78, 0.08, 0.18]} />
        {lamb("#9a8a74", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.04, 0.5, 0.04]} />
        {lamb(BEAM_DARK, { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.5, 0.04, 0.04]} />
        {lamb(BEAM_DARK, { kind: "wood" })}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[s * 0.47, 0, 0.04]} rotation={[0, s * 0.35, 0]}>
          <boxGeometry args={[0.22, 0.6, 0.04]} />
          {lamb("#4f6a3c", { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}

function Cottage({ x, z, h, yaw = 0, flip = false }: { x: number; z: number; h: number; yaw?: number; flip?: boolean }) {
  const y = sampleH(x, z) + h;
  const stone = rockSolidMaterial("#8a8070", 0.2, 0.9);
  const w = 3.3, d = 2.7, wallTop = 2.3;
  const fz = d / 2;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <StaticMerge>
        {/* rubble-stone base */}
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow material={stone}>
          <boxGeometry args={[w + 0.22, 0.48, d + 0.22]} />
        </mesh>
        {/* plaster walls */}
        <mesh position={[0, 0.45 + (wallTop - 0.45) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, wallTop - 0.45, d]} />
          {lamb("#eadfc6", { kind: "plaster" })}
        </mesh>
        {/* corner posts and rails */}
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`p${sx}${sz}`} position={[sx * (w / 2 - 0.02), 0.45 + (wallTop - 0.45) / 2, sz * (d / 2 - 0.02)]} castShadow>
              <boxGeometry args={[0.2, wallTop - 0.45, 0.2]} />
              {lamb(BEAM, { kind: "wood" })}
            </mesh>
          )),
        )}
        {[0.5, wallTop - 0.07].map((yy) => (
          <mesh key={`r${yy}`} position={[0, yy, 0]}>
            <boxGeometry args={[w + 0.07, 0.15, d + 0.07]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
        {/* diagonal braces on the front, beside the windows, and a mid rail on the sides and back */}
        {[-1, 1].map((sx) => (
          <mesh key={`br${sx}`} position={[sx * 1.42, 1.38, fz + 0.04]} rotation={[0, 0, sx * 0.6]}>
            <boxGeometry args={[0.1, 1.25, 0.07]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
        {[-1, 1].map((sx) => (
          <mesh key={`sw${sx}`} position={[sx * (w / 2 + 0.025), 1.4, 0]}>
            <boxGeometry args={[0.07, 0.11, d - 0.25]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
        <mesh position={[0, 1.4, -fz - 0.025]}>
          <boxGeometry args={[w - 0.25, 0.11, 0.07]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
        {/* planked door, set into a timber frame, with iron straps, a ring handle and a stone step */}
        <mesh position={[0, 1.0, fz - 0.02]}>
          <boxGeometry args={[0.78, 1.5, 0.1]} />
          {lamb("#1e150e")}
        </mesh>
        {[-0.24, -0.08, 0.08, 0.24].map((px, k) => (
          <mesh key={`dp${k}`} position={[px, 0.98, fz + 0.035]}>
            <boxGeometry args={[0.155, 1.42 - (k % 2) * 0.02, 0.05]} />
            {lamb(k % 2 ? "#4a3220" : "#543a24", { kind: "wood" })}
          </mesh>
        ))}
        {[0.55, 1.42].map((yy) => (
          <mesh key={`ds${yy}`} position={[0, yy, fz + 0.065]}>
            <boxGeometry args={[0.66, 0.05, 0.02]} />
            {lamb("#2a2018", { kind: "metal" })}
          </mesh>
        ))}
        <mesh position={[0.22, 0.98, fz + 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.05, 0.013, 5, 9]} />
          {lamb("#c9a227", { kind: "metal" })}
        </mesh>
        {[-0.46, 0.46].map((jx) => (
          <mesh key={`j${jx}`} position={[jx, 1.02, fz + 0.06]} castShadow>
            <boxGeometry args={[0.14, 1.62, 0.16]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
        <mesh position={[0, 1.84, fz + 0.07]} castShadow>
          <boxGeometry args={[1.12, 0.18, 0.18]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.07, fz + 0.36]} receiveShadow material={stone}>
          <boxGeometry args={[1.15, 0.14, 0.5]} />
        </mesh>
        <CottageWindow x={-1.0} y={1.36} z={fz} />
        <CottageWindow x={1.0} y={1.36} z={fz} />
        <CottageWindow x={-w / 2} y={1.4} z={0.1} ry={-Math.PI / 2} />
        <CottageWindow x={w / 2} y={1.4} z={-0.1} ry={Math.PI / 2} />
        {/* shingled gable roof with eaves, fascia boards, barge boards and a ridge cap */}
        <mesh geometry={GABLE} position={[0, wallTop, 0]} castShadow receiveShadow>
          {lamb("#9a4438", { kind: "shingle" })}
        </mesh>
        {/* NUM-127: the pointed gable ends are plaster like the walls, not red shingle */}
        <mesh geometry={GABLE_ENDS} position={[0, wallTop, 0]} castShadow receiveShadow>
          {lamb("#eadfc6", { kind: "plaster", side: THREE.DoubleSide })}
        </mesh>
        {[-1, 1].map((sz) => (
          <mesh key={`f${sz}`} position={[0, wallTop - 0.05, sz * 1.86]}>
            <boxGeometry args={[4.27, 0.14, 0.07]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`b${sx}${sz}`} position={[sx * 2.13, wallTop + 0.6, sz * 0.94]} rotation={[sz * Math.atan2(1.25, 1.875), 0, 0]}>
              <boxGeometry args={[0.07, 0.14, 2.3]} />
              {lamb(BEAM, { kind: "wood" })}
            </mesh>
          )),
        )}
        {/* plaster gable ends with a timber collar */}
        {[-1, 1].map((sx) => (
          <mesh key={`gc${sx}`} position={[sx * (w / 2 + 0.005), wallTop + 0.02, 0]}>
            <boxGeometry args={[0.06, 0.1, d - 0.1]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
        <mesh position={[0, wallTop + 1.27, 0]} castShadow>
          <boxGeometry args={[4.35, 0.12, 0.26]} />
          {lamb("#6e2e28", { kind: "shingle" })}
        </mesh>
        {/* stone chimney with a cap */}
        <mesh position={[flip ? -0.95 : 0.95, wallTop + 0.95, -0.45]} castShadow material={stone}>
          <boxGeometry args={[0.5, 1.7, 0.5]} />
        </mesh>
        <mesh position={[flip ? -0.95 : 0.95, wallTop + 1.84, -0.45]} castShadow material={stone}>
          <boxGeometry args={[0.64, 0.12, 0.64]} />
        </mesh>
      <group userData={{ live: true }}>
          <ChimneyTop position={[flip ? -0.95 : 0.95, wallTop + 1.9, -0.45]} seed={x + z} />
        </group>
      </StaticMerge>
    </group>
  );
}

// Run 158 BRIEF19_TERRAIN: the terrace retaining walls were plain grey boxes. Now dry-stone walls: courses of
// rounded, irregular blocks in varied stone tones (alternate courses offset like real masonry), a row of flat cap
// stones, and a darker footing course half sunk in the turf. One instanced draw for every wall.
const WALL_STONE = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
const WALL_TONES = ["#8f877a", "#7e776b", "#9a9284", "#857e72", "#a19888", "#78726a"];
function wallStones(walls: { b: Box; h: number; flushCap?: boolean }[]) {
  const out: Inst[] = [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const { b, h, flushCap } of walls) {
    const alongX = b.hx > b.hz;
    const len = (alongX ? b.hx : b.hz) * 2;
    const thick = (alongX ? b.hz : b.hx) * 2;
    const courses = Math.max(3, Math.round(h / 0.48));
    const ch = h / courses;
    for (let k = 0; k < courses; k++) {
      let u = -len / 2 + (k % 2 ? 0.35 : 0);
      while (u < len / 2 - 0.05) {
        const w = Math.min(len / 2 - u, 0.55 + rnd() * 0.6);
        const cu = u + w / 2;
        const x = alongX ? b.x + cu : b.x + (rnd() - 0.5) * 0.06;
        const z = alongX ? b.z + (rnd() - 0.5) * 0.06 : b.z + cu;
        const y = sampleH(x, z) + ch * (k + 0.5) - (k === 0 ? 0.12 : 0);
        const t = WALL_TONES[Math.floor(rnd() * WALL_TONES.length)]!;
        const sx = (w - 0.04) * (alongX ? 1 : 0) + (alongX ? 0 : thick * (1 + rnd() * 0.08));
        const sz = (w - 0.04) * (alongX ? 0 : 1) + (alongX ? thick * (1 + rnd() * 0.08) : 0);
        out.push({ x, y, z, sx, sy: ch * (0.92 + rnd() * 0.1), sz, ry: (rnd() - 0.5) * 0.05, c: k === 0 ? "#6e685e" : t });
        u += w;
      }
    }
    // Cap stones: flat, a little wider than the wall.
    let u = -len / 2;
    while (u < len / 2 - 0.05) {
      const w = Math.min(len / 2 - u, 0.7 + rnd() * 0.5);
      const cu = u + w / 2;
      const x = alongX ? b.x + cu : b.x;
      const z = alongX ? b.z : b.z + cu;
      // Slab facing: cap stones stay inside the old slab edge (no overhang to walk through).
      const capT = flushCap ? thick * 0.95 : thick + 0.22;
      out.push({ x, y: sampleH(x, z) + h + (flushCap ? -0.02 : 0.07), z, sx: alongX ? w - 0.03 : capT, sy: 0.16, sz: alongX ? capT : w - 0.03, ry: (rnd() - 0.5) * 0.04, c: "#a8a08f" });
      u += w;
    }
  }
  return out;
}

/** NUM-127: dry-stone facing on every exposed side of the two terrace slabs (the old blank tan box sides).
 *  Gaps stay open where a stair flight meets a side. Stones sit just outside the slab face. */
const SLABS = [
  { x: -66, z: -110, hx: 12, hz: 8.2, h: MID },
  { x: -66, z: -86.5, hx: 10, hz: 6.2, h: TOP },
];
function slabSideStones(): { b: Box; h: number; flushCap?: boolean }[] {
  const out: { b: Box; h: number; flushCap?: boolean }[] = [];
  const t = 0.17; // half thickness; the facing sits just inside the old slab edge, the shrunk slab behind it
  for (const s of SLABS) {
    const x0 = s.x - s.hx, x1 = s.x + s.hx, z0 = s.z - s.hz, z1 = s.z + s.hz;
    // sides running along z (west / east faces): split around stair gaps in z
    const zFace = (fx: number, gaps: [number, number][]) => {
      let a = z0; // ends stop at the slab edge so corner stones don't stick out past the north/south faces
      const cuts = [...gaps].sort((p, q) => p[0] - q[0]);
      for (const [g0, g1] of cuts) {
        if (g0 > a) out.push({ b: { x: fx, z: (a + g0) / 2, hx: t, hz: (g0 - a) / 2 }, h: s.h + 0.02, flushCap: true });
        a = Math.max(a, g1);
      }
      if (a < z1) out.push({ b: { x: fx, z: (a + z1) / 2, hx: t, hz: (z1 - a) / 2 }, h: s.h + 0.02, flushCap: true });
    };
    const xFace = (fz: number, gaps: [number, number][]) => {
      let a = x0;
      const cuts = [...gaps].sort((p, q) => p[0] - q[0]);
      for (const [g0, g1] of cuts) {
        if (g0 > a) out.push({ b: { x: (a + g0) / 2, z: fz, hx: (g0 - a) / 2, hz: t }, h: s.h + 0.02, flushCap: true });
        a = Math.max(a, g1);
      }
      if (a < x1) out.push({ b: { x: (a + x1) / 2, z: fz, hx: (x1 - a) / 2, hz: t }, h: s.h + 0.02, flushCap: true });
    };
    if (s.h === MID) {
      zFace(x0 + t + 0.06, []);
      zFace(x1 - t - 0.06, [[-108.6, -105.0]]); // lower stair arrives from the east
      xFace(z0 + t + 0.06, []);
      xFace(z1 - t - 0.06, [[-68.9, -64.9]]); // middle stair climbs north
    } else {
      zFace(x0 + t + 0.06, []);
      zFace(x1 - t - 0.06, []);
      xFace(z0 + t + 0.06, [[-68.9, -64.9]]); // middle stair arrives from the south
      xFace(z1 - t - 0.06, [[-68.3, -63.7]]); // way down leaves to the north
    }
  }
  return out;
}

function Walls() {
  const list = useMemo(() => wallStones([...WALLS.map((b) => ({ b, h: b.z < -90 ? 1.35 : WALL })), ...slabSideStones()]), []);
  return <Instanced geo={WALL_STONE} list={list} color="#ffffff" cast />;
}

function Bush({ x, z }: { x: number; z: number }) {
  // Run 158 BRIEF19_BUSHES: a leafy shrub, not a ball.
  return <LushTree kind="bush" variant={Math.abs(Math.round(x * 3 + z))} position={[x, sampleH(x, z) - 0.05, z]} scale={0.7} />;
}

/**
 * Run 123: the field arch was two plain dark posts and a bar. Now dressed stone: a plinth, four coursed blocks and a
 * capital per post (alternating tones, slightly offset), a three-block lintel with a raised keystone, and moss on
 * the top and at the feet. Same 5.1 x 2.9 m outline and position. Two instanced draws (stone, moss).
 */
const ARCH_BOX = new THREE.BoxGeometry(1, 1, 1);
function ArchStones() {
  const { stones, moss } = useMemo(() => {
    const stones: Inst[] = [];
    const moss: Inst[] = [];
    const tone = ["#9a9284", "#8a8476", "#a39b8c", "#918a7c"];
    const put = (list: Inst[], x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, ry = 0) =>
      list.push({ x, y, z, sx, sy, sz, ry, c });
    for (const s of [-1, 1]) {
      const x = s * 2.2;
      put(stones, x, 0.14, 0, 1.0, 0.28, 1.0, "#7f786c"); // plinth
      let y = 0.28;
      const courses = [0.5, 0.46, 0.52, 0.44];
      courses.forEach((h, i) => {
        const w = i % 2 ? 0.74 : 0.8;
        put(stones, x + (i % 2 ? 0.03 : -0.03) * s, y + h / 2, (i % 2 ? 0.02 : -0.02), w, h - 0.04, w, tone[(i + (s > 0 ? 1 : 0)) % 4]!, (i % 2 ? 0.05 : -0.04) * s);
        y += h;
      });
      put(stones, x, y + 0.11, 0, 0.98, 0.22, 0.92, "#a8a090"); // capital
      put(moss, x + 0.25 * s, 0.32, 0.42, 0.55, 0.16, 0.3, "#4f7a34"); // moss at the foot
    }
    // lintel: two springers, a centre block and a keystone that stands proud
    const ly = 2.45;
    put(stones, -1.55, ly + 0.08, 0, 2.0, 0.52, 0.78, "#958e80");
    put(stones, 1.55, ly + 0.08, 0, 2.0, 0.52, 0.78, "#8c8578");
    put(stones, 0, ly + 0.12, 0, 1.0, 0.6, 0.84, "#a39b8c");
    put(stones, 0, ly + 0.2, 0, 0.62, 0.86, 0.94, "#b0a796");
    put(stones, 0, ly + 0.66, 0, 4.9, 0.16, 0.66, "#837c70"); // cap course
    // moss draped over the top
    put(moss, -1.4, ly + 0.78, 0.05, 1.5, 0.12, 0.72, "#5a8a3c");
    put(moss, 1.1, ly + 0.78, -0.02, 1.1, 0.12, 0.7, "#4f7a34");
    put(moss, -2.15, ly + 0.5, 0.36, 0.5, 0.42, 0.12, "#4a7432");
    return { stones, moss };
  }, []);
  return (
    <group>
      <Instanced geo={ARCH_BOX} list={stones} color="#ffffff" cast />
      <Instanced geo={ARCH_BOX} list={moss} color="#ffffff" />
    </group>
  );
}

/**
 * Run 536 TERRACE_STAIRS: the four old Hearth terrace flights each get their own build (fieldstone, mossy flags,
 * timber, slate). Foot = low end, top = high end. Drawn on the same smooth ramp as before.
 */
const HEARTH_FLIGHTS: StairFlightSpec[] = [
  // Lower run: climbs west from the lawn onto the middle terrace.
  { style: HEARTH_STAIR_STYLE[0]!, ox: 0, oz: (-108.4 + -105.2) / 2, dx: -1, dz: 0, u0: 46, u1: 56, half: 1.6, n: 14, seed: 41, lift: terraceLift, solid: true },
  // Middle run: climbs north onto the top terrace.
  { style: HEARTH_STAIR_STYLE[1]!, ox: (-68.6 + -65.2) / 2, oz: 0, dx: 0, dz: 1, u0: -102, u1: -93, half: 1.7, n: 12, seed: 42, lift: terraceLift, solid: true },
  // Way down: the top terrace back to the lawn (north end low).
  { style: HEARTH_STAIR_STYLE[2]!, ox: (-68 + -64) / 2, oz: 0, dx: 0, dz: 1, u0: -74.5, u1: -81.5, half: 2.0, n: 14, seed: 43, lift: terraceLift, solid: true },
  // Wall stair up onto the west wall walk.
  { style: HEARTH_STAIR_STYLE[3]!, ox: (-91.3 + -88.7) / 2, oz: 0, dx: 0, dz: 1, u0: -78, u1: -72.2, half: 1.3, n: 12, seed: 44, lift: terraceLift, solid: true },
];

export function Terraces() {
  // Run 122: the field arch frames the barrow cave's mouth (barrow.tsx, 7.9 m west); it stood side-on, a gate to nowhere.
  const gate = sampleH(-106, -56);
  return (
    <group>
      <TerraceStairs flights={HEARTH_FLIGHTS} />
      <Slab x={-66} z={-110} hx={12} hz={8.2} h={MID} />
      <Slab x={-66} z={-86.5} hx={10} hz={6.2} h={TOP} />
      <Cottage x={-68.2} z={-111.2} h={MID} />
      <Cottage x={-59.4} z={-111.2} h={MID} yaw={0.04} flip />
      <Cottage x={-66} z={-86.2} h={TOP} yaw={Math.PI} />
      <Walls />
      <mesh position={[-90, sampleH(-90, -68) + WALL + 0.12, -68]} receiveShadow>
        <boxGeometry args={[1.5, 0.24, 11]} />
        {lamb("#6a6560")}
      </mesh>
      <mesh position={[-90, sampleH(-90, -46) + WALL + 0.12, -46]} receiveShadow>
        <boxGeometry args={[1.5, 0.24, 11]} />
        {lamb("#6a6560")}
      </mesh>
      <Bush x={-44.5} z={-107} />
      <Bush x={-44.2} z={-104.2} />
      <Bush x={-86} z={-74} />
      <Bush x={-84} z={-40} />
      <Bush x={-42} z={-40} />
      <Bush x={-74} z={-74} />
      <group position={[-106, gate, -56]} rotation={[0, Math.PI / 2, 0]}>
        <ArchStones />
        <mesh geometry={rockGeo(0.45)} position={[0.8, 0.35, 1.6]} castShadow>
          {lamb("#9c7b54")}
        </mesh>
      </group>
    </group>
  );
}

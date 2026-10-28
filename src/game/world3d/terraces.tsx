import { useMemo } from "react";
import { rockGeo } from "./rockMat";
import * as THREE from "three";
import { Instanced, type Inst } from "./hushWood";
import { sampleH } from "./lush/grid";
import { live } from "./live";
import { lamb } from "./mats";
import { LushTree } from "./lush/trees";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * West of Oakstead: a flat lawn, two stair runs, two terraces, then a walled field.
 * Collision height is a smooth ramp. The steps are only the visible treads.
 */

const MID = 2.2;
const TOP = 4.0;
const WALL = 2.7;

type Box = { x: number; z: number; hx: number; hz: number };

export const COTTAGES: Box[] = [
  { x: -68.2, z: -111.2, hx: 1.75, hz: 1.45 },
  { x: -59.4, z: -111.2, hx: 1.75, hz: 1.45 },
  { x: -66, z: -86.2, hx: 1.85, hz: 1.5 },
];

const WALLS: Box[] = [
  { x: -90, z: -68, hx: 0.55, hz: 8 },
  { x: -90, z: -46, hx: 0.55, hz: 8 },
  { x: -78, z: -36, hx: 10, hz: 0.55 },
  { x: -48, z: -36, hx: 8, hz: 0.55 },
  { x: -80, z: -78, hx: 8, hz: 0.55 },
  { x: -52, z: -78, hx: 6, hz: 0.55 },
  { x: -78, z: -101.6, hx: 6, hz: 0.38 },
  { x: -60, z: -101.6, hx: 4, hz: 0.38 },
  { x: -70, z: -118.4, hx: 8, hz: 0.38 },
];

function clamp01(u: number) {
  return Math.min(1, Math.max(0, u));
}

function ramp(x: number, z: number, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, along: "x" | "z") {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  if (x < minX || x > maxX || z < minZ || z > maxZ) return 0;
  const u = along === "x" ? (x - x0) / (x1 - x0 || 1) : (z - z0) / (z1 - z0 || 1);
  return y0 + (y1 - y0) * clamp01(u);
}

function pad(x: number, z: number, cx: number, cz: number, hx: number, hz: number, h: number) {
  if (Math.abs(x - cx) > hx || Math.abs(z - cz) > hz) return 0;
  return h;
}

/** Extra metres above the lawn. Zero everywhere else. */
export function terraceLift(x: number, z: number) {
  if (x < -120 || x > -30 || z < -130 || z > -20) return 0;
  let y = 0;
  y = Math.max(y, ramp(x, z, -46, -56, -108.4, -105.2, 0, MID, "x"));
  y = Math.max(y, pad(x, z, -66, -110, 12, 8.2, MID));
  y = Math.max(y, ramp(x, z, -68.6, -65.2, -102, -93, MID, TOP, "z"));
  y = Math.max(y, pad(x, z, -66, -86.5, 10, 6.2, TOP));
  y = Math.max(y, ramp(x, z, -68, -64, -81.5, -74.5, TOP, 0, "z"));
  y = Math.max(y, ramp(x, z, -91.3, -88.7, -78, -72.2, 0, WALL, "z"));
  y = Math.max(y, pad(x, z, -90, -68, 0.7, 5.5, WALL));
  y = Math.max(y, pad(x, z, -90, -46, 0.7, 5.5, WALL));
  return y;
}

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

function Steps({
  x0,
  z0,
  x1,
  z1,
  y0,
  y1,
  n,
  along,
}: {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y0: number;
  y1: number;
  n: number;
  along: "x" | "z";
}) {
  const base = sampleH((x0 + x1) / 2, (z0 + z1) / 2);
  const boxes = [];
  for (let i = 0; i < n; i++) {
    const a = i / n;
    const b = (i + 1) / n;
    const y = y0 + (y1 - y0) * b;
    const rise = (y1 - y0) / n;
    const x = along === "x" ? x0 + (x1 - x0) * ((a + b) / 2) : (x0 + x1) / 2;
    const z = along === "z" ? z0 + (z1 - z0) * ((a + b) / 2) : (z0 + z1) / 2;
    const w = along === "x" ? Math.abs(x1 - x0) / n : Math.abs(x1 - x0);
    const d = along === "z" ? Math.abs(z1 - z0) / n : Math.abs(z1 - z0);
    boxes.push(
      <mesh key={i} position={[x, base + y - rise * 0.5, z]} receiveShadow castShadow>
        <boxGeometry args={[Math.max(0.2, w), rise, Math.max(0.2, d)]} />
        {lamb(i % 2 ? "#8d877c" : "#9a9488")}
      </mesh>,
    );
  }
  return <>{boxes}</>;
}

function Slab({ x, z, hx, hz, h }: { x: number; z: number; hx: number; hz: number; h: number }) {
  const y = sampleH(x, z);
  return (
    <mesh position={[x, y + h * 0.5, z]} receiveShadow>
      <boxGeometry args={[hx * 2, h, hz * 2]} />
      {lamb("#b7a488")}
    </mesh>
  );
}

function Cottage({ x, z, h, yaw = 0 }: { x: number; z: number; h: number; yaw?: number }) {
  const y = sampleH(x, z) + h;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[3.3, 2.3, 2.7]} />
        {lamb("#efe6d2")}
      </mesh>
      <mesh position={[0, 2.45, 0]} castShadow>
        <boxGeometry args={[3.7, 0.55, 3.15]} />
        {lamb("#8d3b32")}
      </mesh>
      <mesh position={[0, 2.85, 0]} castShadow>
        <boxGeometry args={[2.4, 0.35, 1.8]} />
        {lamb("#6e2e28")}
      </mesh>
      <mesh position={[0, 1.0, 1.36]}>
        <boxGeometry args={[0.72, 1.35, 0.08]} />
        {lamb("#5c3a22")}
      </mesh>
      {[-0.95, 0.95].map((s) => (
        <mesh key={s} position={[s, 1.4, 1.37]}>
          <boxGeometry args={[0.48, 0.4, 0.06]} />
          {lamb("#b7d7e4")}
        </mesh>
      ))}
    </group>
  );
}

// Run 158 BRIEF19_TERRAIN: the terrace retaining walls were plain grey boxes. Now dry-stone walls: courses of
// rounded, irregular blocks in varied stone tones (alternate courses offset like real masonry), a row of flat cap
// stones, and a darker footing course half sunk in the turf. One instanced draw for every wall.
const WALL_STONE = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
const WALL_TONES = ["#8f877a", "#7e776b", "#9a9284", "#857e72", "#a19888", "#78726a"];
function wallStones(walls: { b: Box; h: number }[]) {
  const out: Inst[] = [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const { b, h } of walls) {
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
      out.push({ x, y: sampleH(x, z) + h + 0.07, z, sx: alongX ? w - 0.03 : thick + 0.22, sy: 0.16, sz: alongX ? thick + 0.22 : w - 0.03, ry: (rnd() - 0.5) * 0.04, c: "#a8a08f" });
      u += w;
    }
  }
  return out;
}

function Walls() {
  const list = useMemo(() => wallStones(WALLS.map((b) => ({ b, h: b.z < -90 ? 1.35 : WALL }))), []);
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

export function Terraces() {
  // Run 122: the field arch frames the barrow cave's mouth (barrow.tsx, 7.9 m west); it stood side-on, a gate to nowhere.
  const gate = sampleH(-106, -56);
  return (
    <group>
      <Steps x0={-46} z0={-108.4} x1={-56} z1={-105.2} y0={0.16} y1={MID} n={14} along="x" />
      <Slab x={-66} z={-110} hx={12} hz={8.2} h={MID} />
      <Steps x0={-68.6} z0={-102} x1={-65.2} z1={-93} y0={MID} y1={TOP} n={12} along="z" />
      <Slab x={-66} z={-86.5} hx={10} hz={6.2} h={TOP} />
      <Steps x0={-68} z0={-81.5} x1={-64} z1={-74.5} y0={TOP} y1={0.16} n={14} along="z" />
      <Cottage x={-68.2} z={-111.2} h={MID} />
      <Cottage x={-59.4} z={-111.2} h={MID} yaw={0.04} />
      <Cottage x={-66} z={-86.2} h={TOP} yaw={Math.PI} />
      <Walls />
      <Steps x0={-91.3} z0={-78} x1={-88.7} z1={-72.2} y0={0.12} y1={WALL} n={12} along="z" />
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
          {lamb("#7a7368")}
        </mesh>
      </group>
    </group>
  );
}

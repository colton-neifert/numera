import { payOnce } from "./discovery";
import { rockGeo } from "./rockMat";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { useGame } from "../store";
import { sfx, setMusicDuck } from "../audio";
import { CAVE_AT, onSurface } from "./realms";
import { Instanced, type Inst } from "./hushWood";
import { ISLAND_ON } from "./island/islandShape";
import { caveMouths, inIsleMouthZone, mouthWorld, MOUTH_HOME, type CaveMouth } from "./oldrootShape";

/**
 * Run 123: the mouth was two brown boxes under a slab. Now a crag of big rough boulders with a dark throat:
 * thin dark throat walls and roof (0.7 m, inner faces where the boxes' were), boulders flank and roof the opening
 * and moss sits on the top stones. Same footprint as collideMouth (|dx| < 5.2, dz -12.5..0.6); the walk-in slot
 * (|dx| < 1.6, under 5 m) stays clear. 4 draws (throat, back, rocks, moss).
 */
const ROCK_GEO = rockGeo(1, 2); // Run 158 BRIEF19_ROCKS
function useCrag(mouth: CaveMouth) {
  return useMemo(() => {
    const y0 = heightAt(mouth.x, mouth.z);
    const gl = (x: number, z: number) => {
      const w = mouthWorld(mouth, x, z);
      return heightAt(w.x, w.z) - y0;
    };
    const rocks: Inst[] = [];
    const moss: Inst[] = [];
    const cols = ["#74593e", "#816445", "#675138", "#8e6f4c", "#5e4b33"];
    let k = 0;
    const rock = (x: number, y: number | null, z: number, r: number, sy = 0.85, sx = 1) => {
      const yy = y ?? gl(x, z) + r * sy * 0.45;
      const w = mouthWorld(mouth, x, z);
      rocks.push({ x: w.x, y: y0 + yy, z: w.z, sx: r * sx, sy: r * sy, sz: r, ry: (k * 1.37) % 6.28, c: cols[k++ % cols.length] });
    };
    // front ring round the opening (the hole is |x| < 1.6, up to ~5 m)
    for (const s of [-1, 1]) {
      rock(s * 2.75, null, 0.2, 1.3, 1.0, 0.85);
      rock(s * 2.6, 3.0, 0.25, 1.2, 1.1, 0.8);
      rock(s * 2.3, 5.0, 0.3, 1.15, 0.9, 0.9);
      rock(s * 4.3, null, -0.4, 1.5, 0.9);
    }
    rock(0, 6.25, 0.25, 1.55, 0.75, 1.3); // capstone over the mouth
    // flanks and roof: the bulk of the crag, inside the collider footprint
    for (const s of [-1, 1])
      for (const z of [-2.4, -6.2, -10.0]) {
        rock(s * 3.75, null, z, 2.1, 1.25);
        rock(s * 3.2, 4.7, z - 0.7, 1.85, 0.85);
      }
    for (const z of [-2.0, -5.6, -9.2]) rock(0, 6.7, z, 2.3, 0.72, 1.3);
    rock(0, 2.0, -12.0, 2.2, 1.2, 1.4); // back of the crag
    // rubble at the foot
    for (const [x, z, r] of [[-5.4, 1.2, 0.55], [5.0, 1.4, 0.5], [-3.6, 2.0, 0.4], [3.4, 1.9, 0.35], [-5.8, -5, 0.7], [5.6, -8, 0.65]] as const) rock(x, null, z, r, 0.7);
    // moss on the top stones
    for (const [x, z, r] of [[0, 0.2, 1.1], [-1.4, -3, 1.4], [1.6, -6.6, 1.5], [-0.8, -9.6, 1.3], [-3.3, -4.4, 1.0], [3.4, -9, 1.0]] as const) {
      const w = mouthWorld(mouth, x, z);
      moss.push({ x: w.x, y: y0 + (z > -1 ? 7.25 : Math.abs(x) > 2.5 ? 6.55 : 8.25), z: w.z, sx: r, sy: 0.22, sz: r * 0.9, ry: x, c: x > 0 ? "#4f7a34" : "#5a8a3c" });
    }
    return { y0, rocks, moss };
  }, [mouth.x, mouth.z, mouth.yaw]);
}

function Mouth({ mouth }: { mouth: CaveMouth }) {
  const { y0, rocks, moss } = useCrag(mouth);
  return (
    <group>
      <group position={[mouth.x, y0, mouth.z]} rotation={[0, mouth.yaw, 0]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 1.95, 2.4, -5.4]} receiveShadow>
            <boxGeometry args={[0.7, 6.4, 11.2]} />
            {lamb("#2e2822", { kind: "stone" })}
          </mesh>
        ))}
        <mesh position={[0, 5.6, -5.4]}>
          <boxGeometry args={[4.6, 1.2, 11.2]} />
          {lamb("#26201b", { kind: "stone" })}
        </mesh>
        <mesh position={[0, 2.7, -10.6]}>
          <boxGeometry args={[3.4, 5.6, 1.2]} />
          {lamb("#141210")}
        </mesh>
      </group>
      {/* Run 482 FADES: on the island the old Field mouth is sealed with fallen rock */}
      {ISLAND_ON && mouth === MOUTH_HOME ? (
        <group position={[mouth.x, y0, mouth.z]} rotation={[0, mouth.yaw, 0]}>
          {([[-0.9, 0.9, -1.2, 1.3], [0.9, 0.8, -1.6, 1.2], [0.0, 2.1, -1.5, 1.0], [-0.3, 0.6, -3.0, 1.4], [0.8, 1.9, -3.2, 0.9]] as const).map(([bx, by, bz, bs], i) => (
            <mesh key={i} geometry={rockGeo(1, i % 5)} position={[bx, by, bz]} rotation={[i * 0.7, i * 1.3, i * 0.4]} scale={[bs * 1.1, bs, bs]} castShadow receiveShadow>
              {lamb(i % 2 ? "#6f675c" : "#7d7468", { kind: "stone" })}
            </mesh>
          ))}
        </group>
      ) : null}
      <Instanced geo={ROCK_GEO} list={rocks} color="#ffffff" cast />
      <Instanced geo={ROCK_GEO} list={moss} color="#ffffff" />
    </group>
  );
}

/** Run 486 OLDROOT_COZY: hanging roots, each with a thick base sunk into the ceiling, tapering down; some twist or curl. One merged geometry. */
let rootsGeo: THREE.BufferGeometry | null = null;
function caveRootsGeo() {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const bark = new THREE.Color("#6a4c33"), tip = new THREE.Color("#4a3524");
  const sides = 6;
  const addRoot = (x: number, z: number, len: number, r0: number, curl: number, twist: number, phase: number) => {
    const steps = 7;
    const base = pos.length / 3;
    const top = 6.05;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const bend = curl * t * t;
      const cx = x + Math.sin(phase + t * twist) * bend;
      const cz = z + Math.cos(phase + t * twist) * bend * 0.7;
      const cy = top - (len + 0.5) * t + (curl > 0.6 ? 0.35 * Math.pow(Math.max(0, t - 0.75) / 0.25, 2) : 0);
      const rr = t < 0.15 ? r0 * (3.6 - t * 10) : r0 * (2.1 - 1.75 * t);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        pos.push(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr);
        const c = bark.clone().lerp(tip, t);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let k = 0; k < steps; k++) for (let j = 0; j < sides; j++) {
      const a0 = base + k * sides + j, a1 = base + k * sides + ((j + 1) % sides);
      const b0 = a0 + sides, b1 = a1 + sides;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
  };
  for (let i = 0; i < 11; i++) {
    const t = i * 2.4;
    const x = Math.sin(t) * 4.2, z = 2 + Math.cos(t) * 8.5;
    const curl = i % 3 === 1 ? 0.9 : i % 3 === 2 ? 0.45 : 0.12;
    addRoot(x, z, 1.3 + (i % 3) * 0.6, 0.17 + (i % 2) * 0.05, curl, i % 2 ? 2.2 : -1.6, i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Run 484 OLDROOT_CAVE: a rounded rocky cave shell (was a dark box room), local to CAVE_AT. */
function caveShellGeo() {
  const seg = 28, rings = 9;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const rock = new THREE.Color("#7d6c59"), deep = new THREE.Color("#3c332b"), floor = new THREE.Color("#5a4d40"), ceil = new THREE.Color("#8a7762");
  const wob = (t: number, k: number) => 1 + 0.07 * Math.sin(t * 3 + k) + 0.05 * Math.cos(t * 5 - k * 0.7) + 0.03 * Math.sin(t * 8 + k * 2);
  const prof: [number, number][] = [[0, -0.05], [0.55, -0.02], [0.9, 0.3], [1.0, 1.8], [0.98, 3.4], [0.86, 4.6], [0.62, 5.3], [0.32, 5.6], [0, 5.7]];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= seg; j++) {
      const t = (j / seg) * Math.PI * 2;
      const [q, y] = prof[i]!;
      const w = i === 0 || i === rings - 1 ? 1 : wob(t, i);
      const rx = 7.6 * q * w, rz = 12.6 * q * w;
      const yy = y + (i > 1 && i < rings - 1 ? 0.25 * Math.sin(t * 4 + i) : 0);
      pos.push(Math.sin(t) * rx, yy, 2 + Math.cos(t) * rz);
      // Run 486 OLDROOT_COZY: the ceiling is lighter rock, not the darkest band
      const c = i <= 1 ? floor : i >= 6 ? ceil.clone().lerp(rock, (rings - 1 - i) * 0.3) : rock.clone().lerp(deep, Math.max(0, 0.5 - y * 0.12));
      // Run 487 STAR_COLOR: the pole rings are coincident vertices with different shades, which painted radial spokes
      // (the starburst) across the dome top and floor centre. One shade per pole.
      const n = i === 0 || i === rings - 1 ? 1 : 0.92 + 0.08 * Math.sin(t * 7 + i * 1.3);
      col.push(c.r * n, c.g * n, c.b * n);
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) {
    const a0 = i * (seg + 1) + j, b0 = a0 + seg + 1;
    idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Run 487: the floor centre and the dome top are rings of coincident vertices; give each ring one averaged normal so
  // the ceiling has no starburst where the segments meet.
  const nr = g.getAttribute("normal") as THREE.BufferAttribute;
  for (const ring of [0, rings - 1]) {
    let ax = 0, ay = 0, az = 0;
    for (let j = 0; j <= seg; j++) {
      const k = ring * (seg + 1) + j;
      ax += nr.getX(k); ay += nr.getY(k); az += nr.getZ(k);
    }
    const l = Math.hypot(ax, ay, az) || 1;
    for (let j = 0; j <= seg; j++) nr.setXYZ(ring * (seg + 1) + j, ax / l, ay / l, az / l);
  }
  return g;
}
let shellGeo: THREE.BufferGeometry | null = null;

function Cave() {
  const y = heightAt(CAVE_AT.x, CAVE_AT.z);
  const drip = useRef(0);
  const shell = useMemo(() => (shellGeo ??= caveShellGeo()), []);
  const rocks = useMemo<Inst[]>(() => {
    const out: Inst[] = [];
    for (let i = 0; i < 22; i++) {
      const t = (i / 22) * Math.PI * 2 + 0.2;
      if (Math.cos(t) < -0.9) continue;
      const s = 0.8 + ((i * 7) % 5) * 0.18;
      out.push({ x: Math.sin(t) * 7.0, y: 0.3 + (i % 3) * 0.25, z: 2 + Math.cos(t) * 11.8, sx: s * 1.4, sy: s * (1.1 + (i % 2) * 0.5), sz: s * 1.2, ry: t + i * 0.4, rx: i * 0.3 });
    }
    out.push({ x: -3.0, y: 0.25, z: -2.0, sx: 0.9, sy: 0.55, sz: 0.7, ry: 0.6 });
    out.push({ x: -2.2, y: 0.15, z: -1.4, sx: 0.4, sy: 0.3, sz: 0.35, ry: 1.9 });
    out.push({ x: 3.4, y: 0.3, z: -3.6, sx: 0.8, sy: 0.6, sz: 0.7, ry: 2.4 });
    return out;
  }, []);
  const roots = useMemo(() => (rootsGeo ??= caveRootsGeo()), []);
  useFrame((_, dt) => {
    const here = live.realm === "oldroot";
    setMusicDuck(here);
    if (!here) return;
    drip.current -= dt;
    if (drip.current <= 0) {
      drip.current = 2.6 + Math.random() * 2.2;
      sfx.drip();
    }
    if (!useGame.getState().quests?.oldrootGem && Math.hypot(live.x - (CAVE_AT.x + 5.4), live.z - (CAVE_AT.z + 0.4)) < 1.3) {
      useGame.getState().setQuest("oldrootGem", 1);
      payOnce("oldroot#1", 12);
      live.banner = "A cave crystal. It belongs to this place.";
      sfx.secretFound();
    }
  });
  return (
    <group position={[CAVE_AT.x, y, CAVE_AT.z]}>
      <mesh geometry={shell} receiveShadow>
        <meshLambertMaterial vertexColors side={THREE.BackSide} />
      </mesh>
      <Instanced geo={ROCK_GEO} list={rocks} color="#6e6153" cast receive />
      <mesh geometry={roots} castShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      {/* a faint crack of daylight in the ceiling */}
      <mesh position={[-1.2, 5.62, 3.2]} rotation={[Math.PI / 2, 0, 0.5]}>
        <circleGeometry args={[0.42, 12]} />
        <meshBasicMaterial color="#e9d3a4" />
      </mesh>
      {[[4.2, -3.0, 0.3], [4.9, -3.4, 1.2], [3.6, -3.8, 2.2]].map(([rx, rz, ry], i) => (
        <mesh key={i} position={[rx!, 0.12, rz!]} rotation={[Math.PI / 2, 0, ry!]}>
          <cylinderGeometry args={[0.07, 0.13, 2.2, 6]} />
          {lamb("#4e3826")}
        </mesh>
      ))}
      <mesh position={[5.4, 0.7, 0.4]}>
        <octahedronGeometry args={[0.45, 0]} />
        {lamb("#7ec8e8", { emissive: "#9ad8f0", emit: 0.45 })}
      </mesh>
      <group position={[4.2, 0, -3]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <capsuleGeometry args={[0.24, 0.6, 3, 8]} />
          {lamb("#6a5340")}
        </mesh>
        <mesh position={[0, 1.38, 0]} castShadow>
          <sphereGeometry args={[0.2, 10, 8]} />
          {lamb("#e0b090")}
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <sphereGeometry args={[0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          {lamb("#b5542e")}
        </mesh>
      </group>
      <hemisphereLight args={["#e2d4b8", "#8a7458", 1.5]} />
      <pointLight position={[0, 3.6, -1]} intensity={2.6} distance={30} color="#ffd0a0" />
      <pointLight position={[5.4, 1.6, 0.4]} intensity={0.5} distance={7} color="#9ad8f0" />
    </group>
  );
}

export function stepOldroot(talk: boolean) {
  if (live.realm !== "oldroot" || !talk) return false;
  if (Math.hypot(live.x - (CAVE_AT.x + 4.2), live.z - (CAVE_AT.z - 3)) < 2.1) {
    live.banner = "The miner stays with the cave. Oakstead is another world from here.";
    return true;
  }
  if (Math.hypot(live.x - (CAVE_AT.x - 3), live.z - (CAVE_AT.z - 2)) < 1.6) {
    live.banner = "Oldroot Cave. The town is not above you.";
    return true;
  }
  return false;
}

/** Island Plan Phase 3 (Run 289, flag): name the cave when you walk up to the island mouth. */
export function watchIsleOldroot() {
  if (!ISLAND_ON || !onSurface() || live.realmWarp || live.roomWarp || live.house) return;
  if (!inIsleMouthZone(live.x, live.z)) return;
  if (live.banner && live.banner !== "Oldroot Cave") return;
  if (live.banner !== "Oldroot Cave") {
    live.banner = "Oldroot Cave";
    live.bannerMs = 1400;
  }
}

export function Oldroot() {
  const mouth = useRef<THREE.Group>(null);
  const cave = useRef<THREE.Group>(null);
  const mouths = caveMouths();
  useFrame(() => {
    const surface = onSurface();
    if (mouth.current) mouth.current.visible = surface;
    if (cave.current) cave.current.visible = !surface && live.realm === "oldroot";
  });
  return (
    <group>
      <group ref={mouth}>
        {mouths.map((m, i) => (
          <Mouth key={i} mouth={m} />
        ))}
      </group>
      <group ref={cave}>
        <Cave />
      </group>
    </group>
  );
}

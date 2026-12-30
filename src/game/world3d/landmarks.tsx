import { useMemo, useRef } from "react";
import { rockGeo } from "./rockMat";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { live } from "./live";
import { lamb } from "./mats";
import { heightAt, fieldHeight, STREAM_BRIDGE, EAST_FORD, standingInWater } from "./field";
import { isChestOpen, markChestOpen } from "./puzzles";
import { sfx } from "../audio";
import { secretFound } from "./discovery";
import { smashHit } from "./smash";
import { consumeTalkOrSpare } from "../input";
import { FootBridge } from "./footBridge";
import { LushTree } from "./lush/trees";

/**
 * Brief 9/Run 33: Sun Meadow landmarks you can steer by from far off, and one clued secret.
 * - LONE_TREE: a single broad tree on the bare mound north-east of the spawn.
 * - RUIN_TOWER: a broken stone watchtower on the hill west of the keep road.
 * - STREAM_BRIDGE (field.ts): a timber footbridge over the east stream (footBridge.tsx, Run 290); walkable (heightAt).
 * - Secret: the rock outcrop under the lone tree has a pale, cracked face (the clue). A bomb opens it;
 *   inside is the meadow chest "crackchest" (puzzles.ts, saved once like every chest).
 */
export const LONE_TREE = { x: 60, z: -31 };
export const RUIN_TOWER = { x: 42, z: 10 };
export const OUTCROP = { x: 54, z: -17.6 };
export const CRACK_FLAG = "meadow:crack-wall";
/** Run 51: a weathered knight statue on the castle approach, facing the keep (environmental story landmark). */
export const KNIGHT_STATUE = { x: 52, z: 48 };

type Box = { x: number; z: number; hx: number; hz: number };
const O = OUTCROP;
// Outcrop: two cheeks and a back, leaving a 2.4 m alcove that opens south (-z) onto the cracked face.
const ROCK_BOXES: Box[] = [
  { x: O.x - 2.6, z: O.z, hx: 1.4, hz: 2.2 },
  { x: O.x + 2.6, z: O.z, hx: 1.4, hz: 2.2 },
  { x: O.x, z: O.z + 1.7, hx: 1.25, hz: 0.5 },
];
const WALL: Box = { x: O.x, z: O.z - 1.95, hx: 1.25, hz: 0.3 };

/** Run 151: the rocks that dress the outcrop (x, z, half-widths sx/sz, height h). They cover ROCK_BOXES and the old roof. */
const OUTCROP_LUMPS: { x: number; z: number; sx: number; sz: number; h: number; y0?: number }[] = [
  { x: O.x - 2.65, z: O.z - 1.1, sx: 1.45, sz: 1.35, h: 4.0 },
  { x: O.x - 2.8, z: O.z + 1.2, sx: 1.5, sz: 1.4, h: 3.3 },
  { x: O.x - 3.7, z: O.z - 0.2, sx: 0.9, sz: 1.1, h: 2.2 },
  { x: O.x + 2.65, z: O.z - 1.0, sx: 1.45, sz: 1.35, h: 4.2 },
  { x: O.x + 2.8, z: O.z + 1.3, sx: 1.45, sz: 1.35, h: 3.5 },
  { x: O.x + 3.8, z: O.z + 0.1, sx: 0.85, sz: 1.0, h: 2.0 },
  { x: O.x, z: O.z + 2.05, sx: 1.6, sz: 0.85, h: 4.4 },
  // Roof slab over the alcove (bottom 3.45 m up, the old roof box's underside), so the alcove stays open.
  { x: O.x, z: O.z - 0.1, sx: 1.75, sz: 2.25, h: 1.25, y0: 3.45 },
];

export const crackOpen = () => isChestOpen(CRACK_FLAG);

/** Called from explodeAt: a bomb within reach of the cracked face blows it open (saved). */
export function blastCrackWall(x: number, z: number) {
  if (crackOpen()) return;
  if (Math.hypot(x - WALL.x, z - WALL.z) > 2.8) return;
  markChestOpen(CRACK_FLAG);
  sfx.grind();
  sfx.secret();
  secretFound(CRACK_FLAG);
  live.listen = "The cracked stone falls in. Something glints inside.";
}

function pushBox(b: Box, x: number, z: number, pad: number) {
  const dx = x - b.x;
  const dz = z - b.z;
  const ox = b.hx + pad - Math.abs(dx);
  const oz = b.hz + pad - Math.abs(dz);
  if (ox <= 0 || oz <= 0) return null;
  if (ox < oz) return { x: b.x + Math.sign(dx || 1) * (b.hx + pad), z };
  return { x, z: b.z + Math.sign(dz || 1) * (b.hz + pad) };
}

export function collideLandmarks(nx: number, nz: number): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  if (Math.hypot(x - O.x, z - O.z) < 8) {
    for (const b of crackOpen() ? ROCK_BOXES : [...ROCK_BOXES, WALL]) {
      const r = pushBox(b, x, z, 0.36);
      if (r) {
        x = r.x;
        z = r.z;
        hit = true;
      }
    }
  }
  for (const [cx, cz, r] of [
    [LONE_TREE.x, LONE_TREE.z, 1.1],
    [RUIN_TOWER.x, RUIN_TOWER.z, 2.9],
    [KNIGHT_STATUE.x, KNIGHT_STATUE.z, 1.35],
  ] as const) {
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d < r && d > 1e-6) {
      x = cx + (dx / d) * r;
      z = cz + (dz / d) * r;
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

/** Look pass 3: the lone hill tree is a big painterly oak (leaf-card canopy, flared trunk) instead of a cylinder
 *  under three faceted icosahedron crowns. Same spot and trunk width (~0.95 m at the foot). */
function LoneTree() {
  const y = useMemo(() => heightAt(LONE_TREE.x, LONE_TREE.z), []);
  return <LushTree kind="oak" variant={2} scale={2.3} position={[LONE_TREE.x, y - 0.25, LONE_TREE.z]} rotation={[0, 0.7, 0]} />;
}

function RuinTower() {
  const y = useMemo(() => heightAt(RUIN_TOWER.x, RUIN_TOWER.z), []);
  const stone = lamb("#9a9184");
  const dark = lamb("#6e675d");
  const moss = lamb("#5d7a3a");
  // Jagged broken top: merlons of uneven height, two missing.
  const merlons = [5.2, 0, 6.6, 4.4, 0, 7.4, 6, 3.6];
  return (
    <group position={[RUIN_TOWER.x, y - 0.4, RUIN_TOWER.z]}>
      <mesh position={[0, 4.2, 0]} castShadow>
        <cylinderGeometry args={[2.3, 2.7, 8.4, 9]} />
        {stone}
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[2.9, 3.1, 0.8, 9]} />
        {dark}
      </mesh>
      {merlons.map((h, i) =>
        h ? (
          <mesh key={i} position={[Math.cos((i / 8) * Math.PI * 2) * 2.1, 8.4 + h * 0.12, Math.sin((i / 8) * Math.PI * 2) * 2.1]} rotation={[0, -(i / 8) * Math.PI * 2, 0]} castShadow>
            <boxGeometry args={[0.9, h * 0.24 + 0.4, 0.7]} />
            {stone}
          </mesh>
        ) : null,
      )}
      {/* Dark doorway and a slit window. */}
      <mesh position={[0, 1.3, -2.62]}>
        <boxGeometry args={[1.1, 2.2, 0.2]} />
        <meshBasicMaterial color="#1a1612" />
      </mesh>
      <mesh position={[0, 5.6, -2.42]}>
        <boxGeometry args={[0.3, 1, 0.2]} />
        <meshBasicMaterial color="#1a1612" />
      </mesh>
      {/* Rubble and moss. */}
      {[[3.4, 0.2, 1.2, 0.7], [-3.1, 0.2, -1.8, 0.55], [2.6, 0.2, -3, 0.45], [-1.8, 0.2, 3.3, 0.6]].map(([x, yy, z, s], i) => (
        <mesh geometry={rockGeo(s!)} key={i} position={[x!, yy!, z!]} rotation={[0.3 * i, i, 0.2]}>
          {dark}
        </mesh>
      ))}
      <mesh position={[1.2, 7.6, 1.9]} rotation={[0.4, 0.6, 0]}>
        <boxGeometry args={[1.6, 0.4, 0.6]} />
        {moss}
      </mesh>
    </group>
  );
}

/**
 * Run 75: the east ford's markers. Flat stepping stones in two staggered rows across both channels (only where
 * there is water), a pale gravel bar under them, and a small cairn on each bank so it reads from a way off.
 */
function FordStones() {
  const F = EAST_FORD;
  const stone = lamb("#9c9486");
  const pale = lamb("#c2b8a2");
  const dark = lamb("#6f685d");
  const bits = useMemo(() => {
    const stones: { x: number; y: number; z: number; s: number; r: number }[] = [];
    const gravel: { x: number; y: number; z: number; s: number }[] = [];
    let k = 0;
    for (let x = F.x0; x <= F.x1; x += 0.95) {
      for (const dz of [-0.55, 0.55]) {
        const xx = x + (dz > 0 ? 0.47 : 0);
        const z = F.z + dz + Math.sin(k * 2.3) * 0.12;
        k++;
        if (!standingInWater(xx, z)) continue;
        stones.push({ x: xx, y: heightAt(xx, z) + 0.12, z, s: 0.36 + 0.08 * Math.sin(k * 1.7), r: k * 0.9 });
      }
      for (const dz of [-1.7, -1.2, 1.2, 1.7]) {
        const z = F.z + dz + Math.cos(x * 1.3 + dz) * 0.25;
        if (standingInWater(x, z)) gravel.push({ x: x + Math.sin(x * 3.1 + dz) * 0.3, y: heightAt(x, z) + 0.06, z, s: 0.14 + 0.05 * Math.cos(x * 2.1 + dz) });
      }
    }
    const cairns = [
      { x: F.x0 + 1.2, z: F.z + 2.9 },
      { x: F.x1 - 1.2, z: F.z - 2.9 },
    ].map((c) => ({ ...c, y: heightAt(c.x, c.z) }));
    return { stones, gravel, cairns };
  }, [F]);
  return (
    <group>
      {bits.stones.map((b, i) => (
        <mesh geometry={rockGeo(1)} key={`s${i}`} position={[b.x, b.y, b.z]} rotation={[0, b.r, 0]} scale={[b.s, 0.13, b.s * 0.85]} castShadow receiveShadow>
          {stone}
        </mesh>
      ))}
      {bits.gravel.map((b, i) => (
        <mesh geometry={rockGeo(1)} key={`g${i}`} position={[b.x, b.y, b.z]} scale={[b.s, b.s * 0.5, b.s]}>
          {pale}
        </mesh>
      ))}
      {bits.cairns.map((c, i) => (
        <group key={`c${i}`} position={[c.x, c.y, c.z]}>
          <mesh geometry={rockGeo(1)} position={[0, 0.2, 0]} scale={[0.55, 0.26, 0.5]} castShadow>
            {dark}
          </mesh>
          <mesh geometry={rockGeo(1)} position={[0.04, 0.58, 0]} rotation={[0, 0.7, 0]} scale={[0.4, 0.2, 0.36]} castShadow>
            {stone}
          </mesh>
          <mesh geometry={rockGeo(1)} position={[-0.02, 0.88, 0.02]} rotation={[0, 1.6, 0]} scale={[0.26, 0.15, 0.24]} castShadow>
            {pale}
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Deck height along the bridge: a gentle arch between the banks (mirrors field.ts streamBridgeDeck). */
function streamBridgeY(x: number) {
  const B = STREAM_BRIDGE;
  const t = Math.max(0, Math.min(1, (x - B.x0) / (B.x1 - B.x0)));
  const ends = fieldHeight(B.x0, B.z) + (fieldHeight(B.x1, B.z) - fieldHeight(B.x0, B.z)) * t;
  return ends + 0.25 + Math.sin(Math.PI * t) * B.arch;
}

function Outcrop() {
  const ref = useRef<THREE.Group>(null);
  const rock = lamb("#8f877a", { kind: "stone" });
  const rock2 = lamb("#7d766b", { kind: "stone" });
  const moss = lamb("#5f8a3a");
  const pale = lamb("#b5ab98");
  const y = useMemo(() => Math.min(...ROCK_BOXES.map((b) => heightAt(b.x, b.z)), heightAt(WALL.x, WALL.z)) - 0.4, []);
  useFrame(() => {
    if (ref.current) ref.current.visible = !crackOpen();
    // NUM-245: bombs are gone; 3 weapon hits or one spear-flurry strike opens the cracked face.
    if (!crackOpen() && Math.hypot(live.x - WALL.x, live.z - WALL.z) < 6 && smashHit("landmark-crack", WALL.x, WALL.z, 2.8).broke) {
      blastCrackWall(WALL.x, WALL.z);
    }
  });
  // Zigzag crack lines across the pale face (the visible clue).
  const cracks: [number, number, number, number][] = [
    [-0.8, 2.6, -0.3, 1.9], [-0.3, 1.9, -0.6, 1.1], [-0.6, 1.1, 0.1, 0.5], [0.4, 2.8, 0.7, 2.0], [0.7, 2.0, 0.2, 1.4], [0.2, 1.4, 0.6, 0.6],
  ];
  return (
    <group>
      {/* Run 151: the cheeks, back and roof were four plain 4.2 m boxes that read as a black slab from the shaded
          side right beside the meadow road. Now weathered faceted rocks (same footprint as ROCK_BOXES, which still do
          the collision) with moss on top, lower at the outer edges so the outcrop steps up to the alcove. */}
      {OUTCROP_LUMPS.map((l, i) => (
        <group key={i}>
          <mesh geometry={rockGeo(1)} position={[l.x, y + (l.y0 ?? 0) + l.h * 0.5, l.z]} rotation={[0.1 * (i % 3), i * 1.7, 0.08 * ((i % 2) * 2 - 1)]} scale={[l.sx, l.h * 0.5, l.sz]} castShadow receiveShadow>
            {i % 2 ? rock2 : rock}
          </mesh>
          <mesh position={[l.x, y + (l.y0 ?? 0) + l.h * 0.94, l.z]} rotation={[0, i * 1.7 + 0.4, 0]} scale={[l.sx * 0.72, 0.16, l.sz * 0.72]}>
            <dodecahedronGeometry args={[1, 0]} />
            {moss}
          </mesh>
        </group>
      ))}
      <group ref={ref} position={[WALL.x, y, WALL.z]}>
        <mesh position={[0, 1.7, 0]}>
          <boxGeometry args={[WALL.hx * 2, 3.4, WALL.hz * 2]} />
          {pale}
        </mesh>
        {cracks.map(([x0, y0, x1, y1], i) => (
          <mesh key={i} position={[(x0 + x1) / 2, (y0 + y1) / 2, -WALL.hz - 0.01]} rotation={[0, 0, Math.atan2(y1 - y0, x1 - x0)]}>
            <boxGeometry args={[Math.hypot(x1 - x0, y1 - y0) + 0.05, 0.13, 0.03]} />
            <meshBasicMaterial color="#2a241d" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * A knight on a mossy plinth, worn smooth, looking at the keep with his sword point-down. His shield arm broke
 * off long ago and lies in the grass; the plinth plaque can be read (F). Faceted stone, no textures.
 */
function KnightStatue() {
  const K = KNIGHT_STATUE;
  const y = useMemo(() => Math.min(heightAt(K.x - 1, K.z - 1), heightAt(K.x + 1, K.z + 1), heightAt(K.x, K.z)), [K.x, K.z]);
  const face = Math.atan2(0 - K.x, 96 - K.z);
  useFrame(() => {
    if (live.house) return;
    const d = Math.hypot(live.x - K.x, live.z - K.z);
    if (d < 2.6) {
      live.hint = "A worn plaque · F";
      if (consumeTalkOrSpare()) live.listen = "\"He held the bridge for a night and a day. The keep still stands.\" The rest is worn away.";
    }
  });
  const stone = lamb("#9a958a", { kind: "stone" });
  const dark = lamb("#7c776c", { kind: "stone" });
  const moss = lamb("#5f7a3a");
  const deep = lamb("#5e5a52", { kind: "stone" });
  const knight = lamb("#8050b5", { kind: "stone" });
  const knightLight = lamb("#a47acb", { kind: "stone" });
  const knightMid = lamb("#65399a", { kind: "stone" });
  const knightDark = lamb("#451977", { kind: "stone" });
  return (
    <group position={[K.x, y, K.z]} rotation={[0, face, 0]}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 1.2, 2.0]} />
        {dark}
      </mesh>
      <mesh position={[0, 0.98, 0]} castShadow>
        <boxGeometry args={[1.7, 0.16, 1.7]} />
        {stone}
      </mesh>
      <mesh position={[0.62, 0.99, 0.5]} rotation={[0, 0.4, 0]}>
        <boxGeometry args={[0.5, 0.06, 0.4]} />
        {moss}
      </mesh>
      <mesh position={[0, 0.5, 1.01]}>
        <boxGeometry args={[0.8, 0.4, 0.04]} />
        {stone}
      </mesh>
      {/* Run 149: on the side you walk up to, a recessed panel with a plain cross standing out of it in relief
          (carved, not painted on), and fresh flowers at its foot: the village still remembers him. */}
      <mesh position={[0, 0.4, -1.0]}>
        <boxGeometry args={[0.66, 0.74, 0.03]} />
        {deep}
      </mesh>
      <mesh position={[0, 0.4, -1.03]} castShadow>
        <boxGeometry args={[0.11, 0.56, 0.06]} />
        {stone}
      </mesh>
      <mesh position={[0, 0.52, -1.03]} castShadow>
        <boxGeometry args={[0.38, 0.1, 0.06]} />
        {stone}
      </mesh>
      {[[-0.34, 0], [-0.16, 1], [0.12, 2], [0.3, 3]].map(([fx, i]) => (
        <group key={i} position={[fx!, -0.02, -1.22 - (i! % 2) * 0.1]} rotation={[-0.3 + i! * 0.15, i! * 1.2, 0.2 - i! * 0.12]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.24, 4]} />
            <meshLambertMaterial color="#4e6e34" />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <icosahedronGeometry args={[0.055, 0]} />
            <meshLambertMaterial color={i! % 2 ? "#f2eee0" : "#e0b840"} />
          </mesh>
        </group>
      ))}
      {/* Legs, body, head, helm crest */}
      {[-0.2, 0.2].map((lx) => (
        <group key={lx}>
          <mesh position={[lx, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.16, 0.9, 8]} />
            {knightMid}
          </mesh>
          <mesh position={[lx, 1.13, 0.07]} scale={[0.17, 0.1, 0.25]} castShadow>
            <sphereGeometry args={[1, 10, 6]} />
            {knightDark}
          </mesh>
          <mesh position={[lx, 1.65, 0.1]} scale={[0.14, 0.13, 0.1]} castShadow>
            <sphereGeometry args={[1, 10, 6]} />
            {knightLight}
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.3, 0]} castShadow>
        <cylinderGeometry args={[0.36, 0.3, 0.9, 10]} />
        {knight}
      </mesh>
      {/* Overlapping breastplate and waist belt give the carved armor separate tones. */}
      <mesh position={[0, 2.48, 0.025]} scale={[0.34, 0.3, 0.27]} castShadow>
        <sphereGeometry args={[1, 12, 8]} />
        {knightLight}
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.345, 0.33, 0.13, 10]} />
        {knightDark}
      </mesh>
      <mesh position={[0, 2.82, 0]} castShadow>
        <boxGeometry args={[0.78, 0.2, 0.42]} />
        {knightMid}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.36, 2.81, 0]} scale={[0.22, 0.15, 0.25]} castShadow>
          <sphereGeometry args={[1, 10, 6]} />
          {knight}
        </mesh>
      ))}
      {/* Gorget overlaps both the shoulders and the flattened underside of the helmet. */}
      <mesh name="knight-gorget" position={[0, 2.98, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.25, 0.24, 10]} />
        {knightDark}
      </mesh>
      <mesh position={[0, 3.04, 0]} scale={[0.25, 0.23, 0.24]} castShadow>
        <sphereGeometry args={[1, 12, 10]} />
        {knight}
      </mesh>
      <mesh position={[0, 3.06, 0.23]} scale={[0.17, 0.045, 0.045]}>
        <boxGeometry args={[1, 1, 1]} />
        {knightDark}
      </mesh>
      <mesh position={[0, 2.91, 0.2]} scale={[0.2, 0.035, 0.06]}>
        <sphereGeometry args={[1, 10, 6]} />
        {knightMid}
      </mesh>
      <mesh position={[0, 3.27, -0.04]} scale={[0.055, 0.13, 0.2]} castShadow>
        <sphereGeometry args={[1, 8, 6]} />
        {knightDark}
      </mesh>
      {/* Sword arm down the front, hands on the pommel, blade point on the plinth */}
      <mesh position={[0.29, 2.52, 0.29]} rotation={[-0.45, 0, -0.35]} castShadow>
        <cylinderGeometry args={[0.11, 0.1, 0.48, 8]} />
        {knightMid}
      </mesh>
      <mesh position={[0.16, 2.36, 0.43]} rotation={[0, 0, -1.1]} castShadow>
        <capsuleGeometry args={[0.09, 0.18, 4, 8]} />
        {knight}
      </mesh>
      <mesh name="knight-sword" position={[0, 1.7, 0.46]} scale={[1, 1, 0.32]} castShadow>
        <cylinderGeometry args={[0.115, 0.085, 0.96, 4]} />
        {knightLight}
      </mesh>
      <mesh position={[0, 1.15, 0.46]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.32]} castShadow>
        <coneGeometry args={[0.085, 0.18, 4]} />
        {knightLight}
      </mesh>
      {/* Dark central ridge keeps the broad blade distinct from the pale breastplate. */}
      <mesh position={[0, 1.69, 0.496]} castShadow>
        <boxGeometry args={[0.025, 0.9, 0.015]} />
        {knightMid}
      </mesh>
      <mesh position={[0, 2.2, 0.46]} castShadow>
        <boxGeometry args={[0.52, 0.09, 0.12]} />
        {knightDark}
      </mesh>
      <mesh position={[0, 2.32, 0.46]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 0.2, 8]} />
        {knightDark}
      </mesh>
      <mesh position={[0, 2.39, 0.49]} scale={[0.13, 0.09, 0.09]} castShadow>
        <sphereGeometry args={[1, 10, 6]} />
        {knightMid}
      </mesh>
      <mesh position={[0, 2.49, 0.46]} castShadow>
        <sphereGeometry args={[0.065, 10, 6]} />
        {knightLight}
      </mesh>
      {/* Broken shield arm: a stump at the shoulder, the arm and shield face-down in the grass */}
      <mesh geometry={rockGeo(0.12)} position={[-0.4, 2.62, 0]} castShadow>
        {knight}
      </mesh>
      <group
        name="knight-fallen-shield"
        position={[-1.55, heightAt(K.x - 1.55 * Math.cos(face) + 0.95 * Math.sin(face), K.z + 1.55 * Math.sin(face) + 0.95 * Math.cos(face)) - y + 0.06, 0.95]}
        rotation={[0, 0.7, 0]}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.08, 0.09, 0.7, 5]} />
          {knight}
        </mesh>
        <mesh position={[0.5, 0.04, 0.1]} rotation={[0, 0, 0.15]} castShadow>
          <cylinderGeometry args={[0.4, 0.4, 0.08, 7]} />
          {knightDark}
        </mesh>
        <mesh position={[0.5, 0.085, 0.1]} rotation={[0, 0, 0.15]} scale={[0.27, 0.025, 0.27]}>
          <cylinderGeometry args={[1, 1, 1, 10]} />
          {moss}
        </mesh>
      </group>
    </group>
  );
}

export function Landmarks() {
  return (
    <group>
      <LoneTree />
      <RuinTower />
      <FootBridge />
      <FordStones />
      <Outcrop />
      <KnightStatue />
    </group>
  );
}

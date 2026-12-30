import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { lamb } from "./mats";
import { puffAt } from "./fx";
import { roomZ } from "./dungeonLayout";
import { smashHit } from "./smash";

/**
 * Brief 20 phase 6: the Cracked Walls number lock. Three cracked rock walls stand in the Cinder Pit's sixth room,
 * each marked with glowing dots (5, 2, 3). The wall plaque says: bomb the wall with 3 dots first, then the one with 5.
 * Right order: both crumble and the chains fall off the lock chest (saved). Wrong wall: it shrugs the bomb off.
 * It's optional (nothing on the way to the jewel needs it), so a mistake can never trap you.
 */
export const LOCK_ROOM = 6;
export const LOCK_FLAG = "fireLock";
export const WALL_FLAG = (dots: number) => `fireWall${dots}`;
const RZ = roomZ(LOCK_ROOM);
export const CRACK_WALLS = [
  { dots: 5, x: -9, z: RZ + 9 },
  { dots: 2, x: -9, z: RZ + 3 },
  { dots: 3, x: -9, z: RZ - 3 },
];
export const LOCK_CHEST = { id: "flk", x: -14.5, z: RZ + 6 };
const HALF_W = 1.6;
const HALF_D = 0.4;
export const crackStats = { breaks: 0, shrugs: 0 };
if (typeof window !== "undefined") (window as unknown as { __crackWalls?: unknown }).__crackWalls = { CRACK_WALLS, LOCK_CHEST, crackStats, LOCK_FLAG };

/** What a bomb at a wall does: "break", "shrug" (wrong order / wrong wall) or "none" (already broken). */
export function bombWall(dots: number, quests: Record<string, number>): "break" | "shrug" | "none" {
  if ((quests[WALL_FLAG(dots)] ?? 0) >= 1) return "none";
  if (dots === 3) return "break";
  if (dots === 5) return (quests[WALL_FLAG(3)] ?? 0) >= 1 ? "break" : "shrug";
  return "shrug";
}

function useWallGeo() {
  return useMemo(() => {
    const s = new THREE.Shape();
    // a rough slab outline, wider at the foot
    const pts: [number, number][] = [[-1.75, 0], [1.75, 0], [1.62, 0.9], [1.7, 1.7], [1.35, 2.45], [0.6, 2.7], [-0.2, 2.6], [-0.95, 2.75], [-1.5, 2.3], [-1.66, 1.4]];
    s.moveTo(pts[0]![0], pts[0]![1]);
    for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
    s.closePath();
    const slab = new THREE.ExtrudeGeometry(s, { depth: HALF_D * 2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
    slab.translate(0, 0, -HALF_D);
    // a zig-zag crack seam (thin extruded strip), on the front face
    const c = new THREE.Shape();
    const zig: [number, number][] = [[-0.9, 0.3], [-0.5, 0.9], [-0.75, 1.4], [-0.2, 1.9], [-0.35, 2.4]];
    c.moveTo(zig[0]![0] - 0.04, zig[0]![1]);
    zig.forEach(([x, y]) => c.lineTo(x - 0.04, y));
    [...zig].reverse().forEach(([x, y]) => c.lineTo(x + 0.04, y));
    c.closePath();
    const crack = new THREE.ExtrudeGeometry(c, { depth: 0.04, bevelEnabled: false });
    const dot = new THREE.OctahedronGeometry(0.11, 0);
    const rubble = new THREE.TetrahedronGeometry(0.42, 0);
    // chain link + padlock for the lock chest
    const link = new THREE.TorusGeometry(0.09, 0.025, 4, 8);
    const lockS = new THREE.Shape();
    lockS.moveTo(-0.16, 0);
    lockS.lineTo(0.16, 0);
    lockS.lineTo(0.16, 0.24);
    lockS.lineTo(-0.16, 0.24);
    lockS.closePath();
    const lockBody = new THREE.ExtrudeGeometry(lockS, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    const shackle = new THREE.TorusGeometry(0.11, 0.03, 5, 10, Math.PI);
    return { slab, crack, dot, rubble, link, lockBody, shackle };
  }, []);
}

function Wall({ w }: { w: (typeof CRACK_WALLS)[number] }) {
  const geo = useWallGeo();
  const broken = useGame((s) => (s.quests?.[WALL_FLAG(w.dots)] ?? 0) >= 1);
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const sh = (g.current.userData.shake as number) ?? 0;
    if (sh > 0) {
      g.current.userData.shake = sh - 0.016;
      g.current.position.x = w.x + Math.sin(live.playT * 70) * 0.06 * sh * 3;
    } else g.current.position.x = w.x;
  });
  if (broken) {
    return (
      <group position={[w.x, 0, w.z]}>
        {[[-1.1, 0.2, 0.3, 0.2], [-0.3, 0.25, -0.2, 1.1], [0.6, 0.18, 0.25, 2.3], [1.2, 0.22, -0.3, 0.7], [0.1, 0.15, 0.5, 1.7]].map(([x, y, z, r], i) => (
          <mesh key={i} geometry={geo.rubble} position={[x!, y!, z!]} rotation={[r!, r! * 1.7, r! * 0.6]} scale={[1, 0.6, 1]}>
            {lamb("#3a2a22", { kind: "stone" })}
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group ref={g} position={[w.x, 0, w.z]} name={`crackwall-${w.dots}`}>
      <mesh geometry={geo.slab}>{lamb("#4e3426", { kind: "stone" })}</mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * (HALF_D + 0.1)]} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
          <mesh geometry={geo.crack}>{lamb("#ff6a18", { emissive: "#ff4a10", emit: 0.7 })}</mesh>
          <mesh geometry={geo.crack} position={[1.1, 0.1, 0]} scale={[-0.8, 0.85, 1]}>{lamb("#ff6a18", { emissive: "#ff4a10", emit: 0.7 })}</mesh>
          {Array.from({ length: w.dots }, (_, i) => (
            <mesh key={i} geometry={geo.dot} position={[(i - (w.dots - 1) / 2) * 0.42, 2.15, 0.04]}>
              {lamb("#ffe070", { emissive: "#ffc040", emit: 1.4 })}
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function LockChains() {
  const geo = useWallGeo();
  const open = useGame((s) => (s.quests?.[LOCK_FLAG] ?? 0) >= 1);
  if (open) return null;
  const links = Array.from({ length: 9 }, (_, i) => i);
  return (
    <group position={[LOCK_CHEST.x, 0, LOCK_CHEST.z]}>
      {[0.6, -0.6].map((tilt, k) => (
        <group key={k} rotation={[0, 0, tilt]} position={[0, 0.55, 0]}>
          {links.map((i) => (
            <mesh key={i} geometry={geo.link} position={[(i - 4) * 0.15, 0, 0.48]} rotation={[0, i % 2 ? Math.PI / 2 : 0, 0]}>
              {lamb("#6a6a72", { kind: "metal" })}
            </mesh>
          ))}
        </group>
      ))}
      <group position={[0, 0.32, 0.56]}>
        <mesh geometry={geo.lockBody} position={[0, 0, -0.04]}>{lamb("#c9a227", { kind: "metal" })}</mesh>
        <mesh geometry={geo.shackle} position={[0, 0.24, 0]}>{lamb("#8a8a92", { kind: "metal" })}</mesh>
        {/* 3 then 5 dots on the lock face */}
        {[[-0.08, 0.17], [0, 0.17], [0.08, 0.17], [-0.1, 0.07], [-0.05, 0.07], [0, 0.07], [0.05, 0.07], [0.1, 0.07]].map(([x, y], i) => (
          <mesh key={i} geometry={geo.dot} position={[x!, y!, 0.08]} scale={0.22}>{lamb("#3a2a10")}</mesh>
        ))}
      </group>
    </group>
  );
}

export function CrackedWalls() {
  const told = useRef(false);
  const lastBlast = useRef<{ x: number; z: number } | null>(null);
  const refs = useRef<Record<number, THREE.Group | null>>({});
  useFrame(({ scene }) => {
    if (Math.abs(live.z - RZ) > 34) return;
    const g = useGame.getState();
    const quests = g.quests ?? {};
    // solid walls: push the hero out of an unbroken slab
    for (const w of CRACK_WALLS) {
      if ((quests[WALL_FLAG(w.dots)] ?? 0) >= 1) continue;
      const dx = live.x - w.x;
      const dz = live.z - w.z;
      const pad = 0.42;
      if (Math.abs(dx) < HALF_W + pad && Math.abs(dz) < HALF_D + pad) {
        const ox = HALF_W + pad - Math.abs(dx);
        const oz = HALF_D + pad - Math.abs(dz);
        if (oz < ox) live.z = w.z + Math.sign(dz || 1) * (HALF_D + pad);
        else live.x = w.x + Math.sign(dx || 1) * (HALF_W + pad);
      }
    }
    if (!told.current && Math.hypot(live.x - LOCK_CHEST.x, live.z - LOCK_CHEST.z) < 9) {
      told.current = true;
      live.hint = "A chained chest. The lock has 3 dots, then 5. Hit the wall with 3 dots first, then the one with 5.";
    }
    // NUM-245: bombs are gone. A completed smash (3 weapon hits or one spear-flurry strike) on a wall counts as the hit.
    let b: { x: number; z: number } | null = live.blast;
    for (const w of CRACK_WALLS) {
      if ((quests[WALL_FLAG(w.dots)] ?? 0) >= 1) continue;
      if (Math.hypot(live.x - w.x, live.z - w.z) < 6 && smashHit("crackwall:" + w.dots, w.x, w.z, 2.8).broke) {
        b = { x: w.x, z: w.z };
        lastBlast.current = null;
      }
    }
    if (!b || (lastBlast.current && lastBlast.current.x === b.x && lastBlast.current.z === b.z)) return;
    lastBlast.current = { x: b.x, z: b.z };
    let best: (typeof CRACK_WALLS)[number] | null = null;
    let bd = 1e9;
    for (const w of CRACK_WALLS) {
      const d = Math.hypot(Math.max(0, Math.abs(b.x - w.x) - HALF_W), b.z - w.z);
      if (d < 2.4 && d < bd) {
        bd = d;
        best = w;
      }
    }
    if (!best) return;
    const r = bombWall(best.dots, quests);
    if (r === "break") {
      crackStats.breaks++;
      g.setQuest(WALL_FLAG(best.dots), 1);
      puffAt(best.x, best.z, 1.2, true);
      sfx.grind();
      if (best.dots === 5) {
        g.setQuest(LOCK_FLAG, 1);
        sfx.secret();
        live.hint = "Crumble... CLICK! The chains fall off the chest!";
      } else live.hint = "Crumble! Three dots done. Now the wall with 5.";
    } else if (r === "shrug") {
      crackStats.shrugs++;
      const obj = scene.getObjectByName(`crackwall-${best.dots}`);
      if (obj) obj.userData.shake = 0.35;
      sfx.block(false);
      live.hint = best.dots === 5 ? "It won't budge. The lock counts 3 first." : "Not this one. Count the dots: 3 first, then 5.";
    }
    void refs;
  });
  return (
    <group>
      {CRACK_WALLS.map((w) => (
        <Wall key={w.dots} w={w} />
      ))}
      <LockChains />
    </group>
  );
}

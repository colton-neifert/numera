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

function Cave() {
  const y = heightAt(CAVE_AT.x, CAVE_AT.z);
  const drip = useRef(0);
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
      sfx.chime();
    }
  });
  return (
    <group position={[CAVE_AT.x, y, CAVE_AT.z]}>
      <mesh position={[0, 5.2, 2]} receiveShadow>
        <boxGeometry args={[20, 0.4, 28]} />
        {lamb("#3a342c", { kind: "stone" })}
      </mesh>
      <mesh position={[0, -0.2, 1]} receiveShadow>
        <boxGeometry args={[16.4, 0.3, 26]} />
        {lamb("#4a4038", { kind: "dirt" })}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 8.2, 3.2, 2]} receiveShadow>
          <boxGeometry args={[1.6, 6.4, 28]} />
          {lamb("#5a4c40", { kind: "stone" })}
        </mesh>
      ))}
      <mesh position={[0, 3.2, 15.2]} receiveShadow>
        <boxGeometry args={[18, 6.4, 1.6]} />
        {lamb("#5a4c40", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 3.2, -10.6]}>
        <boxGeometry args={[14, 6.4, 1.4]} />
        {lamb("#2a241e", { kind: "stone" })}
      </mesh>
      <mesh position={[5.4, 0.7, 0.4]}>
        <octahedronGeometry args={[0.45, 0]} />
        {lamb("#7ec8e8", { emissive: "#9ad8f0", emit: 0.45 })}
      </mesh>
      <mesh position={[-3, 0.55, -2]}>
        <boxGeometry args={[0.7, 1.1, 0.25]} />
        {lamb("#efe6d4")}
      </mesh>
      <group position={[4.2, 0, -3]}>
        <mesh position={[0, 0.85, 0]} castShadow>
          <boxGeometry args={[0.46, 0.9, 0.32]} />
          {lamb("#6a5340")}
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[0.3, 0.3, 0.26]} />
          {lamb("#e0b090")}
        </mesh>
      </group>
      <pointLight position={[0, 3.2, -1]} intensity={0.6} distance={16} color="#ffd0a0" />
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

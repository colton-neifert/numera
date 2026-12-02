// Brief 20 phase 11: Sun Hollow's way in. Once Garrow has told you about the forest (`heard_cavern`,
// order.cavernRevealed), a giant root arch sits in Mossy Hollow's east wall. Shut = a solid wall of roots;
// open = the roots unwind (one-time cutscene), then you walk in, fade, Sun Hollow. The old field CaveMouth is gone.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { cavernRevealed, FOREST_BY_ROOTS } from "../order";
import { useGame } from "../store";
import { inDeepZone, GLADES } from "./deepShape";
import { heightAt } from "./field";
import { ISLAND_ON } from "./island/islandShape";
import { live } from "./live";
import { onSurface } from "./realms";
import { beamGeo } from "./waystone";
import { lightWayOpen } from "./lightRules";

const G0 = GLADES[0]!;
/** East wall of Mossy Hollow (away from the south home log and the north owl log). */
const ARCH_A = Math.PI / 2;
const dir = { x: Math.sin(ARCH_A), z: Math.cos(ARCH_A) };
/** Mouth centre, just inside the ring. */
export const ROOT_ARCH = {
  x: G0.x + dir.x * (G0.r - 2.2),
  z: G0.z + dir.z * (G0.r - 2.2),
  a: ARCH_A,
};
/** Where you stand after leaving Sun Hollow (in front of the open arch, facing the glade). */
export const ROOT_OUT = {
  x: G0.x + dir.x * (G0.r - 5.5),
  z: G0.z + dir.z * (G0.r - 5.5),
  yaw: ARCH_A + Math.PI,
};

const OPEN_HALF = 1.55;

function inDeepPlay() {
  return live.realm === "deepwood" || (ISLAND_ON && onSurface() && inDeepZone(live.x, live.z));
}

function archFloor() {
  return heightAt(ROOT_ARCH.x, ROOT_ARCH.z);
}


/** Roots are walkable (told about the forest, or Sun Hollow already cleared). */
export function rootsOpenNow() {
  if (!FOREST_BY_ROOTS) return false;
  const g = useGame.getState();
  return cavernRevealed(g.worldsCleared, g.quests, g.gems);
}

/** Collision: when shut, the east wall is a solid root wall; when open, only the side pillars block. */
export function collideRootArch(nx: number, nz: number): { x: number; z: number } | null {
  if (!inDeepPlay()) return null;
  if (gladeOf() !== 0) return null;
  let x = nx, z = nz;
  const lx = x - ROOT_ARCH.x, lz = z - ROOT_ARCH.z;
  const along = lx * dir.x + lz * dir.z; // + = into the wall / toward the temple
  const side = lx * dir.z - lz * dir.x;
  const st = useGame.getState();
  const open = rootsOpenNow() && (st.quests?.rootsOpen ?? 0) >= 1;
  const lit = lightWayOpen(st.quests, st.worldsCleared, live.lightCast);
  if (open && !lit) {
    // Run 390 LIGHT: roots are open, but a dark veil still shuts the mouth until Light parts it.
    if (along > -0.6 && along < 1.8 && Math.abs(side) < OPEN_HALF + 0.25) {
      const push = -0.6;
      x = ROOT_ARCH.x + dir.x * push + dir.z * side;
      z = ROOT_ARCH.z + dir.z * push - dir.x * side;
      return { x, z };
    }
  }
  if (open) {
    // Side pillars keep you in the mouth lane.
    if (along > -1.2 && along < 2.4 && Math.abs(side) > OPEN_HALF && Math.abs(side) < OPEN_HALF + 1.8) {
      const ns = Math.sign(side) * OPEN_HALF;
      x = ROOT_ARCH.x + dir.x * along + dir.z * ns;
      z = ROOT_ARCH.z + dir.z * along - dir.x * ns;
      return { x, z };
    }
    return null;
  }
  // Shut: a solid face across the east gap.
  if (along > -0.6 && along < 1.8 && Math.abs(side) < 3.4) {
    const push = -0.6;
    x = ROOT_ARCH.x + dir.x * push + dir.z * side;
    z = ROOT_ARCH.z + dir.z * push - dir.x * side;
    return { x, z };
  }
  return null;
}

function gladeOf() {
  const d0 = Math.hypot(live.x - GLADES[0]!.x, live.z - GLADES[0]!.z);
  const d1 = Math.hypot(live.x - GLADES[1]!.x, live.z - GLADES[1]!.z);
  return d0 <= d1 ? 0 : 1;
}

/** One-time roots-open cutscene + walk-in warp to Sun Hollow. */
export function stepRootArch(dt: number) {
  if (!FOREST_BY_ROOTS) return;
  if (!inDeepPlay() || live.realmWarp || live.roomWarp || live.cine) return;
  if (gladeOf() !== 0) return;
  const g = useGame.getState();
  if (!rootsOpenNow()) return;

  // First look: the roots unwind.
  if ((g.quests?.rootsOpen ?? 0) < 1) {
    const d = Math.hypot(live.x - ROOT_ARCH.x, live.z - ROOT_ARCH.z);
    if (d < 7.5) {
      live.cine = { kind: "roots", phase: "open", t: 0, short: false };
      live.speed = 0;
      sfx.grind();
      live.hint = "The old roots are moving!";
    }
    return;
  }

  // Walk into the open mouth → fade into Sun Hollow (only once Light has parted the veil).
  const lx = live.x - ROOT_ARCH.x, lz = live.z - ROOT_ARCH.z;
  const along = lx * dir.x + lz * dir.z;
  const side = lx * dir.z - lz * dir.x;
  if (along > 0.15 && along < 2.2 && Math.abs(side) < OPEN_HALF - 0.15 && !live.mounted) {
    if (!lightWayOpen(g.quests, g.worldsCleared, live.lightCast)) {
      live.hint = live.hint || "The way is dark. Use Light when the green meter is full.";
      return;
    }
    sfx.creak();
    live.speed = 0;
    live.banner = "Sun Hollow";
    live.objective = "Find the heart of Sun Hollow.";
    live.sleepFade = 1;
    live.realm = "surface";
    live.realmName = "";
    live.region = "";
    // Clear the deepwood realm; the temple spawn sets surface.
    live.roomWarp = { to: "cavern", x: 0, z: 16.2, t: 0.5, phase: "out", walkX: ROOT_ARCH.x, walkZ: ROOT_ARCH.z };
  }
}

/** Drive the roots-open letterbox cutscene (called from WorldCanvas / stepWaystone-style). */
export function stepRootsCine(dt: number) {
  const c = live.cine;
  if (!c || c.kind !== "roots") return;
  c.t += dt;
  live.speed = 0;
  // Roots peel back over ~4 s (brief §6).
  const u = Math.min(1, c.t / 4.0);
  rootsFx.open = u * u * (3 - 2 * u);
  if (c.t > 0.3 && c.t < 3.6) live.trauma = Math.max(live.trauma, 0.1);
  if (c.t > 1.2 && c.t - dt <= 1.2) sfx.creak();
  if (c.t > 2.4 && c.t - dt <= 2.4) sfx.smash();
  if (c.t > 4.4) {
    useGame.getState().setQuest("rootsOpen", 1);
    live.cine = null;
    rootsFx.open = 1;
    live.hint = "The root stair goes down into the dark.";
    live.objective = "Walk into the open roots in Mossy Hollow.";
    sfx.ok();
  }
}

export const rootsFx = { open: 0, beam: 0 };

export function RootArch() {
  const g = useGame((s) => s.quests);
  const cleared = useGame((s) => s.worldsCleared);
  const gems = useGame((s) => s.gems);
  const on = FOREST_BY_ROOTS && cavernRevealed(cleared, g, gems);
  const opened = (g?.rootsOpen ?? 0) >= 1 || rootsFx.open > 0.95;
  const beam = useMemo(() => beamGeo(0.45, 0.7, 70), []);
  const glow = useMemo(() => beamGeo(1.3, 1.9, 70), []);
  const beamM = useRef<THREE.MeshBasicMaterial>(null);
  const glowM = useRef<THREE.MeshBasicMaterial>(null);
  const curtain = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const st = useGame.getState();
    // The gold-green shaft used to draw on top of everything (renderOrder 5), so the dark
    // veil never read. Keep it off until Light has opened the way.
    const lit = lightWayOpen(st.quests, st.worldsCleared, live.lightCast);
    const jewelOut = !st.gems.emerald;
    if (beamM.current) beamM.current.opacity = on && lit && jewelOut ? 0.5 + Math.sin(t * 2) * 0.06 : 0;
    if (glowM.current) glowM.current.opacity = on && lit && jewelOut ? 0.22 + Math.sin(t * 2) * 0.04 : 0;
    if (curtain.current) {
      const open = (useGame.getState().quests?.rootsOpen ?? 0) >= 1 ? 1 : rootsFx.open;
      // Curtain of roots lifts / peels to the sides.
      curtain.current.scale.y = Math.max(0.05, 1 - open);
      curtain.current.position.y = 2.2 * open;
      curtain.current.visible = open < 0.98;
    }
  });
  if (!on && (g?.rootsOpen ?? 0) < 1 && rootsFx.open < 0.01) {
    // Still draw a shut root wall once marsh is done enough to be "the next rumor", else nothing.
    // Hidden completely until cavernRevealed — matches pond swirl.
    return null;
  }
  const yaw = ARCH_A;
  return (
    <group position={[ROOT_ARCH.x, archFloor(), ROOT_ARCH.z]} rotation={[0, yaw, 0]}>
      {/* Two thick trunk pillars. */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 2.15, 0, 0.15]}>
          <mesh position={[0, 2.6, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.75, 5.2, 8]} />
            <meshLambertMaterial color="#4a3220" flatShading />
          </mesh>
          <mesh position={[0, 5.1, 0]} castShadow>
            <sphereGeometry args={[0.9, 8, 6]} />
            <meshLambertMaterial color="#3e6a28" flatShading />
          </mesh>
          {/* Root feet. */}
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[Math.sin(i * 2.1) * 0.7, 0.25, Math.cos(i * 2.1) * 0.55]} rotation={[0.4, i, 0.3]} castShadow>
              <cylinderGeometry args={[0.12, 0.22, 1.4, 5]} />
              <meshLambertMaterial color="#5a3a22" flatShading />
            </mesh>
          ))}
        </group>
      ))}
      {/* Lintel of woven roots. */}
      <mesh position={[0, 4.55, 0.1]} castShadow>
        <boxGeometry args={[4.6, 0.7, 1.1]} />
        <meshLambertMaterial color="#5a3e26" flatShading />
      </mesh>
      <mesh position={[0, 5.0, 0.05]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[3.8, 0.35, 0.8]} />
        <meshLambertMaterial color="#3e6a28" />
      </mesh>
      {/* Dark mouth (open). */}
      <mesh position={[0, 2.1, 0.35]}>
        <boxGeometry args={[2.9, 3.8, 1.2]} />
        <meshBasicMaterial color="#070504" />
      </mesh>
      {/* Shut curtain of roots (scales away during the cutscene). */}
      <group ref={curtain} position={[0, 0, 0.05]} visible={!opened}>
        {[-1.2, -0.4, 0.4, 1.2].map((x, i) => (
          <mesh key={i} position={[x, 2.1, 0]} castShadow>
            <cylinderGeometry args={[0.18 + (i % 2) * 0.06, 0.28, 4.0, 6]} />
            <meshLambertMaterial color={i % 2 ? "#4a6a2a" : "#5a4028"} flatShading />
          </mesh>
        ))}
        {[-0.8, 0, 0.8].map((x, i) => (
          <mesh key={`c${i}`} position={[x, 2.4, 0.15]} rotation={[0, 0, 0.4 * (i - 1)]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 3.6, 5]} />
            <meshLambertMaterial color="#3a5a22" flatShading />
          </mesh>
        ))}
        <mesh position={[0, 1.0, 0.2]}>
          <boxGeometry args={[3.2, 0.5, 0.6]} />
          <meshLambertMaterial color="#2a4a1a" />
        </mesh>
      </group>
      {/* Gold-green Waystone beam over the arch (while Sun Jewel not yet taken). */}
      <mesh geometry={beam} position={[0, 0, 0]} renderOrder={5}>
        <meshBasicMaterial ref={beamM} color="#c8e060" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
      <mesh geometry={glow} position={[0, 0, 0]} renderOrder={5}>
        <meshBasicMaterial ref={glowM} color="#a0d040" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
      {/* Ferns at the feet. */}
      {[-2.6, -1.8, 1.8, 2.6].map((x, i) => (
        <mesh key={`f${i}`} position={[x, 0.35, 0.8]} rotation={[0.2, i, 0.15]}>
          <coneGeometry args={[0.35, 0.7, 5]} />
          <meshLambertMaterial color="#4a8a34" flatShading />
        </mesh>
      ))}
    </group>
  );
}

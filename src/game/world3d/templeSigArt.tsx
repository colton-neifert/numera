/**
 * Run 177 DUNGEON_ID: draws and drives each temple's signature room (rules in templeSig.ts).
 * iPad: every room is a handful of merged static meshes (StaticMerge) plus a few live ones; Lambert only; no lights.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { useGame } from "../store";
import { sfx } from "../audio";
import { gentleHurt } from "../relics";
import { live } from "./live";
import { setDungeonFloor } from "./field";
import { StaticMerge } from "./staticMerge";
import { rockGeo } from "./rockMat";
import * as TS from "./templeSig";
import {
  BASIN,
  CRYSTAL_N,
  CRYSTAL_RAFT,
  ECHO_BARRIER_Z,
  ECHO_BELLS,
  ECHO_ORDER,
  ENTRY,
  FALL_Y,
  FEN_BLOOMS,
  FEN_GATES,
  FEN_WALK_HW,
  GRAVE_PATH,
  GRAVE_PATH_HW,
  GRAVE_PIT,
  GROVE_BUDS,
  GROVE_PLUGS,
  GROVE_ROOTS,
  HALF,
  HOLLOW_EMBERS,
  HOLLOW_GATES,
  HOLLOW_LAVA,
  HOLLOW_STONES,
  LAKE_POSTS,
  PIT_Y,
  POST_R,
  RAFT,
  RAMP,
  RIDGE_COVER,
  RIDGE_RAIL,
  RIDGE_VANES,
  SIG_ATMOS,
  SPIRE_CRACKS,
  SPIRE_WARM,
  SPIRE_WARM_HW,
  VAULT_BRIDGE_HW,
  VAULT_CHAIN,
  VAULT_CHASM,
  WASTE_GONG,
  WASTE_HARD_T,
  WASTE_PADS,
  WASTE_PIT,
  WATER_HIGH,
  WATER_LOW,
  ZN,
  ZS,
  echoBarrierUp,
  fenGateOpen,
  graveReveal,
  grovePlugOpen,
  hollowGateOpen,
  inBasin,
  inGravePit,
  inHollowLava,
  inRidgeGale,
  inSpireCrack,
  inVaultChasm,
  inWastePit,
  inZone,
  isSigWorld,
  lakeFloor,
  onRaft,
  onSpireWarm,
  onWastePad,
  raftTop,
  resetSig,
  sig,
  sigAtmos,
  sigFloor,
  stepWater,
  tooDeep,
} from "./templeSig";

export const sigQuest = (w: string) => `sig:${w}`;

function hurtHalf() {
  const g = useGame.getState();
  const hp = gentleHurt(g.hp, 2);
  if (hp === g.hp) return;
  useGame.setState({ hp });
  live.heroFlash = 1;
  live.trauma = Math.min(1, live.trauma + 0.25);
  sfx.ouch();
}

/** Sword swing, arrow, seed or boomerang touching (x, z) within r. */
function struckAt(x: number, z: number, r: number) {
  if (live.slash && Math.hypot(live.slash.x - x, live.slash.z - z) < (live.slash.r ?? 1.2) + r) return true;
  for (const a of live.arrows) if (Math.hypot(a.x - x, a.z - z) < 0.7 + r) return true;
  for (const b of live.booms) if (Math.hypot(b.x - x, b.z - z) < 0.9 + r) return true;
  return false;
}
/** A fresh hit on target `id` (latched until the hit leaves it). */
function freshHit(id: string, x: number, z: number, r: number) {
  const now = struckAt(x, z, r);
  if (!now) {
    sig.hitLatch.delete(id);
    return false;
  }
  if (sig.hitLatch.has(id)) return false;
  sig.hitLatch.add(id);
  return true;
}

function markSolved(world: string, msg: string) {
  if (sig.solved) return;
  sig.solved = true;
  const g = useGame.getState();
  if (!(g.quests?.[sigQuest(world)] ?? 0)) g.setQuest(sigQuest(world), 1);
  live.hint = msg;
  sfx.secretFound();
  if (!live.cheerT) live.cheerT = 0.9;
}

function backToDoor(msg: string, hurt: boolean) {
  live.warpTo = { x: ENTRY.x, z: ENTRY.z };
  live.hint = msg;
  sig.falls++;
  if (hurt) hurtHalf();
}

export function TempleSig({ worldId }: { worldId: WorldId }) {
  const on = isSigWorld(worldId);
  useEffect(() => {
    if (!on) return;
    const g = useGame.getState();
    resetSig(worldId, Boolean(g.quests?.[sigQuest(worldId)]) || (g.worldsCleared ?? []).includes(worldId));
    setDungeonFloor((x, z) => sigFloor(worldId, x, z));
    // QA probes (screenshots/_sigprobe177.mjs) read the live room state from here.
    if (import.meta.env?.DEV) (window as unknown as { __sig?: unknown }).__sig = { sig, T: TS };
    return () => {
      setDungeonFloor(null);
      sigAtmos.k = 0;
      sig.world = "";
      sig.ice = false;
      sig.sink = 0;
    };
  }, [worldId, on]);
  const blend = useRef(0);
  useFrame((_, dt0) => {
    if (!on) return;
    const dt = Math.min(dt0, 0.1);
    // Rooms that need ice/sink set them; clear each frame first so a leave doesn't stick.
    sig.ice = false;
    sig.sink = 0;
    if (sig.timer > 0) sig.timer = Math.max(0, sig.timer - dt);
    const inside = inZone(live.x, live.z, 4);
    blend.current += ((inside ? 1 : 0) - blend.current) * (1 - Math.exp(-dt * 2.5));
    const a = SIG_ATMOS[worldId as keyof typeof SIG_ATMOS];
    if (a) {
      sigAtmos.k = a.k * blend.current;
      sigAtmos.near = 1 + (a.near - 1) * blend.current;
      sigAtmos.far = 1 + (a.far - 1) * blend.current;
      sigAtmos.tint = a.tint;
    } else sigAtmos.k = 0;
  });
  if (!on) return null;
  return (
    <group>
      <ChamberWalls worldId={worldId} />
      {worldId === "grave" ? <GraveRoom /> : null}
      {worldId === "lake" ? <LakeRoom /> : null}
      {worldId === "waste" ? <WasteRoom /> : null}
      {worldId === "fen" ? <FenRoom /> : null}
      {worldId === "spire" ? <SpireRoom /> : null}
      {worldId === "hollow" ? <HollowRoom /> : null}
      {worldId === "vault" ? <VaultRoom /> : null}
      {worldId === "echo" ? <EchoRoom /> : null}
      {worldId === "ridge" ? <RidgeRoom /> : null}
      {worldId === "grove" ? <GroveRoom /> : null}
    </group>
  );
}

// ---------- shared shapes (no plain boxes or balls: rounded slabs, lathe pillars, rocks) ----------
function slabGeo(w: number, h: number, d: number, bevel = 0.12) {
  const s = new THREE.Shape();
  const r = Math.min(bevel * 2, w / 3, d / 3);
  const x0 = -w / 2 + r, x1 = w / 2 - r, z0 = -d / 2 + r, z1 = d / 2 - r;
  s.moveTo(x0, -d / 2);
  s.lineTo(x1, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, z0);
  s.lineTo(w / 2, z1);
  s.quadraticCurveTo(w / 2, d / 2, x1, d / 2);
  s.lineTo(x0, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, z1);
  s.lineTo(-w / 2, z0);
  s.quadraticCurveTo(-w / 2, -d / 2, x0, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}
function pillarGeo(r: number, h: number, flare = 1.25) {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r * flare, 0),
    new THREE.Vector2(r * flare, h * 0.05),
    new THREE.Vector2(r, h * 0.1),
    new THREE.Vector2(r * 0.92, h * 0.5),
    new THREE.Vector2(r, h * 0.9),
    new THREE.Vector2(r * flare, h * 0.95),
    new THREE.Vector2(r * flare, h),
    new THREE.Vector2(0, h),
  ];
  return new THREE.LatheGeometry(pts, 14);
}
function crystalGeo(r: number, h: number) {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.7, h * 0.18), new THREE.Vector2(r, h * 0.55), new THREE.Vector2(r * 0.55, h * 0.85), new THREE.Vector2(0, h)];
  const g = new THREE.LatheGeometry(pts, 6);
  g.computeVertexNormals();
  return g;
}
function flameGeo() {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.16, 0.12), new THREE.Vector2(0.2, 0.3), new THREE.Vector2(0.1, 0.6), new THREE.Vector2(0, 0.85)];
  return new THREE.LatheGeometry(pts, 8);
}

/** Wall face along z at x = side * HALF: arched niches between buttresses, its own temple's colours. */
function ChamberWalls({ worldId }: { worldId: WorldId }) {
  const LOOK: Record<string, { wall: string; trim: string; niche: string; h: number }> = {
    grave: { wall: "#2e2c3c", trim: "#4a4660", niche: "#14121c", h: 9 },
    lake: { wall: "#2f6e8a", trim: "#d8e8e0", niche: "#1a4a60", h: 8 },
    waste: { wall: "#8a6238", trim: "#d2a060", niche: "#4a3018", h: 8 },
    fen: { wall: "#3a6a58", trim: "#a8d0b8", niche: "#1a4030", h: 8 },
    spire: { wall: "#6a7a8c", trim: "#d0e4f0", niche: "#2a3848", h: 9 },
    hollow: { wall: "#6a3020", trim: "#c07040", niche: "#2a1008", h: 8 },
    vault: { wall: "#5a4868", trim: "#d8c8a0", niche: "#2a1838", h: 9 },
    echo: { wall: "#3a3050", trim: "#8a70b0", niche: "#14102a", h: 9 },
    ridge: { wall: "#5a6a58", trim: "#c8d0b8", niche: "#2a3828", h: 8 },
    grove: { wall: "#3a5a30", trim: "#8a7040", niche: "#1a2810", h: 8 },
  };
  const look = LOOK[worldId] ?? LOOK.lake!;
  const wallGeo = useMemo(() => {
    const L = ZN - ZS + 2;
    const sh = new THREE.Shape();
    sh.moveTo(-L / 2, 0);
    sh.lineTo(L / 2, 0);
    sh.lineTo(L / 2, look.h);
    sh.lineTo(-L / 2, look.h);
    sh.lineTo(-L / 2, 0);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const cx = -L / 2 + (i + 0.5) * (L / n);
      const hw = 1.5;
      const p = new THREE.Path();
      p.moveTo(cx - hw, 1.2);
      p.lineTo(cx + hw, 1.2);
      p.lineTo(cx + hw, 4.2);
      p.absarc(cx, 4.2, hw, 0, Math.PI, false);
      p.lineTo(cx - hw, 1.2);
      sh.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false, curveSegments: 8 });
    return g;
  }, [look.h]);
  const pil = useMemo(() => pillarGeo(0.75, look.h + 0.6), [look.h]);
  const zMid = (ZN + ZS) / 2;
  const L = ZN - ZS + 2;
  return (
    <StaticMerge>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* the wall itself, rotated to run along z with its face toward the middle */}
          <mesh geometry={wallGeo} position={[s * (HALF + 0.6 + (s > 0 ? 0.6 : -0.6)), 0, zMid]} rotation={[0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0]} receiveShadow>
            <meshLambertMaterial color={look.wall} side={THREE.DoubleSide} />
          </mesh>
          {/* dark backs of the niches */}
          <mesh position={[s * (HALF + 2.0), look.h / 2, zMid]} rotation={[0, -s * Math.PI / 2, 0]}>
            <planeGeometry args={[L, look.h]} />
            <meshLambertMaterial color={look.niche} />
          </mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <mesh key={i} geometry={pil} position={[s * (HALF + 0.2), 0, ZN + 1 - i * (L / 6)]}>
              <meshLambertMaterial color={look.trim} />
            </mesh>
          ))}
        </group>
      ))}
    </StaticMerge>
  );
}

// =================================================================================================================
// NIGHT GRAVE — the Hall of Unseen Paths
// =================================================================================================================
const TILE_STEP = 1.55;
function graveTiles(): { x: number; z: number; yaw: number; s: number }[] {
  const out: { x: number; z: number; yaw: number; s: number }[] = [];
  let k = 0;
  for (let i = 0; i < GRAVE_PATH.length - 1; i++) {
    const a = GRAVE_PATH[i]!;
    const b = GRAVE_PATH[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.round(len / TILE_STEP));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (!inGravePit(x, z) && !inGravePit(x, z + 0.8) && !inGravePit(x, z - 0.8)) continue;
      out.push({ x, z, yaw: Math.sin(k * 12.9) * 0.2, s: 0.92 + ((k * 37) % 10) / 60 });
      k++;
    }
  }
  // corner stones so the turns are full
  for (let i = 1; i < GRAVE_PATH.length - 1; i++) {
    const p = GRAVE_PATH[i]!;
    if (inGravePit(p.x, p.z)) out.push({ x: p.x, z: p.z, yaw: 0.4, s: 1.05 });
  }
  return out;
}

const PIT_COL = new THREE.Color("#07060c");
const TILE_COL = new THREE.Color("#a8a4bc");
const TILE_LIT = new THREE.Color("#c8d4ff");

function GraveRoom() {
  const lantern = useGame((s) => s.hasLantern);
  const goggles = useGame((s) => (s.quests?.goggles ?? 0) >= 1); // Run 254: Dark Goggles
  const tiles = useMemo(graveTiles, []);
  const tileGeo = useMemo(() => slabGeo(GRAVE_PATH_HW * 2 + 0.1, 0.5, TILE_STEP + 0.05, 0.1), []);
  const inst = useRef<THREE.InstancedMesh>(null);
  const fires = useMemo(() => GRAVE_PATH.slice(1, -1).filter((p) => inGravePit(p.x, p.z)), []);
  const fireRefs = useRef<(THREE.Mesh | null)[]>([]);
  const mist = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  const flame = useMemo(flameGeo, []);
  const candle = useMemo(() => pillarGeo(0.16, 0.7, 1.6), []);
  const statue = useMemo(() => {
    const pts = [0, 0.9, 0.85, 0.7, 0.62, 0.5, 0.42, 0.55, 0.5, 0.3, 0].map((r, i) => new THREE.Vector2(r, i * 0.42));
    return new THREE.LatheGeometry(pts, 12);
  }, []);
  useEffect(() => {
    const m = inst.current;
    if (!m) return;
    const o = new THREE.Object3D();
    tiles.forEach((t, i) => {
      o.position.set(t.x, -0.5, t.z);
      o.rotation.set(0, t.yaw, 0);
      o.scale.set(t.s, 1, t.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, PIT_COL);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [tiles]);
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const t = clock.elapsedTime;
    // falls: under the stones is a long drop; back to the door, half a heart
    if (inGravePit(live.x, live.z) && live.y < FALL_Y && !live.warpTo) {
      backToDoor(sig.falls < 1 ? "You fell! The stones are there, only near you. Follow the blue fires." : "Down you go. Walk where the blue fires point.", true);
    }
    if (!sig.solved && live.z < GRAVE_PIT.zS - 0.8 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("grave", "You crossed the unseen path! The stones stay lit now.");
    const m = inst.current;
    if (m) {
      for (let i = 0; i < tiles.length; i++) {
        const tl = tiles[i]!;
        const k = graveReveal(Math.hypot(live.x - tl.x, live.z - tl.z), lantern, sig.solved, goggles);
        tmp.copy(PIT_COL).lerp(sig.solved ? TILE_COL : TILE_LIT, k);
        m.setColorAt(i, tmp);
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    fireRefs.current.forEach((f, i) => {
      if (!f) return;
      const s = 1 + Math.sin(t * 7 + i * 1.7) * 0.12 + Math.sin(t * 13 + i) * 0.06;
      f.scale.set(1, s, 1);
    });
    if (mist.current) mist.current.children.forEach((c, i) => {
      c.position.x = Math.sin(t * 0.07 + i * 2.1) * 6;
      c.position.y = -1.6 - i * 0.5 + Math.sin(t * 0.3 + i) * 0.15;
      void dt;
    });
  });
  const pitZ = (GRAVE_PIT.zN + GRAVE_PIT.zS) / 2;
  const pitD = GRAVE_PIT.zN - GRAVE_PIT.zS;
  return (
    <group>
      <StaticMerge>
        {/* the pit: black floor far below, sheer walls on the two lips */}
        <mesh position={[0, PIT_Y - 0.6, pitZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALF * 2, pitD]} />
          <meshLambertMaterial color="#020205" />
        </mesh>
        {[GRAVE_PIT.zN, GRAVE_PIT.zS].map((z, i) => (
          <mesh key={z} position={[0, PIT_Y / 2, z]} rotation={[0, i ? 0 : Math.PI, 0]}>
            <planeGeometry args={[HALF * 2, -PIT_Y]} />
            <meshLambertMaterial color="#141220" side={THREE.DoubleSide} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * HALF, PIT_Y / 2, pitZ]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[pitD, -PIT_Y]} />
            <meshLambertMaterial color="#100e18" side={THREE.DoubleSide} />
          </mesh>
        ))}
        {/* lip stones along both edges */}
        {Array.from({ length: 16 }, (_, i) => -HALF + 1.5 + i * ((HALF * 2 - 3) / 15)).flatMap((x, i) =>
          [GRAVE_PIT.zN + 0.5, GRAVE_PIT.zS - 0.5].map((z, j) => (
            <mesh key={`${i}-${j}`} geometry={rockGeo(0.7, (i * 7 + j) % 5)} position={[x, 0.05, z]} scale={[1.3, 0.35, 0.7]}>
              <meshLambertMaterial color="#5a566c" />
            </mesh>
          )),
        )}
        {/* candles on the lips and the watcher statue with its lamp at the far side */}
        {[-18, -9, 9, 18].map((x) => (
          <group key={x} position={[x, 0, GRAVE_PIT.zN + 1.6]}>
            <mesh geometry={candle}>
              <meshLambertMaterial color="#d8d0b8" />
            </mesh>
          </group>
        ))}
        <group position={[-14, 0, ZS - 1.2]}>
          <mesh geometry={statue}>
            <meshLambertMaterial color="#6a667c" />
          </mesh>
        </group>
        <group position={[14, 0, ZS - 1.2]}>
          <mesh geometry={statue}>
            <meshLambertMaterial color="#6a667c" />
          </mesh>
        </group>
      </StaticMerge>
      {/* the unseen stones */}
      <instancedMesh ref={inst} args={[tileGeo, undefined, tiles.length]} frustumCulled={false}>
        <meshLambertMaterial color="#ffffff" />
      </instancedMesh>
      {/* blue grave-fires over each turn of the path */}
      {fires.map((p, i) => (
        <mesh key={i} ref={(el) => void (fireRefs.current[i] = el)} geometry={flame} position={[p.x, 0.9, p.z]}>
          <meshBasicMaterial color="#8ab8ff" transparent opacity={0.85} depthWrite={false} />
        </mesh>
      ))}
      {[-18, -9, 9, 18].map((x, i) => (
        <mesh key={x} ref={(el) => void (fireRefs.current[fires.length + i] = el)} geometry={flame} position={[x, 0.72, GRAVE_PIT.zN + 1.6]} scale={0.6}>
          <meshBasicMaterial color="#9ac4ff" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      ))}
      {[-14, 14].map((x, i) => (
        <mesh key={x} ref={(el) => void (fireRefs.current[fires.length + 4 + i] = el)} geometry={flame} position={[x, 4.4, ZS - 1.2]} scale={0.8}>
          <meshBasicMaterial color="#9ac4ff" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      ))}
      {/* low mist drifting in the pit */}
      <group ref={mist} position={[0, 0, pitZ]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, (i - 1) * 7]}>
            <planeGeometry args={[HALF * 2.2, 12]} />
            <meshBasicMaterial color="#2a2a48" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// =================================================================================================================
// BLUE LAKE — the Tide Hall
// =================================================================================================================
function LakeRoom() {
  const waterM = useRef<THREE.Mesh>(null);
  const waterMat = useRef<THREE.MeshLambertMaterial>(null);
  const raft = useRef<THREE.Group>(null);
  const crys = useRef<(THREE.Mesh | null)[]>([]);
  const crysMat = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  const flash = useRef([0, 0]);
  const falls = useRef<THREE.Group>(null);
  const post = useMemo(() => pillarGeo(POST_R * 0.9, 2.9, 1.2), []);
  const crystal = useMemo(() => crystalGeo(0.42, 1.5), []);
  const raftGeo = useMemo(() => {
    const pts = [new THREE.Vector2(0, -0.2), new THREE.Vector2(RAFT.r - 0.1, -0.2), new THREE.Vector2(RAFT.r, -0.05), new THREE.Vector2(RAFT.r, 0.12), new THREE.Vector2(RAFT.r - 0.2, 0.15), new THREE.Vector2(0, 0.15)];
    return new THREE.LatheGeometry(pts, 24);
  }, []);
  const coral = useMemo(() => {
    const out: { x: number; z: number; s: number; c: string; k: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const x = (Math.sin(i * 91.7) * 0.5) * (HALF * 2 - 4);
      const z = BASIN.zS + 1.5 + ((Math.sin(i * 37.3) + 1) / 2) * (BASIN.zN - BASIN.zS - 3);
      if (Math.abs(x) < RAMP.hw + 1 && z > RAMP.z1 - 2) continue;
      if (Math.hypot(x - RAFT.x, z - RAFT.z) < RAFT.r + 1.2) continue;
      if (LAKE_POSTS.some((p) => Math.hypot(x - p.x, z - p.z) < 1.4)) continue;
      out.push({ x, z, s: 0.5 + ((i * 13) % 7) / 9, c: ["#f08a7a", "#f4b860", "#e070a0", "#7ad0c0"][i % 4]!, k: i });
    }
    return out;
  }, []);
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const t = clock.elapsedTime;
    const was = sig.water;
    sig.water = stepWater(sig.water, sig.waterTarget, dt);
    const moving = Math.abs(sig.water - was) > 1e-4;
    // standing on the raft (and not jumping off it)
    const standRaft = onRaft(live.x, live.z) && live.y > raftTop(sig.water) - 0.45 && live.y < raftTop(sig.water) + 1.2;
    // the water rose round him and he isn't on the raft: the tide carries him back to the steps
    if (inBasin(live.x, live.z) && !standRaft && tooDeep(sig.water, lakeFloor(live.x, live.z, sig.water)) && !live.warpTo) {
      backToDoor("The water rose round you! Back to the steps. Ride the raft up instead.", false);
      sfx.splash();
    }
    sig.wasOnRaft = standRaft;
    const toggle = (i: number) => {
      const goLow = sig.waterTarget > (WATER_HIGH + WATER_LOW) / 2;
      sig.waterTarget = goLow ? WATER_LOW : WATER_HIGH;
      flash.current[i] = 1;
      sfx.chime();
      sfx.grind();
      live.hint = goLow ? "Glug... the water is draining away!" : standRaft ? "The water rises, and the raft floats you up!" : "The water is filling the hall again!";
    };
    if (freshHit("lakeN", CRYSTAL_N.x, CRYSTAL_N.z, 0.75)) toggle(0);
    if (freshHit("lakeR", CRYSTAL_RAFT.x, CRYSTAL_RAFT.z, 0.75)) toggle(1);
    if (!sig.solved && live.z < BASIN.zS - 1.2 && live.z > ZS - 6 && live.y > -0.4) markSolved("lake", "Over the Tide Hall! Strike a crystal any time to move the water.");
    if (waterM.current) {
      waterM.current.position.y = sig.water + Math.sin(t * 1.3) * 0.02;
      waterM.current.visible = sig.water > BASIN.bed + 0.06;
    }
    if (waterMat.current) waterMat.current.opacity = 0.62 + Math.sin(t * 0.8) * 0.04;
    if (raft.current) {
      raft.current.position.y = raftTop(sig.water) - 0.15 + (sig.water > BASIN.bed + 0.3 ? Math.sin(t * 1.7) * 0.025 : 0);
      raft.current.rotation.y += dt * (moving ? 0.25 : 0.03);
    }
    for (let i = 0; i < 2; i++) {
      flash.current[i] = Math.max(0, flash.current[i]! - dt * 1.6);
      const m = crysMat.current[i];
      if (m) m.emissiveIntensity = 0.55 + flash.current[i]! * 1.6 + Math.sin(t * 2 + i) * 0.1;
      const c = crys.current[i];
      if (c) c.rotation.y += dt * (0.5 + flash.current[i]! * 6);
    }
    if (falls.current) {
      falls.current.visible = moving && sig.waterTarget > sig.water;
      falls.current.children.forEach((c, i) => (c.position.y = 3.2 + ((t * 2 + i) % 1) * 0.05));
    }
  });
  const bz = (BASIN.zN + BASIN.zS) / 2;
  const bd = BASIN.zN - BASIN.zS;
  return (
    <group>
      <StaticMerge>
        {/* basin bed, sandy with shells, and its stone sides */}
        <mesh position={[0, BASIN.bed, bz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[HALF * 2, bd]} />
          <meshLambertMaterial color="#c8b48a" />
        </mesh>
        {[BASIN.zN, BASIN.zS].map((z, i) => (
          <mesh key={z} position={[0, BASIN.bed / 2, z]} rotation={[0, i ? 0 : Math.PI, 0]}>
            <planeGeometry args={[HALF * 2, -BASIN.bed]} />
            <meshLambertMaterial color="#3e7f96" side={THREE.DoubleSide} />
          </mesh>
        ))}
        {/* the ramp down on the middle line */}
        <mesh position={[0, BASIN.bed / 2, (RAMP.z0 + RAMP.z1) / 2]} rotation={[-Math.PI / 2 + Math.atan2(-BASIN.bed, RAMP.z0 - RAMP.z1), 0, 0]}>
          <planeGeometry args={[RAMP.hw * 2, Math.hypot(RAMP.z0 - RAMP.z1, BASIN.bed)]} />
          <meshLambertMaterial color="#d8e4dc" side={THREE.DoubleSide} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={slabGeo(0.5, 0.6, RAMP.z0 - RAMP.z1 + 0.6, 0.08)} position={[s * (RAMP.hw + 0.25), BASIN.bed, (RAMP.z0 + RAMP.z1) / 2]}>
            <meshLambertMaterial color="#e8f0e8" />
          </mesh>
        ))}
        {/* posts standing in the water; the tide gauge (three white rings) on the first */}
        {LAKE_POSTS.map((p, i) => (
          <mesh key={i} geometry={post} position={[p.x, BASIN.bed, p.z]}>
            <meshLambertMaterial color="#e0dccb" />
          </mesh>
        ))}
        {[WATER_LOW + 0.05, (WATER_HIGH + WATER_LOW) / 2, WATER_HIGH].map((y, i) => (
          <mesh key={i} position={[LAKE_POSTS[1]!.x, y, LAKE_POSTS[1]!.z]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[POST_R * 0.95, 0.05, 6, 16]} />
            <meshLambertMaterial color={i === 2 ? "#3a8ad0" : "#ffffff"} />
          </mesh>
        ))}
        {/* the north crystal's pedestal */}
        <mesh geometry={pillarGeo(0.42, 1.0, 1.4)} position={[CRYSTAL_N.x, 0, CRYSTAL_N.z]}>
          <meshLambertMaterial color="#e0dccb" />
        </mesh>
        {/* coral and shells on the bed */}
        {coral.map((c) => (
          <group key={c.k} position={[c.x, BASIN.bed, c.z]} rotation={[0, c.k, 0]} scale={c.s}>
            {[0, 1, 2].map((j) => (
              <mesh key={j} position={[(j - 1) * 0.22, 0.35 + j * 0.05, 0]} rotation={[0, 0, (j - 1) * 0.45]}>
                <coneGeometry args={[0.12, 0.8 + j * 0.15, 5]} />
                <meshLambertMaterial color={c.c} />
              </mesh>
            ))}
          </group>
        ))}
        {/* far bank landing stones, and shell lamps on the two banks */}
        {[-16, -8, 8, 16].flatMap((x) =>
          [BASIN.zN + 1.2, BASIN.zS - 1.4].map((z) => (
            <mesh key={`${x}${z}`} geometry={pillarGeo(0.22, 1.3, 1.5)} position={[x, 0, z]}>
              <meshLambertMaterial color="#f0e0d0" />
            </mesh>
          )),
        )}
      </StaticMerge>
      {[-16, -8, 8, 16].flatMap((x) =>
        [BASIN.zN + 1.2, BASIN.zS - 1.4].map((z) => (
          <mesh key={`l${x}${z}`} position={[x, 1.45, z]} geometry={crystalGeo(0.16, 0.42)}>
            <meshLambertMaterial color="#bfefff" emissive="#60c0f0" emissiveIntensity={0.9} />
          </mesh>
        )),
      )}
      {/* the raft */}
      <group ref={raft} position={[RAFT.x, raftTop(WATER_HIGH) - 0.15, RAFT.z]}>
        <mesh geometry={raftGeo} castShadow receiveShadow>
          <meshLambertMaterial color="#9a6a3a" />
        </mesh>
        {[-0.9, -0.3, 0.3, 0.9].map((x) => (
          <mesh key={x} position={[x, 0.155, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.06, RAFT.r * 1.7]} />
            <meshLambertMaterial color="#5a3a1c" />
          </mesh>
        ))}
      </group>
      {/* the two tide crystals */}
      {[CRYSTAL_N, CRYSTAL_RAFT].map((p, i) => (
        <mesh key={i} ref={(el) => void (crys.current[i] = el)} geometry={crystal} position={[p.x, i ? BASIN.bed + 2.95 : 1.05, p.z]}>
          <meshLambertMaterial ref={(el) => void (crysMat.current[i] = el)} color="#a8f0ff" emissive="#30b0e8" emissiveIntensity={0.6} />
        </mesh>
      ))}
      {/* the water */}
      <mesh ref={waterM} position={[0, WATER_HIGH, bz]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF * 2, bd]} />
        <meshLambertMaterial ref={waterMat} color="#2a8ab8" emissive="#0a4a70" emissiveIntensity={0.35} transparent opacity={0.62} depthWrite={false} />
      </mesh>
      {/* inflow spouts on the side walls while it fills */}
      <group ref={falls} visible={false}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (HALF - 0.2), 3.2, bz]} rotation={[0, s * -Math.PI / 2, 0]}>
            <planeGeometry args={[3, 6.4]} />
            <meshBasicMaterial color="#cfefff" transparent opacity={0.55} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}


// =================================================================================================================
// WASTE — the Hall of Sinking Sand
// =================================================================================================================
function WasteRoom() {
  const padGeo = useMemo(() => {
    const pts = [new THREE.Vector2(0, -0.15), new THREE.Vector2(1.9, -0.15), new THREE.Vector2(2.05, 0), new THREE.Vector2(2.0, 0.18), new THREE.Vector2(0, 0.18)];
    return new THREE.LatheGeometry(pts, 20);
  }, []);
  const gong = useMemo(() => {
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(0.85, 0.15), new THREE.Vector2(0.9, 0.9), new THREE.Vector2(0.7, 1.05), new THREE.Vector2(0, 1.1)];
    return new THREE.LatheGeometry(pts, 16);
  }, []);
  const flash = useRef(0);
  const sand = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const t = clock.elapsedTime;
    flash.current = Math.max(0, flash.current - dt);
    const hard = sig.timer > 0 || sig.solved;
    if (inWastePit(live.x, live.z) && !hard && !onWastePad(live.x, live.z)) {
      sig.sink = 0.55;
      if (live.y < FALL_Y && !live.warpTo) backToDoor(sig.falls < 1 ? "The sand swallowed you! Stick to the stone pads, or strike the sun gong." : "Down in the sand again. Pad to pad — or ring the gong.", true);
    }
    if (freshHit("wasteGong", WASTE_GONG.x, WASTE_GONG.z, 0.9)) {
      sig.timer = WASTE_HARD_T;
      flash.current = 1;
      sfx.chime();
      sfx.grind();
      live.hint = "The sand hardens under the sun's ring!";
    }
    if (!sig.solved && live.z < WASTE_PIT.zS - 0.8 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("waste", "Across the sinking sand! The pads stay firm now.");
    if (sand.current) {
      const m = sand.current.material as THREE.MeshLambertMaterial;
      m.color.set(hard ? "#c4a06a" : "#c8a060");
      sand.current.position.y = hard ? -0.05 : -0.35 + Math.sin(t * 1.2) * 0.02;
    }
  });
  const pitZ = (WASTE_PIT.zN + WASTE_PIT.zS) / 2;
  const pitD = WASTE_PIT.zN - WASTE_PIT.zS;
  return (
    <group>
      <mesh ref={sand} position={[0, -0.35, pitZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[HALF * 2, pitD]} />
        <meshLambertMaterial color="#c8a060" />
      </mesh>
      <StaticMerge>
        {[WASTE_PIT.zN, WASTE_PIT.zS].map((z, i) => (
          <mesh key={z} position={[0, -1.2, z]} rotation={[0, i ? 0 : Math.PI, 0]}>
            <planeGeometry args={[HALF * 2, 2.4]} />
            <meshLambertMaterial color="#8a6238" side={THREE.DoubleSide} />
          </mesh>
        ))}
        {WASTE_PADS.map((p, i) => (
          <mesh key={i} geometry={padGeo} position={[p.x, 0, p.z]} scale={[p.r / 2, 1, p.r / 2]}>
            <meshLambertMaterial color="#e8d2a8" />
          </mesh>
        ))}
        <mesh geometry={pillarGeo(0.35, 1.2, 1.3)} position={[WASTE_GONG.x, 0, WASTE_GONG.z]}>
          <meshLambertMaterial color="#8a6a40" />
        </mesh>
        {[-16, -8, 8, 16].flatMap((x) =>
          [WASTE_PIT.zN + 1.4, WASTE_PIT.zS - 1.4].map((z) => (
            <mesh key={`${x}${z}`} geometry={rockGeo(0.9, Math.abs(x + z) % 5)} position={[x, 0.1, z]} scale={[1.2, 0.5, 0.9]}>
              <meshLambertMaterial color="#b88848" />
            </mesh>
          )),
        )}
      </StaticMerge>
      <mesh geometry={gong} position={[WASTE_GONG.x, 1.15, WASTE_GONG.z]}>
        <meshLambertMaterial color="#e8c050" emissive="#a08020" emissiveIntensity={0.55 + flash.current * 1.4} />
      </mesh>
    </group>
  );
}

// =================================================================================================================
// FEN — the Reed Gate Causeway
// =================================================================================================================
function FenRoom() {
  const bloom = useMemo(() => crystalGeo(0.38, 1.35), []);
  const flash = useRef([0, 0, 0]);
  const gateRefs = useRef<(THREE.Group | null)[]>([]);
  const bloomMat = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    if (Math.abs(live.x) > FEN_WALK_HW && inZone(live.x, live.z) && live.z < -128 && live.z > -154) sig.sink = 0.25;
    FEN_BLOOMS.forEach((b, i) => {
      flash.current[i] = Math.max(0, flash.current[i]! - dt * 1.5);
      if (freshHit(`fen${i}`, b.x, b.z, 0.7)) {
        if (!fenGateOpen(i, sig.mask, sig.solved)) {
          sig.mask |= 1 << i;
          flash.current[i] = 1;
          sfx.chime();
          sfx.grind();
          live.hint = i === 0 ? "The first reed gate folds down!" : i === 1 ? "The middle reeds part!" : "The last reed gate opens!";
        }
      }
      const m = bloomMat.current[i];
      if (m) m.emissiveIntensity = 0.5 + flash.current[i]! * 1.5 + (fenGateOpen(i, sig.mask, sig.solved) ? 0.35 : 0);
      const g = gateRefs.current[i];
      if (g) g.visible = !fenGateOpen(i, sig.mask, sig.solved);
    });
    if (!sig.solved && live.z < -152.5 && live.z > ZS - 6 && Math.abs(live.x) < FEN_WALK_HW + 1 && live.y > -0.5) markSolved("fen", "Down the reed causeway! The blooms stay open.");
  });
  return (
    <group>
      <StaticMerge>
        {Array.from({ length: 18 }, (_, i) => {
          const z = ZN - 1 - i * 1.7;
          return (
            <mesh key={i} geometry={slabGeo(FEN_WALK_HW * 2, 0.28, 1.55, 0.06)} position={[0, 0.02, z]}>
              <meshLambertMaterial color={i % 2 ? "#8a6a3a" : "#7a5a30"} />
            </mesh>
          );
        })}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * ((FEN_WALK_HW + HALF) / 2), -0.55, -141]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[HALF - FEN_WALK_HW, 26]} />
            <meshLambertMaterial color="#3a8a78" transparent opacity={0.7} depthWrite={false} />
          </mesh>
        ))}
        {Array.from({ length: 10 }, (_, i) =>
          [-1, 1].map((s) => (
            <mesh key={`${i}${s}`} position={[s * (FEN_WALK_HW + 0.35), 0, ZN - 2 - i * 3.1]}>
              <cylinderGeometry args={[0.08, 0.1, 2.4, 5]} />
              <meshLambertMaterial color="#5a8040" />
            </mesh>
          )),
        )}
        {FEN_BLOOMS.map((b, i) => (
          <mesh key={i} geometry={pillarGeo(0.32, 0.9, 1.4)} position={[b.x, 0, b.z]}>
            <meshLambertMaterial color="#d8e8d0" />
          </mesh>
        ))}
      </StaticMerge>
      {FEN_GATES.map((z, i) => (
        <group key={i} ref={(el) => void (gateRefs.current[i] = el)} position={[0, 0, z]} visible={!fenGateOpen(i, sig.mask, sig.solved)}>
          {Array.from({ length: 9 }, (_, j) => (
            <mesh key={j} position={[-FEN_WALK_HW + 0.4 + j * 0.7, 1.2, 0]}>
              <cylinderGeometry args={[0.07, 0.09, 2.4, 5]} />
              <meshLambertMaterial color="#6a9a50" />
            </mesh>
          ))}
        </group>
      ))}
      {FEN_BLOOMS.map((b, i) => (
        <mesh key={i} geometry={bloom} position={[b.x, 0.95, b.z]}>
          <meshLambertMaterial ref={(el) => void (bloomMat.current[i] = el)} color="#70d090" emissive="#30a060" emissiveIntensity={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// =================================================================================================================
// SPIRE — the Frost Lattice
// =================================================================================================================
function SpireRoom() {
  useFrame(() => {
    if (inZone(live.x, live.z) && !onSpireWarm(live.x, live.z) && !inSpireCrack(live.x, live.z)) sig.ice = true;
    if (inSpireCrack(live.x, live.z) && !onSpireWarm(live.x, live.z) && live.y < FALL_Y && !live.warpTo) {
      backToDoor(sig.falls < 1 ? "Through the ice! Keep to the warm stone beams." : "The crack took you. Follow the warm lattice.", true);
    }
    if (!sig.solved && live.z < -152.5 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("spire", "Over the frost lattice! The ice stays kind now.");
  });
  const beamGeo = useMemo(() => slabGeo(SPIRE_WARM_HW * 2, 0.35, 2.2, 0.08), []);
  const beams = useMemo(() => {
    const out: { x: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < SPIRE_WARM.length - 1; i++) {
      const a = SPIRE_WARM[i]!;
      const b = SPIRE_WARM[i + 1]!;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(len / 2.0));
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n;
        out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw });
      }
    }
    return out;
  }, []);
  return (
    <group>
      <StaticMerge>
        {/* icy sheet */}
        <mesh position={[0, -0.04, (ZN + ZS) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[HALF * 2, ZN - ZS]} />
          <meshLambertMaterial color="#b8d8e8" transparent opacity={0.85} />
        </mesh>
        {SPIRE_CRACKS.map((c, i) => (
          <group key={i}>
            <mesh position={[c.x, PIT_Y - 0.4, c.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[c.hx * 2, c.hz * 2]} />
              <meshLambertMaterial color="#060810" />
            </mesh>
            <mesh position={[c.x, -0.5, c.z]}>
              <boxGeometry args={[c.hx * 2, 1.0, c.hz * 2]} />
              <meshLambertMaterial color="#4a6070" transparent opacity={0.35} depthWrite={false} />
            </mesh>
          </group>
        ))}
        {beams.map((b, i) => (
          <mesh key={i} geometry={beamGeo} position={[b.x, 0.02, b.z]} rotation={[0, b.yaw, 0]}>
            <meshLambertMaterial color="#e8f0f4" />
          </mesh>
        ))}
        {[-18, -9, 9, 18].map((x) => (
          <mesh key={x} geometry={pillarGeo(0.4, 2.6, 1.2)} position={[x, 0, ZN - 1]}>
            <meshLambertMaterial color="#d0e4f0" />
          </mesh>
        ))}
      </StaticMerge>
    </group>
  );
}

// =================================================================================================================
// HOLLOW — the Ember Gate
// =================================================================================================================
function HollowRoom() {
  const ember = useMemo(() => crystalGeo(0.4, 1.4), []);
  const flash = useRef([0, 0, 0]);
  const gateRefs = useRef<(THREE.Mesh | null)[]>([]);
  const emberMat = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    if (inHollowLava(live.x, live.z) && live.y < FALL_Y && !live.warpTo) {
      backToDoor(sig.falls < 1 ? "Into the ember gutter! Stick to the ash stones." : "The lava took you. Stone to stone.", true);
    }
    HOLLOW_EMBERS.forEach((e, i) => {
      flash.current[i] = Math.max(0, flash.current[i]! - dt * 1.5);
      if (freshHit(`hollow${i}`, e.x, e.z, 0.7)) {
        if (sig.solved) return;
        if (sig.step === i) {
          sig.step = i + 1;
          flash.current[i] = 1;
          sfx.chime();
          sfx.grind();
          live.hint = i === 0 ? "The first flame curtain dies!" : i === 1 ? "The middle fire folds away!" : "The last ember gate falls!";
        } else if (sig.step < i) {
          sfx.thud();
          live.hint = "The embers want the near crystal first.";
        }
      }
      const m = emberMat.current[i];
      if (m) m.emissiveIntensity = 0.55 + flash.current[i]! * 1.5;
      const g = gateRefs.current[i];
      if (g) g.visible = !hollowGateOpen(i, sig.step, sig.solved);
    });
    if (!sig.solved && live.z < -152.8 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("hollow", "Through the ember gates! The ash way stays clear.");
  });
  const lz = (HOLLOW_LAVA.zN + HOLLOW_LAVA.zS) / 2;
  const ld = HOLLOW_LAVA.zN - HOLLOW_LAVA.zS;
  return (
    <group>
      <StaticMerge>
        <mesh position={[0, PIT_Y - 0.5, lz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALF * 2, ld]} />
          <meshLambertMaterial color="#1a0602" />
        </mesh>
        <mesh position={[0, -0.8, lz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALF * 2, ld]} />
          <meshLambertMaterial color="#e06020" emissive="#a03008" emissiveIntensity={0.7} transparent opacity={0.85} depthWrite={false} />
        </mesh>
        {HOLLOW_STONES.map((p, i) => (
          <mesh key={i} geometry={slabGeo(p.r * 2, 0.45, p.r * 2, 0.1)} position={[p.x, 0, p.z]}>
            <meshLambertMaterial color="#6a5040" />
          </mesh>
        ))}
        {HOLLOW_EMBERS.map((e, i) => (
          <mesh key={i} geometry={pillarGeo(0.34, 1.0, 1.35)} position={[e.x, 0, e.z]}>
            <meshLambertMaterial color="#8a4030" />
          </mesh>
        ))}
      </StaticMerge>
      {HOLLOW_GATES.map((z, i) => (
        <mesh key={i} ref={(el) => void (gateRefs.current[i] = el)} position={[0, 1.6, z]} visible={!hollowGateOpen(i, sig.step, sig.solved)}>
          <planeGeometry args={[10, 3.2]} />
          <meshBasicMaterial color="#ff6020" transparent opacity={0.55} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {HOLLOW_EMBERS.map((e, i) => (
        <mesh key={i} geometry={ember} position={[e.x, 1.05, e.z]}>
          <meshLambertMaterial ref={(el) => void (emberMat.current[i] = el)} color="#ff8040" emissive="#e04010" emissiveIntensity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

// =================================================================================================================
// VAULT — the Drawbridge Vault
// =================================================================================================================
function VaultRoom() {
  const chain = useMemo(() => crystalGeo(0.4, 1.45), []);
  const flash = useRef(0);
  const bridgeG = useRef<THREE.Group>(null);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    flash.current = Math.max(0, flash.current - dt);
    if (inVaultChasm(live.x, live.z) && !(sig.bridge || sig.solved) && live.y < FALL_Y && !live.warpTo) {
      backToDoor(sig.falls < 1 ? "Into the coin vault! Strike the chain crystal to drop the bridge." : "The chasm again. Ring the chain.", true);
    }
    if (freshHit("vaultChain", VAULT_CHAIN.x, VAULT_CHAIN.z, 0.8)) {
      if (!sig.bridge) {
        sig.bridge = true;
        flash.current = 1;
        sfx.chime();
        sfx.grind();
        live.hint = "The drawbridge thunders down!";
      }
    }
    if (!sig.solved && live.z < VAULT_CHASM.zS - 0.8 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("vault", "Over the drawbridge! The oak stays down.");
    if (bridgeG.current) {
      const want = sig.bridge || sig.solved ? 0 : -Math.PI / 2.2;
      bridgeG.current.rotation.x += (want - bridgeG.current.rotation.x) * (1 - Math.exp(-dt * 4));
    }
  });
  const cz = (VAULT_CHASM.zN + VAULT_CHASM.zS) / 2;
  const cd = VAULT_CHASM.zN - VAULT_CHASM.zS;
  return (
    <group>
      <StaticMerge>
        <mesh position={[0, PIT_Y - 0.5, cz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALF * 2, cd]} />
          <meshLambertMaterial color="#0a0812" />
        </mesh>
        {/* coin glints on the chasm walls */}
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} position={[((i % 2) * 2 - 1) * (HALF - 0.4), -1.5 - (i % 3) * 0.8, VAULT_CHASM.zN - 1.5 - i * 1.3]} rotation={[0, Math.PI / 2, 0]}>
            <circleGeometry args={[0.22, 10]} />
            <meshLambertMaterial color="#e8c860" emissive="#a08020" emissiveIntensity={0.6} />
          </mesh>
        ))}
        <mesh geometry={pillarGeo(0.4, 1.1, 1.4)} position={[VAULT_CHAIN.x, 0, VAULT_CHAIN.z]}>
          <meshLambertMaterial color="#d8c8a0" />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={slabGeo(1.2, 1.4, 2.2, 0.1)} position={[s * (VAULT_BRIDGE_HW + 1.4), 0.2, VAULT_CHASM.zN + 0.8]}>
            <meshLambertMaterial color="#6a5848" />
          </mesh>
        ))}
      </StaticMerge>
      <group ref={bridgeG} position={[0, 0.05, VAULT_CHASM.zN]}>
        <mesh geometry={slabGeo(VAULT_BRIDGE_HW * 2, 0.35, cd + 0.4, 0.08)} position={[0, 0, -cd / 2]}>
          <meshLambertMaterial color="#8a6238" />
        </mesh>
        {[-1.2, 0, 1.2].map((x) => (
          <mesh key={x} position={[x, 0.2, -cd / 2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.08, cd]} />
            <meshLambertMaterial color="#5a3a1c" />
          </mesh>
        ))}
      </group>
      <mesh geometry={chain} position={[VAULT_CHAIN.x, 1.15, VAULT_CHAIN.z]}>
        <meshLambertMaterial color="#e8d080" emissive="#c0a030" emissiveIntensity={0.55 + flash.current * 1.5} />
      </mesh>
    </group>
  );
}

// =================================================================================================================
// ECHO — the Silent Choir
// =================================================================================================================
function EchoRoom() {
  const bell = useMemo(() => {
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0.62, 0.2), new THREE.Vector2(0.5, 0.9), new THREE.Vector2(0.2, 1.15), new THREE.Vector2(0, 1.2)];
    return new THREE.LatheGeometry(pts, 14);
  }, []);
  const flash = useRef([0, 0, 0]);
  const barrier = useRef<THREE.Mesh>(null);
  const bellMat = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  const lampMat = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    ECHO_BELLS.forEach((b, i) => {
      flash.current[i] = Math.max(0, flash.current[i]! - dt * 1.4);
      if (freshHit(`echo${i}`, b.x, b.z, 0.75)) {
        if (sig.solved) return;
        const want = ECHO_ORDER[sig.step] ?? -1;
        flash.current[i] = 1;
        if (i === want) {
          sig.step += 1;
          sfx.chime();
          live.hint = sig.step >= ECHO_ORDER.length ? "The choir is whole — the barrier fades!" : "A true note! Keep the order the lamps show.";
          if (sig.step >= ECHO_ORDER.length) sfx.grind();
        } else {
          sig.step = 0;
          sfx.thud();
          live.hint = "Wrong bell — the choir resets. Watch the wall lamps.";
        }
      }
      const m = bellMat.current[i];
      if (m) m.emissiveIntensity = 0.45 + flash.current[i]! * 1.6;
    });
    ECHO_ORDER.forEach((_, orderI) => {
      const m = lampMat.current[orderI];
      if (m) m.emissiveIntensity = 0.7 + (sig.step > orderI ? 0.6 : 0);
    });
    if (barrier.current) barrier.current.visible = echoBarrierUp(sig.step, sig.solved);
    if (!sig.solved && !echoBarrierUp(sig.step, sig.solved) && live.z < -152 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) {
      markSolved("echo", "Through the Silent Choir! The bells remember.");
    }
  });
  return (
    <group>
      <StaticMerge>
        {ECHO_BELLS.map((b, i) => (
          <mesh key={i} geometry={pillarGeo(0.28, 2.8, 1.15)} position={[b.x, 0, b.z]}>
            <meshLambertMaterial color="#4a4060" />
          </mesh>
        ))}
      </StaticMerge>
      {ECHO_ORDER.map((_, orderI) => (
        <mesh key={orderI} geometry={crystalGeo(0.18, 0.45)} position={[-6 + orderI * 6, 3.2, ZN - 0.5]}>
          <meshLambertMaterial ref={(el) => void (lampMat.current[orderI] = el)} color="#c8a0ff" emissive="#8040e0" emissiveIntensity={0.7} />
        </mesh>
      ))}
      <mesh ref={barrier} position={[0, 2.2, ECHO_BARRIER_Z]} visible={echoBarrierUp(sig.step, sig.solved)}>
        <planeGeometry args={[HALF * 2 - 2, 4.4]} />
        <meshBasicMaterial color="#6040a0" transparent opacity={0.4} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {ECHO_BELLS.map((b, i) => (
        <mesh key={i} geometry={bell} position={[b.x, 2.5, b.z]}>
          <meshLambertMaterial ref={(el) => void (bellMat.current[i] = el)} color="#d0c0f0" emissive="#8060c0" emissiveIntensity={0.45} />
        </mesh>
      ))}
    </group>
  );
}

// =================================================================================================================
// RIDGE — the Gale Pass
// =================================================================================================================
function RidgeRoom() {
  const vane = useRef<(THREE.Group | null)[]>([]);
  const gustT = useRef(0);
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const t = clock.elapsedTime;
    gustT.current += dt;
    RIDGE_VANES.forEach((v, i) => {
      if (freshHit(`ridge${i}`, v.x, v.z, 0.75)) {
        sig.wind *= -1;
        sfx.chime();
        live.hint = sig.wind > 0 ? "The gale swings east!" : "The gale swings west!";
      }
      const g = vane.current[i];
      if (g) g.rotation.y = sig.wind > 0 ? 0 : Math.PI;
    });
    if (inRidgeGale(live.x, live.z) && !sig.solved && gustT.current > 0.35) {
      gustT.current = 0;
      if (!live.knock) live.knock = { vx: sig.wind * 7.5, vz: 0, t: 0.18 };
    }
    if (inZone(live.x, live.z) && Math.abs(live.x) > RIDGE_RAIL && !live.warpTo) {
      backToDoor("The gale flung you to the rail! Walk the lee of the pillars, or flip a weathervane.", false);
    }
    if (!sig.solved && live.z < -152.5 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("ridge", "Through the gale pass! The wind eases.");
    void t;
  });
  return (
    <group>
      <StaticMerge>
        {RIDGE_COVER.map((c, i) => (
          <mesh key={i} geometry={pillarGeo(1.0, 4.2, 1.2)} position={[c.x, 0, c.z]}>
            <meshLambertMaterial color="#7a8a70" />
          </mesh>
        ))}
        {RIDGE_VANES.map((v, i) => (
          <mesh key={i} geometry={pillarGeo(0.3, 2.4, 1.2)} position={[v.x, 0, v.z]}>
            <meshLambertMaterial color="#c8d0b8" />
          </mesh>
        ))}
        {/* side rails */}
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={slabGeo(0.6, 1.1, ZN - ZS, 0.08)} position={[s * RIDGE_RAIL, 0.2, (ZN + ZS) / 2]}>
            <meshLambertMaterial color="#5a6a58" />
          </mesh>
        ))}
      </StaticMerge>
      {RIDGE_VANES.map((v, i) => (
        <group key={i} ref={(el) => void (vane.current[i] = el)} position={[v.x, 2.5, v.z]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[1.6, 0.12, 0.35]} />
            <meshLambertMaterial color="#e8e0c0" />
          </mesh>
          <mesh position={[0.7, 0, 0]}>
            <boxGeometry args={[0.5, 0.08, 0.8]} />
            <meshLambertMaterial color="#d0c890" />
          </mesh>
        </group>
      ))}
      {/* drifting gust streaks */}
      <mesh position={[sig.wind * 6, 1.8, (ZN + ZS) / 2]} rotation={[0, 0, 0]}>
        <planeGeometry args={[10, 3.5]} />
        <meshBasicMaterial color="#d0e0e8" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// =================================================================================================================
// GROVE — the Living Root Hall
// =================================================================================================================
function GroveRoom() {
  const bud = useMemo(() => crystalGeo(0.42, 1.2), []);
  const flash = useRef([0, 0]);
  const plugRefs = useRef<(THREE.Mesh | null)[]>([]);
  const budMat = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    GROVE_BUDS.forEach((b, i) => {
      flash.current[i] = Math.max(0, flash.current[i]! - dt * 1.5);
      if (freshHit(`grove${i}`, b.x, b.z, 0.75)) {
        if (!grovePlugOpen(i, sig.mask, sig.solved)) {
          sig.mask |= 1 << i;
          flash.current[i] = 1;
          sfx.chime();
          sfx.grind();
          live.hint = i === 0 ? "The first root plug curls back!" : "The far roots peel open!";
        }
      }
      const m = budMat.current[i];
      if (m) m.emissiveIntensity = 0.55 + flash.current[i]! * 1.5 + (grovePlugOpen(i, sig.mask, sig.solved) ? 0.3 : 0);
      const pl = plugRefs.current[i];
      if (pl) pl.visible = !grovePlugOpen(i, sig.mask, sig.solved);
    });
    if (!sig.solved && live.z < -152.5 && live.z > ZS - 6 && Math.abs(live.x) < 6 && live.y > -0.5) markSolved("grove", "Through the living roots! The path stays open.");
  });
  return (
    <group>
      <StaticMerge>
        <mesh position={[0, 0.02, (ZN + ZS) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[HALF * 1.6, ZN - ZS]} />
          <meshLambertMaterial color="#4a6a38" />
        </mesh>
        {GROVE_ROOTS.map((r, i) => (
          <mesh key={i} geometry={slabGeo(r.w, 2.8, r.d, 0.2)} position={[r.x, 0, r.z]}>
            <meshLambertMaterial color="#5a3e28" />
          </mesh>
        ))}
        {GROVE_BUDS.map((b, i) => (
          <mesh key={i} geometry={pillarGeo(0.3, 0.7, 1.5)} position={[b.x, 0, b.z]}>
            <meshLambertMaterial color="#6a8040" />
          </mesh>
        ))}
        {[-14, -4, 4, 14].map((x, i) => (
          <mesh key={i} position={[x, 3.6, ZN - 4 - i * 6]} rotation={[0.4, 0, 0]}>
            <coneGeometry args={[0.9, 1.6, 5]} />
            <meshLambertMaterial color="#3a7a30" />
          </mesh>
        ))}
      </StaticMerge>
      {GROVE_PLUGS.map((r, i) => (
        <mesh key={i} ref={(el) => void (plugRefs.current[i] = el)} geometry={slabGeo(r.w, 2.4, r.d, 0.18)} position={[r.x, 0, r.z]} visible={!grovePlugOpen(i, sig.mask, sig.solved)}>
          <meshLambertMaterial color="#3a6a28" />
        </mesh>
      ))}
      {GROVE_BUDS.map((b, i) => (
        <mesh key={i} geometry={bud} position={[b.x, 0.75, b.z]}>
          <meshLambertMaterial ref={(el) => void (budMat.current[i] = el)} color="#80d040" emissive="#40a020" emissiveIntensity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

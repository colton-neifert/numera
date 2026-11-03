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
  ENTRY,
  FALL_Y,
  GRAVE_PATH,
  GRAVE_PATH_HW,
  GRAVE_PIT,
  HALF,
  LAKE_POSTS,
  PIT_Y,
  POST_R,
  RAFT,
  RAMP,
  SIG_ATMOS,
  WATER_HIGH,
  WATER_LOW,
  ZN,
  ZS,
  graveReveal,
  inBasin,
  inGravePit,
  inZone,
  isSigWorld,
  lakeFloor,
  onRaft,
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
  sfx.chime();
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
  const look = worldId === "grave" ? { wall: "#2e2c3c", trim: "#4a4660", niche: "#14121c", h: 9 } : { wall: "#2f6e8a", trim: "#d8e8e0", niche: "#1a4a60", h: 8 };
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
        const k = graveReveal(Math.hypot(live.x - tl.x, live.z - tl.z), lantern, sig.solved);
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


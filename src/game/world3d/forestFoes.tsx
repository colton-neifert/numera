// Brief 20 phase 11 leftovers: Forest Temple dungeon foes for Sun Hollow (`cavern`).
// Thorn Pod = plant turret that pops up and spits seeds (reflect with shield to pop).
// Vine Creeper = slow vine snake you cut with the sword.
// iPad-cheap: merged materials / lamb mats, no realtime lights. Bloodless leaf/spore poofs.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, shieldFacing } from "../store";
import { sfx } from "../audio";
import { gentleHurt } from "../relics";
import { live } from "./live";
import { lamb } from "./mats";
import { puffAt } from "./fx";
import { roomZ } from "./dungeonLayout";
import type { WorldId } from "../types";

const ROOM_HALF = 28;
const HURT = 2;

export type PodSpot = { room: number; x: number; z: number; yaw: number };
export type CreeperSpot = { room: number; x0: number; z0: number; x1: number; z1: number; speed: number; phase: number };

/** Canopy Walk–ish mid dungeon rooms (brief §7.3): Thorn Pods spit seeds across rope-bridge halls. */
export const THORN_PODS: PodSpot[] = [
  { room: 6, x: -9, z: 4, yaw: Math.PI / 2 },
  { room: 6, x: 9, z: -5, yaw: -Math.PI / 2 },
  { room: 8, x: -8, z: 6, yaw: Math.PI / 2 },
  { room: 8, x: 8, z: -4, yaw: -Math.PI / 2 },
  { room: 8, x: 0, z: 10, yaw: Math.PI },
];

/** Slow vine snakes along the floor in vine / number / canopy rooms. */
export const VINE_CREEPERS: CreeperSpot[] = [
  { room: 4, x0: -10, z0: -6, x1: 10, z1: 6, speed: 1.6, phase: 0.2 },
  { room: 5, x0: -8, z0: 8, x1: 8, z1: -8, speed: 1.35, phase: 1.1 },
  { room: 7, x0: -11, z0: 0, x1: 11, z1: 4, speed: 1.5, phase: 0.6 },
  { room: 9, x0: -7, z0: -5, x1: 7, z1: 7, speed: 1.25, phase: 1.8 },
];

export const forestFoeStats = { podPops: 0, podStings: 0, seedBlocks: 0, creeperCuts: 0, creeperStings: 0 };

if (typeof window !== "undefined") {
  (window as unknown as { __forestFoes?: unknown }).__forestFoes = {
    forestFoeStats,
    pods: THORN_PODS,
    creepers: VINE_CREEPERS,
    creeperAt,
  };
}

export function creeperAt(c: CreeperSpot, t: number) {
  const dx = c.x1 - c.x0, dz = c.z1 - c.z0;
  const len = Math.hypot(dx, dz) || 1;
  const s = (t * c.speed + c.phase * len) % (2 * len);
  const u = s < len ? s / len : 2 - s / len;
  const dir = s < len ? 1 : -1;
  return {
    x: c.x0 + dx * u,
    z: roomZ(c.room) + c.z0 + dz * u,
    yaw: Math.atan2(dx * dir, dz * dir),
  };
}

function podWorld(p: PodSpot) {
  return { x: p.x, z: roomZ(p.room) + p.z };
}

function podGeo() {
  const stem = new THREE.CylinderGeometry(0.18, 0.28, 0.7, 7);
  const bulb = new THREE.SphereGeometry(0.55, 10, 8);
  bulb.scale(1, 1.15, 1);
  const mouth = new THREE.ConeGeometry(0.35, 0.55, 7);
  mouth.rotateX(Math.PI);
  const leaf = new THREE.ConeGeometry(0.28, 0.7, 5);
  return { stem, bulb, mouth, leaf };
}

function creeperGeo() {
  const seg = new THREE.CylinderGeometry(0.22, 0.26, 0.85, 6);
  const head = new THREE.SphereGeometry(0.32, 8, 6);
  const leaf = new THREE.ConeGeometry(0.18, 0.45, 5);
  return { seg, head, leaf };
}

function ThornPod({ spot, idx, alive }: { spot: PodSpot; idx: number; alive: React.MutableRefObject<boolean[]> }) {
  const g = useRef<THREE.Group>(null);
  const bulb = useRef<THREE.Group>(null);
  const geo = useMemo(podGeo, []);
  const bark = lamb("#3a6a28", { kind: "leaf" });
  const bud = lamb("#5a8a30", { kind: "leaf" });
  const mouth = lamb("#c44828", { kind: "leaf" });
  useFrame(() => {
    if (!g.current) return;
    const dbg = (window as unknown as { __forestFoes?: { podGroups?: THREE.Group[] } }).__forestFoes;
    if (dbg) (dbg.podGroups ??= [])[idx] = g.current;
    const w = podWorld(spot);
    const inRoom = Math.abs(live.z - w.z) < ROOM_HALF;
    const on = alive.current[idx] && inRoom;
    g.current.visible = on;
    if (!on) return;
    g.current.position.set(w.x, 0, w.z);
    g.current.rotation.y = spot.yaw;
    // pop up when the hero is near, duck when far
    const d = Math.hypot(live.x - w.x, live.z - w.z);
    const up = d < 14 ? Math.min(1, (14 - d) / 6) : 0.15;
    const bob = Math.sin(live.playT * 3 + idx) * 0.04;
    if (bulb.current) bulb.current.position.y = 0.55 + up * 0.55 + bob;
    g.current.scale.setScalar(0.85 + up * 0.25);
  });
  return (
    <group ref={g}>
      <mesh geometry={geo.stem} position={[0, 0.35, 0]}>{bark}</mesh>
      <group ref={bulb} position={[0, 0.9, 0]}>
        <mesh geometry={geo.bulb}>{bud}</mesh>
        <mesh geometry={geo.mouth} position={[0, 0.45, 0.15]}>{mouth}</mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={geo.leaf} position={[s * 0.45, 0.1, -0.1]} rotation={[0.4, 0, s * 0.9]}>{bark}</mesh>
        ))}
      </group>
    </group>
  );
}

function VineCreeper({ spot, idx, alive }: { spot: CreeperSpot; idx: number; alive: React.MutableRefObject<boolean[]> }) {
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(creeperGeo, []);
  const bark = lamb("#3e8a28", { kind: "leaf" });
  const tip = lamb("#b8e040", { kind: "leaf" });
  useFrame(() => {
    if (!g.current) return;
    const dbg = (window as unknown as { __forestFoes?: { creeperGroups?: THREE.Group[] } }).__forestFoes;
    if (dbg) (dbg.creeperGroups ??= [])[idx] = g.current;
    const p = creeperAt(spot, live.playT);
    const inRoom = Math.abs(live.z - p.z) < ROOM_HALF;
    const on = alive.current[idx] && inRoom;
    g.current.visible = on;
    if (!on) return;
    g.current.position.set(p.x, 0.2, p.z);
    g.current.rotation.y = p.yaw;
    g.current.position.y = 0.22 + Math.sin(live.playT * 4 + idx) * 0.05;
  });
  return (
    <group ref={g}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={geo.seg} position={[0, 0.15, -i * 0.7]} rotation={[Math.PI / 2, 0, 0]}>{bark}</mesh>
      ))}
      <mesh geometry={geo.head} position={[0, 0.25, 0.55]}>{tip}</mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={geo.leaf} position={[s * 0.28, 0.35, 0.2]} rotation={[0.2, 0, s * 1.1]}>{bark}</mesh>
      ))}
    </group>
  );
}

type Seed = { x: number; z: number; vx: number; vz: number; t: number; from: number };

export function ForestFoes({ worldId }: { worldId: WorldId }) {
  const pods = worldId === "cavern" ? THORN_PODS : [];
  const creepers = worldId === "cavern" ? VINE_CREEPERS : [];
  const podAlive = useRef<boolean[]>(pods.map(() => true));
  const creeperAlive = useRef<boolean[]>(creepers.map(() => true));
  const podAway = useRef<boolean[]>(pods.map(() => true));
  const creeperAway = useRef<boolean[]>(creepers.map(() => true));
  const seeds = useRef<Seed[]>([]);
  const cool = useRef(0);
  const spitCool = useRef<number[]>(pods.map(() => 1.5 + Math.random()));
  const toldPod = useRef(false);
  const toldCreeper = useRef(false);
  const seedMesh = useRef<THREE.InstancedMesh>(null);
  const seedGeo = useMemo(() => new THREE.SphereGeometry(0.18, 6, 5), []);
  const seedMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#c8e040" }),
    [],
  );
  const _m = useMemo(() => new THREE.Matrix4(), []);
  const _v = useMemo(() => new THREE.Vector3(), []);
  const _q = useMemo(() => new THREE.Quaternion(), []);
  const _s = useMemo(() => new THREE.Vector3(1, 1, 1), []);

  useFrame((_, rawDt) => {
    if (!pods.length && !creepers.length) return;
    const dt = Math.min(0.05, rawDt);
    cool.current = Math.max(0, cool.current - dt);

    // --- Thorn Pods: spit + shield reflect ---
    pods.forEach((spot, i) => {
      const w = podWorld(spot);
      const inRoom = Math.abs(live.z - w.z) < ROOM_HALF;
      if (!inRoom) {
        if (!podAway.current[i]) podAlive.current[i] = true;
        podAway.current[i] = true;
        return;
      }
      podAway.current[i] = false;
      if (!podAlive.current[i]) return;
      const d = Math.hypot(live.x - w.x, live.z - w.z);
      if (d < 12 && !toldPod.current) {
        toldPod.current = true;
        live.hint = "Thorn Pod! Raise your shield — the seed bounces back and pops it!";
      }
      spitCool.current[i] = Math.max(0, spitCool.current[i] - dt);
      if (d < 13 && d > 2.2 && spitCool.current[i] <= 0) {
        spitCool.current[i] = 2.4 + (i % 3) * 0.35;
        const dx = live.x - w.x, dz = live.z - w.z;
        const len = Math.hypot(dx, dz) || 1;
        seeds.current.push({
          x: w.x + (dx / len) * 0.7,
          z: w.z + (dz / len) * 0.7,
          vx: (dx / len) * 9.5,
          vz: (dz / len) * 9.5,
          t: 0,
          from: i,
        });
        if (seeds.current.length > 12) seeds.current.shift();
      }
      // sword can also cut a ducked pod if close
      if (live.swinging && live.swingU > 0.3 && live.swingU < 0.72 && d < 1.7) {
        podAlive.current[i] = false;
        forestFoeStats.podPops++;
        sfx.material("grass", true);
        puffAt(w.x, w.z, 1.0, false);
      }
    });

    // seed flight
    const next: Seed[] = [];
    for (const s of seeds.current) {
      s.t += dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      if (s.t > 2.4) continue;
      const d = Math.hypot(live.x - s.x, live.z - s.z);
      if (d < 0.85) {
        const facing = shieldFacing(s.x, s.z);
        if (useGame.getState().hasShield && facing) {
          // reflect back at the pod
          forestFoeStats.seedBlocks++;
          sfx.block();
          const pod = pods[s.from];
          if (pod && podAlive.current[s.from]) {
            podAlive.current[s.from] = false;
            forestFoeStats.podPops++;
            const w = podWorld(pod);
            sfx.material("grass", true);
            puffAt(w.x, w.z, 1.1, false);
            live.hint = "The seed popped the Thorn Pod!";
          }
          continue;
        }
        if (cool.current <= 0 && live.heroFlash < 0.2) {
          cool.current = 1.0;
          forestFoeStats.podStings++;
          const gs = useGame.getState();
          const hp = gentleHurt(gs.hp, HURT);
          if (hp !== gs.hp) {
            useGame.setState({ hp });
            live.heroFlash = 0.75;
            sfx.ouch();
          }
        }
        continue;
      }
      next.push(s);
    }
    seeds.current = next;

    if (seedMesh.current) {
      const list = seeds.current;
      for (let i = 0; i < 12; i++) {
        const s = list[i];
        if (s) {
          _v.set(s.x, 1.15 + Math.sin(s.t * 18) * 0.08, s.z);
          _s.set(1, 1, 1);
        } else {
          _v.set(0, -40, 0);
          _s.set(0, 0, 0);
        }
        _m.compose(_v, _q.identity(), _s);
        seedMesh.current.setMatrixAt(i, _m);
      }
      seedMesh.current.instanceMatrix.needsUpdate = true;
      seedMesh.current.visible = list.length > 0;
    }

    // --- Vine Creepers ---
    creepers.forEach((spot, i) => {
      const p = creeperAt(spot, live.playT);
      const inRoom = Math.abs(live.z - p.z) < ROOM_HALF;
      if (!inRoom) {
        if (!creeperAway.current[i]) creeperAlive.current[i] = true;
        creeperAway.current[i] = true;
        return;
      }
      creeperAway.current[i] = false;
      if (!creeperAlive.current[i]) return;
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      if (d < 10 && !toldCreeper.current) {
        toldCreeper.current = true;
        live.hint = "Vine Creeper! Cut it with your sword.";
      }
      if (live.swinging && live.swingU > 0.28 && live.swingU < 0.75 && d < 1.9) {
        creeperAlive.current[i] = false;
        forestFoeStats.creeperCuts++;
        sfx.material("grass", true);
        puffAt(p.x, p.z, 0.6, false);
        return;
      }
      if (d < 0.7 && cool.current <= 0 && live.heroFlash < 0.2) {
        cool.current = 1.1;
        forestFoeStats.creeperStings++;
        const gs = useGame.getState();
        const hp = gentleHurt(gs.hp, HURT);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 0.75;
          sfx.ouch();
        }
      }
    });
  });

  if (!pods.length && !creepers.length) return null;
  return (
    <group name="forest-foes">
      {pods.map((s, i) => (
        <ThornPod key={`pod-${i}`} spot={s} idx={i} alive={podAlive} />
      ))}
      {creepers.map((s, i) => (
        <VineCreeper key={`creep-${i}`} spot={s} idx={i} alive={creeperAlive} />
      ))}
      <instancedMesh ref={seedMesh} args={[seedGeo, seedMat, 12]} frustumCulled={false} visible={false} />
    </group>
  );
}

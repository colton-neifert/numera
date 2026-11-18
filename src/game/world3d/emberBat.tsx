import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { gentleHurt } from "../relics";
import { live } from "./live";
import { lamb } from "./mats";
import { puffAt } from "./fx";
import { roomZ } from "./dungeonLayout";
import type { WorldId } from "../types";

/**
 * Brief 20 phase 6: the Ember Bat, a tiny new Fire Temple foe. It swoops back and forth in a straight line across
 * a room, dipping low as it passes the hero. One sword hit and it bursts into a puff of ash (bloodless).
 * Touching it stings (gentle: never the last heart). Bats come back when you leave the room and return.
 */
export type BatLane = { room: number; z: number; x0: number; x1: number; speed: number; phase: number };

export const EMBER_BAT_LANES: BatLane[] = [
  { room: 5, z: -6, x0: -11, x1: 11, speed: 4.2, phase: 0 },
  { room: 5, z: 7, x0: 11, x1: -11, speed: 3.6, phase: 1.7 },
  { room: 7, z: -9, x0: -12, x1: 12, speed: 4.6, phase: 0.4 },
  { room: 7, z: 2, x0: 12, x1: -12, speed: 4.0, phase: 2.2 },
  { room: 7, z: 11, x0: -12, x1: 12, speed: 3.8, phase: 1.1 },
];
/** Run 252: Far Tower shadow bats (floors 5 and 6), same swoop rules, black with purple glow. */
export const TOWER_BAT_LANES: BatLane[] = [
  { room: 4, z: 14, x0: -12, x1: 12, speed: 3.8, phase: 0.3 },
  { room: 4, z: -2, x0: 12, x1: -12, speed: 4.2, phase: 1.4 },
  { room: 5, z: 20, x0: -12, x1: 12, speed: 4.0, phase: 0.8 },
  { room: 5, z: 8, x0: 12, x1: -12, speed: 4.4, phase: 2.0 },
];
const BAT_LOOK = {
  ember: { rock: "#2a1a14", wing: "#3a1a12", wingE: "#ff4a10", glow: "#ff7a1e", glowE: "#ff5a10" },
  shadow: { rock: "#16121e", wing: "#221a30", wingE: "#7a40e0", glow: "#c890ff", glowE: "#9a50ff" },
};
export const BAT_HURT = 2;
/** Counters for QA scripts. */
export const batStats = { pops: 0, stings: 0 };
const ROOM_HALF = 30;
if (typeof window !== "undefined") (window as unknown as { __emberBats?: unknown }).__emberBats = { batStats, batAt: (l: BatLane, t: number) => batAt(l, t), lanes: EMBER_BAT_LANES };

/** Position along a lane: ping-pong between x0 and x1 at `speed` m/s. */
export function batAt(l: BatLane, t: number) {
  const len = Math.abs(l.x1 - l.x0);
  const s = (t * l.speed + l.phase * len) % (2 * len);
  const u = s < len ? s / len : 2 - s / len;
  return { x: l.x0 + (l.x1 - l.x0) * u, z: roomZ(l.room) + l.z, dir: s < len ? Math.sign(l.x1 - l.x0) : -Math.sign(l.x1 - l.x0) };
}

/** Glowing finger bones across each wing: [length, sweep angle]. */
const FINGERS: [number, number][] = [[0.44, -0.36], [0.37, -0.05], [0.25, 0.1]];

function wingShape() {
  // a scalloped leathery wing, root at the origin, reaching out along +x
  const s = new THREE.Shape();
  s.moveTo(0, 0.05);
  s.quadraticCurveTo(0.18, 0.2, 0.42, 0.16);
  s.lineTo(0.36, 0.02);
  s.quadraticCurveTo(0.3, -0.04, 0.24, -0.02);
  s.quadraticCurveTo(0.17, -0.08, 0.11, -0.04);
  s.quadraticCurveTo(0.05, -0.08, 0, -0.04);
  s.closePath();
  return s;
}

function batGeometry() {
  const body = (() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push(new THREE.Vector2(0.001 + Math.sin(u * Math.PI) * 0.085 * (1 - u * 0.35), -0.11 + u * 0.22));
    }
    return new THREE.LatheGeometry(pts, 9);
  })();
  const wing = new THREE.ExtrudeGeometry(wingShape(), { depth: 0.012, bevelEnabled: false });
  const ear = new THREE.ConeGeometry(0.03, 0.09, 4);
  const eye = new THREE.TetrahedronGeometry(0.02);
  const bone = new THREE.ConeGeometry(0.008, 1, 4);
  bone.translate(0, 0.5, 0);
  bone.rotateZ(-Math.PI / 2); // points along +x
  return { body, wing, ear, eye, bone };
}

function Bat({ lane, idx, alive, look }: { lane: BatLane; idx: number; alive: React.MutableRefObject<boolean[]>; look: (typeof BAT_LOOK)["ember"] }) {
  const g = useRef<THREE.Group>(null);
  const lw = useRef<THREE.Group>(null);
  const rw = useRef<THREE.Group>(null);
  const geo = useMemo(batGeometry, []);
  const rock = () => lamb(look.rock, { kind: "stone" });
  const wing = () => lamb(look.wing, { emissive: look.wingE, emit: 0.18, side: THREE.DoubleSide });
  const glow = () => lamb(look.glow, { emissive: look.glowE, emit: 1.2 });
  useFrame(() => {
    if (!g.current) return;
    const dbg = (window as unknown as { __emberBats?: { groups?: THREE.Group[] } }).__emberBats;
    if (dbg) (dbg.groups ??= [])[idx] = g.current;
    const on = alive.current[idx] && Math.abs(live.z - (roomZ(lane.room) + lane.z)) < ROOM_HALF;
    g.current.visible = on;
    if (!on) return;
    const p = batAt(lane, live.playT);
    const dHero = Math.hypot(live.x - p.x, live.z - p.z);
    const dip = Math.max(0, 1 - dHero / 4) * 0.9; // swoops down near the hero
    g.current.position.set(p.x, 2.0 - dip + Math.sin(live.playT * 5 + idx) * 0.15, p.z);
    g.current.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const f = Math.sin(live.playT * 22 + idx) * 0.8;
    if (lw.current) lw.current.rotation.z = f;
    if (rw.current) rw.current.rotation.z = -f;
  });
  return (
    <group ref={g} scale={1.6}>
      <mesh geometry={geo.body} rotation={[Math.PI / 2, 0, 0]}>{rock()}</mesh>
      <mesh geometry={geo.ear} position={[-0.035, 0.09, 0.06]} rotation={[0.3, 0, 0.25]}>{rock()}</mesh>
      <mesh geometry={geo.ear} position={[0.035, 0.09, 0.06]} rotation={[0.3, 0, -0.25]}>{rock()}</mesh>
      <mesh geometry={geo.eye} position={[-0.03, 0.035, 0.1]}>{glow()}</mesh>
      <mesh geometry={geo.eye} position={[0.03, 0.035, 0.1]}>{glow()}</mesh>
      <group ref={rw} position={[0.05, 0, 0]}>
        <mesh geometry={geo.wing} rotation={[Math.PI / 2, 0, 0]}>{wing()}</mesh>
        {FINGERS.map(([len, ang], k) => (
          <mesh key={k} geometry={geo.bone} position={[0, 0.008, 0]} rotation={[0, ang, 0]} scale={[len, 1, 1]}>{glow()}</mesh>
        ))}
      </group>
      <group ref={lw} position={[-0.05, 0, 0]} scale={[-1, 1, 1]}>
        <mesh geometry={geo.wing} rotation={[Math.PI / 2, 0, 0]}>{wing()}</mesh>
        {FINGERS.map(([len, ang], k) => (
          <mesh key={k} geometry={geo.bone} position={[0, 0.008, 0]} rotation={[0, ang, 0]} scale={[len, 1, 1]}>{glow()}</mesh>
        ))}
      </group>
    </group>
  );
}

export function EmberBats({ worldId }: { worldId: WorldId }) {
  const lanes = worldId === "crater" ? EMBER_BAT_LANES : worldId === "tower" ? TOWER_BAT_LANES : [];
  const shadow = worldId === "tower";
  const alive = useRef<boolean[]>(lanes.map(() => true));
  const away = useRef<boolean[]>(lanes.map(() => true));
  const cool = useRef(0);
  const told = useRef(false);
  useFrame((_, rawDt) => {
    if (!lanes.length) return;
    const dt = Math.min(0.05, rawDt);
    cool.current = Math.max(0, cool.current - dt);
    lanes.forEach((l, i) => {
      const inRoom = Math.abs(live.z - (roomZ(l.room) + l.z)) < ROOM_HALF;
      if (!inRoom) {
        if (!away.current[i]) alive.current[i] = true; // back again when you return
        away.current[i] = true;
        return;
      }
      away.current[i] = false;
      if (!alive.current[i]) return;
      const p = batAt(l, live.playT);
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      const dip = Math.max(0, 1 - d / 4) * 0.9;
      const by = 2.0 - dip;
      if (d < 6 && !told.current) {
        told.current = true;
        live.hint = shadow
          ? "Shadow Bat! It flies in a line. Wait, then hit it as it swoops past."
          : "Ember Bat! It flies in a line. Wait, then hit it as it swoops past.";
      }
      if (live.swinging && live.swingU > 0.3 && live.swingU < 0.72 && d < 1.8 && by - live.y < 2.1) {
        alive.current[i] = false;
        batStats.pops++;
        sfx.material("bat", true);
        puffAt(p.x, p.z, by, true); // a burst of ash, nothing more
        return;
      }
      if (d < 0.55 && by - live.y < 1.7 && cool.current <= 0 && live.heroFlash < 0.2) {
        cool.current = 1.2;
        batStats.stings++;
        const gs = useGame.getState();
        const hp = gentleHurt(gs.hp, BAT_HURT);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 0.8;
          sfx.ouch();
        }
      }
    });
  });
  if (!lanes.length) return null;
  return (
    <group>
      {lanes.map((l, i) => (
        <Bat key={i} lane={l} idx={i} alive={alive} look={shadow ? BAT_LOOK.shadow : BAT_LOOK.ember} />
      ))}
    </group>
  );
}

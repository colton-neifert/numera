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

/**
 * Brief 20 phase 6: Fire Bridge lava spouts. Vents in the floor of the Cinder Pit's long room bubble first
 * (the warning), then shoot a column of lava for a moment, then rest. Time your run between them.
 * A spout hit stings (gentle, never the last heart) and pushes you back the way you came.
 */
export type Spout = { x: number; z: number; phase: number };
export const SPOUT_ROOM = 7;
export const SPOUTS: Spout[] = [
  { x: -7.5, z: -17, phase: 0 },
  { x: -2.5, z: -17, phase: 1.3 },
  { x: 2.5, z: -17, phase: 2.6 },
  { x: 7.5, z: -17, phase: 0.65 },
  { x: -5, z: -23, phase: 1.9 },
  { x: 0, z: -23, phase: 3.2 },
  { x: 5, z: -23, phase: 0.3 },
];
export const SPOUT_PERIOD = 3.9;
export const SPOUT_BUBBLE = 1.3; // warning bubbles
export const SPOUT_FIRE = 1.0; // the column is up
export const SPOUT_HURT = 2;
const SPOUT_R = 0.95;

/** 0 = resting, 1 = bubbling (warning), 2 = spouting; u = 0..1 progress through the current stage. */
export function spoutState(s: Spout, t: number): { stage: 0 | 1 | 2; u: number } {
  const k = (((t + s.phase) % SPOUT_PERIOD) + SPOUT_PERIOD) % SPOUT_PERIOD;
  if (k < SPOUT_BUBBLE) return { stage: 1, u: k / SPOUT_BUBBLE };
  if (k < SPOUT_BUBBLE + SPOUT_FIRE) return { stage: 2, u: (k - SPOUT_BUBBLE) / SPOUT_FIRE };
  return { stage: 0, u: (k - SPOUT_BUBBLE - SPOUT_FIRE) / (SPOUT_PERIOD - SPOUT_BUBBLE - SPOUT_FIRE) };
}

export const spoutStats = { hits: 0 };
if (typeof window !== "undefined") (window as unknown as { __spouts?: unknown }).__spouts = { SPOUTS, spoutState, spoutStats, roomZ: () => roomZ(SPOUT_ROOM) };

function useSpoutGeo() {
  return useMemo(() => {
    // a flame-like column: wide foot, waist, ragged tip
    const pts: THREE.Vector2[] = [];
    const prof = [0.62, 0.5, 0.4, 0.44, 0.36, 0.3, 0.32, 0.22, 0.12, 0.001];
    prof.forEach((r, i) => pts.push(new THREE.Vector2(r, (i / (prof.length - 1)) * 1)));
    const column = new THREE.LatheGeometry(pts, 10);
    // a cracked stone lip around the vent
    const lipPts = [new THREE.Vector2(0.55, 0), new THREE.Vector2(0.72, 0.08), new THREE.Vector2(0.85, 0.05), new THREE.Vector2(0.9, 0)];
    const lip = new THREE.LatheGeometry(lipPts, 9);
    const pool = new THREE.CircleGeometry(0.58, 9);
    pool.rotateX(-Math.PI / 2);
    const blister = new THREE.ConeGeometry(0.11, 0.1, 6);
    return { column, lip, pool, blister };
  }, []);
}

function Vent({ s, idx }: { s: Spout; idx: number }) {
  const geo = useSpoutGeo();
  const col = useRef<THREE.Mesh>(null);
  const bub = useRef<THREE.Group>(null);
  const z0 = roomZ(SPOUT_ROOM) + s.z;
  useFrame(() => {
    const { stage, u } = spoutState(s, live.playT);
    if (col.current) {
      const h = stage === 2 ? 3.2 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5) * (u > 0.8 ? (1 - u) / 0.2 : 1) : 0;
      col.current.visible = h > 0.05;
      col.current.scale.set(1 + Math.sin(live.playT * 30 + idx) * 0.06, Math.max(0.01, h), 1 + Math.cos(live.playT * 27) * 0.06);
      col.current.rotation.y = live.playT * 3;
    }
    if (bub.current) {
      bub.current.visible = stage === 1;
      bub.current.children.forEach((c, i) => {
        const w = (u * (2 + u * 3) + i * 0.37) % 1;
        c.position.y = 0.04 + w * 0.12;
        c.scale.setScalar(0.4 + w * (0.6 + u));
      });
    }
  });
  return (
    <group position={[s.x, 0, z0]}>
      <mesh geometry={geo.lip}>{lamb("#2a1810", { kind: "stone" })}</mesh>
      <mesh geometry={geo.pool} position={[0, 0.03, 0]}>{lamb("#ff7a1e", { emissive: "#ff5a10", emit: 1.1 })}</mesh>
      <group ref={bub}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} geometry={geo.blister} position={[Math.cos(i * 2.4) * 0.3, 0.05, Math.sin(i * 2.4) * 0.3]}>
            {lamb("#ffb040", { emissive: "#ff8a20", emit: 1.3 })}
          </mesh>
        ))}
      </group>
      <mesh ref={col} geometry={geo.column} visible={false}>
        {lamb("#ff8a24", { emissive: "#ff6a12", emit: 1.4 })}
      </mesh>
    </group>
  );
}

export function LavaSpouts() {
  const cool = useRef(0);
  const told = useRef(false);
  const last = useRef<number[]>(SPOUTS.map(() => 0));
  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    cool.current = Math.max(0, cool.current - dt);
    const rz = roomZ(SPOUT_ROOM);
    if (Math.abs(live.z - (rz - 20)) > 26) return;
    SPOUTS.forEach((s, i) => {
      const { stage } = spoutState(s, live.playT);
      const z0 = rz + s.z;
      const d = Math.hypot(live.x - s.x, live.z - z0);
      if (stage === 2 && last.current[i] !== 2 && d < 14) {
        sfx.sizzle();
        puffAt(s.x, z0, 0.4, false);
      }
      last.current[i] = stage;
      if (!told.current && d < 7) {
        told.current = true;
        live.hint = "Lava spouts! Watch for the bubbles, then run past between them.";
      }
      if (stage === 2 && d < SPOUT_R && live.y < 3 && cool.current <= 0) {
        cool.current = 1.1;
        spoutStats.hits++;
        const gs = useGame.getState();
        const hp = gentleHurt(gs.hp, SPOUT_HURT);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 0.8;
          live.trauma = Math.min(1, live.trauma + 0.2);
          sfx.ouch();
        }
        // pushed back out of the vent, toward the way you came (+z)
        const ang = Math.atan2(live.x - s.x, live.z - z0 || 0.01);
        live.x = s.x + Math.sin(ang) * 1.6;
        live.z = z0 + Math.max(0.8, Math.cos(ang) * 1.6);
        live.speed = 0;
      }
    });
  });
  return (
    <group>
      {SPOUTS.map((s, i) => (
        <Vent key={i} s={s} idx={i} />
      ))}
    </group>
  );
}

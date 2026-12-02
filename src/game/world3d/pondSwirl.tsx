// Brief 20 phase 8 (Payton, approved brief 20): the Water Temple's way in. Once Garrow has told you about water
// (`heard_marsh`, order.marshRevealed), a slow whirlpool turns in the village pond south of Oakstead and the
// Waystone's soft blue beam stands over it, visible from the field. Swim into the swirl: it spins you round and
// down, fade, and you're in the Reed Crypt. The old "wet mouth" arch on the bank is gone.
// iPad: two flat discs and one open cylinder, vertex colours, additive blending, no lights.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { marshRevealed } from "../order";
import { useGame } from "../store";
import { sparkWayOpen } from "./sparkRules";
import { POND, pondSurfaceY, mainPondDrained } from "./field";
import { live } from "./live";
import { beamGeo } from "./waystone";

/** The swirl sits in open water just south of the pond's middle (clear of the little island and its stones). */
export const SWIRL = { x: POND.x - 0.5, z: POND.z + 2.2, r: 2.3 };
const PULL_R = 1.45;

/** Is the swirl there now (told about water, Water Jewel not yet taken)? */
export function swirlOn() {
  const g = useGame.getState();
  if (!marshRevealed(g.worldsCleared, g.quests) || g.gems.sapphire || g.worldsCleared.includes("marsh")) return false;
  // Run 393: the swirl stays asleep until a Spark jump lands on the bank shelf.
  return sparkWayOpen(g.quests, g.worldsCleared, null);
}

function swirlGeo() {
  const g = new THREE.RingGeometry(0.06, SWIRL.r, 64, 10);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const r = Math.hypot(x, z) / SWIRL.r; // 0 middle .. 1 rim
    const a = Math.atan2(x, z);
    // three spiral arms of foam winding in to a deep dark middle
    const arm = Math.pow(Math.max(0, Math.sin(a * 3 + Math.log(r + 0.04) * 5.5)), 3);
    const deep = Math.pow(1 - r, 2.2);
    const foam = arm * Math.min(1, r * 2.4) * (1 - r * 0.5);
    const R = 0.18 + 0.3 * r + foam * 0.75 - deep * 0.15;
    const G = 0.34 + 0.34 * r + foam * 0.62 - deep * 0.2;
    const B = 0.46 + 0.3 * r + foam * 0.5 - deep * 0.22;
    const alpha = Math.min(1, (1 - r) * 3.0) * (0.35 + deep * 0.6 + foam * 0.45);
    col.push(R, G, B, alpha);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return g;
}

function eyeGeo() {
  const g = new THREE.CircleGeometry(0.7, 24, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i)) / 0.7;
    col.push(0.02, 0.08, 0.13, 0.9 * (1 - r * r));
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return g;
}

export function PondSwirl() {
  const geo = useMemo(swirlGeo, []);
  const eye = useMemo(eyeGeo, []);
  const beam = useMemo(() => beamGeo(0.55, 0.8, 80), []);
  const glow = useMemo(() => beamGeo(1.5, 2.2, 80), []);
  const root = useRef<THREE.Group>(null);
  const a = useRef<THREE.Mesh>(null);
  const b = useRef<THREE.Mesh>(null);
  const beamM = useRef<THREE.MeshBasicMaterial>(null);
  const glowM = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }, dt) => {
    const on = swirlOn() && !mainPondDrained() && !live.house && (!live.realm || live.realm === "surface");
    if (root.current) root.current.visible = on;
    if (!on) return;
    const t = clock.elapsedTime;
    const spin = live.swirl ? 3.4 : 1.25;
    if (a.current) a.current.rotation.y -= spin * Math.min(dt, 0.05);
    if (b.current) {
      b.current.rotation.y -= spin * 1.7 * Math.min(dt, 0.05);
      b.current.scale.setScalar(0.62 + Math.sin(t * 1.3) * 0.03);
    }
    if (beamM.current) beamM.current.opacity = 0.55 + Math.sin(t * 2.1) * 0.06;
    if (glowM.current) glowM.current.opacity = 0.25 + Math.sin(t * 2.1) * 0.04;
  });
  const y = pondSurfaceY() + 0.035;
  return (
    <group ref={root} position={[SWIRL.x, y, SWIRL.z]} visible={false}>
      <mesh ref={a} geometry={geo} renderOrder={2}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
      <mesh ref={b} geometry={geo} position={[0, 0.01, 0]} rotation={[0, 1.1, 0]} renderOrder={3}>
        <meshBasicMaterial vertexColors transparent opacity={0.75} depthWrite={false} />
      </mesh>
      {/* the dark eye in the middle, soft-edged */}
      <mesh geometry={eye} position={[0, 0.02, 0]} renderOrder={4}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
      {/* the Waystone's beam, standing over the swirl so you can find it from the field */}
      <mesh geometry={beam} renderOrder={5}>
        <meshBasicMaterial ref={beamM} vertexColors transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
      <mesh geometry={glow} renderOrder={5}>
        <meshBasicMaterial ref={glowM} vertexColors transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
    </group>
  );
}

let hinted = -99;
/** Every frame on the meadow: swim into the swirl and it takes you down to the Reed Crypt. */
export function stepPondSwirl(dt: number) {
  const s = live.swirl;
  if (s) {
    s.t += dt;
    s.a += (2.2 + s.t * 2.6) * dt;
    s.r = Math.max(0.12, s.r - dt * 0.85);
    live.x = SWIRL.x + Math.sin(s.a) * s.r;
    live.z = SWIRL.z + Math.cos(s.a) * s.r;
    live.y = pondSurfaceY() - 0.35 - s.t * s.t * 0.55;
    live.yaw = s.a + Math.PI / 2; // facing along the turn
    live.speed = 0;
    live.sleepFade = Math.min(1, Math.max(0, (s.t - 1.15) / 0.6));
    if (s.t > 1.85) {
      live.swirl = null;
      live.sleepFade = 1;
      live.banner = "Reed Crypt";
      live.objective = "Find the Water Jewel.";
      live.fellIn = true; // brief 20 phase 9a: he drops into the Swirl Landing pool
      live.roomWarp = { to: "marsh", x: 0, z: 16.2, t: 0.54, phase: "out" };
    }
    return;
  }
  if (live.roomWarp || live.warp || live.realmWarp || live.house || live.mounted || live.cine) return;
  if (live.realm && live.realm !== "surface") return;
  if (mainPondDrained()) return;
  const d = Math.hypot(live.x - SWIRL.x, live.z - SWIRL.z);
  if (d > 9) return;
  if (!swirlOn()) return;
  if (d < 6 && d > PULL_R && live.playT - hinted > 25) {
    hinted = live.playT;
    live.hint = "The swirl! Swim right into the middle.";
  }
  if (d < PULL_R && live.y < pondSurfaceY() + 0.6) {
    live.swirl = { t: 0, a: Math.atan2(live.x - SWIRL.x, live.z - SWIRL.z), r: Math.max(0.4, d) };
    live.speed = 0;
    sfx.splash();
    sfx.wind();
  }
}

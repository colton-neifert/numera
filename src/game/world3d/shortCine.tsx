/**
 * Short skippable cutscenes: first waystone wake, waystone teleport swirl, and first-time new magic.
 * Tap-to-skip is wired in OverworldScreen; first-time-only for wake and magic.
 */
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { heightAt } from "./field";
import { HORSE_CINE_S, trotInCam, turnToward } from "./horseCall";

const WAKE_S = 2.6;
const TP_OUT_S = 0.7;
const TP_IN_S = 0.7;
const TP_ARRIVE_S = 0.85;
const MAGIC_S = 2.8;

export function isShortCine() {
  const k = live.cine?.kind;
  return k === "wake" || k === "teleport" || k === "magic" || k === "horse";
}

function endShortCine() {
  live.shotCam = null;
  if (isShortCine()) live.cine = null;
}

function warpToDest() {
  const c = live.cine;
  if (!c || c.kind !== "teleport") return;
  if (c.tx != null && c.tz != null) {
    live.warpTo = { x: c.tx, z: c.tz };
    if (c.tyaw != null) {
      live.yaw = c.tyaw;
      live.camYaw = c.tyaw;
    }
  }
  if (c.name) live.hint = `Arrived at ${c.name}.`;
}

export function startWakeCine(x: number, z: number) {
  if (live.cine) return false;
  const g = useGame.getState();
  if (((g.quests ?? {}).wayWakeCine ?? 0) > 0) return false;
  g.setQuest("wayWakeCine", 1);
  live.cine = { kind: "wake", phase: "orbit", t: 0, short: true, tx: x, tz: z };
  sfx.chime();
  return true;
}

export function startTeleportCine(x: number, z: number, yaw: number, name: string) {
  if (live.cine) {
    live.warpTo = { x, z };
    live.yaw = yaw;
    live.camYaw = yaw;
    live.hint = `Arrived at ${name}.`;
    sfx.warp();
    return;
  }
  live.cine = { kind: "teleport", phase: "out", t: 0, short: true, tx: x, tz: z, tyaw: yaw, name, fade: 0 };
  sfx.warp();
}

export function startMagicCine(name: string) {
  if (live.cine) return;
  live.cine = { kind: "magic", phase: "pose", t: 0, short: true, name };
  live.cheerT = 0.9;
  sfx.secretFound();
}

/** Run 397 HORSE_TROT_IN: the whistle called Bramble; watch her come in (tap to skip, she keeps coming either way). */
export function startHorseCine() {
  if (live.cine) return false;
  live.cine = { kind: "horse", phase: "orbit", t: 0, short: true };
  return true;
}

function setCam(x: number, y: number, z: number, lx: number, ly: number, lz: number) {
  live.shotCam = { x, y, z, lx, ly, lz };
}

/** Floor under the hero: never look below the mesh if a warp left live.y short. */
function heroFloor() {
  const gy = heightAt(live.x, live.z);
  const y = Number.isFinite(live.y) ? live.y : gy;
  return Math.max(gy, y);
}

/**
 * Place a shot camera near the hero on clear ground. If the preferred angle would sit
 * inside a hill or look down a bank that swallows him, try nearby angles.
 */
function clearHeroCam(ang: number, r: number, up: number, lookY: number) {
  const hx = live.x;
  const hz = live.z;
  const hy = heroFloor();
  const tries = [0, 0.4, -0.4, 0.85, -0.85, 1.3, -1.3, Math.PI * 0.5];
  let best: { x: number; y: number; z: number; score: number } | null = null;
  for (const d of tries) {
    const a = ang + d;
    const x = hx + Math.sin(a) * r;
    const z = hz + Math.cos(a) * r;
    const g = heightAt(x, z);
    const y = Math.max(hy + up, g + 2.4);
    const bank = g - hy; // >0 means the camera stands on higher ground
    const score = (y < g + 1.2 ? -80 : 0) - Math.max(0, bank) * 4 - Math.abs(d) * 0.2;
    if (!best || score > best.score) best = { x, y, z, score };
    if (d === 0 && bank < 0.35 && y >= g + 2.2) break;
  }
  const b = best!;
  setCam(b.x, b.y, b.z, hx, hy + lookY, hz);
}

function stepShortCine(dt: number) {
  const c = live.cine;
  if (!c || !isShortCine()) return;
  if (!c.hold) c.t += dt;
  if (c.skip) {
    if (c.kind === "teleport") warpToDest();
    endShortCine();
    return;
  }
  if (c.kind === "wake") {
    const sx = c.tx ?? live.x;
    const sz = c.tz ?? live.z;
    const gy = heightAt(sx, sz);
    const u = Math.min(1, c.t / WAKE_S);
    const ang = (c.tyaw ?? 0) + u * Math.PI * 1.15;
    const r = 7.4;
    setCam(sx + Math.sin(ang) * r, gy + 3.4 + u * 0.6, sz + Math.cos(ang) * r, sx, gy + 3.5, sz);
    if (c.t >= WAKE_S) endShortCine();
    return;
  }
  if (c.kind === "teleport") {
    if (c.phase === "out") {
      const u = Math.min(1, c.t / TP_OUT_S);
      c.fade = u;
      const gy = heightAt(live.x, live.z);
      const ang = live.yaw + u * Math.PI * 1.4;
      const r = 3.4 - u * 1.1;
      setCam(live.x + Math.sin(ang) * r, gy + 1.8 + u * 1.4, live.z + Math.cos(ang) * r, live.x, gy + 1.2, live.z);
      if (c.t >= TP_OUT_S) {
        warpToDest();
        c.phase = "in";
        c.t = 0;
      }
      return;
    }
    if (c.phase === "in") {
      const u = Math.min(1, c.t / TP_IN_S);
      c.fade = 1 - u;
      const gy = heightAt(live.x, live.z);
      const ang = live.yaw + Math.PI + u * Math.PI * 0.9;
      const r = 2.4 + u * 1.6;
      setCam(live.x + Math.sin(ang) * r, gy + 3.0 - u * 0.5, live.z + Math.cos(ang) * r, live.x, gy + 1.3, live.z);
      if (c.t >= TP_IN_S) {
        c.phase = "arrive";
        c.t = 0;
        c.fade = 0;
      }
      return;
    }
    const u = Math.min(1, c.t / TP_ARRIVE_S);
    const gy = heightAt(live.x, live.z);
    const back = -Math.sin(live.yaw);
    const bz = -Math.cos(live.yaw);
    const side = Math.cos(live.yaw);
    const sz = -Math.sin(live.yaw);
    setCam(
      live.x - back * (5.6 + u * 0.4) + side * 2.2,
      gy + 2.6,
      live.z - bz * (5.6 + u * 0.4) + sz * 2.2,
      live.x,
      gy + 1.25,
      live.z,
    );
    if (c.t >= TP_ARRIVE_S) endShortCine();
    return;
  }
  if (c.kind === "horse") {
    const hx = live.horseX ?? live.x;
    const hz = live.horseZ ?? live.z;
    // Run 398: he turns to watch her come in (and faces her when she stops).
    live.yaw = turnToward(live.yaw, hx - live.x, hz - live.z, dt);
    const py = heroFloor();
    const cam = trotInCam(live.x, py, live.z, hx, heightAt(hx, hz), hz, Math.min(1, c.t / HORSE_CINE_S));
    setCam(cam.x, cam.y, cam.z, cam.lx, cam.ly, cam.lz);
    // Hand the camera back once she has arrived (a beat to see her stop) or the time is up, or if she was spooked.
    const arrived = !live.horseCall;
    if (arrived && c.phase !== "arrive") {
      c.phase = "arrive";
      c.tx = c.t;
    }
    if (c.t >= HORSE_CINE_S + 1.2 || (arrived && c.t - (c.tx ?? c.t) > 0.9) || live.mounted || live.house || live.dungeon) endShortCine();
    return;
  }
  if (c.kind === "magic") {
    if (c.t > 1.15 && c.t - dt <= 1.15) live.cheerT = 0.9;
    const u = Math.min(1, c.t / MAGIC_S);
    const ang = live.yaw + Math.PI * 0.75 + u * Math.PI * 0.35;
    clearHeroCam(ang, 6.6 - u * 0.2, 3.25 + u * 0.2, 1.15);
    if (c.t >= MAGIC_S) endShortCine();
  }
}

export function ShortCine() {
  const ring = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => {
    stepShortCine(Math.min(0.05, dt));
    const c = live.cine;
    const on = isShortCine();
    if (ring.current) ring.current.visible = on && c?.kind === "teleport" && c.phase !== "arrive";
    if (glow.current) glow.current.visible = on && c?.kind === "magic";
    if (light.current) {
      const show = on && (c?.kind === "magic" || c?.kind === "wake" || c?.kind === "teleport");
      light.current.visible = show;
      light.current.intensity = show ? (c?.kind === "magic" ? 2.4 + Math.sin((c.t ?? 0) * 6) * 0.6 : 1.6) : 0;
    }
    if (ring.current && c?.kind === "teleport") {
      ring.current.rotation.y += dt * 4.2;
      const s = 1.05 + (c.phase === "out" ? (c.t / TP_OUT_S) * 0.7 : 0.55 - (c.t / TP_IN_S) * 0.2);
      ring.current.scale.set(s, 1, s);
    }
    if (glow.current && c?.kind === "magic") {
      const s = 0.55 + Math.min(1, c.t / 0.9) * 0.85;
      glow.current.scale.setScalar(s);
      const mat = glow.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.32 * (1 - Math.min(1, Math.max(0, (c.t - 1.6) / 1.2)));
    }
  });
  return (
    <group>
      <mesh ref={ring} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false} frustumCulled={false}>
        <torusGeometry args={[1.15, 0.045, 8, 32]} />
        <meshBasicMaterial color="#7ff0e0" transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh ref={glow} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.7, 12, 10]} />
        <meshBasicMaterial color="#c8f8a0" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      <pointLight ref={light} color="#d8ffb0" intensity={0} distance={8} />
      <FollowFx ring={ring} glow={glow} light={light} />
    </group>
  );
}

function FollowFx({
  ring,
  glow,
  light,
}: {
  ring: RefObject<THREE.Mesh | null>;
  glow: RefObject<THREE.Mesh | null>;
  light: RefObject<THREE.PointLight | null>;
}) {
  useFrame(() => {
    const y = live.y + 0.9;
    if (ring.current) ring.current.position.set(live.x, live.y + 1.1, live.z);
    if (glow.current) glow.current.position.set(live.x, y, live.z);
    if (light.current) light.current.position.set(live.x, live.y + 1.4, live.z);
  });
  return null;
}

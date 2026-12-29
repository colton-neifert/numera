/**
 * Short skippable cutscenes: first waystone wake, waystone teleport swirl, and first-time new magic.
 * Tap-to-skip is wired in OverworldScreen; first-time-only for wake and magic.
 */
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { loadClip, playClip, sfx, NUM111_CLIPS } from "../audio";
import { live } from "./live";
import { heightAt } from "./field";
import { padAtArrival, TELEPORT_PADS, LAUNCH_VY, LAUNCH_SHOW_S } from "./island/teleportPadRules";
import { tpDurations, nextTpPhase, heroSolid, smooth, type TpPhase } from "./island/teleportShowRules";
import { TeleportShowFx, beginTpFx, endTpFx, tpFx } from "./teleportShowFx";
import { HORSE_CINE_S, trotInCam, turnToward } from "./horseCall";

const WAKE_S = 2.6;
// Run 430 TELEPORT_FLOAT (Payton): he rises and floats slowly up and fades out where he is; cut to the destination,
// where he floats slowly down until his feet touch the ground; then a short beat and control comes back.
// NUM-148 TELEPORT SHOW: leaving (marks light, hero turns to light) -> travel (cloud tunnel) -> landing on the pad ->
// launch. Timings live in island/teleportShowRules.ts. After the first teleport of a session the show is shorter.
const TP_LIFT_SHOW = 1.3;
let tpSeenThisSession = false;
/** Seconds he stands on the pad (spring squashed) before it shoots him up. */
const PAD_SQUASH_S = 0.5;
const TP_LIFT_M = TP_LIFT_SHOW;
/** Sound slots. Rise: placeholder until Payton picks one (null = silence). Landing: P2 (round 6), Payton's pick. */
export const TELEPORT_SFX = { rise: null as string | null, land: "teleport-land" as string | null };
function playTeleportSlot(slot: "rise" | "land") {
  const name = TELEPORT_SFX[slot];
  if (!name) return;
  try {
    playClip(name, 1);
  } catch {
    /* silence */
  }
}
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const MAGIC_S = 2.8;

export function isShortCine() {
  const k = live.cine?.kind;
  return k === "wake" || k === "teleport" || k === "magic" || k === "horse";
}

/** NUM-148: shoot the hero up off the teleport pad, pop the spring out under it, and boing. */
function launchFromPad(id: string) {
  live.springPop = LAUNCH_VY;
  live.padRise = true;
  live.tpSpring = { id, t: 0 };
  // No kite yet: the fall back down must not hurt (WorldCanvas reads live.padSafeLand on landing).
  live.padSafeLand = !useGame.getState().hasGlider;
  try {
    playClip(NUM111_CLIPS.hopBoing, 0.95, { rate: 0.72 });
  } catch {
    /* silence */
  }
}

/** NUM-148: a teleport that skipped its cutscene still launches, once the warp has put him on the pad. */
let pendingLaunch: { id: string; wait: number } | null = null;

function tickPendingLaunch(dt: number) {
  if (!pendingLaunch || live.cine) return;
  pendingLaunch.wait -= dt;
  // wait until the warp has actually moved him onto the pad
  const p = padById(pendingLaunch.id);
  const there = !p || Math.hypot(live.x - p.x, live.z - p.z) < 1.2;
  if (pendingLaunch.wait > 0 || (!there && pendingLaunch.wait > -1.5)) return;
  const id = pendingLaunch.id;
  pendingLaunch = null;
  if (!live.house && !live.dungeon && there) launchFromPad(id);
}

function padById(id: string) {
  return TELEPORT_PADS.find((q) => q.id === id) ?? null;
}

function endShortCine() {
  live.shotCam = null;
  if (isShortCine()) live.cine = null;
  live.cineLift = 0;
  live.cineHeroAlpha = 1;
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
    clip("glider-open", 0.5, 0.8);
    const p = padAtArrival(x, z);
    if (p) pendingLaunch = { id: p.id, wait: PAD_SQUASH_S + 0.4 };
    return;
  }
  const short = tpSeenThisSession;
  live.cine = { kind: "teleport", phase: "out", t: 0, short, tx: x, tz: z, tyaw: yaw, name, fade: 0 };
  live.cineLift = 0;
  live.cineHeroAlpha = 1;
  live.padSafeLand = false;
  beginTpFx(live.x, live.z, x, z);
  for (const n of ["wind-2", "spin-hurricane-113", "glider-open", "teleport-land", NUM111_CLIPS.hopBoing]) void loadClip(n);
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

/**
 * Run 430 TELEPORT_FLOAT: pick a camera angle round the hero with a clear line of sight (no rocks, fences, trunks or
 * walls between the lens and him). Tries the preferred angle first, then nearby ones; the first clear one wins.
 */
const _tpFrom = new THREE.Vector3();
const _tpDir = new THREE.Vector3();
const _tpRay = new THREE.Raycaster();
function tpCamAng(pref: number, r: number, gy: number) {
  const scene = tpScene;
  if (!scene) return pref;
  const c = live.cine;
  const key = `${c?.phase}|${Math.round(live.x)}|${Math.round(live.z)}`;
  if (tpAngCache && tpAngCache.key === key) return tpAngCache.ang;
  const tries = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.2, -2.2, Math.PI];
  const hy = gy + 1.2 + (live.cineLift || 0);
  for (const d of tries) {
    const a = pref + d;
    const cx = live.x + Math.sin(a) * r;
    const cz = live.z + Math.cos(a) * r;
    const cy = Math.max(gy + 2.6, heightAt(cx, cz) + 1.6);
    _tpFrom.set(cx, cy, cz);
    _tpDir.set(live.x - cx, hy - cy, live.z - cz);
    const len = _tpDir.length();
    _tpDir.normalize();
    _tpRay.set(_tpFrom, _tpDir);
    if (tpCamera) _tpRay.camera = tpCamera;
    _tpRay.near = 0.1;
    _tpRay.far = Math.max(0.2, len - 0.6);
    let blocked = false;
    let hits: THREE.Intersection[] = [];
    try {
      hits = _tpRay.intersectObjects(scene.children, true);
    } catch {
      hits = []; // a sprite or odd object that cannot be raycast: treat the line as clear
    }
    for (const h of hits) {
      const o = h.object as THREE.Mesh;
      if (!o.visible || !(o.isMesh || (o as unknown as THREE.InstancedMesh).isInstancedMesh)) continue;
      let hero = false;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData?.hero || p.name === "hero") hero = true;
      if (hero) continue;
      // ground itself: terrain is big; skip very large flat meshes by bounding sphere? keep simple: skip if hit is near ground
      if (h.point.y < gy + 0.25) continue;
      blocked = true;
      break;
    }
    if (!blocked) {
      tpAngCache = { key, ang: a };
      return a;
    }
  }
  tpAngCache = { key, ang: pref };
  return pref;
}
let tpAngCache: { key: string; ang: number } | null = null;
let tpScene: THREE.Scene | null = null;
let tpCamera: THREE.Camera | null = null;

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

type CineState = NonNullable<typeof live.cine>;

function clip(name: string, vol: number, rate = 1) {
  try {
    playClip(name, vol, { rate });
  } catch {
    /* silence */
  }
}

function tpPhaseDur(c: CineState, phase: TpPhase) {
  const d = tpDurations(c.short);
  if (phase === "arrive") return d.arrive;
  if (phase === "launch") return LAUNCH_SHOW_S + PAD_SQUASH_S;
  return d[phase];
}

/** NUM-148: advance the teleport show one step, switching phases when each part's time is up. */
function stepTeleportShow(c: CineState, dt: number) {
  const phase = c.phase as TpPhase;
  const dur = tpPhaseDur(c, phase);
  const u = Math.min(1, c.t / dur);
  c.fade = 0;
  const gy = heightAt(live.x, live.z);
  const bx = -Math.sin(live.yaw), bz = -Math.cos(live.yaw);
  const sx = Math.cos(live.yaw), sz = -Math.sin(live.yaw);
  tpFx.phase = phase;
  tpFx.u = u;
  if (phase === "out") {
    // marks light up, wind rises, he lifts a little and turns into light; camera pulls back and tilts up
    live.cineLift = TP_LIFT_SHOW * smooth((u - 0.35) / 0.6);
    live.cineHeroAlpha = heroSolid("out", u);
    const e = smooth(u);
    const r = 5.4 + e * 3.6;
    const ang = live.yaw + Math.PI * 0.85;
    setCam(live.x + Math.sin(ang) * r, gy + 2.2 + e * 1.2, live.z + Math.cos(ang) * r, live.x, gy + 1.3 + e * 3.4 + live.cineLift, live.z);
    if (c.t - dt < 0.05) clip("wind-2", 0.35, 1.1);
    if (u > 0.45 && c.t - dt < 0.45 * dur) clip("spin-hurricane-113", 0.45, 1.15);
  } else if (phase === "travel") {
    live.cineHeroAlpha = 0;
    live.cineLift = 0;
    setCam(live.x + bx * 7, gy + 3.0, live.z + bz * 7, live.x, gy + 1.4, live.z);
  } else if (phase === "in") {
    // the streak comes down onto the circle and the motes gather back into him
    live.cineHeroAlpha = heroSolid("in", u);
    live.cineLift = 0;
    const e = smooth(u);
    setCam(live.x + bx * (8.5 - e * 1.8) + sx * 2.6, gy + 4.6 - e * 1.8, live.z + bz * (8.5 - e * 1.8) + sz * 2.6, live.x, gy + 1.2, live.z);
  } else if (phase === "arrive") {
    live.cineHeroAlpha = 1;
    live.cineLift = 0;
    setCam(live.x + bx * 6.4 + sx * 2.4, gy + 2.4, live.z + bz * 6.4 + sz * 2.4, live.x, gy + 1.0, live.z);
  } else if (phase === "launch") {
    live.cineHeroAlpha = 1;
    const fired = c.t >= PAD_SQUASH_S;
    if (!fired) {
      setCam(live.x + bx * 6.2 + sx * 2.4, gy + 2.2, live.z + bz * 6.2 + sz * 2.4, live.x, gy + 0.9, live.z);
    } else {
      if (c.pad && !c.fired) {
        c.fired = true; // launched once
        launchFromPad(c.pad);
      }
      const h = Math.max(0, live.y - gy);
      const back = 9 + Math.min(14, h * 0.25);
      setCam(live.x + bx * back + sx * 3, gy + 3.2 + h * 0.55, live.z + bz * back + sz * 3, live.x, gy + h * 0.6 + 1.0, live.z);
    }
  }
  if (c.t < dur) return;
  const pad = c.tx != null && c.tz != null ? padAtArrival(c.tx, c.tz) : null;
  const hasPad = Boolean(pad) && !live.house && !live.dungeon;
  const next = nextTpPhase(phase, hasPad);
  if (phase === "out") {
    live.cineHeroAlpha = 0;
    warpToDest();
    clip("glider-open", 0.5, 0.8);
  }
  if (phase === "travel") {
    clip("teleport-land", 0.8, 1.05);
  }
  if (next === "launch" && pad) {
    c.pad = pad.id;
    c.fired = false;
  }
  if (!next) {
    tpSeenThisSession = true;
    endTpFx();
    endShortCine();
    return;
  }
  c.phase = next;
  c.t = 0;
}

function stepShortCine(dt: number) {
  const c = live.cine;
  if (!c || !isShortCine()) return;
  if (!c.hold) c.t += dt;
  if (c.skip) {
    if (c.kind === "teleport") {
      // NUM-148: skipping at any moment still lands him solid at the destination, then the pad launches him.
      const launched = c.phase === "launch" && Boolean(c.fired);
      if (c.phase === "out" || c.phase === "travel") warpToDest();
      const p = c.phase !== "launch" && c.tx != null && c.tz != null ? padAtArrival(c.tx, c.tz) : null;
      if (p) pendingLaunch = { id: p.id, wait: PAD_SQUASH_S };
      if (c.phase === "launch" && !launched && c.pad) pendingLaunch = { id: c.pad, wait: 0.05 };
      tpSeenThisSession = true;
      endTpFx();
    }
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
    stepTeleportShow(c, dt);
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
  useFrame((state, dt) => {
    tpScene = state.scene;
    tpCamera = state.camera;
    tickPendingLaunch(Math.min(0.05, dt));
    stepShortCine(Math.min(0.05, dt));
    const c = live.cine;
    const on = isShortCine();
    // Run 430 TELEPORT_FLOAT: no swirl ring any more; the cutscene is just him floating up and down.
    if (ring.current) ring.current.visible = false;
    if (glow.current) glow.current.visible = on && c?.kind === "magic";
    if (light.current) {
      const show = on && (c?.kind === "magic" || c?.kind === "wake" || c?.kind === "teleport");
      light.current.visible = show;
      light.current.intensity = show ? (c?.kind === "magic" ? 2.4 + Math.sin((c.t ?? 0) * 6) * 0.6 : 1.6) : 0;
    }
    if (ring.current && c?.kind === "teleport") {
      ring.current.rotation.y += dt * 4.2;
      const s = 1.05 + (c.phase === "out" ? (c.t / 2.0) * 0.7 : 0.55 - (c.t / 1.3) * 0.2);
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
      <TeleportShowFx />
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

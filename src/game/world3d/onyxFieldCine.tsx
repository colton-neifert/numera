/**
 * Run 216: Onyx swoops over Numera Field the first time the player is in the Field.
 * Skippable, new played-once flag (old Field-visited saves still see it once).
 * Black dragon, purple glow, slow big wing flaps, deep roar, purple-black dark fire
 * into the sky, then lands on the existing Far Tower crown. Far Tower mesh is not edited.
 * iPad-safe: one dragon, modest fire motes, no extra real lights.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { kneeMatchBusy } from "./kneeMatchBusy";
import { heightAt } from "./field";
import { FAR_TOWER } from "./fieldLife";
import { useGame } from "../store";
import { QUEST_ONYX_GOOD } from "../farTowerTop";
import { playOnyxFire, playOnyxRoar } from "./onyxCineAudio";
import { MINI_CINE_CLIPS } from "./cutsceneVoices";
import { playCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import {
  ONYX_QUEST, ONYX_PERCH_LOCAL_Y, ONYX_TIMING, onyxPhaseAt, onyxU, canSkipOnyx, onyxRealmOk, clampWorldToView,
} from "./onyxCine";
import { bubbleFit } from "./bubbleFit";
import { Onyx, ONYX_PERCH_CHEST, ONYX_SCALE, type OnyxPose } from "./onyx";

function perchY() {
  return heightAt(FAR_TOWER.x, FAR_TOWER.z) - 0.12 + ONYX_PERCH_LOCAL_Y;
}

export function softTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function fireTex(kind: "core" | "wisp" | "glow") {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  if (kind === "core") {
    // Smooth falloff so many overlapping sprites melt into one stream (no visible circle edges).
    g.addColorStop(0, "rgba(46, 14, 100, 0.8)");
    g.addColorStop(0.35, "rgba(34, 10, 78, 0.55)");
    g.addColorStop(0.7, "rgba(20, 6, 48, 0.18)");
    g.addColorStop(1, "rgba(10, 2, 24, 0)");
  } else if (kind === "glow") {
    g.addColorStop(0, "rgba(190, 130, 255, 0.85)");
    g.addColorStop(0.4, "rgba(130, 70, 230, 0.35)");
    g.addColorStop(1, "rgba(60, 20, 140, 0)");
  } else {
    g.addColorStop(0, "rgba(48, 16, 110, 0.45)");
    g.addColorStop(0.45, "rgba(28, 8, 70, 0.2)");
    g.addColorStop(1, "rgba(4, 0, 12, 0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function bubbleTex(text: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 160);
  ctx.fillStyle = "rgba(250, 240, 214, 0.94)";
  ctx.strokeStyle = "rgba(70, 50, 28, 0.85)";
  ctx.lineWidth = 6;
  const r = 36;
  ctx.beginPath();
  ctx.moveTo(r + 8, 12);
  ctx.lineTo(512 - r - 8, 12);
  ctx.quadraticCurveTo(504, 12, 504, 12 + r);
  ctx.lineTo(504, 118 - r);
  ctx.quadraticCurveTo(504, 118, 512 - r - 8, 118);
  ctx.lineTo(220, 118);
  ctx.lineTo(200, 148);
  ctx.lineTo(188, 118);
  ctx.lineTo(r + 8, 118);
  ctx.quadraticCurveTo(8, 118, 8, 118 - r);
  ctx.lineTo(8, 12 + r);
  ctx.quadraticCurveTo(8, 12, r + 8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2a2018";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // NUM-87 BUBBLE_FIT (Kal t1461u: "A shadow falls over the Field." ran over both edges): the words always fit inside
  // the bubble with room to spare. bubbleFit shrinks the font (and wraps to two lines if it must) to the inner box.
  const fit = bubbleFit(text, (font) => {
    ctx.font = font;
    return (s: string) => ctx.measureText(s);
  });
  ctx.font = fit.font;
  fit.lines.forEach((ln, i) => ctx.fillText(ln, 256, 65 + (i - (fit.lines.length - 1) / 2) * fit.lineH));
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

type Pose = { x: number; y: number; z: number; yaw: number; flap: number; glow: number; fire: number; jaw: number; perch: boolean; bubble: string };

function poseAt(t: number, landY: number): Pose {
  const phase = onyxPhaseAt(t);
  const start = { x: -96, y: landY + 7.5, z: 36 };
  const mid = { x: -62, y: landY + 5.8, z: 6 };
  const hover = { x: -48, y: landY + 5.2, z: -8 };
  const perch = { x: FAR_TOWER.x, y: landY + ONYX_PERCH_CHEST * ONYX_SCALE, z: FAR_TOWER.z };
  let x = perch.x, y = perch.y, z = perch.z, yaw = 0.15;
  let flap = 0.2, glow = 0.25, fire = 0, jaw = 0, perched = false, bubble = "";
  if (phase === "swoop") {
    const u = onyxU(t, 0, ONYX_TIMING.swoop);
    x = start.x + (mid.x - start.x) * u;
    y = start.y + (mid.y - start.y) * u + Math.sin(t * 0.9) * 0.7;
    z = start.z + (mid.z - start.z) * u;
    yaw = Math.atan2(mid.x - start.x, mid.z - start.z);
    flap = 0.62 + Math.sin(t * 2.05) * 0.32;
    glow = 0.35;
    jaw = 0;
    if (t > 0.7) bubble = "A shadow falls over the Field.";
  } else if (phase === "roar") {
    const u = onyxU(t, ONYX_TIMING.swoop, ONYX_TIMING.roar);
    x = mid.x + (hover.x - mid.x) * u;
    y = mid.y + (hover.y - mid.y) * u + Math.sin(t * 0.8) * 0.45;
    z = mid.z + (hover.z - mid.z) * u;
    yaw = Math.atan2(hover.x - mid.x, hover.z - mid.z);
    flap = 0.58 + Math.sin(t * 1.8) * 0.3;
    glow = 0.7;
    jaw = 0.95;
    bubble = "A deep roar rolls over the Field.";
  } else if (phase === "fire") {
    const u = onyxU(t, ONYX_TIMING.roar, ONYX_TIMING.fire);
    x = hover.x + (FAR_TOWER.x + 4 - hover.x) * u * 0.4;
    y = hover.y + Math.sin(t * 0.7) * 0.4;
    z = hover.z + (FAR_TOWER.z + 2 - hover.z) * u * 0.4;
    yaw = Math.atan2(FAR_TOWER.x - x, FAR_TOWER.z - z);
    flap = 0.55 + Math.sin(t * 1.7) * 0.28;
    glow = 0.85;
    fire = 1;
    jaw = 0.6;
  } else if (phase === "land") {
    const u = onyxU(t, ONYX_TIMING.fire, ONYX_TIMING.land);
    const from = { x: hover.x + 1.6, y: hover.y, z: hover.z - 3 };
    x = from.x + (perch.x - from.x) * u;
    y = from.y + (perch.y - from.y) * u + Math.sin(u * Math.PI) * 2.4;
    z = from.z + (perch.z - from.z) * u;
    yaw = Math.atan2(perch.x - from.x + 0.2, perch.z - from.z);
    glow = 0.4;
    perched = u > 0.82;
    flap = perched ? 0.16 : (1 - u) * (0.45 + Math.sin(t * 1.6) * 0.3) + u * 0.18;
  } else {
    flap = 0.08 + Math.sin(t * 0.7) * 0.05;
    glow = 0.3;
    yaw = 0.35;
    perched = true;
  }
  return { x, y, z, yaw, flap, glow, fire, jaw, perch: perched, bubble };
}

function camAt(t: number, p: Pose, landY: number) {
  const phase = onyxPhaseAt(t);
  if (phase === "swoop") {
    // Slightly below and beside, so the dragon sits against the sunset sky.
    return {
      x: p.x - Math.sin(p.yaw) * 14 + Math.cos(p.yaw) * 9,
      y: p.y - 0.4,
      z: p.z - Math.cos(p.yaw) * 14 - Math.sin(p.yaw) * 9,
      lx: p.x, ly: p.y + 0.35, lz: p.z,
    };
  }
  if (phase === "roar") {
    return {
      // 3/4 on the head and open jaw
      ...(() => {
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        const hx = p.x + fx * 3.6, hy = p.y + 0.7, hz = p.z + fz * 3.6;
        return {
          x: hx + fx * 3.4 + rx * 3.8,
          y: hy + 0.15,
          z: hz + fz * 3.4 + rz * 3.8,
          lx: hx, ly: hy + 0.05, lz: hz,
        };
      })(),
    };
  }
  if (phase === "fire") {
    // 3/4 on the open jaw so the plume is seen leaving the mouth and arcing up.
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const mx = p.x + fx * 3.4, my = p.y + 0.85, mz = p.z + fz * 3.4;
    return {
      x: mx + fx * 1.6 + rx * 7.4,
      y: my + 0.35,
      z: mz + fz * 1.6 + rz * 7.4,
      lx: mx + fx * 2.2,
      ly: my + 1.6,
      lz: mz + fz * 2.2,
    };
  }
  // land / done: a clear mid-field view of the loved Far Tower with Onyx on the crown
  // Close enough that the loved Far Tower stays in front of the fog, looking at the crown.
  // Sample ground away from the tower so heightAt does not climb the shaft.
  const camX = 2;
  const camZ = -70;
  const g = heightAt(camX, camZ);
  return {
    x: camX,
    y: g + 7,
    z: camZ,
    lx: FAR_TOWER.x, ly: g + 26, lz: FAR_TOWER.z,
  };
}

function introDoneOrOff() {
  if ((useGame.getState().quests ?? {}).sc_intro === 1 || live.storyOff) return true;
  try {
    return /[?&]nostory/.test(window.location.search) || localStorage.getItem("numera.storyOff") === "1";
  } catch {
    return true;
  }
}

function canStart() {
  if (kneeMatchBusy()) return false; // NUM-216: wait until the knee ball match is over.
  if ((useGame.getState().quests ?? {})[ONYX_QUEST] === 1) return false;
  if (live.cine) return false;
  if (live.storyOpen || live.storybook) return false;
  // NUM-87 OPENING: the opening story (sc_intro) comes first on a new game; then Onyx swoops over the Field.
  if (!introDoneOrOff()) return false;
  if (!onyxRealmOk(live.realm)) return false;
  if (live.house || live.dungeon || live.warp || live.roomWarp || live.realmWarp) return false;
  return true;
}

function finishCine() {
  useGame.getState().setQuest(ONYX_QUEST, 1);
  stopCutsceneVoice(0.08);
      live.cine = null;
  live.shotCam = null;
  live.banner = "";
}

const BUBBLE_SIZE = { w: 8.5, h: 2.65 };
const _bubblePos = new THREE.Vector3();
const _shotCam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

/** Run 220: fire path point at u (0 mouth .. 1 tip): out of the jaws, then arcing up with the head. */
function firePoint(wp: THREE.Vector3, wq: THREE.Quaternion, u: number, out: THREE.Vector3) {
  const dir = _fireDir.set(0, 0.12 + u * 0.85, 1).applyQuaternion(wq).normalize();
  // Run 553 NUM-90: start fire ahead of the mouth anchor so flames shoot cleanly between jaws.
  const along = u * 7.2 + 0.14;
  return out.copy(wp).addScaledVector(dir, along);
}
const _fireDir = new THREE.Vector3();
const _fa = new THREE.Vector3();
const _fb = new THREE.Vector3();
const _camInv = new THREE.Quaternion();
const _spin = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);

/** Many small overlapping billboards, stretched along the stream's direction, so it reads as one flowing stream. */
export function DarkFire({ fireRef, origin }: { fireRef: MutableRefObject<number>; origin: MutableRefObject<THREE.Group | null> }) {
  const core = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  const wisp = useRef<THREE.InstancedMesh>(null);
  const nCore = 110;
  const nGlow = 80;
  const nWisp = 30;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const coreTex = useMemo(() => fireTex("core"), []);
  const glowTex = useMemo(() => fireTex("glow"), []);
  const wispTex = useMemo(() => fireTex("wisp"), []);
  useEffect(() => () => { coreTex.dispose(); glowTex.dispose(); wispTex.dispose(); }, [coreTex, glowTex, wispTex]);

  useFrame(({ camera, clock }) => {
    const on = fireRef.current;
    const src = origin.current;
    const wp = new THREE.Vector3();
    const wq = new THREE.Quaternion();
    if (src) {
      src.updateWorldMatrix(true, false);
      src.getWorldPosition(wp);
      src.getWorldQuaternion(wq);
    }
    const t = clock.elapsedTime;
    _camInv.copy(camera.quaternion).invert();
    const place = (mesh: THREE.InstancedMesh | null, n: number, mode: "core" | "glow" | "wisp") => {
      if (!mesh) return;
      mesh.visible = on > 0.15;
      if (!mesh.visible) return;
      const span = mode === "glow" ? 0.62 : mode === "wisp" ? 0.55 : 1;
      const start = mode === "wisp" ? 0.45 : 0;
      for (let i = 0; i < n; i++) {
        // Evenly spaced and flowing outward, so neighbours always overlap.
        const u = start + (((i / n) + t * 0.45) % 1) * span;
        firePoint(wp, wq, u, _fa);
        firePoint(wp, wq, Math.min(1, u + 0.02), _fb);
        // Small wobble so the edge flickers instead of looking like a tube.
        const wobAmp = (mode === "glow" ? 0.015 : 0.03) + u * (mode === "glow" ? 0.08 : 0.16);
        const wob = Math.sin(t * 9 + i * 1.7) * wobAmp;
        const wob2 = Math.cos(t * 7.3 + i * 2.3) * wobAmp;
        dummy.position.set(_fa.x + wob, _fa.y + wob2 * 0.6, _fa.z + wob2);
        // Stretch along the stream's on-screen direction.
        const tan = _fb.sub(_fa).applyQuaternion(_camInv);
        const ang = Math.atan2(tan.y, tan.x) - Math.PI / 2;
        _spin.setFromAxisAngle(_zAxis, ang);
        dummy.quaternion.copy(camera.quaternion).multiply(_spin);
        const flick = 0.85 + 0.15 * Math.sin(t * 13 + i * 0.9);
        let w: number;
        if (mode === "core") w = (0.32 + u * 0.75) * flick;
        else if (mode === "glow") w = (0.16 + u * 0.32) * flick;
        else w = (0.9 + u * 0.9) * flick;
        const stretch = mode === "wisp" ? 1.4 : 2.3;
        const k = 0.9 + on * 0.1;
        dummy.scale.set(w * k, w * stretch * k, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(core.current, nCore, "core");
    place(glow.current, nGlow, "glow");
    place(wisp.current, nWisp, "wisp");
  });

  return (
    <group userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <instancedMesh ref={wisp} args={[undefined, undefined, nWisp]} frustumCulled={false} renderOrder={10}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={wispTex} color="#3a1a70" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </instancedMesh>
      <instancedMesh ref={core} args={[undefined, undefined, nCore]} frustumCulled={false} renderOrder={11}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={coreTex} color="#4a1880" transparent depthWrite={false} toneMapped={false} fog={false} />
      </instancedMesh>
      <instancedMesh ref={glow} args={[undefined, undefined, nGlow]} frustumCulled={false} renderOrder={12}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTex} color="#b070ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </instancedMesh>
    </group>
  );
}


export function OnyxCine() {
  // Run 253: after the ending Onyx is good again - still black, but his glow is gold (Payton).
  const good = useGame((s) => (s.quests ?? {})[QUEST_ONYX_GOOD] === 1);
  const root = useRef<THREE.Group>(null);
  const flap = useRef(0.2);
  const glow = useRef(0.3);
  const jaw = useRef(0);
  const pose = useRef<OnyxPose>("fly");
  const mouth = useRef<THREE.Group>(null);
  const fireAmt = useRef(0);
  const started = useRef(false);
  const didRoar = useRef(false);
  const didFire = useRef(false);
  const didMumble = useRef(false);
  const wait = useRef(0);
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const landY = useMemo(() => perchY(), []);
  const halo = useMemo(() => softTex(), []);

  useEffect(() => () => { halo.dispose(); bubbleMap.current?.dispose(); }, [halo]);

  useFrame((state, dt) => {
    const seen = (useGame.getState().quests ?? {})[ONYX_QUEST] === 1;
    if (!started.current && !seen) {
      wait.current += dt;
      if (wait.current > 1.05 && canStart()) {
        live.cine = { kind: "onyx", phase: "swoop", t: 0, short: false };
        started.current = true;
        live.x = 8;
        live.z = -72;
        live.speed = 0;
        live.inForest = false;
        live.banner = "A shadow on the wind";
        live.bannerMs = 1800;
      }
    }
    const c = live.cine?.kind === "onyx" ? live.cine : null;
    const playing = Boolean(c);
    if (c && !live.onyxHold) {
      c.t += dt;
      const ph = onyxPhaseAt(c.t);
      if (ph !== "done" && ph !== c.phase) c.phase = ph as typeof c.phase;
      if (c.skip && canSkipOnyx(c.t)) {
        finishCine();
      } else if (c.t >= ONYX_TIMING.end) {
        finishCine();
      } else {
        if (ph === "roar" && !didRoar.current) {
          didRoar.current = true;
          playOnyxRoar();
          playCutsceneVoice(MINI_CINE_CLIPS.onyxRoar, { vol: 0.94 });
        }
        if (ph === "fire" && !didFire.current) {
          didFire.current = true;
          playOnyxFire();
        }
        if (ph === "swoop" && c.t > 0.8 && !didMumble.current) {
          didMumble.current = true;
          playCutsceneVoice(MINI_CINE_CLIPS.onyxShadow, { vol: 0.94 });
        }
      }
    }

    const t = playing ? (live.cine?.t ?? 0) : (seen || started.current ? ONYX_TIMING.end : 0);
    const show = playing || seen || started.current;
    const p = poseAt(show ? (playing ? t : ONYX_TIMING.end) : 0, landY);
    flap.current = p.flap;
    glow.current = p.glow;
    jaw.current = p.jaw;
    pose.current = p.perch ? "perch" : "fly";
    fireAmt.current = playing ? p.fire : 0;

    if (root.current) {
      root.current.visible = show;
      if (show) {
        root.current.position.set(p.x, p.y, p.z);
        root.current.rotation.y = p.yaw;
      }
    }

    // Run 277 CAM_SAFETY: finishCine() above clears the shot camera; never set it again on that same frame
    // (it stayed stuck high over the Field with no cutscene running, so the hero walked out of view).
    if (playing && live.cine?.kind === "onyx") {
      live.inForest = false;
      if (live.onyxSide) {
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        live.shotCam = {
          x: p.x + rx * 16,
          y: p.y + 0.55,
          z: p.z + rz * 16,
          lx: p.x, ly: p.y + 0.15, lz: p.z,
        };
      } else {
        live.shotCam = camAt(t, p, landY);
      }
    }

    if (bubble.current) {
      const text = playing ? p.bubble : "";
      bubble.current.visible = Boolean(text);
      if (text) {
        if (text !== lastText.current) {
          bubbleMap.current?.dispose();
          bubbleMap.current = bubbleTex(text);
          lastText.current = text;
          const mat = bubble.current.material as THREE.SpriteMaterial;
          mat.map = bubbleMap.current;
          mat.needsUpdate = true;
        }
        _bubblePos.set(p.x, p.y + 3.6, p.z);
        const shot = live.shotCam;
        const cam = state.camera as THREE.PerspectiveCamera;
        let bw = BUBBLE_SIZE.w, bh = BUBBLE_SIZE.h;
        if (shot && cam) {
          _shotCam.fov = cam.fov || 50;
          _shotCam.aspect = (state.size?.width && state.size.height) ? state.size.width / state.size.height : cam.aspect || 16 / 9;
          _shotCam.near = cam.near || 0.1;
          _shotCam.far = cam.far || 400;
          _shotCam.position.set(shot.x, shot.y, shot.z);
          _shotCam.lookAt(shot.lx, shot.ly, shot.lz);
          _shotCam.updateProjectionMatrix();
          _shotCam.updateMatrixWorld(true);
          const viewZ = Math.abs(_bubblePos.clone().applyMatrix4(_shotCam.matrixWorldInverse).z) || 0.001;
          const halfH = Math.tan((_shotCam.fov * Math.PI) / 360) * viewZ;
          const fit = Math.min(1, (0.22 * halfH) / (BUBBLE_SIZE.h * 0.5), (0.42 * halfH * _shotCam.aspect) / (BUBBLE_SIZE.w * 0.5));
          bw = BUBBLE_SIZE.w * fit;
          bh = BUBBLE_SIZE.h * fit;
          clampWorldToView(_bubblePos, _shotCam, bw, bh, _bubblePos);
        }
        bubble.current.scale.set(bw, bh, 1);
        bubble.current.position.copy(_bubblePos);
      }
    }
  });

  return (
    <group name="onyxCine" userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <group ref={root} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
        <Onyx glow={good ? "gold" : "purple"} mouthRef={mouth} flapRef={flap} jawRef={jaw} poseRef={pose} />
      </group>
      <DarkFire fireRef={fireAmt} origin={mouth} />
      <sprite ref={bubble} scale={[BUBBLE_SIZE.w, BUBBLE_SIZE.h, 1]} visible={false}>
        <spriteMaterial map={halo} transparent depthWrite={false} toneMapped={false} fog={false} />
      </sprite>
    </group>
  );
}

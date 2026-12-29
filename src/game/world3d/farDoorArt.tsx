/**
 * Run 235 (8-temple plan phase B): the Far Tower's high door, its gold hook ring, and the short hook-up cutscene.
 * Data/timing in farDoor.ts. The Far Tower mesh (fieldLife.farTowerGeo) is not edited: the door sits on the
 * existing first balcony. No real lights (iPad): emissive/basic materials only.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { sfx } from "../audio";
import { MINI_CINE_CLIPS } from "./cutsceneVoices";
import { playCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import { clampWorldToView } from "./onyxCine";
import { bubbleTex } from "./lakeLeverArt";
import { setFieldRing } from "./hookshot";
import {
  FD_TOWER, FD_LOOK, FD_FACE_YAW, FD_HERO_YAW, FD_RING_Y, FD_RING_TARGET_R, FD_RING_HIT_R, FD_STAND, FD_TIMING,
  FD_SEEN_QUEST, FD_OPEN_QUEST, FD_DIR, FD_BALCONY,
  doorLocal, doorWorld, wallR, marksLit, doorOpens, farDoorLines, farDoorNearHint, farDoorCam, canSkipFarDoor, fdU,
  farDoorEnters, FD_ENTER_AT, TOWER_SPAWN,
  onBalconyNearFarDoor, walkedIntoFarDoor, FD_BALCONY_BUBBLE_S,
} from "./farDoor";
import { consumeTalkOrSpare } from "../input";

const _bubblePos = new THREE.Vector3();
const _shotCam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const BUBBLE = { w: 4.2, h: 1.3 };

const ground = () => heightAt(FD_TOWER.x, FD_TOWER.z) - 0.12;

/** NUM-164: unlit lock marks are nearly black so they never read as gold; lit ones glow bright gold. */
const FD_MARK_OFF_DARK = "#1c1626";

/** Balcony door bubble (shown when he tries the door while standing up there). */
const balconyBubble = { text: "", until: 0 };

/** Saved where he fired from, so the drop puts him back on the grass he stood on. */
let from = { x: 0, z: 0, y: 0, yaw: 0 };

function startFarDoorCine() {
  if (live.cine || live.storyOpen || live.house) return;
  from = { x: live.x, z: live.z, y: live.y, yaw: live.yaw };
  live.hook = null;
  live.speed = 0;
  live.cine = { kind: "fardoor", phase: "rise", t: 0, short: true };
  sfx.ok();
}

function finishFarDoorCine() {
  const g = useGame.getState();
  const cleared = g.worldsCleared ?? [];
  g.setQuest(FD_SEEN_QUEST, 1);
  if (doorOpens(cleared)) g.setQuest(FD_OPEN_QUEST, 1);
  stopCutsceneVoice(0.08);
  live.cine = null;
  live.shotCam = null;
  if (farDoorEnters(cleared)) {
    // Run 252: the door is open - step through it into the Far Tower (fade from the balcony; no drop back down).
    live.speed = 0;
    live.hint = "Into the Far Tower! The magic crystal is at the top.";
    if (!live.roomWarp && !live.warp) live.roomWarp = { to: "tower", x: TOWER_SPAWN.x, z: TOWER_SPAWN.z, t: 0, phase: "out" };
    return;
  }
  // Ledge fix: the locked door stays locked, but he stays up on the little balcony instead of dropping back down.
  live.x = FD_TOWER.x + FD_STAND.x;
  live.z = FD_TOWER.z + FD_STAND.z;
  live.y = ground() + FD_STAND.y;
  live.yaw = FD_HERO_YAW;
  live.speed = 0;
  live.grounded = true;
  live.hint = farDoorLines(cleared).hint;
}

/** Arched slab outline (rounded top), centred on x, bottom at y 0. */
function archShape(w: number, h: number) {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(-r, h - r);
  s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.lineTo(-r, 0);
  return s;
}

function DoorArt() {
  const slab = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const marks = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const ringMat = useRef<THREE.MeshStandardMaterial>(null);
  const cleared = useGame((s) => s.worldsCleared);
  const openQ = useGame((s) => (s.quests?.[FD_OPEN_QUEST] ?? 0) >= 1);
  const lit = marksLit(cleared ?? []);
  const geo = useMemo(() => {
    const slabG = new THREE.ShapeGeometry(archShape(FD_LOOK.width, FD_LOOK.height), 10);
    const frameG = new THREE.ShapeGeometry(archShape(FD_LOOK.width + 0.5, FD_LOOK.height + 0.28), 10);
    const glowG = new THREE.ShapeGeometry(archShape(FD_LOOK.width - 0.1, FD_LOOK.height - 0.08), 10);
    return { slabG, frameG, glowG };
  }, []);
  useEffect(() => () => { geo.slabG.dispose(); geo.frameG.dispose(); geo.glowG.dispose(); }, [geo]);
  const midY = FD_LOOK.bottom;
  const r = wallR(midY + FD_LOOK.height / 2) + 0.12;
  const p = doorLocal(r, midY);
  useFrame(({ clock }) => {
    const c = live.cine?.kind === "fardoor" ? live.cine : null;
    const opening = c && doorOpens(useGame.getState().worldsCleared ?? []) ? fdU(c.t, FD_TIMING.open, FD_TIMING.open + 1.4) : openQ ? 1 : 0;
    if (slab.current) {
      // The slab sinks into the floor as it opens (it can't swing on a cutaway wall).
      slab.current.position.y = -FD_LOOK.height * 0.96 * opening;
      slab.current.visible = opening < 0.98;
    }
    if (glow.current) glow.current.opacity = 0.15 + 0.75 * opening;
    const pulse = 0.75 + Math.sin(clock.elapsedTime * 2.4) * 0.25;
    for (let i = 0; i < marks.current.length; i++) {
      const m = marks.current[i];
      if (m) m.color.set(i < lit ? FD_LOOK.markOn : FD_MARK_OFF_DARK).multiplyScalar(i < lit ? pulse * 0.35 + 0.75 : 1);
    }
    if (ringMat.current) ringMat.current.emissiveIntensity = 0.45 + Math.sin(clock.elapsedTime * 1.8) * 0.2;
  });
  const markPos = Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI * (0.12 + (0.76 * i) / 7);
    const rr = FD_LOOK.width * 0.36;
    return [-Math.cos(a) * rr, FD_LOOK.height - FD_LOOK.width / 2 + Math.sin(a) * rr * 0.9 - 0.05] as [number, number];
  });
  const ringP = doorLocal(wallR(FD_RING_Y) + 0.28, FD_RING_Y);
  return (
    <group>
      <group position={[p.x, p.y, p.z]} rotation={[0, FD_FACE_YAW, 0]}>
        {/* Carved stone frame behind the slab. */}
        <mesh geometry={geo.frameG} position={[0, -0.02, -0.03]}>
          <meshLambertMaterial color={FD_LOOK.stone} side={THREE.DoubleSide} />
        </mesh>
        {/* Warm light behind the door (shows as the slab sinks). */}
        <mesh geometry={geo.glowG} position={[0, 0.02, -0.01]}>
          <meshBasicMaterial ref={glow} color={FD_LOOK.openGlow} transparent opacity={0.15} toneMapped={false} depthWrite={false} />
        </mesh>
        <group>
          <mesh ref={slab} geometry={geo.slabG} position={[0, 0, 0.02]}>
            <meshLambertMaterial color={FD_LOOK.slab} side={THREE.DoubleSide} />
          </mesh>
        </group>
        {/* 8 lock marks in an arc, one per temple on Pip's trail. */}
        {markPos.map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.06]}>
            <circleGeometry args={[0.09, 12]} />
            <meshBasicMaterial ref={(m) => { marks.current[i] = m; }} color={i < lit ? FD_LOOK.markOn : FD_MARK_OFF_DARK} toneMapped={false} />
          </mesh>
        ))}
        {/* Keyhole-like round lock in the middle. */}
        <mesh position={[0, FD_LOOK.height * 0.42, 0.05]}>
          <ringGeometry args={[0.13, 0.22, 16]} />
          <meshBasicMaterial color={lit >= 8 ? FD_LOOK.markOn : "#8a78a8"} toneMapped={false} />
        </mesh>
        {/* Little stone sill. */}
        <mesh position={[0, 0.02, 0.18]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, FD_LOOK.width + 0.6, 8]} />
          <meshLambertMaterial color={FD_LOOK.stone} />
        </mesh>
      </group>
      {/* Gold hook ring above the door on a short iron bracket. */}
      <group position={[ringP.x, ringP.y, ringP.z]} rotation={[0, FD_FACE_YAW, 0]}>
        <mesh position={[0, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.42, 6]} />
          <meshLambertMaterial color="#3a3440" />
        </mesh>
        <mesh position={[0, -0.32, 0.12]}>
          <torusGeometry args={[0.36, 0.075, 8, 20]} />
          <meshStandardMaterial ref={ringMat} color={FD_LOOK.ring} emissive={FD_LOOK.ring} emissiveIntensity={0.5} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

function DoorCine() {
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const said = useRef(0);
  const thud = useRef(false);
  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);
  useFrame((state, dt) => {
    const c = live.cine?.kind === "fardoor" ? live.cine : null;
    if (!c) {
      if (bubble.current) bubble.current.visible = false;
      said.current = 0;
      thud.current = false;
      return;
    }
    c.t += dt;
    const enters = farDoorEnters(useGame.getState().worldsCleared ?? []);
    if ((c.skip && canSkipFarDoor(c.t)) || c.t >= FD_TIMING.end || (enters && c.t >= FD_ENTER_AT)) {
      finishFarDoorCine();
      return;
    }
    const gy = ground();
    const stand = { x: FD_TOWER.x + FD_STAND.x, y: gy + FD_STAND.y, z: FD_TOWER.z + FD_STAND.z };
    // Up the chain (lift), stand at the door, then a soft drop back to where he fired from.
    const up = fdU(c.t, 0, FD_TIMING.lift);
    // Ledge fix: with the door still locked he stays on the balcony, so the old drop back down is not played.
    const down = enters ? fdU(c.t, FD_TIMING.drop, FD_TIMING.end - 0.2) : 0;
    const fy = heightAt(from.x, from.z);
    if (down <= 0) {
      live.x = from.x + (stand.x - from.x) * up;
      live.z = from.z + (stand.z - from.z) * up;
      live.y = fy + (stand.y - fy) * up + Math.sin(up * Math.PI) * 1.2;
      live.yaw = up > 0.5 ? FD_HERO_YAW : from.yaw;
    } else {
      live.x = stand.x + (from.x - stand.x) * down;
      live.z = stand.z + (from.z - stand.z) * down;
      live.y = stand.y + (fy - stand.y) * down;
    }
    live.speed = 0;
    const cam = farDoorCam(Math.min(c.t, FD_TIMING.drop));
    live.shotCam = { x: FD_TOWER.x + cam.x, y: gy + cam.y, z: FD_TOWER.z + cam.z, lx: FD_TOWER.x + cam.lx, ly: gy + cam.ly, lz: FD_TOWER.z + cam.lz };
    if (c.t >= FD_TIMING.lift - 0.1 && !thud.current) {
      thud.current = true;
      sfx.thud();
    }
    if (c.t >= FD_TIMING.line && said.current < 1) {
      said.current = 1;
      playCutsceneVoice(doorOpens(useGame.getState().worldsCleared ?? []) ? MINI_CINE_CLIPS.farDoorOpen : MINI_CINE_CLIPS.farDoorLocked, { vol: 0.94 });
      if (doorOpens(useGame.getState().worldsCleared ?? [])) {
        sfx.ok();
        live.trauma = Math.min(1, live.trauma + 0.25);
      }
    }
    if (!bubble.current) return;
    const text = c.t >= FD_TIMING.line && c.t < FD_TIMING.drop ? farDoorLines(useGame.getState().worldsCleared ?? []).bubble : "";
    bubble.current.visible = Boolean(text);
    if (!text) return;
    if (text !== lastText.current) {
      bubbleMap.current?.dispose();
      bubbleMap.current = bubbleTex(text);
      lastText.current = text;
      (bubble.current.material as THREE.SpriteMaterial).map = bubbleMap.current;
      (bubble.current.material as THREE.SpriteMaterial).needsUpdate = true;
    }
    const top = doorLocal(FD_BALCONY.r + 0.4, FD_LOOK.bottom + FD_LOOK.height + 1.6);
    _bubblePos.set(FD_TOWER.x + top.x, gy + top.y, FD_TOWER.z + top.z);
    const cam3 = state.camera as THREE.PerspectiveCamera;
    _shotCam.fov = cam3.fov;
    _shotCam.aspect = cam3.aspect;
    const sc = live.shotCam;
    if (sc) {
      _shotCam.position.set(sc.x, sc.y, sc.z);
      _shotCam.lookAt(sc.lx, sc.ly, sc.lz);
      _shotCam.updateMatrixWorld();
      _shotCam.updateProjectionMatrix();
      clampWorldToView(_bubblePos, _shotCam, BUBBLE.w, BUBBLE.h, _bubblePos);
    }
    bubble.current.position.copy(_bubblePos);
  });
  return (
    <sprite ref={bubble} scale={[BUBBLE.w, BUBBLE.h, 1]} visible={false} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  );
}

/** Registers the hook ring and gives a one-time nudge when you walk up on the door's side. */
function RingAndHint() {
  const told = useRef(false);
  useEffect(() => {
    const gy = ground();
    const t = doorWorld(FD_RING_TARGET_R);
    setFieldRing({ id: "farDoor", x: t.x, z: t.z, y: gy + FD_RING_Y, r: FD_RING_HIT_R, onHit: startFarDoorCine });
    return () => setFieldRing(null, "farDoor");
  }, []);
  useFrame(() => {
    if (live.house || live.cine || live.realm !== "surface" && live.realm) return;
    const dx = live.x - FD_TOWER.x, dz = live.z - FD_TOWER.z;
    const d = Math.hypot(dx, dz);
    if (d > 34) {
      if (d > 50) told.current = false;
      return;
    }
    const facing = (dx * FD_DIR.x + dz * FD_DIR.z) / (d || 1);
    if (!told.current && d < 26 && facing > 0.6) {
      told.current = true;
      const g = useGame.getState();
      live.hint = farDoorNearHint((g.quests?.hook ?? 0) >= 1, (g.quests?.[FD_SEEN_QUEST] ?? 0) >= 1);
    }
  });
  return null;
}

/** NUM-164: try the high door while standing on the balcony (walk into it, or press the action button). */
function BalconyDoorTry() {
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const wasIn = useRef(false);
  const cool = useRef(0);
  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);
  useFrame((state, dt) => {
    cool.current = Math.max(0, cool.current - dt);
    const now = performance.now() / 1000;
    const near =
      !live.cine && !live.house && !live.roomWarp && !live.warp && live.grounded &&
      onBalconyNearFarDoor(live.x, live.z, live.y, ground());
    const pressed = near ? consumeTalkOrSpare() : false;
    const walked = near && walkedIntoFarDoor(live.x, live.z);
    const entered = walked && !wasIn.current;
    wasIn.current = walked;
    if (near && cool.current <= 0 && (pressed || entered)) {
      cool.current = 1.2;
      const cleared = useGame.getState().worldsCleared ?? [];
      if (farDoorEnters(cleared)) {
        useGame.getState().setQuest(FD_OPEN_QUEST, 1);
        live.speed = 0;
        live.hint = "Into the Far Tower! The magic crystal is at the top.";
        sfx.ok();
        if (!live.roomWarp && !live.warp) live.roomWarp = { to: "tower", x: TOWER_SPAWN.x, z: TOWER_SPAWN.z, t: 0, phase: "out" };
        balconyBubble.text = "";
      } else {
        balconyBubble.text = farDoorLines(cleared).bubble;
        balconyBubble.until = now + FD_BALCONY_BUBBLE_S;
        live.hint = farDoorLines(cleared).hint;
        sfx.locked();
      }
    }
    if (!near && !live.cine) balconyBubble.text = "";
    const b = bubble.current;
    if (!b) return;
    const text = !live.cine && balconyBubble.text && now < balconyBubble.until ? balconyBubble.text : "";
    b.visible = Boolean(text);
    if (!text) return;
    if (text !== lastText.current) {
      bubbleMap.current?.dispose();
      bubbleMap.current = bubbleTex(text);
      lastText.current = text;
      (b.material as THREE.SpriteMaterial).map = bubbleMap.current;
      (b.material as THREE.SpriteMaterial).needsUpdate = true;
    }
    const gy = ground();
    const top = doorLocal(FD_BALCONY.r + 0.4, FD_LOOK.bottom + FD_LOOK.height + 1.6);
    _bubblePos.set(FD_TOWER.x + top.x, gy + top.y, FD_TOWER.z + top.z);
    const cam3 = state.camera as THREE.PerspectiveCamera;
    _shotCam.fov = cam3.fov;
    _shotCam.aspect = cam3.aspect;
    _shotCam.position.copy(cam3.position);
    _shotCam.quaternion.copy(cam3.quaternion);
    _shotCam.updateMatrixWorld();
    _shotCam.updateProjectionMatrix();
    clampWorldToView(_bubblePos, _shotCam, BUBBLE.w, BUBBLE.h, _bubblePos);
    b.position.copy(_bubblePos);
  });
  return (
    <sprite ref={bubble} renderOrder={999} scale={[BUBBLE.w, BUBBLE.h, 1]} visible={false} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  );
}

export function FarDoor() {
  const gy = useMemo(ground, []);
  return (
    <>
      <group name="farDoor" position={[FD_TOWER.x, gy, FD_TOWER.z]}>
        <DoorArt />
      </group>
      <DoorCine />
      <RingAndHint />
      <BalconyDoorTry />
    </>
  );
}

/** Test/QA hook: start the cutscene as if the ring was hooked. */
export function debugFarDoorHook() {
  startFarDoorCine();
}

/**
 * Run 225: a big old lever in the grotto behind the pond waterfall,
 * a sealed treasure door on the lakebed, Juniper's safe pond, and the
 * first-drain cutscene. New flags only. Far Tower / hero mesh not touched.
 * No box or sphere primitives.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt, POND_FULL_Y, POND_DRAIN_MAX, setPondDrain, pondDrainAmt, pondSurfaceY, mainPondDrained } from "./field";
import { useGame } from "../store";
import { sfx } from "../audio";
import { consumeTalkOrSpare } from "../input";
import { playOnyxMumble } from "./onyxCineAudio";
import { clampWorldToView } from "./onyxCine";
import {
  DRAIN_QUEST, DRAIN_CINE_QUEST, DRAIN_TIMING,
  LEVER_HINT, LEVER_HINT_FILL, DOOR_HINT, DRAIN_LINE,
  LEVER_AT, SAFE_POND, TREASURE_DOOR, LAKE,
  canSkipDrain, drainProgress, drainCam, drainPark,
} from "./lakeLever";

const BUBBLE_SIZE = { w: 7.6, h: 2.2 };
const _bubblePos = new THREE.Vector3();
const _shotCam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

function lathe(pts: [number, number][], segs = 14) {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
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
  ctx.font = "600 34px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function startDrainCine() {
  if (live.cine || live.storyOpen) return;
  const already = useGame.getState().quests[DRAIN_CINE_QUEST] === 1;
  if (already) return;
  const park = drainPark();
  const gy = heightAt(park.x, park.z);
  live.x = park.x;
  live.z = park.z;
  live.y = gy;
  live.speed = 0;
  live.yaw = park.yaw;
  live.cave = false;
  live.cine = { kind: "drain", phase: "open", t: 0, short: true };
}

function finishDrainCine() {
  useGame.getState().setQuest(DRAIN_CINE_QUEST, 1);
  useGame.getState().setQuest(DRAIN_QUEST, 1);
  setPondDrain(POND_DRAIN_MAX);
  live.cine = null;
  live.shotCam = null;
}

function pullLever() {
  const g = useGame.getState();
  const drained = (g.quests[DRAIN_QUEST] ?? 0) === 1;
  if (drained) {
    g.setQuest(DRAIN_QUEST, 0);
    live.banner = "The lake is filling again.";
    live.bannerMs = 1600;
    sfx.ok();
    return;
  }
  g.setQuest(DRAIN_QUEST, 1);
  sfx.ok();
  if ((g.quests[DRAIN_CINE_QUEST] ?? 0) !== 1 && !live.cine) {
    startDrainCine();
    return;
  }
  live.banner = "The lake begins to drain.";
  live.bannerMs = 1600;
}

function TreasureDoor() {
  const arch = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.85, 0);
    s.lineTo(-0.85, 1.15);
    s.quadraticCurveTo(-0.85, 1.7, 0, 1.78);
    s.quadraticCurveTo(0.85, 1.7, 0.85, 1.15);
    s.lineTo(0.85, 0);
    s.lineTo(0.62, 0);
    s.lineTo(0.62, 1.12);
    s.quadraticCurveTo(0.62, 1.42, 0, 1.5);
    s.quadraticCurveTo(-0.62, 1.42, -0.62, 1.12);
    s.lineTo(-0.62, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.38, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10 });
    g.center();
    return g;
  }, []);
  const slab = useMemo(() => {
    const s = new THREE.Shape();
    const w = 0.52, h = 0.7, r = 0.08;
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h);
    s.quadraticCurveTo(w, -h, w, -h + r);
    s.lineTo(w, h - r);
    s.quadraticCurveTo(w, h, w - r, h);
    s.lineTo(-w + r, h);
    s.quadraticCurveTo(-w, h, -w, h - r);
    s.lineTo(-w, -h + r);
    s.quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 6 });
    g.center();
    return g;
  }, []);
  useEffect(() => () => { arch.dispose(); slab.dispose(); }, [arch, slab]);
  const x = TREASURE_DOOR.x;
  const z = TREASURE_DOOR.z;
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]} rotation={[0, TREASURE_DOOR.yaw, 0]}>
      <mesh geometry={arch} position={[0, 0.85, 0]} castShadow>
        <meshLambertMaterial color="#6a6860" />
      </mesh>
      <mesh geometry={slab} position={[0, 0.78, 0.12]}>
        <meshLambertMaterial color="#4a4842" />
      </mesh>
      <mesh position={[0, 1.05, 0.19]} rotation={[0, 0, 0]}>
        <circleGeometry args={[0.12, 12]} />
        <meshLambertMaterial color="#3a6a78" emissive="#1a4050" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
}

function SafePond() {
  const fish = useRef<THREE.Group>(null);
  const ring = useMemo(() => lathe([
    [0.00, 0.16],
    [SAFE_POND.r + 0.18, 0.15],
    [SAFE_POND.r + 0.22, 0.06],
    [SAFE_POND.r + 0.16, 0.00],
    [SAFE_POND.r - 0.05, -0.02],
    [0.00, -0.04],
  ], 20), []);
  const body = useMemo(() => lathe([
    [0.00, 0.10],
    [0.03, 0.08],
    [0.04, 0.00],
    [0.03, -0.08],
    [0.00, -0.10],
  ], 8), []);
  useEffect(() => () => { ring.dispose(); body.dispose(); }, [ring, body]);
  const y = heightAt(SAFE_POND.x, SAFE_POND.z);
  useFrame(({ clock }) => {
    const g = fish.current;
    if (!g) return;
    const on = mainPondDrained() || pondDrainAmt() > POND_DRAIN_MAX * 0.45;
    g.visible = on;
    if (!on) return;
    const t = clock.elapsedTime;
    g.children.forEach((ch, i) => {
      const a = t * (0.7 + i * 0.15) + i * 2.1;
      const rr = 0.45 + (i % 3) * 0.25;
      ch.position.set(Math.cos(a) * rr, 0.1 + Math.sin(t * 2 + i) * 0.03, Math.sin(a) * rr);
      ch.rotation.y = -a + Math.PI / 2;
    });
  });
  return (
    <group position={[SAFE_POND.x, y, SAFE_POND.z]}>
      <mesh geometry={ring} position={[0, 0.02, 0]} receiveShadow>
        <meshLambertMaterial color="#6a6860" />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[SAFE_POND.r * 0.92, 20]} />
        <meshBasicMaterial color="#3a88a8" transparent opacity={0.75} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[SAFE_POND.r * 0.55, 16]} />
        <meshBasicMaterial color="#8ad0e8" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <group ref={fish} position={[0, 0.08, 0]} visible={false}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} geometry={body} scale={[0.7 + (i % 2) * 0.2, 0.55, 0.9]} rotation={[0, 0, 0.2]}>
            <meshLambertMaterial color={i % 2 ? "#e8a03a" : "#d8c848"} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function DrainCine() {
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const didMumble = useRef(false);
  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);
  useFrame((state, dt) => {
    const c = live.cine?.kind === "drain" ? live.cine : null;
    if (!c) {
      if (bubble.current) bubble.current.visible = false;
      return;
    }
    c.t += dt;
    if (c.skip && canSkipDrain(c.t)) {
      finishDrainCine();
      return;
    }
    if (c.t >= DRAIN_TIMING.end) {
      finishDrainCine();
      return;
    }
    const park = drainPark();
    const gy = heightAt(park.x, park.z);
    live.x = park.x;
    live.z = park.z;
    live.y = gy;
    live.speed = 0;
    const u = drainProgress(c.t);
    setPondDrain(u * POND_DRAIN_MAX);
    live.shotCam = drainCam(c.t, POND_FULL_Y, pondSurfaceY());
    if (c.t < 0.8) didMumble.current = false;
    if (c.t >= 0.8 && !didMumble.current) {
      didMumble.current = true;
      playOnyxMumble();
    }
    if (bubble.current) {
      const text = c.t >= 0.8 ? DRAIN_LINE : "";
      bubble.current.visible = Boolean(text);
      if (text) {
        if (text !== lastText.current) {
          bubbleMap.current?.dispose();
          bubbleMap.current = bubbleTex(text);
          lastText.current = text;
          (bubble.current.material as THREE.SpriteMaterial).map = bubbleMap.current;
          (bubble.current.material as THREE.SpriteMaterial).needsUpdate = true;
        }
        _bubblePos.set(LAKE.x, pondSurfaceY() + 2.2, LAKE.z);
        const cam = state.camera as THREE.PerspectiveCamera;
        _shotCam.fov = cam.fov;
        _shotCam.aspect = cam.aspect;
        const sc = live.shotCam;
        if (sc) {
          _shotCam.position.set(sc.x, sc.y, sc.z);
          _shotCam.lookAt(sc.lx, sc.ly, sc.lz);
          _shotCam.updateMatrixWorld();
          _shotCam.updateProjectionMatrix();
          clampWorldToView(_bubblePos, _shotCam, BUBBLE_SIZE.w, BUBBLE_SIZE.h, _bubblePos);
        }
        bubble.current.position.copy(_bubblePos);
      }
    }
  });
  return (
    <sprite ref={bubble} scale={[BUBBLE_SIZE.w, BUBBLE_SIZE.h, 1]} visible={false} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  );
}

function LeverAndHooks() {
  const handle = useRef<THREE.Group>(null);
  const tilt = useRef(0.55);
  useFrame((_, dt) => {
    if (live.house || live.realm === "crystal") return;
    const g = useGame.getState();
    const wantDrained = (g.quests[DRAIN_QUEST] ?? 0) === 1;
    const cineOn = live.cine?.kind === "drain";
    if (!cineOn) {
      const target = wantDrained ? POND_DRAIN_MAX : 0;
      const cur = pondDrainAmt();
      const next = cur + (target - cur) * Math.min(1, dt * 1.15);
      // ease toward the saved state, snap when very close
      if (Math.abs(target - next) < 0.012) setPondDrain(target);
      else setPondDrain(next);
    }
    const drained = pondDrainAmt() > POND_DRAIN_MAX * 0.5;
    const wantTilt = drained ? 1.15 : 0.45;
    tilt.current += (wantTilt - tilt.current) * Math.min(1, dt * 4);
    if (handle.current) handle.current.rotation.x = 0;

    const ly = heightAt(LEVER_AT.x, LEVER_AT.z);
    const dLever = Math.hypot(live.x - LEVER_AT.x, live.z - LEVER_AT.z);
    const nearLever = live.cave && dLever < 1.6 && Math.abs(live.y - ly) < 2.5;
    const doorY = heightAt(TREASURE_DOOR.x, TREASURE_DOOR.z);
    const dDoor = Math.hypot(live.x - TREASURE_DOOR.x, live.z - TREASURE_DOOR.z);
    const nearDoor = !live.cave && pondDrainAmt() > POND_DRAIN_MAX * 0.7 && dDoor < 1.5 && Math.abs(live.y - doorY) < 1.6;

    if (nearLever) live.hint = wantDrained ? LEVER_HINT_FILL : LEVER_HINT;
    else if (nearDoor) live.hint = DOOR_HINT;

    if (consumeTalkOrSpare()) {
      if (nearLever) pullLever();
      else if (nearDoor) {
        live.banner = DOOR_HINT;
        live.bannerMs = 1800;
      }
    }
  });
  const ly = heightAt(LEVER_AT.x, LEVER_AT.z);
  return (
    <group position={[LEVER_AT.x, ly, LEVER_AT.z]} ref={handle} userData={{ noCull: true, noCamHit: true }}>
      <LeverInner tiltRef={tilt} />
    </group>
  );
}

function LeverInner({ tiltRef }: { tiltRef: { current: number } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.rotation.x = 0;
  });
  // Re-read tilt each frame by putting the moving handle in its own component.
  const bar = useRef<THREE.Group>(null);
  useFrame(() => {
    if (bar.current) bar.current.rotation.x = tiltRef.current;
  });
  const base = useMemo(() => lathe([
    [0.00, 0.16],
    [0.22, 0.15],
    [0.26, 0.08],
    [0.28, 0.00],
    [0.22, -0.04],
    [0.00, -0.05],
  ], 12), []);
  const grip = useMemo(() => lathe([
    [0.00, 0.11],
    [0.06, 0.10],
    [0.07, 0.02],
    [0.05, -0.06],
    [0.00, -0.08],
  ], 10), []);
  useEffect(() => () => { base.dispose(); grip.dispose(); }, [base, grip]);
  return (
    <group ref={g} rotation={[0, 0.35, 0]}>
      <mesh geometry={base} position={[0, 0.16, 0]} castShadow>
        <meshLambertMaterial color="#6a6458" />
      </mesh>
      <group ref={bar} position={[0, 0.34, 0]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 1.15, 8]} />
          <meshLambertMaterial color="#6a4a28" />
        </mesh>
        <mesh position={[0, 0.95, 0]}>
          <mesh geometry={grip}>
            <meshLambertMaterial color="#3a3228" />
          </mesh>
        </mesh>
        <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.016, 8, 12]} />
          <meshLambertMaterial color="#8a7a48" />
        </mesh>
      </group>
    </group>
  );
}

export function LakeLever() {
  return (
    <group>
      <LeverAndHooks />
      <TreasureDoor />
      <SafePond />
      <DrainCine />
    </group>
  );
}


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
import { heightAt, POND, POND_FALL, POND_FULL_Y, POND_DRAIN_MAX, setPondDrain, pondDrainAmt, pondSurfaceY, mainPondDrained, pondBedY } from "./field";
import { useGame } from "../store";
import { sfx } from "../audio";
import { consumeTalkOrSpare } from "../input";
import { heroAgeNow } from "../timeSkip";
import { heroCutsceneRate, miniHeroClip } from "./cutsceneVoices";
import { playCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import { clampWorldToView } from "./onyxCine";
import {
  DRAIN_QUEST, DRAIN_CINE_QUEST, DRAIN_TIMING,
  LEVER_HINT, LEVER_HINT_FILL, DOOR_HINT, DRAIN_LINE,
  LEVER_AT, LEVER_LOOK, GROTTO_LOOK, SAFE_POND, TREASURE_DOOR, DOOR_LOOK, LAKE, GROTTO_AT,
  canSkipDrain, drainProgress, drainCam, drainPark,
} from "./lakeLever";
import {
  DOOR_OPEN_QUEST, DOOR_CINE_QUEST, MAP_HINT, OPEN_DOOR_HINT, DOOR_LINES, DOOR_TIMING,
  TREASURE_REALM, TREASURE_NAME, ENTRY_LOCAL,
  hasSecretMap, doorSink, canSkipDoor, doorFront, doorFacingYaw, doorCam, roomLocal,
} from "./lakeTreasure";
import { beginRealm } from "./realms";

const BUBBLE_SIZE = { w: 7.6, h: 2.2 };
const _bubblePos = new THREE.Vector3();
const _shotCam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

function lathe(pts: [number, number][], segs = 14) {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
}

export function bubbleTex(text: string) {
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
  stopCutsceneVoice(0.08);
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
  const L = DOOR_LOOK;
  const arch = useMemo(() => {
    const H = L.height;
    const W = L.width * 0.5;
    const th = 0.24;
    const s = new THREE.Shape();
    s.moveTo(-W - th, 0);
    s.lineTo(-W - th, H * 0.68);
    s.quadraticCurveTo(-W - th, H, 0, H);
    s.quadraticCurveTo(W + th, H, W + th, H * 0.68);
    s.lineTo(W + th, 0);
    s.lineTo(W, 0);
    s.lineTo(W, H * 0.66);
    s.quadraticCurveTo(W, H - th * 1.15, 0, H - th * 1.1);
    s.quadraticCurveTo(-W, H - th * 1.15, -W, H * 0.66);
    s.lineTo(-W, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 16 });
    g.center();
    return g;
  }, []);
  const slab = useMemo(() => {
    const w = L.width * 0.42, h = L.height * 0.42, r = 0.12;
    const s = new THREE.Shape();
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h);
    s.quadraticCurveTo(w, -h, w, -h + r);
    s.lineTo(w, h - r);
    s.quadraticCurveTo(w, h, w - r, h);
    s.lineTo(-w + r, h);
    s.quadraticCurveTo(-w, h, -w, h - r);
    s.lineTo(-w, -h + r);
    s.quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 });
    g.center();
    return g;
  }, []);
  const moss = useMemo(() => lathe([
    [0.00, 0.03],
    [0.18, 0.04],
    [0.26, 0.01],
    [0.2, -0.02],
    [0.00, -0.03],
  ], 8), []);
  useEffect(() => () => { arch.dispose(); slab.dispose(); moss.dispose(); }, [arch, slab, moss]);
  const x = TREASURE_DOOR.x;
  const z = TREASURE_DOOR.z;
  const y = heightAt(x, z);
  const rune = L.rune;
  const H = L.height;
  const W = L.width;
  // Run 229: the slab (with its runes and socket) sinks into the ground when the secret map opens it.
  const slabG = useRef<THREE.Group>(null);
  const mapDisc = useRef<THREE.Mesh>(null);
  const dark = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const u = doorSinkNow();
    if (slabG.current) {
      slabG.current.position.y = -u * H * 0.98;
      slabG.current.visible = u < 0.995;
    }
    if (mapDisc.current) mapDisc.current.visible = mapInSocket();
    if (dark.current) dark.current.visible = u > 0.02;
  });
  return (
    <group position={[x, y, z]} rotation={[0, TREASURE_DOOR.yaw, 0]} userData={{ noCull: true }}>
      <mesh geometry={arch} position={[0, H * 0.5, 0]} castShadow receiveShadow>
        <meshLambertMaterial color={L.stone} />
      </mesh>
      {/* Behind the slab: a dark stairway going down, so the open door reads as a way in. */}
      <mesh ref={dark} position={[0, H * 0.4, -0.05]} visible={false}>
        <planeGeometry args={[W * 0.86, H * 0.8]} />
        <meshBasicMaterial color="#05080c" toneMapped={false} />
      </mesh>
      <group ref={slabG}>
      <mesh geometry={slab} position={[0, H * 0.46, 0.16]} castShadow>
        <meshLambertMaterial color={L.slab} />
      </mesh>
      {/* Soft blue runes, same glow as the library puzzle stones. Easy to restyle via DOOR_LOOK.rune. */}
      {[[0, H * 0.92, 0.32, "ring"], [-W * 0.38, H * 0.62, 0.32, "dash"], [W * 0.38, H * 0.62, 0.32, "dash"], [-W * 0.22, H * 0.82, 0.32, "dot"], [W * 0.22, H * 0.82, 0.32, "dot"], [0, H * 0.18, 0.34, "chevron"]].map((r, i) => (
        <group key={`rn${i}`} position={[r[0] as number, r[1] as number, r[2] as number]}>
          {r[3] === "ring" ? (
            <mesh rotation={[0, 0, 0]}>
              <torusGeometry args={[0.11, 0.018, 8, 16]} />
              <meshBasicMaterial color={rune} toneMapped={false} />
            </mesh>
          ) : r[3] === "dash" ? (
            <mesh rotation={[0, 0, i % 2 ? 0.5 : -0.5]}>
              <cylinderGeometry args={[0.018, 0.018, 0.22, 6]} />
              <meshBasicMaterial color={rune} toneMapped={false} />
            </mesh>
          ) : r[3] === "dot" ? (
            <mesh>
              <icosahedronGeometry args={[0.045, 0]} />
              <meshBasicMaterial color={rune} toneMapped={false} />
            </mesh>
          ) : (
            <group rotation={[0, 0, 0]}>
              <mesh position={[-0.05, 0.04, 0]} rotation={[0, 0, 0.7]}>
                <cylinderGeometry args={[0.016, 0.016, 0.16, 6]} />
                <meshBasicMaterial color={rune} toneMapped={false} />
              </mesh>
              <mesh position={[0.05, 0.04, 0]} rotation={[0, 0, -0.7]}>
                <cylinderGeometry args={[0.016, 0.016, 0.16, 6]} />
                <meshBasicMaterial color={rune} toneMapped={false} />
              </mesh>
            </group>
          )}
        </group>
      ))}
      {/* Round map socket — a recessed keyhole for the secret map. */}
      <group position={[0, H * 0.52, 0.28]}>
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[0.16, 0.035, 8, 18]} />
          <meshLambertMaterial color={L.runeDim} emissive={rune} emissiveIntensity={0.55} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.13, 16]} />
          <meshBasicMaterial color="#1a2830" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <circleGeometry args={[0.045, 10]} />
          <meshBasicMaterial color={rune} toneMapped={false} />
        </mesh>
        {/* The secret map, rolled into a round seal, fitted in the socket. */}
        <mesh ref={mapDisc} position={[0, 0, 0.03]} visible={false}>
          <circleGeometry args={[0.125, 16]} />
          <meshBasicMaterial color="#e8d4a0" toneMapped={false} />
        </mesh>
      </group>
      </group>
      <mesh position={[0, H * 0.55, 0.4]} scale={[1.6, 1.8, 1]}>
        <circleGeometry args={[0.7, 16]} />
        <meshBasicMaterial color={rune} transparent opacity={0.16} toneMapped={false} depthWrite={false} />
      </mesh>
      {[[-W * 0.55, H * 0.22, 0.38], [W * 0.5, H * 0.35, 0.36], [0, H * 0.95, 0.18], [-W * 0.15, H * 1.02, 0.05]].map((m, i) => (
        <mesh key={`ms${i}`} geometry={moss} position={m as unknown as [number, number, number]} rotation={[-0.5, i * 0.8, 0.2]} scale={0.85 + (i % 3) * 0.2}>
          <meshLambertMaterial color="#3d6a38" emissive="#1a3a18" emissiveIntensity={0.16} />
        </mesh>
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={`dr${i}`} position={[-0.35 + i * 0.22, H * 0.88 - (i % 3) * 0.1, 0.3]}>
          <capsuleGeometry args={[0.016, 0.09, 3, 6]} />
          <meshBasicMaterial color="#9ec8d8" transparent opacity={0.5} toneMapped={false} />
        </mesh>
      ))}
      {[[-W * 0.85, 0.85, -0.55, 1.35], [W * 0.9, 1.0, -0.5, 1.45], [0, H * 0.85, -0.7, 1.55], [-W * 0.45, H * 0.55, -0.75, 1.15], [W * 0.5, H * 0.6, -0.7, 1.2]].map((r, i) => (
        <mesh key={i} position={[r[0], r[1], r[2]]} scale={r[3]} rotation={[0.2 * i, i * 0.7, 0.1]} castShadow>
          <icosahedronGeometry args={[0.7, 0]} />
          <meshLambertMaterial color={i % 2 ? "#6a6558" : "#5a564c"} />
        </mesh>
      ))}
      <mesh position={[0, 0.1, 0.4]} rotation={[-0.08, 0, 0]} receiveShadow>
        <cylinderGeometry args={[W * 0.7, W * 0.78, 0.24, 8]} />
        <meshLambertMaterial color="#5a564c" />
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
      { const g = useGame.getState().heroGender === "girl" ? "girl" : "boy"; playCutsceneVoice(miniHeroClip("lakeDrain", g), { vol: 0.94, rate: heroCutsceneRate(g, heroAgeNow.age) }); }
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

// ---- Run 229: secret map -> rune door ----
function doorSinkNow() {
  const c = live.cine;
  if (c?.kind === "lakedoor") return doorSink(c.t);
  return (useGame.getState().quests[DOOR_OPEN_QUEST] ?? 0) === 1 ? 1 : 0;
}
function mapInSocket() {
  const c = live.cine;
  if (c?.kind === "lakedoor") return c.t > 0.6;
  return (useGame.getState().quests[DOOR_OPEN_QUEST] ?? 0) === 1;
}

function doorPark() {
  const p = doorFront(2.1);
  return { x: p.x, z: p.z, yaw: doorFacingYaw() };
}

function startDoorCine() {
  if (live.cine || live.storyOpen) return;
  const p = doorPark();
  live.x = p.x;
  live.z = p.z;
  live.y = heightAt(p.x, p.z);
  live.speed = 0;
  live.yaw = p.yaw;
  live.cine = { kind: "lakedoor", phase: "open", t: 0, short: true };
  sfx.ok();
}

function finishDoorCine() {
  const g = useGame.getState();
  g.setQuest(DOOR_OPEN_QUEST, 1);
  g.setQuest(DOOR_CINE_QUEST, 1);
  stopCutsceneVoice(0.08);
  live.cine = null;
  live.shotCam = null;
  live.banner = "The door is open!";
  live.bannerMs = 1600;
}

function DoorCine() {
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const said = useRef(0);
  const rumbled = useRef(false);
  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);
  useFrame((state, dt) => {
    const c = live.cine?.kind === "lakedoor" ? live.cine : null;
    if (!c) {
      if (bubble.current) bubble.current.visible = false;
      said.current = 0;
      rumbled.current = false;
      return;
    }
    c.t += dt;
    if ((c.skip && canSkipDoor(c.t)) || c.t >= DOOR_TIMING.end) {
      finishDoorCine();
      return;
    }
    const p = doorPark();
    live.x = p.x;
    live.z = p.z;
    live.y = heightAt(p.x, p.z);
    live.speed = 0;
    live.yaw = p.yaw;
    const ground = heightAt(TREASURE_DOOR.x, TREASURE_DOOR.z);
    live.shotCam = doorCam(c.t, ground);
    if (c.t >= 0.8 && said.current < 1) {
      said.current = 1;
      { const g = useGame.getState().heroGender === "girl" ? "girl" : "boy"; playCutsceneVoice(miniHeroClip("lakeDoor0", g), { vol: 0.94, rate: heroCutsceneRate(g, heroAgeNow.age) }); }
    }
    if (c.t >= DOOR_TIMING.line2 && said.current < 2) {
      said.current = 2;
      { const g = useGame.getState().heroGender === "girl" ? "girl" : "boy"; playCutsceneVoice(miniHeroClip("lakeDoor1", g), { vol: 0.94, rate: heroCutsceneRate(g, heroAgeNow.age) }); }
    }
    if (c.t >= DOOR_TIMING.sinkFrom && !rumbled.current) {
      rumbled.current = true;
      sfx.thud();
      live.trauma = Math.min(1, live.trauma + 0.35);
    }
    if (!bubble.current) return;
    const text = c.t >= DOOR_TIMING.line2 ? DOOR_LINES[1]! : c.t >= 0.8 ? DOOR_LINES[0]! : "";
    bubble.current.visible = Boolean(text);
    if (!text) return;
    if (text !== lastText.current) {
      bubbleMap.current?.dispose();
      bubbleMap.current = bubbleTex(text);
      lastText.current = text;
      (bubble.current.material as THREE.SpriteMaterial).map = bubbleMap.current;
      (bubble.current.material as THREE.SpriteMaterial).needsUpdate = true;
    }
    _bubblePos.set(TREASURE_DOOR.x, ground + DOOR_LOOK.height + 0.9, TREASURE_DOOR.z);
    const cam = state.camera as THREE.PerspectiveCamera;
    _shotCam.fov = cam.fov;
    _shotCam.aspect = cam.aspect;
    const sc = live.shotCam;
    if (sc) {
      _shotCam.position.set(sc.x, sc.y, sc.z);
      _shotCam.lookAt(sc.lx, sc.ly, sc.lz);
      _shotCam.updateMatrixWorld();
      _shotCam.updateProjectionMatrix();
      clampWorldToView(_bubblePos, _shotCam, DOOR_BUBBLE.w, DOOR_BUBBLE.h, _bubblePos);
    }
    bubble.current.position.copy(_bubblePos);
  });
  return (
    <sprite ref={bubble} scale={[DOOR_BUBBLE.w, DOOR_BUBBLE.h, 1]} visible={false} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  );
}
const DOOR_BUBBLE = { w: 3.4, h: 1.0 };

function LeverAndHooks() {
  const handle = useRef<THREE.Group>(null);
  const tilt = useRef(LEVER_LOOK.tiltUp);
  useFrame((_, dt) => {
    if (live.house || live.realm === "crystal" || live.realm === "treasure") return;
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
    const wantTilt = drained ? LEVER_LOOK.tiltDown : LEVER_LOOK.tiltUp;
    tilt.current += (wantTilt - tilt.current) * Math.min(1, dt * 4);
    if (handle.current) handle.current.rotation.x = 0;

    const ly = heightAt(LEVER_AT.x, LEVER_AT.z);
    const dLever = Math.hypot(live.x - LEVER_AT.x, live.z - LEVER_AT.z);
    const nearLever = live.cave && dLever < 1.6 && Math.abs(live.y - ly) < 2.5;
    const doorY = heightAt(TREASURE_DOOR.x, TREASURE_DOOR.z);
    const dDoor = Math.hypot(live.x - TREASURE_DOOR.x, live.z - TREASURE_DOOR.z);
    const nearDoor = !live.cave && pondDrainAmt() > POND_DRAIN_MAX * 0.7 && dDoor < 2.6 && Math.abs(live.y - doorY) < 2.2;

    const doorOpen = (g.quests[DOOR_OPEN_QUEST] ?? 0) === 1;
    const haveMap = hasSecretMap(g.openedChests);
    if (nearLever) live.hint = wantDrained ? LEVER_HINT_FILL : LEVER_HINT;
    else if (nearDoor) live.hint = doorOpen ? OPEN_DOOR_HINT : haveMap ? MAP_HINT : DOOR_HINT;

    // Run 229: with the door open, walking into the arch goes down to the treasure room.
    if (doorOpen && !live.cave && !live.cine && !live.realmWarp && pondDrainAmt() > POND_DRAIN_MAX * 0.7) {
      const dIn = Math.hypot(live.x - TREASURE_DOOR.x, live.z - TREASURE_DOOR.z);
      if (dIn < 0.75 && Math.abs(live.y - doorY) < 1.6) {
        const p = roomLocal(ENTRY_LOCAL.x, ENTRY_LOCAL.z);
        beginRealm(TREASURE_REALM, TREASURE_NAME, p.x, p.z, 0);
        return;
      }
    }

    if (!nearLever && !nearDoor) return;
    if (consumeTalkOrSpare()) {
      if (nearLever) pullLever();
      else if (nearDoor) {
        if (!doorOpen && haveMap) startDoorCine();
        else {
          live.banner = doorOpen ? OPEN_DOOR_HINT : DOOR_HINT;
          live.bannerMs = 1800;
        }
      }
    }
  });
  const ly = heightAt(LEVER_AT.x, LEVER_AT.z);
  return (
    <group position={[LEVER_AT.x, ly + 0.08, LEVER_AT.z]} ref={handle} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <LeverInner tiltRef={tilt} />
    </group>
  );
}

function LeverInner({ tiltRef }: { tiltRef: { current: number } }) {
  // Run 228: a short, chunky lever that swings side to side, so it reads from the mouth camera.
  const bar = useRef<THREE.Group>(null);
  useFrame(() => {
    if (bar.current) bar.current.rotation.z = tiltRef.current;
  });
  const L = LEVER_LOOK;
  const base = useMemo(() => lathe([
    [0.00, 0.20],
    [0.2, 0.19],
    [0.27, 0.12],
    [0.31, 0.02],
    [0.3, -0.04],
    [0.00, -0.05],
  ], 12), []);
  const knob = useMemo(() => lathe([
    [0.00, 0.10],
    [0.06, 0.095],
    [0.095, 0.05],
    [0.1, 0.0],
    [0.085, -0.05],
    [0.045, -0.08],
    [0.00, -0.085],
  ], 12), []);
  const gear = useMemo(() => lathe([
    [0.00, 0.045],
    [0.15, 0.045],
    [0.19, 0.03],
    [0.19, -0.03],
    [0.15, -0.045],
    [0.00, -0.045],
  ], 16), []);
  useEffect(() => () => { base.dispose(); knob.dispose(); gear.dispose(); }, [base, knob, gear]);
  const h = L.handle;
  return (
    <group>
      <mesh geometry={base} position={[0, 0.05, 0]} castShadow receiveShadow>
        <meshLambertMaterial color="#6e6a60" />
      </mesh>
      {/* Brass gear on the front face, facing the mouth. */}
      <group position={[0, 0.3, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh geometry={gear} castShadow>
          <meshLambertMaterial color={L.brass} emissive="#5a3a10" emissiveIntensity={0.25} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.205, 0, Math.sin(a) * 0.205]} rotation={[0, -a, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.07, 5]} />
              <meshLambertMaterial color={L.brass} />
            </mesh>
          );
        })}
      </group>
      <group ref={bar} position={[0, 0.3, 0.06]}>
        <mesh position={[0, h * 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.065, h, 8]} />
          <meshLambertMaterial color={L.wood} />
        </mesh>
        <mesh position={[0, h * 0.25, 0]}>
          <torusGeometry args={[0.07, 0.016, 6, 12]} />
          <meshLambertMaterial color={L.brass} />
        </mesh>
        <mesh geometry={knob} position={[0, h + 0.05, 0]} scale={1.35} castShadow>
          <meshLambertMaterial color={L.knob} emissive="#3a0e06" emissiveIntensity={0.3} />
        </mesh>
      </group>
      {/* Little up / down arrows carved into the base so you can see which way it goes. */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.24, 0.24, 0.19]} rotation={[0, 0, sd > 0 ? Math.PI : 0]}>
          <circleGeometry args={[0.05, 3]} />
          <meshBasicMaterial color={sd > 0 ? "#7ec8ff" : "#e8c070"} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function rockIco(s = 0.7) {
  return new THREE.IcosahedronGeometry(s, 0);
}

function mudGeo() {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const rings = 18;
  const segs = 40;
  const pts: THREE.Vector3[] = [];
  for (let j = 0; j <= rings; j++) {
    const q = 0.02 + (0.98 * j) / rings;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const wob = 1 + 0.12 * Math.sin(a * 2.5) + 0.08 * Math.cos(a * 4.1);
      const x = POND.x + Math.cos(a) * POND.r * 1.1 * wob * q;
      const z = POND.z + Math.sin(a) * POND.r * 0.98 * wob * q;
      const y = pondBedY(x, z) + 0.08;
      pts.push(new THREE.Vector3(x, y, z));
    }
  }
  for (const p of pts) pos.push(p.x, p.y, p.z);
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  void nrm;
  return g;
}

function shellGeo() {
  return lathe([
    [0.00, 0.00],
    [0.04, 0.02],
    [0.09, 0.035],
    [0.13, 0.02],
    [0.14, 0.00],
    [0.08, -0.01],
    [0.00, -0.005],
  ], 10);
}

function hullGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.9, 0);
  s.quadraticCurveTo(-0.7, 0.28, 0, 0.32);
  s.quadraticCurveTo(0.7, 0.28, 0.9, 0);
  s.quadraticCurveTo(0.7, -0.22, 0, -0.26);
  s.quadraticCurveTo(-0.7, -0.22, -0.9, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.38, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.08, 0);
  return g;
}

function LakeBed() {
  const root = useRef<THREE.Group>(null);
  const mud = useMemo(mudGeo, []);
  const shell = useMemo(shellGeo, []);
  const hull = useMemo(hullGeo, []);
  const ico = useMemo(() => rockIco(0.55), []);
  useEffect(() => () => { mud.dispose(); shell.dispose(); hull.dispose(); ico.dispose(); }, [mud, shell, hull, ico]);
  const steps = useMemo(() => {
    const out: { x: number; z: number; s: number }[] = [];
    const x0 = POND.x + 7.4, z0 = POND.z + 1.6;
    const x1 = TREASURE_DOOR.x + 0.15, z1 = TREASURE_DOOR.z + 0.9;
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const wob = Math.sin(i * 1.3) * 0.35;
      out.push({
        x: x0 + (x1 - x0) * u + wob * 0.4,
        z: z0 + (z1 - z0) * u - wob * 0.2,
        s: 0.42 + (i % 3) * 0.08,
      });
    }
    return out;
  }, []);
  const rocks = useMemo(() => {
    const rnd = (n: number) => {
      const x = Math.sin(n * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    return Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + rnd(i) * 0.4;
      const q = 0.28 + rnd(i + 3) * 0.55;
      const wob = 1 + 0.12 * Math.sin(a * 2.5);
      return {
        x: POND.x + Math.cos(a) * POND.r * 1.05 * wob * q,
        z: POND.z + Math.sin(a) * POND.r * 0.95 * wob * q,
        s: 0.35 + rnd(i + 7) * 0.7,
        ry: rnd(i + 11) * 6,
      };
    });
  }, []);
  const shells = useMemo(() => {
    return Array.from({ length: 11 }, (_, i) => {
      const a = 0.4 + i * 0.55;
      const q = 0.22 + (i % 4) * 0.12;
      return {
        x: POND.x + Math.cos(a) * POND.r * 0.85 * q + ((i % 3) - 1) * 0.8,
        z: POND.z + Math.sin(a) * POND.r * 0.8 * q,
        ry: a,
        s: 0.7 + (i % 3) * 0.25,
      };
    });
  }, []);
  const weed = useMemo(() => {
    return Array.from({ length: 9 }, (_, i) => {
      const a = i * 0.7 + 0.2;
      const q = 0.35 + (i % 3) * 0.15;
      return {
        x: POND.x + Math.cos(a) * POND.r * 0.7 * q,
        z: POND.z + Math.sin(a) * POND.r * 0.65 * q,
        yaw: a,
      };
    });
  }, []);
  useFrame(() => {
    if (root.current) root.current.visible = pondDrainAmt() > POND_DRAIN_MAX * 0.28;
  });
  const boatX = POND.x + 3.2;
  const boatZ = POND.z + 3.6;
  const stainY = POND_FULL_Y - 0.04;
  return (
    <group ref={root} visible={false} userData={{ noCull: true }}>
      <mesh geometry={mud} receiveShadow>
        <meshLambertMaterial color="#3d3428" polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh position={[POND.x, stainY, POND.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[POND.r * 1.12, POND.r * 1.0, 1]}>
        <ringGeometry args={[0.86, 1.02, 40]} />
        <meshLambertMaterial color="#2e2820" transparent opacity={0.72} side={THREE.DoubleSide} />
      </mesh>
      {[[POND.x + 1.6, POND.z + 0.8, 0.95], [POND.x - 2.4, POND.z + 1.6, 0.7], [POND.x + 0.4, POND.z - 3.1, 0.8], [POND_FALL.x + 0.3, POND_FALL.z + 1.6, 1.15]].map((p, i) => (
        <mesh key={`pud${i}`} position={[p[0], pondBedY(p[0], p[1]) + 0.04, p[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[p[2], 16]} />
          <meshBasicMaterial color="#2a6070" transparent opacity={0.7} toneMapped={false} />
        </mesh>
      ))}
      {steps.map((s, i) => (
        <mesh key={`st${i}`} position={[s.x, pondBedY(s.x, s.z) + 0.07, s.z]} rotation={[0.06, i * 0.4, 0.03]} castShadow receiveShadow>
          <cylinderGeometry args={[s.s, s.s * 1.08, 0.16, 7]} />
          <meshLambertMaterial color={i % 2 ? "#6a6558" : "#5a564c"} />
        </mesh>
      ))}
      {rocks.map((r, i) => (
        <mesh key={`rk${i}`} geometry={ico} position={[r.x, pondBedY(r.x, r.z) + r.s * 0.2, r.z]} scale={[r.s * 1.2, r.s * 0.7, r.s]} rotation={[0.2, r.ry, 0.1]} castShadow>
          <meshLambertMaterial color={i % 3 ? "#6a5a48" : "#5a5246"} />
        </mesh>
      ))}
      {shells.map((s, i) => (
        <mesh key={`sh${i}`} geometry={shell} position={[s.x, pondBedY(s.x, s.z) + 0.04, s.z]} rotation={[-0.4, s.ry, 0.15]} scale={s.s} castShadow>
          <meshLambertMaterial color={i % 2 ? "#d8c8b0" : "#c4b49a"} />
        </mesh>
      ))}
      {weed.map((w, i) => (
        <mesh key={`w${i}`} position={[w.x, pondBedY(w.x, w.z) + 0.04, w.z]} rotation={[1.15, w.yaw, 0.1]}>
          <coneGeometry args={[0.07, 0.55 + (i % 3) * 0.12, 5]} />
          <meshLambertMaterial color={i % 2 ? "#3a5a38" : "#2a4a30"} />
        </mesh>
      ))}
      <group position={[boatX, pondBedY(boatX, boatZ), boatZ]} rotation={[0.12, -0.7, 0.08]}>
        <mesh geometry={hull} castShadow receiveShadow>
          <meshLambertMaterial color="#6a4a28" />
        </mesh>
        <mesh position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 1.2, 6]} />
          <meshLambertMaterial color="#5a3a22" />
        </mesh>
        <mesh position={[0.55, 0.22, 0.15]} rotation={[0.2, 0.4, 0.9]}>
          <cylinderGeometry args={[0.025, 0.03, 1.05, 6]} />
          <meshLambertMaterial color="#4a3220" />
        </mesh>
        <mesh position={[-1.15, 0.08, 0.05]} rotation={[0.4, 0, 0.5]}>
          <torusGeometry args={[0.16, 0.03, 6, 10]} />
          <meshLambertMaterial color="#6a5a38" />
        </mesh>
      </group>
    </group>
  );
}

function chestBody() {
  return lathe([
    [0.00, 0.00],
    [0.22, 0.00],
    [0.24, 0.04],
    [0.24, 0.28],
    [0.22, 0.32],
    [0.00, 0.32],
  ], 10);
}

function chestLid() {
  return lathe([
    [0.00, 0.00],
    [0.22, 0.00],
    [0.24, 0.04],
    [0.2, 0.14],
    [0.00, 0.16],
  ], 10);
}

let glowTex: THREE.CanvasTexture | null = null;
function softGlow() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Run 228: a cozy nook — higher ceiling, stone floor, moss cushions, a warm lantern, and the chest in view. */
function GrottoNook() {
  const y = heightAt(GROTTO_AT.x, GROTTO_AT.z);
  // Run 278 (iPad): the nook is ~160 small noCull parts; past 260 m they are specks, so the whole nook sleeps.
  const nook = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (nook.current) nook.current.visible = Math.hypot(camera.position.x - GROTTO_AT.x, camera.position.z - GROTTO_AT.z) < 260;
  });
  const G = GROTTO_LOOK;
  const wall = useMemo(() => new THREE.IcosahedronGeometry(1.15, 1), []);
  const cushion = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const body = useMemo(chestBody, []);
  const lid = useMemo(chestLid, []);
  const lamp = useMemo(() => lathe([
    [0.00, 0.17],
    [0.04, 0.17],
    [0.09, 0.12],
    [0.1, 0.0],
    [0.09, -0.1],
    [0.05, -0.13],
    [0.00, -0.13],
  ], 8), []);
  const flicker = useRef<THREE.Sprite>(null);
  const flicker2 = useRef<THREE.Sprite>(null);
  const mossHang = [
    [-2.0, 2.3, -0.9, 0.5, 0.32], [-1.4, 2.5, -2.0, 0.55, 0.3], [0.9, 2.55, -2.15, 0.5, 0.34],
    [2.0, 2.3, -1.0, 0.5, 0.3], [0.0, 2.6, -2.35, 0.6, 0.28], [-2.1, 1.0, 0.2, 0.4, 0.5], [2.1, 1.1, 0.3, 0.4, 0.5],
  ];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const f = flicker.current;
    if (f) {
      const k = 1 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 2.1) * 0.04;
      f.scale.set(1.5 * k, 1.5 * k, 1);
    }
    const f2 = flicker2.current;
    if (f2) {
      const k = 1 + Math.sin(t * 6.1 + 1) * 0.05 + Math.sin(t * 1.7) * 0.04;
      f2.scale.set(1.7 * k, 1.7 * k, 1);
    }
  });
  useEffect(() => () => { wall.dispose(); cushion.dispose(); body.dispose(); lid.dispose(); lamp.dispose(); }, [wall, cushion, body, lid, lamp]);
  const cy = G.ceilingY;
  const rocks = [
    { x: -2.35, y: 1.3, z: -0.15, s: [1.1, 1.85, 1.55], ry: 0.4 },
    { x: 2.4, y: 1.35, z: -0.1, s: [1.1, 1.9, 1.5], ry: 1.1 },
    { x: -1.75, y: 1.3, z: -2.2, s: [1.15, 1.7, 1.05], ry: 0.8 },
    { x: 1.8, y: 1.35, z: -2.15, s: [1.1, 1.65, 1.1], ry: 2.1 },
    { x: 0, y: cy + 0.35, z: -0.5, s: [2.15, 0.5, 2.05], ry: 0.3 },
    { x: -1.6, y: cy - 0.35, z: 1.05, s: [0.95, 0.5, 0.8], ry: 0.6 },
    { x: 1.65, y: cy - 0.4, z: 1.1, s: [0.9, 0.48, 0.8], ry: 1.4 },
    { x: 0.05, y: 1.0, z: -2.6, s: [1.35, 1.4, 0.85], ry: 0.2 },
  ];
  const cushions = [
    [-1.55, 0.06, -0.3, 0.42, 0.14, 0.34],
    [-1.45, 0.06, 0.35, 0.36, 0.12, 0.3],
    [1.45, 0.06, 0.25, 0.4, 0.13, 0.32],
    [1.35, 0.06, -1.25, 0.34, 0.11, 0.26],
    [-0.75, 0.06, -1.65, 0.3, 0.1, 0.24],
    [-1.25, 1.95, -1.45, 0.38, 0.14, 0.3],
    [1.3, 2.05, -1.45, 0.36, 0.13, 0.28],
  ];
  const flags = [
    [-0.55, -0.35, 0.5], [0.45, -0.25, 0.46], [0.0, 0.55, 0.52], [-0.75, 0.75, 0.42], [0.8, 0.8, 0.44],
    [0.1, 1.45, 0.48], [-0.6, 1.6, 0.4], [0.75, 1.6, 0.4], [0.0, -1.0, 0.44],
    [-1.2, -0.15, 0.44], [1.15, -0.2, 0.42], [-1.35, 0.55, 0.4], [1.3, 0.5, 0.4],
    [-1.1, 1.2, 0.42], [1.15, 1.15, 0.4], [-0.4, 0.15, 0.38], [0.5, 1.0, 0.4],
    [-1.5, 1.85, 0.46], [-0.3, 2.0, 0.5], [0.85, 1.95, 0.46], [1.5, 1.7, 0.42],
    [0.15, 2.25, 0.5], [-0.9, 2.3, 0.44], [0.95, 2.35, 0.44],
  ];
  const mouthRocks = [
    [-1.35, 0.08, 2.15, 0.7, 0.18, 0.55],
    [-0.45, 0.07, 2.4, 0.8, 0.16, 0.6],
    [0.5, 0.07, 2.45, 0.75, 0.16, 0.58],
    [1.35, 0.08, 2.2, 0.7, 0.18, 0.55],
    [0.0, 0.06, 2.7, 0.95, 0.15, 0.55],
    [-1.7, 0.08, 1.7, 0.55, 0.16, 0.5],
    [1.7, 0.08, 1.75, 0.55, 0.16, 0.5],
  ];
  const mouthMoss = [
    [-1.1, 0.14, 2.2, 0.5, 0.1, 0.4],
    [0.0, 0.13, 2.5, 0.65, 0.1, 0.45],
    [1.15, 0.14, 2.25, 0.5, 0.1, 0.4],
    [-0.55, 0.13, 2.65, 0.45, 0.09, 0.35],
    [0.6, 0.13, 2.7, 0.45, 0.09, 0.35],
  ];
  // x, placeholderY, z, radius, thickness, unused, rotX, rotZ
  const slopePads = [
    [-1.55, 0, -0.6, 0.85, 0.22, 0, -0.18, 0.04],
    [-1.65, 0, 0.3, 0.9, 0.22, 0, -0.16, 0.05],
    [-1.55, 0, 1.15, 0.85, 0.2, 0, -0.14, 0.04],
    [-1.35, 0, 1.9, 0.8, 0.2, 0, -0.12, 0.04],
    [-0.7, 0, -0.5, 0.7, 0.18, 0, -0.12, 0.02],
    [-0.85, 0, 0.5, 0.75, 0.18, 0, -0.12, 0.02],
    [-0.7, 0, 1.4, 0.7, 0.18, 0, -0.1, 0.02],
    [-1.1, 0, -1.15, 0.7, 0.2, 0, -0.16, 0.03],
    [0.9, 0, 1.6, 0.7, 0.16, 0, 0.08, -0.04],
    [1.4, 0, 1.1, 0.65, 0.16, 0, 0.1, -0.05],
    [-0.2, 0, 1.8, 0.75, 0.16, 0, -0.06, 0],
    [-1.8, 0, 0.8, 0.7, 0.22, 0, -0.12, 0.06],
    [-1.15, 0, 0.15, 1.15, 0.28, 0, -0.2, 0.04],
    [-1.25, 0, 0.95, 1.2, 0.28, 0, -0.18, 0.04],
    [-0.95, 0, 1.7, 1.05, 0.24, 0, -0.14, 0.03],
    [-1.7, 0, -0.15, 1.05, 0.28, 0, -0.2, 0.05],
    [-0.4, 0, 0.35, 0.95, 0.22, 0, -0.14, 0.02],
  ];
  const slopeMoss = [
    [-1.5, 0, 0.2, 0.7, 0.12, 0.55],
    [-1.45, 0, 1.3, 0.65, 0.12, 0.5],
    [-1.2, 0, 2.0, 0.6, 0.11, 0.5],
    [-0.6, 0, 0.8, 0.55, 0.1, 0.45],
    [-1.6, 0, -0.7, 0.6, 0.12, 0.5],
  ];
  return (
    <group ref={nook} position={[GROTTO_AT.x, y, GROTTO_AT.z]} userData={{ noCull: true, noCamHit: true }}>
      {rocks.map((r, i) => (
        <mesh key={i} geometry={wall} position={[r.x, r.y, r.z]} scale={r.s as unknown as [number, number, number]} rotation={[0.15 * (i % 3), r.ry, 0.08]} castShadow receiveShadow>
          <meshLambertMaterial color={i % 3 === 0 ? "#5c7240" : i % 2 ? "#667a4a" : "#506a3c"} emissive="#1e3a14" emissiveIntensity={0.45} />
        </mesh>
      ))}
      {/* Run 232: moss caps on the wall rocks so the nook reads green and warm, not just brown. */}
      {rocks.slice(0, 4).concat(rocks.slice(7)).map((r, i) => (
        <mesh key={`mc${i}`} geometry={cushion} position={[r.x * 0.9, r.y + r.s[1] * 0.55, r.z + 0.35]} scale={[r.s[0] * 0.55, 0.22, r.s[2] * 0.5]} rotation={[0, r.ry, 0]}>
          <meshLambertMaterial color={i % 2 ? "#6fae46" : "#5c9a3c"} emissive="#2a5a20" emissiveIntensity={0.35} />
        </mesh>
      ))}
      {/* Dark mossy underlay, fully paved over so the old smooth orange slab never shows. */}
      <mesh position={[0, 0.03, 0.35]} receiveShadow>
        <cylinderGeometry args={[2.15, 2.25, 0.1, 14]} />
        <meshLambertMaterial color={G.floor} />
      </mesh>
      <mesh position={[0, 0.035, 1.85]} receiveShadow>
        <cylinderGeometry args={[1.45, 1.55, 0.1, 12]} />
        <meshLambertMaterial color={G.floor} />
      </mesh>
      {flags.map((f, i) => (
        <mesh key={`f${i}`} position={[f[0], 0.11, f[1]]} rotation={[0, i * 0.9, 0]} receiveShadow>
          <cylinderGeometry args={[f[2], f[2] * 1.04, 0.05, 6]} />
          <meshLambertMaterial color={i % 2 ? "#5a6848" : "#4a5a3c"} />
        </mesh>
      ))}
      {/* Run 240: rock-and-moss apron at the nook mouth so meadow grass cannot poke in. */}
      {mouthRocks.map((r, i) => (
        <mesh key={`mr${i}`} geometry={cushion} position={[r[0], r[1], r[2]]} scale={[r[3], r[4], r[5]]} rotation={[0.1, i * 0.7, 0.05]} receiveShadow>
          <meshLambertMaterial color={i % 2 ? "#5a6844" : "#4a5a38"} />
        </mesh>
      ))}
      {mouthMoss.map((m, i) => (
        <mesh key={`mm${i}`} geometry={cushion} position={[m[0], m[1], m[2]]} scale={[m[3], m[4], m[5]]} rotation={[0, i * 1.1, 0]}>
          <meshLambertMaterial color={i % 2 ? G.mossDark : G.moss} emissive="#1a3a18" emissiveIntensity={0.2} />
        </mesh>
      ))}
      {/* Run 240: the meadow dirt bank is higher on the left and back than the nook floor, and used to show
          as a smooth orange-brown slab. Each pad sits on the real ground so that bank is paved over. */}
      {slopePads.map((s, i) => {
        const wy = heightAt(GROTTO_AT.x + s[0], GROTTO_AT.z + s[2]) - y + 0.26;
        return (
          <mesh key={`sp${i}`} position={[s[0], wy, s[2]]} rotation={[s[6], i * 0.5, s[7]]} receiveShadow>
            <cylinderGeometry args={[s[3], s[3] * 1.06, s[4], 7]} />
            <meshLambertMaterial color={i % 2 ? "#4e5c40" : "#44563a"} />
          </mesh>
        );
      })}
      {slopeMoss.map((m, i) => {
        const wy = heightAt(GROTTO_AT.x + m[0], GROTTO_AT.z + m[2]) - y + 0.3;
        return (
          <mesh key={`sm${i}`} geometry={cushion} position={[m[0], wy, m[2]]} scale={[m[3], m[4], m[5]]} rotation={[0.1, i * 0.9, 0]}>
            <meshLambertMaterial color={i % 2 ? G.mossDark : G.moss} emissive="#1a3a18" emissiveIntensity={0.22} />
          </mesh>
        );
      })}
      {cushions.map((m, i) => (
        <mesh key={`m${i}`} geometry={cushion} position={[m[0], m[1] + m[4] * 0.5, m[2]]} scale={[m[3], m[4], m[5]]} rotation={[0, i * 1.3, 0]} castShadow>
          <meshLambertMaterial color={i % 2 ? G.mossDark : G.moss} emissive="#1a3a18" emissiveIntensity={0.18} />
        </mesh>
      ))}
      {/* Warm lantern on a peg on the left wall. */}
      <group position={[-1.2, 1.75, -0.95]}>
        <mesh position={[0.2, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.42, 6]} />
          <meshLambertMaterial color="#4a3a28" />
        </mesh>
        <mesh position={[0.36, 0.2, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.22, 4]} />
          <meshLambertMaterial color="#2a2018" />
        </mesh>
        <group position={[0.36, -0.02, 0]}>
          <mesh geometry={lamp}>
            <meshBasicMaterial color={G.lantern} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <coneGeometry args={[0.12, 0.1, 6]} />
            <meshLambertMaterial color="#3a2a1a" />
          </mesh>
          <mesh position={[0, -0.15, 0]}>
            <cylinderGeometry args={[0.1, 0.08, 0.04, 6]} />
            <meshLambertMaterial color="#3a2a1a" />
          </mesh>
          <sprite ref={flicker} scale={[1.5, 1.5, 1]}>
            <spriteMaterial map={softGlow()} color="#ffb85a" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
          </sprite>
        </group>
      </group>
      {/* A soft warm pool of light on the floor under the lantern (no real light: cheap on iPad). */}
      <mesh position={[-0.75, 0.14, -0.75]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.25, 18]} />
        <meshBasicMaterial map={softGlow()} color="#ffb060" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Run 232: a second lantern by the lever, hanging moss, glowing mushrooms and a cool-green fall glow so the nook is not brown. */}
      <group position={[1.35, 1.7, -1.7]}>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.4, 4]} />
          <meshLambertMaterial color="#2a2018" />
        </mesh>
        <mesh geometry={lamp} position={[0, -0.05, 0]}>
          <meshBasicMaterial color={G.lantern} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <coneGeometry args={[0.12, 0.1, 6]} />
          <meshLambertMaterial color="#3a2a1a" />
        </mesh>
        <sprite ref={flicker2} scale={[1.7, 1.7, 1]}>
          <spriteMaterial map={softGlow()} color="#ffbe6a" transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
      </group>
      <mesh position={[0.9, 0.16, -1.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.3, 18]} />
        <meshBasicMaterial map={softGlow()} color="#ffb868" transparent opacity={0.38} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.6, -2.2]}>
        <circleGeometry args={[2.1, 18]} />
        <meshBasicMaterial map={softGlow()} color="#ffd890" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {mossHang.map((m, i) => (
        <mesh key={`mh${i}`} geometry={cushion} position={[m[0], m[1], m[2]]} scale={[m[3], m[4], m[3] * 0.7]} rotation={[0.2, i * 1.1, 0]}>
          <meshLambertMaterial color={i % 2 ? "#6fae46" : "#5c9a3c"} emissive="#2a5a20" emissiveIntensity={0.3} />
        </mesh>
      ))}
      {[[-1.9, 0.2, 0.1], [1.9, 0.2, 0.2], [-1.0, 0.18, -1.9], [1.1, 0.18, -2.0], [0.2, 0.18, -2.3]].map((m, i) => (
        <group key={`mu${i}`} position={[m[0], m[1], m[2]]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.025, 0.035, 0.16, 5]} />
            <meshLambertMaterial color="#d8e8d0" />
          </mesh>
          <mesh position={[0, 0.18, 0]} scale={[1, 0.55, 1]}>
            <icosahedronGeometry args={[0.1 + (i % 2) * 0.03, 1]} />
            <meshBasicMaterial color={i % 2 ? "#8ee8c8" : "#9ad8ff"} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 3 }, (_, i) => (
        <mesh key={`d${i}`} position={[-0.6 + i * 0.6, cy - 0.32 - (i % 2) * 0.08, -0.2 + i * 0.25]}>
          <capsuleGeometry args={[0.016, 0.08, 3, 6]} />
          <meshBasicMaterial color="#9ec8d8" transparent opacity={0.55} toneMapped={false} />
        </mesh>
      ))}
      {/* Chest tucked in the back-left corner under the lantern, facing the mouth. */}
      <group position={[-1.0, 0.12, -1.05]} rotation={[0, 0.55, 0]}>
        <mesh geometry={body} scale={[1.25, 1, 0.85]} castShadow>
          <meshLambertMaterial color="#7a5230" />
        </mesh>
        <mesh geometry={lid} position={[0, 0.32, 0]} scale={[1.25, 1, 0.85]} castShadow>
          <meshLambertMaterial color="#8a6238" />
        </mesh>
        <mesh position={[0, 0.3, 0.21]}>
          <cylinderGeometry args={[0.05, 0.05, 0.04, 8]} />
          <meshLambertMaterial color="#c09a48" />
        </mesh>
        {[-0.18, 0.18].map((bx) => (
          <mesh key={bx} position={[bx, 0.17, 0.205]}>
            <cylinderGeometry args={[0.018, 0.018, 0.34, 5]} />
            <meshLambertMaterial color="#c09a48" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function LakeLever() {
  return (
    <group>
      <GrottoNook />
      <LeverAndHooks />
      <TreasureDoor />
      <LakeBed />
      <SafePond />
      <DrainCine />
      <DoorCine />
    </group>
  );
}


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
import { heightAt } from "./field";
import { FAR_TOWER } from "./fieldLife";
import { useGame } from "../store";
import { playOnyxFire, playOnyxMumble, playOnyxRoar } from "./onyxCineAudio";
import {
  ONYX_QUEST, ONYX_PERCH_LOCAL_Y, ONYX_TIMING, onyxPhaseAt, onyxU, canSkipOnyx, onyxRealmOk,
} from "./onyxCine";

const BODY = "#1a1418";
const BODY_DIM = "#120e12";
const GLOW = "#7a3cff";

function perchY() {
  return heightAt(FAR_TOWER.x, FAR_TOWER.z) - 0.12 + ONYX_PERCH_LOCAL_Y;
}

function softTex() {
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

type Pose = { x: number; y: number; z: number; yaw: number; flap: number; glow: number; fire: number; bubble: string };

function poseAt(t: number, landY: number): Pose {
  const phase = onyxPhaseAt(t);
  const start = { x: -96, y: landY + 7.5, z: 36 };
  const mid = { x: -62, y: landY + 5.8, z: 6 };
  const hover = { x: -48, y: landY + 5.2, z: -8 };
  const perch = { x: FAR_TOWER.x, y: landY + 2.15, z: FAR_TOWER.z };
  let x = perch.x, y = perch.y, z = perch.z, yaw = 0.15;
  let flap = 0.2, glow = 0.25, fire = 0, bubble = "";
  if (phase === "swoop") {
    const u = onyxU(t, 0, ONYX_TIMING.swoop);
    x = start.x + (mid.x - start.x) * u;
    y = start.y + (mid.y - start.y) * u + Math.sin(t * 0.9) * 0.7;
    z = start.z + (mid.z - start.z) * u;
    yaw = Math.atan2(mid.x - start.x, mid.z - start.z);
    flap = 0.62 + Math.sin(t * 2.05) * 0.32;
    glow = 0.35;
    if (t > 0.7) bubble = "A shadow falls over the Field.";
  } else if (phase === "roar") {
    const u = onyxU(t, ONYX_TIMING.swoop, ONYX_TIMING.roar);
    x = mid.x + (hover.x - mid.x) * u;
    y = mid.y + (hover.y - mid.y) * u + Math.sin(t * 0.8) * 0.45;
    z = mid.z + (hover.z - mid.z) * u;
    yaw = Math.atan2(hover.x - mid.x, hover.z - mid.z);
    flap = 0.58 + Math.sin(t * 1.8) * 0.3;
    glow = 0.7;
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
  } else if (phase === "land") {
    const u = onyxU(t, ONYX_TIMING.fire, ONYX_TIMING.land);
    const from = { x: hover.x + 1.6, y: hover.y, z: hover.z - 3 };
    x = from.x + (perch.x - from.x) * u;
    y = from.y + (perch.y - from.y) * u + Math.sin(u * Math.PI) * 2.4;
    z = from.z + (perch.z - from.z) * u;
    yaw = Math.atan2(perch.x - from.x + 0.2, perch.z - from.z);
    flap = (1 - u) * (0.45 + Math.sin(t * 1.6) * 0.3) + u * 0.12;
    glow = 0.4;
  } else {
    flap = 0.08 + Math.sin(t * 0.7) * 0.05;
    glow = 0.3;
    yaw = 0.35;
  }
  return { x, y, z, yaw, flap, glow, fire, bubble };
}

function camAt(t: number, p: Pose, landY: number) {
  const phase = onyxPhaseAt(t);
  if (phase === "swoop") {
    // Slightly below and beside, so the dragon sits against the sunset sky.
    return {
      x: p.x - Math.sin(p.yaw) * 16 + Math.cos(p.yaw) * 7,
      y: p.y - 1.4,
      z: p.z - Math.cos(p.yaw) * 16 - Math.sin(p.yaw) * 7,
      lx: p.x, ly: p.y + 0.6, lz: p.z,
    };
  }
  if (phase === "roar") {
    return {
      x: p.x + Math.cos(p.yaw) * 14 + 2,
      y: p.y + 0.8,
      z: p.z - Math.sin(p.yaw) * 14 - 3,
      lx: p.x, ly: p.y + 0.7, lz: p.z + 0.8,
    };
  }
  if (phase === "fire") {
    // Keep Onyx in the lower half and the dark fire climbing into the sky.
    return {
      x: p.x - 12,
      y: p.y + 0.4,
      z: p.z - 16,
      lx: p.x, ly: p.y + 2.6, lz: p.z + 0.4,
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

function canStart() {
  if ((useGame.getState().quests ?? {})[ONYX_QUEST] === 1) return false;
  if (live.cine) return false;
  if (!onyxRealmOk(live.realm)) return false;
  if (live.house || live.dungeon || live.warp || live.roomWarp || live.realmWarp) return false;
  return true;
}

function finishCine() {
  useGame.getState().setQuest(ONYX_QUEST, 1);
  live.cine = null;
  live.shotCam = null;
  live.banner = "";
}

function DarkFire({ fireRef, origin }: { fireRef: MutableRefObject<number>; origin: MutableRefObject<THREE.Group | null> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 22;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => Array.from({ length: n }, (_, i) => ({
    a: i * 0.7, s: 0.15 + (i % 5) * 0.05, w: 0.7 + (i % 4) * 0.15,
  })), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const on = fireRef.current;
    m.visible = on > 0.15;
    if (!m.visible) return;
    const src = origin.current;
    const ox = src ? src.position.x : 0;
    const oy = src ? src.position.y + 0.6 : 0;
    const oz = src ? src.position.z : 0;
    const yaw = src ? src.rotation.y : 0;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const s = seeds[i]!;
      const u = ((t * s.w + s.a) % 1.4) / 1.4;
      const up = u * 14;
      const spread = u * 1.4;
      dummy.position.set(
        ox + Math.sin(yaw) * (1.4 + u * 2) + Math.cos(s.a) * spread,
        oy + 0.8 + up,
        oz + Math.cos(yaw) * (1.4 + u * 2) + Math.sin(s.a) * spread,
      );
      dummy.scale.setScalar(s.s * (1.1 - u * 0.6) * on);
      dummy.rotation.set(u * 2, s.a, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#7a3cff" transparent opacity={0.85} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} fog={false} />
    </instancedMesh>
  );
}



/** Regular <mesh> children were being skipped in this scene; instanced meshes render (same path as the dark fire). */
function OnyxInstanced({ origin, flapRef, glowRef }: { origin: MutableRefObject<THREE.Group | null>; flapRef: MutableRefObject<number>; glowRef: MutableRefObject<number> }) {
  const ico = useRef<THREE.InstancedMesh>(null);
  const cyl = useRef<THREE.InstancedMesh>(null);
  const cone = useRef<THREE.InstancedMesh>(null);
  const glowSpr = useRef<THREE.Sprite>(null);
  const glowTex = useMemo(() => softTex(), []);
  useEffect(() => () => glowTex.dispose(), [glowTex]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const M = useMemo(() => new THREE.Matrix4(), []);
  const tmp = useMemo(() => new THREE.Matrix4(), []);
  const local = useMemo(() => new THREE.Matrix4(), []);
  const SCALE = 2.7;

  const stamp = (mesh: THREE.InstancedMesh | null, i: number, lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, extra?: THREE.Matrix4) => {
    if (!mesh || !origin.current) return;
    const o = origin.current;
    local.makeRotationFromEuler(dummy.rotation.set(rx, ry, rz));
    local.setPosition(lx, ly, lz);
    local.scale(dummy.position.set(sx, sy, sz));
    M.makeTranslation(o.position.x, o.position.y, o.position.z);
    M.multiply(tmp.makeRotationY(o.rotation.y));
    M.multiply(tmp.makeScale(SCALE, SCALE, SCALE));
    if (extra) M.multiply(extra);
    M.multiply(local);
    mesh.setMatrixAt(i, M);
  };

  useFrame(() => {
    const o = origin.current;
    const show = Boolean(o?.visible);
    const f = 0.15 + flapRef.current * 0.85;
    if (ico.current) ico.current.visible = show;
    if (cyl.current) cyl.current.visible = show;
    if (cone.current) cone.current.visible = show;
    if (glowSpr.current) {
      glowSpr.current.visible = show;
      if (o && show) {
        glowSpr.current.position.set(o.position.x, o.position.y + 0.5, o.position.z);
        const mat = glowSpr.current.material as THREE.SpriteMaterial;
        mat.opacity = 0.28 + glowRef.current * 0.45;
      }
    }
    if (!o || !show) return;

    // body / neck / tail cylinders
    stamp(cyl.current, 0, 0, 0.15, 0, 0, 0, Math.PI / 2, 1, 1.6, 1);
    stamp(cyl.current, 1, 0, 0.2, 1.35, 0.2, 0, Math.PI / 2, 1, 1, 1);
    stamp(cyl.current, 2, 0, 0.05, -1.55, -0.35, 0, Math.PI / 2, 1, 1, 1);
    // wing bones after flap extras
const le = new THREE.Matrix4().makeTranslation(-0.45, 0.35, 0.15);
    le.multiply(new THREE.Matrix4().makeRotationX(0.15));
    le.multiply(new THREE.Matrix4().makeRotationY(-0.2));
    le.multiply(new THREE.Matrix4().makeRotationZ(-f));
    const re = new THREE.Matrix4().makeTranslation(0.45, 0.35, 0.15);
    re.multiply(new THREE.Matrix4().makeRotationX(0.15));
    re.multiply(new THREE.Matrix4().makeRotationY(0.2));
    re.multiply(new THREE.Matrix4().makeRotationZ(f));
    stamp(cyl.current, 3, -0.35, 0.02, 0.05, 0, 0, Math.PI / 2, 1, 1, 1, le);
    stamp(cyl.current, 4, 0.35, 0.02, 0.05, 0, 0, Math.PI / 2, 1, 1, 1, re);
    if (cyl.current) cyl.current.instanceMatrix.needsUpdate = true;

    // head, eyes, wings
    stamp(ico.current, 0, 0, 0.45, 2.05, 0, 0, 0, 0.42, 0.42, 0.42);
    stamp(ico.current, 1, -0.22, 0.55, 2.28, 0, 0, 0, 0.08, 0.08, 0.08);
    stamp(ico.current, 2, 0.22, 0.55, 2.28, 0, 0, 0, 0.08, 0.08, 0.08);
    stamp(ico.current, 3, -0.7, 0, -0.1, 0, 0, -0.4, 1.36, 0.07, 0.94, le);
    stamp(ico.current, 4, 0.7, 0, -0.1, 0, 0, 0.4, 1.36, 0.07, 0.94, re);
    if (ico.current) ico.current.instanceMatrix.needsUpdate = true;

    // snout, horns, tail tip, spines
    stamp(cone.current, 0, 0, 0.28, 2.4, Math.PI / 2, 0, 0, 1, 0.7, 0.6);
    stamp(cone.current, 1, -0.16, 0.72, 1.95, 0.15, 0, -0.2, 1, 1, 1);
    stamp(cone.current, 2, 0.16, 0.72, 1.95, 0.15, 0, 0.2, 1, 1, 1);
    stamp(cone.current, 3, 0, -0.4, -2.55, -0.2, 0, 0, 1, 1, 1);
    stamp(cone.current, 4, 0, 0.62, -0.49, 0.1, 0, 0, 1, 1, 1);
    stamp(cone.current, 5, 0, 0.62, 0, 0.1, 0, 0, 1, 1, 1);
    stamp(cone.current, 6, 0, 0.62, 0.49, 0.1, 0, 0, 1, 1, 1);
    if (cone.current) cone.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group userData={{ noCull: true }}>
      <instancedMesh ref={cyl} args={[undefined, undefined, 5]} frustumCulled={false} userData={{ noCull: true }}>
        <cylinderGeometry args={[0.28, 0.42, 1.6, 8]} />
        <meshBasicMaterial color={BODY} fog={false} />
      </instancedMesh>
      <instancedMesh ref={ico} args={[undefined, undefined, 5]} frustumCulled={false} userData={{ noCull: true }}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#2a1638" fog={false} />
      </instancedMesh>
      <instancedMesh ref={cone} args={[undefined, undefined, 7]} frustumCulled={false} userData={{ noCull: true }}>
        <coneGeometry args={[0.12, 0.4, 5]} />
        <meshBasicMaterial color="#2a1830" fog={false} />
      </instancedMesh>
      <sprite ref={glowSpr} scale={[6.2, 4.0, 1]} visible={false}>
        <spriteMaterial map={glowTex} color={GLOW} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </sprite>
    </group>
  );
}

export function OnyxCine() {
  const root = useRef<THREE.Group>(null);
  const flap = useRef(0.2);
  const glow = useRef(0.3);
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

  useFrame((_, dt) => {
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
          playOnyxMumble();
        }
        if (ph === "fire" && !didFire.current) {
          didFire.current = true;
          playOnyxFire();
        }
        if (ph === "swoop" && c.t > 0.8 && !didMumble.current) {
          didMumble.current = true;
          playOnyxMumble();
        }
      }
    }

    const t = playing ? (live.cine?.t ?? 0) : (seen || started.current ? ONYX_TIMING.end : 0);
    const show = playing || seen || started.current;
    const p = poseAt(show ? (playing ? t : ONYX_TIMING.end) : 0, landY);
    flap.current = p.flap;
    glow.current = p.glow;
    fireAmt.current = playing ? p.fire : 0;

    if (root.current) {
      root.current.visible = show;
      if (show) {
        root.current.position.set(p.x, p.y, p.z);
        root.current.rotation.y = p.yaw;
      }
    }

    if (playing) {
      const cam = camAt(t, p, landY);
      live.shotCam = cam;
      live.inForest = false;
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
        bubble.current.position.set(p.x, p.y + 3.1, p.z);
      }
    }
  });

  return (
    <group name="onyxCine" userData={{ noCull: true }}>
      <group ref={root} />
      <OnyxInstanced origin={root} flapRef={flap} glowRef={glow} />
      <DarkFire fireRef={fireAmt} origin={root} />
      <sprite ref={bubble} scale={[8.5, 2.65, 1]} visible={false}>
        <spriteMaterial map={halo} transparent depthWrite={false} toneMapped={false} fog={false} />
      </sprite>
    </group>
  );
}

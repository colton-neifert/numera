/**
 * NUM-156 MOLD CUTSCENE: the dark workshop set and its director. Rules in moldCine.ts.
 * The set sits far above the world (y = 700) inside a closed dark room, so the camera (live.shotCam) can look at it
 * without moving the hero. Only mounted while the cutscene plays.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { useGame } from "../store";
import { loadClip, playClipHandle } from "../audio";
import { rustbackRig } from "./soldiers/rustbackModel";
import { MalverakBoss } from "./malverakBoss";
import { ShadowClone, ShadowEyes } from "./shadowCloneLook";
import { softDot } from "./softDot";
import {
  MOLD_QUEST, MOLD_SFX, MOLD_T, MOLD_WATCHED, moldMarkSeen, fillU, lidShutU, moldClockRate, moldFade, moldMigrate, moldU, shakeAmp,
} from "./moldCine";
import { abortMoldScene, bindMoldScene, moldEvent, resetMoldEvent, stepMoldEvent } from "./moldEvent";


/** While the mold scene plays: near-black violet fog and background, pushed past the room walls. Restored exactly after. */
let fogSaved: { fog: THREE.Fog | null; near: number; far: number; color: THREE.Color; bg: THREE.Scene["background"]; bgColor: THREE.Color | null } | null = null;
function applyMoldFog(scene: THREE.Scene) {
  const fog = scene.fog instanceof THREE.Fog ? scene.fog : null;
  if (!fogSaved) {
    fogSaved = {
      fog,
      near: fog?.near ?? 0,
      far: fog?.far ?? 0,
      color: fog ? fog.color.clone() : new THREE.Color(),
      bg: scene.background,
      bgColor: scene.background instanceof THREE.Color ? scene.background.clone() : null,
    };
  }
  if (fog) {
    fog.near = 30;
    fog.far = 90;
    fog.color.set("#0c0614");
  }
  if (scene.background instanceof THREE.Color) scene.background.set("#0c0614");
  else scene.background = new THREE.Color("#0c0614");
}
function restoreMoldFog(scene: THREE.Scene | null) {
  if (!fogSaved) return;
  const f = fogSaved;
  fogSaved = null;
  if (f.fog) {
    f.fog.near = f.near;
    f.fog.far = f.far;
    f.fog.color.copy(f.color);
  }
  if (f.bg instanceof THREE.Color && f.bgColor) f.bg.copy(f.bgColor);
  scene && (scene.background = f.bg);
}

export const MOLD_SET = { x: 0, y: 700, z: 0 } as const;

// ------------------------------------------------------------------ trigger (NUM-196: driven by moldEvent)

let checkedFor: object | null = null;

/** NUM-196: start the scene. Called by the mold event after its dark purple build-up (short = a repeat). */
export function startMoldCine(short = false) {
  if (live.cine) return false;
  const q = useGame.getState().quests ?? {};
  // Watched only once the scene really starts, so a save that never saw it still gets it.
  useGame.setState({ quests: { ...q, [MOLD_QUEST]: 1, [MOLD_WATCHED]: 1 } });
  live.cine = { kind: "mold", phase: "pose", t: 0, short };
  live.speed = 0;
  return true;
}
bindMoldScene(startMoldCine, () => live.cine?.kind === "mold");

const sfxDone = new Set<string>();
const sceneSounds: ReturnType<typeof playClipHandle>[] = [];
function cue(t: number, name: string, at: number, clip: string, vol: number, rate = 1) {
  if (t >= at && !sfxDone.has(name)) {
    sfxDone.add(name);
    try { sceneSounds.push(playClipHandle(clip, vol, rate)); } catch { /* silence */ }
  }
}
function stopSceneSounds() {
  for (const h of sceneSounds.splice(0)) {
    try { h.stop(0.02); } catch { /* ended */ }
  }
}

let moldScene: THREE.Scene | null = null;
function endMoldCine(aborted = false) {
  stopSceneSounds();
  if (live.cine?.kind === "mold") {
    const q = useGame.getState().quests ?? {};
    // A scene cut off by a load must not write into the save that was just loaded.
    if (!aborted && ((q[MOLD_QUEST] ?? 0) < 1 || (q[MOLD_WATCHED] ?? 0) < 1)) useGame.setState({ quests: moldMarkSeen(q) });
    live.cine = null;
    live.shotCam = null;
  }
  if (aborted) abortMoldScene();
  restoreMoldFog(moldScene);
}

// ------------------------------------------------------------------ shapes

/** Coffin outline in the XZ plane: head at -z (narrow top), shoulders, tapering to the feet at +z. */
function coffinShape(scale = 1, grow = 0) {
  const s = new THREE.Shape();
  const hw = 0.36 * scale + grow, sw = 0.66 * scale + grow, fw = 0.44 * scale + grow;
  const top = -1.35 * scale - grow, sh = -0.78 * scale, ft = 1.35 * scale + grow;
  s.moveTo(-hw, top);
  s.lineTo(hw, top);
  s.lineTo(sw, sh);
  s.lineTo(fw, ft);
  s.lineTo(-fw, ft);
  s.lineTo(-sw, sh);
  s.closePath();
  return s;
}

/** Flat coffin slab lying on the ground, thickness h, bottom at y = 0. */
function slabGeo(scale: number, grow: number, h: number) {
  const g = new THREE.ExtrudeGeometry(coffinShape(scale, grow), { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Coffin rim: outer coffin with a coffin-shaped hole, from y = 0 up to height h. */
function rimGeo(h: number) {
  const outer = coffinShape(1, 0.16);
  const hole = coffinShape(0.9, 0);
  outer.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(outer, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}


const STREAM_N = 28, STREAM_R = 12;
const LIP_LOCAL = new THREE.Vector3(0, 0.418, 0.12);

/** Rebuild the pour so it starts at the jug lip and ends on the liquid straight below it. */
function placeStream(geo: THREE.BufferGeometry, top: THREE.Vector3, bot: THREE.Vector3) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  let i = 0;
  for (let n = 0; n <= STREAM_N; n++) {
    const u = n / STREAM_N;
    const cx = top.x + (bot.x - top.x) * u + Math.sin(u * 9) * 0.025 * (1 - u * 0.3);
    const cz = top.z + (bot.z - top.z) * u + Math.sin(u * 7 + 1) * 0.02;
    const cy = top.y + (bot.y - top.y) * u;
    const rad = 0.15 * (1 - 0.35 * u) * (1 + 0.14 * Math.sin(u * 22));
    for (let j = 0; j <= STREAM_R; j++) {
      const a = (j / STREAM_R) * Math.PI * 2;
      pos.setXYZ(i++, cx + Math.sin(a) * rad, cy, cz + Math.cos(a) * rad * 0.8);
    }
  }
  pos.needsUpdate = true;
  geo.computeBoundingSphere();
}

/** Thick liquid stream: rings along a curve, wavy radius, darker at the edges (vertex colours). */
function streamGeo() {
  const N = 28, R = 12;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const top = new THREE.Vector3(0.9, 1.05, -0.6);
  const bot = new THREE.Vector3(0.12, 0.34, -0.4);
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const cx = Math.sin(u * 9) * 0.025 * (1 - u * 0.3);
    const cz = top.z + (bot.z - top.z) * u + Math.sin(u * 7 + 1) * 0.02;
    const cy = top.y + (bot.y - top.y) * u;
    const rad = 0.15 * (1 - 0.35 * u) * (1 + 0.14 * Math.sin(u * 22));
    for (let j = 0; j <= R; j++) {
      const a = (j / R) * Math.PI * 2;
      const sx = Math.sin(a), sz = Math.cos(a);
      pos.push(cx + sx * rad, cy, cz + sz * rad * 0.8);
      // darker rim, bright core facing camera (+z/+x)
      const edge = Math.abs(sx);
      const k = 1 - edge * 0.55;
      col.push(0.2 * k + 0.02, 0.025 * k, 0.58 * k);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) {
    const a = i * (R + 1) + j, b = a + R + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}



/** Sloping side walls of the pressed-in hollow: from the floor surface down to the hollow floor, inset. */
function hollowWalls() {
  const outer = bodyOutline();
  const N = outer.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const topY = 0.358, botY = 0.235;
  for (let i = 0; i < N; i++) {
    const [x, y] = outer[i]!;
    // shape y maps to -z after rotateX(-PI/2)
    pos.push(x, topY, -y);
    pos.push(x * 0.72, botY, -y * 0.78);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2, b = ((i + 1) % N) * 2;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function bodyOutline(): [number, number][] {
  return [
    [0, -0.86], [0.17, -0.8], [0.2, -0.62], [0.14, -0.52], [0.3, -0.46], [0.42, -0.36], [0.46, -0.1], [0.44, 0.2],
    [0.36, 0.24], [0.3, 0.05], [0.28, -0.2], [0.26, 0.3], [0.24, 0.5], [0.22, 0.84], [0.06, 0.86], [0.04, 0.56],
    [0, 0.5], [-0.04, 0.56], [-0.06, 0.86], [-0.22, 0.84], [-0.24, 0.5], [-0.26, 0.3], [-0.28, -0.2], [-0.3, 0.05],
    [-0.36, 0.24], [-0.44, 0.2], [-0.46, -0.1], [-0.42, -0.36], [-0.3, -0.46], [-0.14, -0.52], [-0.2, -0.62], [-0.17, -0.8],
  ];
}

/** Flat soldier-shaped silhouette (head toward -z), extruded thin, for the pressed-in hollow. */
function tintLiquid(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const wave = 0.5 + 0.5 * Math.sin(x * 9 + z * 6) * Math.cos(z * 4 - x * 3);
    const top = (y - bb.min.y) / Math.max(0.001, bb.max.y - bb.min.y);
    const k = 0.45 + 0.55 * wave * (0.55 + 0.45 * top);
    col[i * 3] = 0.22 * k + 0.04;
    col[i * 3 + 1] = 0.03 * k;
    col[i * 3 + 2] = 0.62 * k + 0.1;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function bodySilhouette(depth: number) {
  const sh = new THREE.Shape();
  // outline traced clockwise, x right, y toward feet (+z after rotate)
  const pts: [number, number][] = [
    [0, -0.86], [0.17, -0.8], [0.2, -0.62], [0.14, -0.52], [0.3, -0.46], [0.42, -0.36], [0.46, -0.1], [0.44, 0.2],
    [0.36, 0.24], [0.3, 0.05], [0.28, -0.2], [0.26, 0.3], [0.24, 0.5], [0.22, 0.84], [0.06, 0.86], [0.04, 0.56],
    [0, 0.5], [-0.04, 0.56], [-0.06, 0.86], [-0.22, 0.84], [-0.24, 0.5], [-0.26, 0.3], [-0.28, -0.2], [-0.3, 0.05],
    [-0.36, 0.24], [-0.44, 0.2], [-0.46, -0.1], [-0.42, -0.36], [-0.3, -0.46], [-0.14, -0.52], [-0.2, -0.62], [-0.17, -0.8],
  ];
  sh.moveTo(pts[0]![0], pts[0]![1]);
  for (const [x, y] of pts.slice(1)) sh.lineTo(x, y);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** The Rustback soldier's parts laid out flat, as one list of geometries in body space (standing pose). */
function soldierParts() {
  const rig = rustbackRig(0);
  const out: { geo: THREE.BufferGeometry; at: [number, number, number] }[] = [];
  const put = (geo: THREE.BufferGeometry, at: [number, number, number], parent?: [number, number, number]) => {
    const g = geo.clone();
    g.translate(at[0] + (parent?.[0] ?? 0), at[1] + (parent?.[1] ?? 0), at[2] + (parent?.[2] ?? 0));
    out.push({ geo: g, at });
  };
  put(rig.legL, rig.at.legL);
  put(rig.legR, rig.at.legR);
  put(rig.body, rig.at.body);
  put(rig.head, rig.at.head, rig.at.body);
  put(rig.armL, rig.at.armL, rig.at.body);
  put(rig.armR, rig.at.armR, rig.at.body);
  return { rig, out };
}

// ------------------------------------------------------------------ set

const STONE = "#4a4452";
const STONE_DARK = "#2c2834";
const MOLD_STONE = "#6e6678";

function MoldSet({ clock }: { clock: { t: number } }) {
  const mold = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const fill = useRef<THREE.Group>(null);
  const stream = useRef<THREE.Mesh>(null);
  const jug = useRef<THREE.Group>(null);
  const lip = useRef<THREE.Object3D>(null);
  const setRoot = useRef<THREE.Group>(null);
  const armRaised = useRef<THREE.Group | null>(null);
  const malv = useRef<THREE.Group>(null);
  const creature = useRef<THREE.Group>(null);
  const seam = useRef<THREE.Group>(null);
  const smoke = useRef<(THREE.Sprite | null)[]>([]);
  const leak = useRef<(THREE.Sprite | null)[]>([]);
  const glow = useRef<THREE.PointLight>(null);
  const splash = useRef<THREE.Mesh>(null);
  const fillMat = useRef<THREE.MeshBasicMaterial>(null);

  const geos = useMemo(() => {
    const base = slabGeo(1, 0.16, 0.2);
    const rim = rimGeo(0.3);
    const lidG = slabGeo(1, 0.16, 0.16);
    // recessed floor inside the rim
    const trayShape = coffinShape(0.9, 0);
    const holePts = bodyOutline();
    const hole = new THREE.Path();
    hole.moveTo(holePts[0]![0], holePts[0]![1]);
    for (const [x, y] of holePts.slice(1)) hole.lineTo(x, y);
    hole.closePath();
    trayShape.holes.push(hole);
    const tray = new THREE.ExtrudeGeometry(trayShape, { depth: 0.16, bevelEnabled: false });
    tray.rotateX(-Math.PI / 2);
    const parts = soldierParts();
    return { base, rim, lidG, tray, parts, stream: streamGeo(), hollow: bodySilhouette(0.02), liquid: tintLiquid(bodySilhouette(0.1)), walls: hollowWalls() };
  }, []);

  const hollowMat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#07040c" }), []);
  const rimMat = useMemo(() => new THREE.MeshLambertMaterial({ color: MOLD_STONE }), []);

  useFrame(({ scene }) => {
    const t = clock.t;
    moldScene = scene;
    applyMoldFog(scene);
    // lid
    const shut = lidShutU(t);
    if (lid.current) {
      // hinge along the mold's left edge (x = -0.82): open = swung out flat to the left, shut = flat on top
      lid.current.rotation.z = -(1 - shut) * Math.PI * 0.92;
    }
    // shake
    const amp = shakeAmp(t);
    if (mold.current) {
      const k = amp * 0.06;
      mold.current.position.x = Math.sin(t * 47) * k + Math.sin(t * 31) * k * 0.5;
      mold.current.position.z = Math.cos(t * 41) * k * 0.7;
      mold.current.rotation.z = Math.sin(t * 53) * amp * 0.025;
      mold.current.rotation.x = Math.cos(t * 37) * amp * 0.02;
      const hop = amp > 0.6 ? Math.abs(Math.sin(t * 23)) * (amp - 0.6) * 0.12 : 0;
      mold.current.position.y = hop;
    }
    // fill
    const f = fillU(t);
    if (fill.current) {
      fill.current.visible = f > 0.01 && t < MOLD_T.openStart + 0.6;
      fill.current.scale.y = 0.1 + 0.9 * f;
    }
    // pour stream
    const pouring = t > MOLD_T.pourStart - 0.3 && t < MOLD_T.pourEnd + 0.2;
    if (splash.current) {
      splash.current.visible = pouring;
      const k = 1 + Math.sin(t * 17) * 0.18;
      splash.current.scale.set(k, k, 1);
    }
    if (stream.current) {
      stream.current.visible = pouring;
      const m = stream.current.material as THREE.MeshBasicMaterial;
      m.opacity = pouring ? Math.min(1, (t - (MOLD_T.pourStart - 0.3)) * 3, (MOLD_T.pourEnd + 0.2 - t) * 3) * 0.95 : 0;
    }
    // jug + Malverak tipping
    const tip = t < MOLD_T.pourStart - 0.6 ? 0 : t < MOLD_T.pourEnd ? moldU(t, MOLD_T.pourStart - 0.6, MOLD_T.pourStart + 0.4) : 1 - moldU(t, MOLD_T.pourEnd, MOLD_T.pourEnd + 0.8);
    if (jug.current) jug.current.rotation.x = tip * 1.7;
    if (malv.current) {
      malv.current.rotation.x = tip * 0.12;
      // shuts the lid: lean over during the close
      const lean = t > MOLD_T.lidStart - 0.5 && t < MOLD_T.lidShut + 0.4 ? Math.sin(moldU(t, MOLD_T.lidStart - 0.5, MOLD_T.lidShut + 0.4) * Math.PI) : 0;
      malv.current.rotation.x += lean * 0.25;
      // steps back while it shakes
      const back = moldU(t, MOLD_T.lidShut + 0.3, MOLD_T.shakeStart + 1.2);
      malv.current.position.z = -1.55 - back * 0.9;
    }
    // seams glow while shaking
    if (seam.current) {
      seam.current.visible = amp > 0;
      seam.current.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (m && m.opacity !== undefined) m.opacity = amp * (0.55 + 0.45 * Math.sin(t * 18));
      });
    }
    if (glow.current) glow.current.intensity = 2 + f * 3 + amp * 8 + (t > MOLD_T.openStart ? 4 : 0);
    // leak smoke from seams
    leak.current.forEach((s, i) => {
      if (!s) return;
      const on = amp > 0 || (t > MOLD_T.openStart && t < MOLD_T.openEnd + 1.5);
      s.visible = on;
      if (!on) return;
      const u = (t * 0.6 + i * 0.37) % 1;
      const side = i % 2 ? 1 : -1;
      s.position.set(side * (0.7 + u * 0.5), 0.5 + u * 0.9, -0.9 + (i / leak.current.length) * 2.0);
      const sc = 0.35 + u * 0.8;
      s.scale.set(sc, sc, 1);
      (s.material as THREE.SpriteMaterial).opacity = (amp > 0 ? amp : 0.8) * 0.7 * (1 - u);
    });
    // creature
    const step = moldU(t, MOLD_T.stepStart, MOLD_T.stepEnd);
    const rise = moldU(t, MOLD_T.openStart + 0.6, MOLD_T.stepStart + 0.4);
    if (creature.current) {
      creature.current.visible = t > MOLD_T.openStart + 0.5;
      // lies in the mold, stands up, then steps out toward the foot end and turns to the camera
      creature.current.position.set(0, 0.2 + rise * 0.25, 0.1 + step * 2.3);
      creature.current.rotation.x = -(1 - rise) * Math.PI * 0.5;
      creature.current.rotation.y = 0;
    }
    // rolling smoke out of the open mold
    smoke.current.forEach((s, i) => {
      if (!s) return;
      const on = t > MOLD_T.openStart + 0.3 && t < MOLD_T.eyesStart + 1.6;
      s.visible = on;
      if (!on) return;
      const age = t - (MOLD_T.openStart + 0.3);
      const u = Math.min(1, age / 3.2);
      const a = i * 2.4;
      s.position.set(Math.cos(a) * (0.3 + u * 1.3) + Math.sin(t + i) * 0.1, 0.45 + u * 0.5 + (i % 3) * 0.15, 0.2 + Math.sin(a) * (0.4 + u * 1.2) + u * 0.6);
      const sc = 0.6 + u * 1.5;
      s.scale.set(sc, sc, 1);
      (s.material as THREE.SpriteMaterial).opacity = 0.32 * Math.min(1, age * 2) * (1 - moldU(t, MOLD_T.eyesStart, MOLD_T.eyesStart + 1.6));
    });

    // Raise his left arm and keep the jug in that hand, over the head end of the coffin.
    if (malv.current && jug.current) {
      if (!armRaised.current) {
        malv.current.traverse((o) => {
          if (!armRaised.current && (o as THREE.Group).isGroup && Math.abs(o.position.x + 0.52) < 0.001 && Math.abs(o.position.y - 0.55) < 0.001) armRaised.current = o as THREE.Group;
        });
      }
      const arm = armRaised.current;
      if (arm) {
        arm.rotation.x = -1.45;
        arm.rotation.z = 0.05;
        arm.updateWorldMatrix(true, true);
        const fore = arm.children.find((c) => (c as THREE.Group).isGroup) as THREE.Group | undefined;
        const hand = fore?.children.find((c) => (c as THREE.Mesh).isMesh && Math.abs(c.position.y + 0.55) < 0.001);
        if (hand && jug.current.parent) {
          const hw = hand.getWorldPosition(new THREE.Vector3());
          jug.current.parent.worldToLocal(hw);
          jug.current.position.copy(hw);
        }
      }
      jug.current.updateWorldMatrix(true, true);
    }
    if (stream.current && lip.current && setRoot.current) {
      const lipW = lip.current.getWorldPosition(new THREE.Vector3());
      const topL = setRoot.current.worldToLocal(lipW.clone());
      const scaleY = fill.current ? fill.current.scale.y : 0.1;
      const surf = 0.232 + 0.1 * scaleY;
      const botL = new THREE.Vector3(topL.x, Math.min(surf, topL.y - 0.05), topL.z);
      placeStream(stream.current.geometry, topL, botL);
    }
    // camera
    const S = MOLD_SET;
    let cam: { x: number; y: number; z: number; lx: number; ly: number; lz: number };
    if (t < MOLD_T.pourStart) {
      const u = moldU(t, 0, MOLD_T.pourStart);
      cam = { x: 2.4 - u * 0.5, y: 5.0 - u * 0.4, z: 4.6 - u * 0.3, lx: 0.15, ly: 1.15, lz: -0.55 };
    } else if (t < MOLD_T.lidStart) {
      const u = moldU(t, MOLD_T.pourStart, MOLD_T.lidStart);
      cam = { x: 2.6 - u * 0.3, y: 2.6, z: 2.6 + u * 0.3, lx: -0.2, ly: 0.9, lz: -0.4 };
    } else if (t < MOLD_T.openStart) {
      const u = moldU(t, MOLD_T.lidStart, MOLD_T.openStart);
      cam = { x: 2.3 - u * 0.5, y: 3.15 - u * 0.3, z: 3.6 - u * 0.3, lx: 0, ly: 1.25, lz: -0.2 };
    } else if (t < MOLD_T.eyesStart) {
      const u = moldU(t, MOLD_T.openStart, MOLD_T.eyesStart);
      cam = { x: 1.6 - u * 0.7, y: 2.5 - u * 0.2, z: 5.6 - u * 0.4, lx: 0, ly: 1.25, lz: 1.5 };
    } else {
      const u = moldU(t, MOLD_T.eyesStart, MOLD_T.end);
      const cz = 0.1 + 2.3;
      cam = { x: 0.25 - u * 0.1, y: 1.85, z: cz + 2.3 - u * 0.7, lx: 0, ly: 1.62, lz: cz };
    }
    const sh = amp * 0.05;
    live.shotCam = {
      x: S.x + cam.x + Math.sin(t * 43) * sh,
      y: S.y + cam.y + Math.cos(t * 39) * sh,
      z: S.z + cam.z,
      lx: S.x + cam.lx,
      ly: S.y + cam.ly,
      lz: S.z + cam.lz,
    };
  }, 1);

  const smokeMat = () => new THREE.SpriteMaterial({ map: softDot(), color: "#7a3cc8", transparent: opacity0, depthWrite: false, opacity: 0 });
  const leakMats = useMemo(() => Array.from({ length: 10 }, smokeMat), []);
  const rollMats = useMemo(() => Array.from({ length: 12 }, smokeMat), []);

  return (
    <group ref={setRoot} position={[MOLD_SET.x, MOLD_SET.y, MOLD_SET.z]} userData={{ forestKeep: true, noCull: true }}>
      {/* closed dark room */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 26]} />
        <meshLambertMaterial color="#1c1822" />
      </mesh>
      <mesh position={[0, 7, 0]}>
        <boxGeometry args={[26, 14, 26]} />
        <meshLambertMaterial color="#14101c" side={THREE.BackSide} />
      </mesh>
      {/* back wall blocks / shelves */}
      {[-6, -3.5, 4.5, 7].map((x, i) => (
        <mesh key={x} position={[x, 1.1 + (i % 2) * 0.3, -6.5]}>
          <boxGeometry args={[1.4, 2.2 + (i % 2) * 0.6, 1.2]} />
          <meshLambertMaterial color={STONE_DARK} />
        </mesh>
      ))}
      {[-8, 8].map((x) => (
        <mesh key={x} position={[x, 3, -3]}>
          <cylinderGeometry args={[0.45, 0.55, 6, 8]} />
          <meshLambertMaterial color={STONE} />
        </mesh>
      ))}
      {/* violet light */}
      <pointLight position={[0, 4.5, 1.5]} color="#a060ff" intensity={40} distance={22} decay={1.4} />
      <pointLight position={[-3, 2.5, -2]} color="#7030d0" intensity={18} distance={16} decay={1.4} />
      <ambientLight color="#5a3a80" intensity={0.55} />
      <pointLight ref={glow} position={[0, 1.2, 0.3]} color="#b050ff" intensity={2} distance={7} decay={1.5} />

      {/* mold on a low stone table */}
      <group ref={mold}>
        <mesh geometry={geos.base} material={rimMat} position={[0, 0, 0]} receiveShadow />
        <mesh geometry={geos.rim} material={rimMat} position={[0, 0.2, 0]} castShadow receiveShadow />
        {/* recessed floor, lighter than the body hollow */}
        <mesh geometry={geos.tray} position={[0, 0.2, 0]}>
          <meshLambertMaterial color="#5a5068" />
        </mesh>
        {/* the creature-shaped hollow: soldier silhouette pressed INTO the floor, dark */}
        <mesh geometry={geos.hollow} position={[0, 0.232, 0.02]}>
          <meshLambertMaterial color="#2a1040" side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geos.walls} position={[0, 0, 0.02]}>
          <meshLambertMaterial color="#4a2a6a" side={THREE.DoubleSide} />
        </mesh>
        {/* glowing liquid rising inside the body shape */}
        <group ref={fill} position={[0, 0.232, 0.02]} visible={false}>
          <mesh geometry={geos.liquid}>
            <meshBasicMaterial ref={fillMat} vertexColors color="#ffffff" toneMapped={false} />
          </mesh>
        </group>
        {/* splash where the pour lands */}
        <mesh ref={splash} position={[0, 0.25, -0.35]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <circleGeometry args={[0.2, 16]} />
          <meshBasicMaterial color="#c878ff" transparent opacity={0.85} depthWrite={false} />
        </mesh>
        {/* lid hinged on the left edge */}
        <group ref={lid} position={[-0.82, 0.5, 0]}>
          <mesh geometry={geos.lidG} position={[0.82, 0, 0]} castShadow>
            <meshLambertMaterial color="#5a5266" />
          </mesh>
        </group>
        {/* seam glow */}
        <group ref={seam} visible={false}>
          <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.0, 0.0, 3]} />
          </mesh>
          {[
            [0.7, 0.2, 0],
            [-0.7, 0.2, 0],
          ].map(([x, , z], i) => (
            <mesh key={i} position={[x * 0.95, 0.45, z]}>
              <boxGeometry args={[0.04, 0.05, 2.2]} />
              <meshBasicMaterial color="#c070ff" transparent opacity={0} depthWrite={false} />
            </mesh>
          ))}
          <mesh position={[0, 0.45, 1.42]}>
            <boxGeometry args={[0.95, 0.05, 0.04]} />
            <meshBasicMaterial color="#c070ff" transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
        {leakMats.map((m, i) => (
          <sprite key={i} ref={(o) => { leak.current[i] = o; }} material={m} visible={false} />
        ))}
        {rollMats.map((m, i) => (
          <sprite key={i} ref={(o) => { smoke.current[i] = o; }} material={m} visible={false} />
        ))}
      </group>

      {/* pour stream from the jug lip into the hollow */}
      <mesh ref={stream} geometry={geos.stream} visible={false} frustumCulled={false}>
        <meshBasicMaterial vertexColors transparent opacity={0} toneMapped={false} />
      </mesh>

      {/* Malverak, existing model, standing behind the head of the mold */}
      <group ref={malv} position={[0.35, 0, -2.05]}>
        <group rotation={[0, Math.PI, 0]}>
          <MalverakBoss pose="walk" seed={3} />
        </group>
        {/* jug held out in front of him, over the head end of the mold */}
        <group ref={jug} position={[0.55, 1.22, 1.05]}>
          <mesh castShadow>
            <sphereGeometry args={[0.26, 12, 10]} />
            <meshLambertMaterial color="#3a2a22" />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.18, 10]} />
            <meshLambertMaterial color="#3a2a22" />
          </mesh>
          <mesh position={[0, 0.36, 0.08]} rotation={[0.6, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.14, 8]} />
            <meshLambertMaterial color="#4a362a" />
          </mesh>
          <object3D ref={lip} position={[0, 0.418, 0.12]} />
          <mesh position={[0, 0.05, 0]}>
            <torusGeometry args={[0.25, 0.025, 6, 16]} />
            <meshBasicMaterial color="#9a4cff" />
          </mesh>
        </group>
      </group>

      {/* the creature: the same Rustback soldier, dark purple with violet flames and pale eyes */}
      <group ref={creature} visible={false}>
        <group rotation={[0, 0, 0]}>
          <ShadowClone seed={2} hideSmile>
            <CreatureBody head={geos.parts.rig.head} parts={geos.parts} />
          </ShadowClone>
        </group>
      </group>
    </group>
  );
}
const opacity0 = true;

function CreatureBody({ head, parts }: { head: THREE.BufferGeometry; parts: ReturnType<typeof soldierParts> }) {
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }), []);
  const rig = parts.rig;
  return (
    <group>
      <group position={rig.at.legL}><mesh geometry={rig.legL} material={mat} /></group>
      <group position={rig.at.legR}><mesh geometry={rig.legR} material={mat} /></group>
      <group position={rig.at.body}>
        <mesh geometry={rig.body} material={mat} />
        <group position={rig.at.head}><mesh geometry={rig.head} material={mat} /><ShadowEyes head={head} size={0.035} /></group>
        <group position={rig.at.armL}><mesh geometry={rig.armL} material={mat} /></group>
        <group position={rig.at.armR}><mesh geometry={rig.armR} material={mat} /></group>
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ director

export function MoldCine() {
  const clock = useRef({ t: 0 });
  const active = useRef(false);
  const [on, setOn] = useState(false);

  useEffect(() => () => {
    if (active.current) endMoldCine(true);
    restoreMoldFog(moldScene);
    resetMoldEvent();
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const g = useGame.getState();
    const c = live.cine;
    if (c?.kind === "mold") {
      if (!active.current) {
        active.current = true;
        setOn(true);
        stopSceneSounds();
        sfxDone.clear();
        for (const clip of [...Object.values(MOLD_SFX), "ev-stone-notice"]) void loadClip(clip);
      }
      // Cut off by death, a load or leaving the world: restore everything cleanly.
      const cut = g.hp <= 0 || live.passedOut || g.screen !== "overworld";
      if (c.skip || c.t >= MOLD_T.end || cut) {
        active.current = false;
        setOn(false);
        endMoldCine(cut);
        if (g.screen !== "overworld") resetMoldEvent(false);
        return;
      }
      // Repeats play a short cut of about 10 s.
      if (!c.hold) c.t += dt * moldClockRate(Boolean(c.short));
      clock.current.t = c.t;
      live.speed = 0;
      // The forest pocket hides every mesh outside its ring (the QA start is inside it), which hid this set.
      live.inForest = false;
      cue(c.t, "pour", MOLD_T.pourStart, MOLD_SFX.pour, 0.9);
      cue(c.t, "slam", MOLD_T.lidShut - 0.05, MOLD_SFX.lid, 1);
      cue(c.t, "rattle", MOLD_T.shakeStart, MOLD_SFX.rattle, 0.9);
      cue(c.t, "creak", MOLD_T.openStart, MOLD_SFX.creak, 0.9);
      cue(c.t, "creature", MOLD_T.stepStart, "ev-stone-notice", 0.8, 0.8);
      return;
    }
    if (active.current) {
      // The scene was replaced or cleared from outside.
      active.current = false;
      setOn(false);
      stopSceneSounds();
      restoreMoldFog(moldScene);
      live.shotCam = null;
      abortMoldScene();
    }
    // old saves: check once (NUM-196: only records the check, never marks the scene seen)
    if (g.screen === "overworld" && checkedFor !== g.quests && !((g.quests ?? {}).moldCineChecked >= 1)) {
      checkedFor = g.quests;
      const keys = moldMigrate({ quests: g.quests ?? {}, cleared: [], met: [], defeated: 0, metPurple: false, introSeen: true });
      if (keys.length) useGame.setState({ quests: { ...(g.quests ?? {}), ...Object.fromEntries(keys.map((k) => [k, 1])) } });
    }
    stepMoldEvent(dt);
  });

  return (
    <>
      {on ? <MoldSet clock={clock.current} /> : null}
      <MoldMood />
    </>
  );
}

/**
 * NUM-196 build-up look: while moldEvent.mood rises (20 s build-up, held through the scene, 3 s return) the sky, fog
 * and lights dim toward a dark purple and a few soft purple wisps drift past the camera. Everything is made once;
 * each frame only writes positions, colours and intensities that DayNight / the sky already rewrote this frame.
 */
const MOOD_WISP_N = 12;
const MOOD_DARK = new THREE.Color("#120818");
const MOOD_PURPLE = new THREE.Color("#3a1a5c");
const moodLights: THREE.Light[] = [];
let moodLightsFor: THREE.Scene | null = null;
const moodSkyMats = new Set<THREE.ShaderMaterial>();
let moodSkyFor: THREE.Scene | null = null;
const moodCol = new THREE.Color();
const moodFwd = new THREE.Vector3();
const moodRight = new THREE.Vector3();
const moodUp = new THREE.Vector3();

function MoldMood() {
  const veil = useRef<THREE.Mesh>(null);
  const wisps = useRef<(THREE.Sprite | null)[]>([]);
  const veilMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#1a0a2a", transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }),
    [],
  );
  const wispMats = useMemo(
    () => Array.from({ length: MOOD_WISP_N }, () => new THREE.SpriteMaterial({ map: softDot(), color: "#8a48d8", transparent: true, opacity: 0, depthWrite: false, fog: false })),
    [],
  );
  const seeds = useMemo(() => Array.from({ length: MOOD_WISP_N }, (_, i) => ({ a: (i * 0.618) % 1, b: (i * 0.371 + 0.2) % 1, c: (i * 0.529 + 0.5) % 1 })), []);

  useFrame(({ scene, camera }, rawDt) => {
    const m = moldEvent.mood;
    moldEvent.clock = (moldEvent.clock + Math.min(0.1, rawDt)) % 3600;
    const v = veil.current;
    if (m <= 0.001) {
      if (v && v.visible) v.visible = false;
      for (const w of wisps.current) if (w && w.visible) w.visible = false;
      return;
    }
    // A gentle veil in front of the camera: dims the sky and the world, with a purple tint. Works at night too.
    if (v) {
      v.visible = true;
      camera.getWorldDirection(moodFwd);
      v.position.copy(camera.position).addScaledVector(moodFwd, 0.8);
      v.quaternion.copy(camera.quaternion);
      const pc = camera as THREE.PerspectiveCamera;
      const h = pc.isPerspectiveCamera ? 2 * 0.8 * Math.tan(THREE.MathUtils.degToRad(pc.fov) / 2) * 1.3 : 4;
      v.scale.set(h * Math.max(1, pc.aspect ?? 1.6) * 1.2, h * 1.2, 1);
      veilMat.opacity = 0.5 * m;
    }
    // Fog and background: darkened and pulled toward purple (rewritten by DayNight every frame).
    const fog = scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.color.lerp(moodCol.copy(MOOD_PURPLE), 0.55 * m);
      fog.color.multiplyScalar(1 - 0.6 * m);
      fog.far = fog.far * (1 - 0.45 * m) + fog.near * 0.45 * m;
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(moodCol.copy(MOOD_DARK), 0.7 * m);
    }
    // Sky dome shader colours (shared with the atmosphere), tinted after the sky wrote them.
    if (moodSkyFor !== scene) {
      moodSkyFor = scene;
      moodSkyMats.clear();
      scene.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
        if (mat && !Array.isArray(mat) && mat.uniforms && mat.uniforms.uZenith && mat.uniforms.uHorizon) moodSkyMats.add(mat);
      });
    }
    for (const mat of moodSkyMats) {
      for (const key of ["uZenith", "uHorizon", "uCloud", "uShade"]) {
        const c = mat.uniforms[key]?.value as THREE.Color | undefined;
        if (c && (c as THREE.Color).isColor) c.lerp(moodCol.copy(MOOD_DARK), 0.72 * m);
      }
    }
    // Lights dim (DayNight sets them every frame, so this never piles up).
    if (moodLightsFor !== scene) {
      moodLightsFor = scene;
      moodLights.length = 0;
      scene.traverse((o) => {
        const l = o as THREE.Light;
        if (l.isLight && !(l as THREE.PointLight).isPointLight && !(l as THREE.SpotLight).isSpotLight) moodLights.push(l);
      });
    }
    for (const l of moodLights) l.intensity *= 1 - 0.62 * m;

    // Wisps: drift across the view in front of the camera, fading in and out.
    camera.getWorldDirection(moodFwd);
    moodRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    moodUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const t = moldEvent.clock;
    for (let i = 0; i < MOOD_WISP_N; i++) {
      const w = wisps.current[i];
      if (!w) continue;
      const sd = seeds[i]!;
      const u = (t * (0.045 + sd.c * 0.03) + sd.a) % 1;
      const fade = Math.sin(u * Math.PI);
      w.visible = fade > 0.02;
      if (!w.visible) continue;
      const side = (u - 0.5) * 16;
      const up = (sd.b - 0.5) * 5 + Math.sin(t * 0.4 + i) * 0.4;
      const dist = 5 + sd.c * 5;
      w.position.copy(camera.position).addScaledVector(moodFwd, dist).addScaledVector(moodRight, side).addScaledVector(moodUp, up);
      const sc = 3.2 + sd.b * 3.5;
      w.scale.set(sc * 1.6, sc, 1);
      (w.material as THREE.SpriteMaterial).opacity = 0.34 * m * fade;
    }
  });

  return (
    <group userData={{ forestKeep: true, noCull: true }}>
      <mesh ref={veil} material={veilMat} visible={false} frustumCulled={false} renderOrder={900} userData={{ forestKeep: true, noCull: true }}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      {wispMats.map((mat, i) => (
        <sprite key={i} ref={(o) => { wisps.current[i] = o; }} material={mat} visible={false} frustumCulled={false} renderOrder={901} />
      ))}
    </group>
  );
}

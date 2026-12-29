// Brief 20 phase 12: THORNMANTIS — giant bramble mantis in Sun Hollow's last room (concept:
// screenshots/run161/boss-mantis.png). Round jungle glade ringed by trunks, vines, sun shafts and root cover.
// Phase 1: scythe swipe (shield or duck behind a root), double chop (step back), seed spit → bramble walls;
// after a chop its arms stick 3 s and the amber eye opens — bow arrow to the eye, then slash the seed on its back.
// NUM-126: the slingshot is gone; the bow is how you stun the eye. Sword alone cannot stun the eye.
// Phase 2: canopy drop (leaf shadow 1.2 s) + leaf wind (gentle push); shorter eye window after landing.
// Finish: number puzzle on the seed ("How many thorns are left?"). Defeat: folds into dry leaves; golden heart;
// Sun Jewel on a root pedestal (Lantern via emerald); roots ride up into Mossy Hollow (live.liftUp). Leave mid-fight resets HP. Old saves skip when emerald taken.
// iPad: merged dress mesh + instanced legs/scythes; glow mats for eye/seed; no realtime lights.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGame, shieldFacing } from "../store";
import { revealItem } from "../items";
import { enemiesOn } from "../foesSwitch";
import { PeaceClear } from "./peaceClear";
import { sfx } from "../audio";
import { dramaSlowmo } from "./combatFeel557";
import { live } from "./live";
import { FREEZE_S } from "./lakeTreasure";
import { puffAt } from "./fx";
import {
  ARENA,
  BODY_R,
  DROP_R,
  FLOOR_R,
  GLADE_R,
  HOME,
  HURT,
  MAX_HP,
  PHASE1_SEQ,
  PHASE2_HP,
  PHASE2_SEQ,
  QUEST,
  ROOTS,
  TIMES,
  TRUNK_R,
  TRUNKS,
  WALL_LIFE,
  WALL_R,
  WIND_PUSH,
  clampBoss,
  dropHits,
  eyeCatch,
  inChop,
  inGlade,
  inSwipe,
  rootShelters,
  seedWallSpots,
  thornmantisGone,
  trunkBlocks,
} from "./thornmantisRules";

type St =
  | "sleep"
  | "wake"
  | "idle"
  | "swipeTell"
  | "swipe"
  | "chopTell"
  | "chop"
  | "stuck"
  | "reel"
  | "spit"
  | "canopy"
  | "shadow"
  | "land"
  | "wind"
  | "seed"
  | "getup"
  | "defeat"
  | "gone";

export const thornStats = {
  swipes: 0,
  swipeHits: 0,
  swipeBlocked: 0,
  chops: 0,
  chopHits: 0,
  spits: 0,
  eyeHits: 0,
  seedHits: 0,
  drops: 0,
  dropHits: 0,
  winds: 0,
};

const brain = {
  st: "sleep" as St,
  t: 0,
  hp: MAX_HP,
  x: HOME.x,
  z: HOME.z,
  yaw: 0,
  seq: 0,
  dur: 2.2,
  eyeOpen: false,
  headDrop: 0,
  walls: null as null | { x: number; z: number; t: number }[],
  drop: null as null | { x: number; z: number },
  hitLatch: false,
  hurtCool: 0,
  told: {} as Record<string, boolean>,
  fold: 0,
};
export type ThornBrain = typeof brain;
if (typeof window !== "undefined")
  (window as unknown as { __thornmantis?: unknown }).__thornmantis = {
    brain,
    thornStats,
    ARENA,
    TRUNKS,
    ROOTS,
    set: (st: St, t = 0) => {
      brain.st = st;
      brain.t = t;
    },
  };

function resetBrain() {
  brain.st = "sleep";
  brain.t = 0;
  brain.hp = MAX_HP;
  brain.x = HOME.x;
  brain.z = HOME.z;
  brain.yaw = 0;
  brain.seq = 0;
  brain.eyeOpen = false;
  brain.headDrop = 0;
  brain.walls = null;
  brain.drop = null;
  brain.hurtCool = 0;
  brain.fold = 0;
}

const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const ease = (u: number) => u * u * (3 - 2 * u);

function paint(g: THREE.BufferGeometry, c: string, jitter = 0.06, seed = 1) {
  const col = new THREE.Color(c);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + ((Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1) - 0.5) * jitter;
    a[i * 3] = col.r * k;
    a[i * 3 + 1] = col.g * k;
    a[i * 3 + 2] = col.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => {
  const list = parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    if (q.getAttribute("uv")) q.deleteAttribute("uv");
    if (q.getAttribute("normal")) q.deleteAttribute("normal");
    return q;
  });
  const g = mergeGeometries(list)!;
  g.computeVertexNormals();
  return g;
};

// ---------- the glade ----------

function gladeGeo() {
  const parts: THREE.BufferGeometry[] = [];
  // soft moss ring on the floor
  const moss = new THREE.CircleGeometry(FLOOR_R, 48);
  moss.rotateX(-Math.PI / 2);
  moss.translate(0, 0.02, 0);
  parts.push(paint(moss, "#3a6a32", 0.14, 2));
  const patch = new THREE.CircleGeometry(FLOOR_R * 0.55, 32);
  patch.rotateX(-Math.PI / 2);
  patch.translate(1.2, 0.025, -0.8);
  parts.push(paint(patch, "#2e5828", 0.12, 3));
  // leaf tufts
  for (let i = 0; i < 18; i++) {
    const a = i * 1.7;
    const r = 3 + (i % 5) * 1.6;
    const tuft = new THREE.ConeGeometry(0.35, 0.55, 5);
    tuft.translate(Math.sin(a) * r, 0.28, Math.cos(a) * r);
    parts.push(paint(tuft, i % 2 ? "#4a8a3a" : "#3a7030", 0.1, 10 + i));
  }
  // trunks
  TRUNKS.forEach((p, i) => {
    const h = 14 + (i % 3) * 1.4;
    const col = new THREE.CylinderGeometry(TRUNK_R * 0.92, TRUNK_R * 1.12, h, 10, 1);
    col.translate(p.x - ARENA.x, h / 2, p.z - ARENA.z);
    parts.push(paint(col, "#5a3a22", 0.1, 20 + i));
    const flare = new THREE.CylinderGeometry(TRUNK_R * 1.35, TRUNK_R * 1.6, 0.7, 10, 1);
    flare.translate(p.x - ARENA.x, 0.3, p.z - ARENA.z);
    parts.push(paint(flare, "#4a3018", 0.08, 30 + i));
    // thorns / buds on a couple trunks
    if (i % 2 === 0)
      for (let k = 0; k < 4; k++) {
        const th = new THREE.ConeGeometry(0.18, 0.45, 4);
        const ang = k * 1.6 + i;
        th.translate(p.x - ARENA.x + Math.sin(ang) * (TRUNK_R + 0.1), 3 + k * 1.8, p.z - ARENA.z + Math.cos(ang) * (TRUNK_R + 0.1));
        parts.push(paint(th, "#3e6a1e", 0.08, 40 + i * 5 + k));
      }
  });
  // roots (low cover mounds)
  ROOTS.forEach((r, i) => {
    const mound = new THREE.SphereGeometry(r.r, 10, 6);
    mound.scale(1, 0.35, 1);
    mound.translate(r.x - ARENA.x, 0.15, r.z - ARENA.z);
    parts.push(paint(mound, "#4a3420", 0.12, 50 + i));
    for (let k = 0; k < 3; k++) {
      const arm = new THREE.CylinderGeometry(0.18, 0.28, r.r * 1.1, 5, 1);
      arm.rotateZ(0.9);
      const a = k * 2.1;
      arm.translate(r.x - ARENA.x + Math.sin(a) * r.r * 0.5, 0.25, r.z - ARENA.z + Math.cos(a) * r.r * 0.5);
      parts.push(paint(arm, "#3a2818", 0.08, 60 + i * 4 + k));
    }
  });
  // hanging vines (thin cylinders from above)
  for (let i = 0; i < 10; i++) {
    const a = i * 0.62;
    const r = 5 + (i % 4) * 1.8;
    const len = 5 + (i % 3) * 1.5;
    const v = new THREE.CylinderGeometry(0.07, 0.09, len, 4, 1);
    v.translate(Math.sin(a) * r, 11 - len / 2, Math.cos(a) * r);
    parts.push(paint(v, "#2e5a24", 0.1, 70 + i));
  }
  return merge(parts);
}

function GladeDress() {
  const geo = useMemo(() => gladeGeo(), []);
  const mats = useMemo(
    () => ({
      bark: new THREE.MeshLambertMaterial({ vertexColors: true }),
      shaft: new THREE.MeshBasicMaterial({ color: "#fff8e0", transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
    }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mats.bark.dispose();
      mats.shaft.dispose();
    },
    [geo, mats],
  );
  // three soft sun shafts (unlit planes)
  const shafts = useMemo(
    () =>
      [0, 1, 2].map((i) => {
        const a = -0.4 + i * 0.45;
        return { x: Math.sin(a) * 2.5, z: Math.cos(a) * 1.5 - 1, rot: a * 0.3 };
      }),
    [],
  );
  return (
    <group position={[ARENA.x, 0, ARENA.z]} name="thorn-glade">
      <mesh geometry={geo} material={mats.bark} receiveShadow castShadow />
      {shafts.map((s, i) => (
        <mesh key={i} position={[s.x, 7, s.z]} rotation={[0.15, s.rot, 0.08]} material={mats.shaft}>
          <planeGeometry args={[2.2, 14]} />
        </mesh>
      ))}
    </group>
  );
}

// ---------- the mantis ----------

function buildMantisGeo() {
  // Deeper silhouette: near-black bark body so gold scythes / lime wings / amber eye / seed cage pop at mid+far.
  // Limb reach and fight hitboxes stay the same.
  const bodyParts: THREE.BufferGeometry[] = [];
  // thorax + abdomen — darker, slightly pinched so limbs silhouette against the glade
  const thorax = new THREE.SphereGeometry(1.0, 10, 8);
  thorax.scale(0.95, 0.88, 1.35);
  thorax.translate(0, 3.35, 0);
  bodyParts.push(paint(thorax, "#1c1208", 0.08, 1));
  const ab = new THREE.SphereGeometry(0.92, 10, 8);
  ab.scale(0.8, 0.74, 1.75);
  ab.translate(0, 2.65, -1.95);
  bodyParts.push(paint(ab, "#140c06", 0.08, 2));
  // head — warm bark wedge that still reads against dark body
  const head = new THREE.SphereGeometry(0.8, 10, 8);
  head.scale(0.92, 1.32, 0.88);
  head.translate(0, 4.95, 1.0);
  bodyParts.push(paint(head, "#7a5030", 0.08, 3));
  // cheek plates (lighter) so the triangle head reads mid-range
  for (const s of [-1, 1]) {
    const cheek = new THREE.SphereGeometry(0.28, 7, 5);
    cheek.scale(0.7, 1.1, 0.9);
    cheek.translate(s * 0.62, 4.7, 1.15);
    bodyParts.push(paint(cheek, "#9a6840", 0.06, 50 + s));
  }
  // long antennae with bright leaf tips (far-range spikes)
  for (const s of [-1, 1]) {
    const ant = new THREE.CylinderGeometry(0.035, 0.09, 3.9, 4, 1);
    ant.rotateZ(s * 0.72);
    ant.rotateX(-0.58);
    ant.translate(s * 0.75, 6.75, 1.45);
    bodyParts.push(paint(ant, "#1a1008", 0.05, 4 + s));
    const tip = new THREE.SphereGeometry(0.14, 6, 4);
    tip.translate(s * 1.75, 8.05, 2.2);
    bodyParts.push(paint(tip, "#8ce048", 0.06, 6 + s));
  }
  // bramble cage — thicker rim + open gaps so the glowing seed peeks through at mid range
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bar = new THREE.CylinderGeometry(0.05, 0.09, 2.15, 4, 1);
    bar.rotateZ(0.5);
    bar.translate(Math.sin(a) * 0.72, 3.7, -0.65 + Math.cos(a) * 0.45);
    bodyParts.push(paint(bar, "#2e5a18", 0.08, 10 + i));
  }
  // cage rim ring (darker) — frames the seed
  const rim = new THREE.TorusGeometry(0.7, 0.07, 6, 14);
  rim.rotateX(Math.PI / 2);
  rim.translate(0, 4.35, -0.55);
  bodyParts.push(paint(rim, "#1e4010", 0.06, 19));
  const body = merge(bodyParts);

  // scythe arm — pale gold forearm + near-white hooked blade for mid/far cut read
  const scytheParts: THREE.BufferGeometry[] = [];
  const upper = new THREE.CylinderGeometry(0.22, 0.32, 2.9, 6, 1);
  upper.rotateZ(Math.PI / 2);
  upper.translate(1.45, 0, 0);
  scytheParts.push(paint(upper, "#c4a058", 0.08, 20));
  // thorns along the forearm (dark green contrast)
  for (let k = 0; k < 4; k++) {
    const th = new THREE.ConeGeometry(0.13, 0.5, 4);
    th.rotateZ(-0.95);
    th.translate(0.55 + k * 0.65, 0.4, 0.12);
    scytheParts.push(paint(th, "#2e5a18", 0.06, 23 + k));
  }
  const blade = new THREE.ConeGeometry(0.48, 3.7, 6);
  blade.rotateZ(-Math.PI / 2);
  blade.scale(0.36, 1, 1);
  blade.translate(4.0, -0.25, 0);
  scytheParts.push(paint(blade, "#ffe090", 0.1, 21));
  const tip = new THREE.ConeGeometry(0.16, 1.35, 5);
  tip.rotateZ(-Math.PI / 2);
  tip.translate(5.85, -0.65, 0);
  scytheParts.push(paint(tip, "#fff8d0", 0.05, 22));
  // inner blade highlight strip
  const edge = new THREE.BoxGeometry(2.4, 0.06, 0.08);
  edge.translate(3.6, -0.05, 0.18);
  scytheParts.push(paint(edge, "#ffffff", 0.02, 28));
  const scythe = merge(scytheParts);

  // walking leg — longer reach, mid bark vs dark body, pale claw tip
  const legParts: THREE.BufferGeometry[] = [];
  const thigh = new THREE.CylinderGeometry(0.16, 0.24, 2.45, 5, 1);
  thigh.translate(0, -1.2, 0);
  legParts.push(paint(thigh, "#8a5828", 0.08, 30));
  const shin = new THREE.CylinderGeometry(0.1, 0.15, 2.7, 5, 1);
  shin.rotateZ(0.42);
  shin.translate(0.45, -3.25, 0);
  legParts.push(paint(shin, "#6e4820", 0.08, 31));
  const foot = new THREE.ConeGeometry(0.14, 1.0, 4);
  foot.rotateZ(1.15);
  foot.translate(1.05, -4.3, 0);
  legParts.push(paint(foot, "#e8d090", 0.06, 32));
  const leg = merge(legParts);

  // leaf wing — broader tapered leaf + midrib so it reads as a wing at mid range
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.7, 0.65, 1.2, 1.7);
  wingShape.quadraticCurveTo(0.85, 2.7, 0.05, 3.35);
  wingShape.quadraticCurveTo(-0.2, 1.7, 0, 0);
  const wing = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: false });
  wing.rotateZ(-Math.PI / 2);
  wing.translate(0, 0, -0.025);
  paint(wing, "#7ce048", 0.14, 40);
  // midrib (darker strip baked into a separate paint on a thin box — merged via leaf mat separately? keep as wing paint overlay)
  // leave wing as single lime mesh; contrast comes from body darkness

  // eye / seed — larger + brighter; rim mesh sits on body via cheek/cage
  const eye = new THREE.SphereGeometry(0.62, 10, 8);
  const sideEye = new THREE.SphereGeometry(0.24, 8, 6);
  const seed = new THREE.SphereGeometry(0.55, 10, 8);

  // bramble wall blob
  const wall = new THREE.SphereGeometry(WALL_R, 8, 6);
  wall.scale(1, 1.4, 1);
  paint(wall, "#2e5a20", 0.14, 50);

  // canopy shadow ring
  const shadow = new THREE.RingGeometry(0.4, DROP_R, 24);
  shadow.rotateX(-Math.PI / 2);

  // leaf whirl puff
  const leaf = new THREE.PlaneGeometry(0.5, 0.7);

  return { body, scythe, leg, wing, eye, sideEye, seed, wall, shadow, leaf };
}

function Mantis() {
  const root = useRef<THREE.Group>(null);
  const bodyG = useRef<THREE.Group>(null);
  const headG = useRef<THREE.Group>(null);
  const scytheL = useRef<THREE.Group>(null);
  const scytheR = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const wings = useRef<(THREE.Mesh | null)[]>([]);
  const eyeM = useRef<THREE.MeshBasicMaterial>(null);
  const seedM = useRef<THREE.MeshBasicMaterial>(null);
  const seedG = useRef<THREE.Group>(null);
  const wallRef = useRef<THREE.InstancedMesh>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const awayRef = useRef(false);
  const geo = useMemo(() => buildMantisGeo(), []);
  const mats = useMemo(
    () => ({
      bark: new THREE.MeshLambertMaterial({ vertexColors: true }),
      scythe: new THREE.MeshLambertMaterial({ vertexColors: true }),
      leaf: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
      eye: new THREE.MeshBasicMaterial({ color: "#fff040" }),
      seed: new THREE.MeshBasicMaterial({ color: "#f0ff60" }),
      wall: new THREE.MeshLambertMaterial({ vertexColors: true }),
      shadow: new THREE.MeshBasicMaterial({ color: "#1a2a10", transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [geo, mats],
  );
  eyeM.current = mats.eye;
  seedM.current = mats.seed;

  const _m = useMemo(() => new THREE.Matrix4(), []);
  const _q = useMemo(() => new THREE.Quaternion(), []);
  const _s = useMemo(() => new THREE.Vector3(), []);
  const _v = useMemo(() => new THREE.Vector3(), []);
  const UP = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    const b = brain;
    const g = useGame.getState();
    const dA = Math.hypot(live.x - ARENA.x, live.z - ARENA.z);
    const near = dA < GLADE_R + 24;
    if (!near) {
      if (!awayRef.current && b.st !== "defeat" && b.st !== "gone") resetBrain();
      awayRef.current = true;
      delete live.bossTrack["thornmantis-boss"];
      if (root.current) root.current.visible = false;
      return;
    }
    awayRef.current = false;
    if (root.current) root.current.visible = true;

    // Run 264: the Time Freezer / Shiny Sword hold this boss too.
    if (b.st !== "sleep" && (b.st as string) !== "defeat" && (b.st as string) !== "gone" && (b.st as string) !== "crumble") live.bossTrack["thornmantis-boss"] = { x: b.x, z: b.z };
    else delete live.bossTrack["thornmantis-boss"];
    const frozen = (live.foeFreeze["thornmantis-boss"] ?? -9) > live.playT || live.paused || Boolean(live.story) || Boolean(live.talking) || Boolean(live.roomWarp) || Boolean(live.chestOpen);
    const p2 = b.hp <= PHASE2_HP;
    const fast = p2 ? 1.25 : 1;
    if (!frozen) {
      b.t += dt;
      b.hurtCool = Math.max(0, b.hurtCool - dt);
      if (b.walls) {
        for (const w of b.walls) w.t += dt;
        if (b.walls.every((w) => w.t > WALL_LIFE)) b.walls = null;
      }
    }

    const hero = { x: live.x, z: live.z, y: live.y };
    const fighting = b.st !== "sleep" && b.st !== "defeat" && b.st !== "gone";
    const hurtHero = (n: number, rawHit: boolean) => {
      if (b.hurtCool > 0) return false;
      b.hurtCool = 1.0;
      const blocked = !rawHit && shieldFacing(b.x, b.z) && g.hasShield;
      g.hurtField(n, rawHit, { x: b.x, z: b.z });
      if (blocked) sfx.block();
      return !blocked;
    };

    // solid trunks + roots
    for (const p of TRUNKS) {
      const dx = live.x - p.x;
      const dz = live.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < TRUNK_R + 0.4 && d > 1e-4) {
        live.x = p.x + (dx / d) * (TRUNK_R + 0.4);
        live.z = p.z + (dz / d) * (TRUNK_R + 0.4);
      }
    }
    if (b.walls) {
      for (const w of b.walls) {
        if (w.t > WALL_LIFE) continue;
        const dx = live.x - w.x;
        const dz = live.z - w.z;
        const d = Math.hypot(dx, dz);
        if (d < WALL_R + 0.4 && d > 1e-4) {
          live.x = w.x + (dx / d) * (WALL_R + 0.4);
          live.z = w.z + (dz / d) * (WALL_R + 0.4);
        }
      }
    }
    if (fighting && b.st !== "canopy" && b.st !== "shadow") {
      const dx = live.x - b.x;
      const dz = live.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d < BODY_R + 0.45 && d > 1e-4) {
        live.x = b.x + (dx / d) * (BODY_R + 0.45);
        live.z = b.z + (dz / d) * (BODY_R + 0.45);
      }
    }

    const want = Math.atan2(live.x - b.x, live.z - b.z);
    const faceHero = (rate: number) => {
      let d = want - b.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      b.yaw += d * Math.min(1, dt * rate);
    };
    const toIdle = (dur = TIMES.idle[0] + Math.random() * (TIMES.idle[1] - TIMES.idle[0])) => {
      b.st = "idle";
      b.t = 0;
      b.dur = dur / fast;
      b.eyeOpen = false;
    };
    const eyePos = () => {
      const fx = Math.sin(b.yaw);
      const fz = Math.cos(b.yaw);
      const hy = 4.6 - b.headDrop * 2.2;
      return { x: b.x + fx * 1.1, y: hy + 0.15, z: b.z + fz * 1.1 };
    };
    const seedPos = () => {
      const fx = Math.sin(b.yaw);
      const fz = Math.cos(b.yaw);
      return { x: b.x - fx * 0.7, y: 3.5 - b.headDrop * 0.8, z: b.z - fz * 0.7 };
    };

    if (!frozen)
      switch (b.st) {
        case "sleep": {
          b.headDrop = 0.15;
          if (inGlade(live.x, live.z) && dA < FLOOR_R - 1) {
            b.st = "wake";
            b.t = 0;
            b.x = HOME.x;
            b.z = HOME.z;
            b.yaw = want;
            sfx.bossRoar();
            live.trauma = Math.min(1, live.trauma + 0.3);
          }
          break;
        }
        case "wake": {
          faceHero(2);
          b.headDrop = 0.15 * (1 - ease(clamp01(b.t / TIMES.wake)));
          if (b.t > TIMES.wake) {
            if (!b.told.intro) {
              b.told.intro = true;
              live.bossTitle = "Thornmantis";
              live.bossTitleT = 2.8;
              live.hint = "Thornmantis! Watch the scythes — your bow helps when its eye opens!";
            }
            toIdle();
          }
          break;
        }
        case "idle": {
          faceHero(3);
          b.headDrop = Math.max(0, b.headDrop - dt * 0.8);
          if (b.t > b.dur) {
            const list = p2 ? PHASE2_SEQ : PHASE1_SEQ;
            const mv = list[b.seq++ % list.length]!;
            b.t = 0;
            if (mv === "swipe") b.st = "swipeTell";
            else if (mv === "chop") b.st = "chopTell";
            else if (mv === "spit") b.st = "spit";
            else if (mv === "canopy") {
              b.st = "canopy";
              thornStats.drops++;
            } else if (mv === "wind") {
              b.st = "wind";
              thornStats.winds++;
            }
          }
          break;
        }
        case "swipeTell": {
          faceHero(4);
          if (b.t > TIMES.swipeTell / fast) {
            b.st = "swipe";
            b.t = 0;
            thornStats.swipes++;
            sfx.swing();
            if (!b.told.swipe) {
              b.told.swipe = true;
              live.hint = "Scythe swipe! Raise your shield, or duck behind a root!";
            }
          }
          break;
        }
        case "swipe": {
          if (b.t < 0.12) {
            const sheltered = rootShelters({ x: b.x, z: b.z }, hero) || trunkBlocks({ x: b.x, z: b.z }, hero);
            if (inSwipe({ x: b.x, z: b.z }, b.yaw, hero)) {
              if (sheltered) thornStats.swipeBlocked++;
              else {
                b.hurtCool = 0;
                if (hurtHero(HURT.swipe, false)) {
                  thornStats.swipeHits++;
                  const dx = live.x - b.x;
                  const dz = live.z - b.z;
                  const d = Math.hypot(dx, dz) || 1;
                  live.knock = { vx: (dx / d) * 10, vz: (dz / d) * 10, t: 0.28 };
                } else thornStats.swipeBlocked++;
              }
            }
          }
          if (b.t > TIMES.swipe / fast) toIdle(1.2);
          break;
        }
        case "chopTell": {
          faceHero(5);
          if (b.t > TIMES.chopTell / fast) {
            b.st = "chop";
            b.t = 0;
            thornStats.chops++;
            sfx.thud();
            live.trauma = Math.min(1, live.trauma + 0.35);
            if (!b.told.chop) {
              b.told.chop = true;
              live.hint = "Double chop! Step back!";
            }
            if (inChop({ x: b.x, z: b.z }, b.yaw, hero)) {
              b.hurtCool = 0;
              if (hurtHero(HURT.chop, true)) {
                thornStats.chopHits++;
                const dx = live.x - b.x;
                const dz = live.z - b.z;
                const d = Math.hypot(dx, dz) || 1;
                live.knock = { vx: (dx / d) * 8, vz: (dz / d) * 8, t: 0.25 };
              }
            }
          }
          break;
        }
        case "chop": {
          if (b.t > TIMES.chop / fast) {
            // arms stuck — weak spot
            b.st = "stuck";
            b.t = 0;
            b.eyeOpen = true;
            if (!b.told.eye) {
              b.told.eye = true;
              live.hint = "Its eye is open! Shoot an arrow right in it!";
            }
          }
          break;
        }
        case "stuck": {
          b.headDrop = 0;
          // arrow into the eye
          const eye = eyePos();
          for (let i = live.arrows.length - 1; i >= 0; i--) {
            const a = live.arrows[i]!;
            // Run 177 BOSS_WEAK: slingshot seed OR bow arrow (Payton: slingshot to the eye; bow is the backup).
            if (a.kind && a.kind !== "arrow" && a.kind !== "seed") continue;
            if (!eyeCatch(eye, a)) continue;
            live.arrows.splice(i, 1);
            b.eyeOpen = false;
            b.st = "reel";
            b.t = 0;
            b.headDrop = 0;
            thornStats.eyeHits++;
            live.hitStop = Math.max(live.hitStop, 0.1);
            live.spark = 1;
            live.trauma = Math.min(1, live.trauma + 0.4);
            sfx.hit();
            sfx.howl();
            live.hint = "It reeled! Slash the glowing seed on its back!";
            break;
          }
          const lim = (p2 ? TIMES.stuck2 : TIMES.stuck) / fast;
          if (b.st === "stuck" && b.t > lim) {
            b.eyeOpen = false;
            toIdle(1.0);
          }
          break;
        }
        case "reel": {
          b.headDrop = ease(clamp01(b.t / 0.45));
          const swung = (live.swinging && live.swingU > 0.3 && live.swingU < 0.75) || (live.spinning && live.spinU > 0.15);
          if (!live.swinging && !live.spinning) b.hitLatch = false;
          const sp = seedPos();
          if (swung && !b.hitLatch && Math.hypot(live.x - sp.x, live.z - sp.z) < 2.6 && live.y < sp.y + 1.2) {
            b.hitLatch = true;
            if (b.hp <= 1) {
              b.st = "seed";
              b.t = 0;
              live.coreQuiz = "open";
              sfx.hit();
              live.swinging = false;
              g.startDoorQuiz("thornmantis", "core");
              break;
            }
            b.hp -= 1;
            if (live.blade === "shiny") live.foeFreeze["thornmantis-boss"] = live.playT + FREEZE_S; // Run 266: Shiny Sword freezes bosses too
            thornStats.seedHits++;
            live.hitStop = Math.max(live.hitStop, 0.09);
            live.spark = 1;
            live.trauma = Math.min(1, live.trauma + 0.3);
            sfx.hit();
            puffAt(sp.x, sp.z, sp.y, false);
            if (b.hp === PHASE2_HP) {
              live.bossTitle = "Thornmantis takes flight!";
              live.bossTitleT = 1.8;
              sfx.bossRoar();
            }
            b.st = "getup";
            b.t = 0;
          }
          if (b.st === "reel" && b.t > TIMES.reel / fast) {
            b.st = "getup";
            b.t = 0;
            sfx.growl();
          }
          break;
        }
        case "spit": {
          faceHero(3);
          if (b.t > 0.35 && !b.walls) {
            const spots = seedWallSpots({ x: b.x, z: b.z }, hero);
            b.walls = spots.map((s) => ({ ...s, t: 0 }));
            thornStats.spits++;
            sfx.thud();
            if (!b.told.spit) {
              b.told.spit = true;
              live.hint = "Bramble walls! Find a path around them!";
            }
            for (const s of spots) puffAt(s.x, s.z, 0.6, false);
          }
          if (b.t > TIMES.spit / fast) toIdle(1.4);
          break;
        }
        case "canopy": {
          // leap up — vanish
          if (b.t > TIMES.canopy / fast) {
            b.st = "shadow";
            b.t = 0;
            b.drop = { x: live.x, z: live.z };
            if (!b.told.drop) {
              b.told.drop = true;
              live.hint = "Leaves falling in a circle — move!";
            }
          }
          break;
        }
        case "shadow": {
          if (b.t > TIMES.shadow / fast) {
            const spot = b.drop || { x: live.x, z: live.z };
            const c = clampBoss(spot);
            b.x = c.x;
            b.z = c.z;
            b.st = "land";
            b.t = 0;
            b.yaw = want;
            sfx.thud();
            live.trauma = Math.min(1, live.trauma + 0.4);
            if (dropHits(c, hero)) {
              b.hurtCool = 0;
              if (hurtHero(HURT.drop, true)) {
                thornStats.dropHits++;
                live.knock = { vx: 0, vz: 0, t: 0.2 };
              }
            }
          }
          break;
        }
        case "land": {
          // brief eye open after landing (phase 2 weak spot)
          b.eyeOpen = true;
          const eye = eyePos();
          for (let i = live.arrows.length - 1; i >= 0; i--) {
            const a = live.arrows[i]!;
            // Run 177 BOSS_WEAK: slingshot seed OR bow arrow (Payton: slingshot to the eye; bow is the backup).
            if (a.kind && a.kind !== "arrow" && a.kind !== "seed") continue;
            if (!eyeCatch(eye, a)) continue;
            live.arrows.splice(i, 1);
            b.eyeOpen = false;
            b.st = "reel";
            b.t = 0;
            thornStats.eyeHits++;
            live.hitStop = Math.max(live.hitStop, 0.1);
            live.spark = 1;
            sfx.hit();
            live.hint = "It reeled! Slash the glowing seed on its back!";
            break;
          }
          if (b.st === "land" && b.t > TIMES.land / fast) {
            b.eyeOpen = false;
            toIdle(0.8);
          }
          break;
        }
        case "wind": {
          faceHero(2);
          // gentle push toward arena center / walls — no damage
          const dx = live.x - b.x;
          const dz = live.z - b.z;
          const d = Math.hypot(dx, dz) || 1;
          // push hero away from boss (toward brambles / rim)
          live.x += (dx / d) * WIND_PUSH * dt;
          live.z += (dz / d) * WIND_PUSH * dt;
          if (!b.told.wind) {
            b.told.wind = true;
            live.hint = "Leaf wind! Hold your ground!";
          }
          if (b.t > TIMES.wind / fast) toIdle(1.0);
          break;
        }
        case "seed": {
          b.headDrop = 1;
          if (live.coreQuiz === "right") {
            live.coreQuiz = null;
            b.hp = 0;
            thornStats.seedHits++;
            dramaSlowmo(true);
            b.st = "defeat";
            b.t = 0;
            live.spark = 1;
            live.hitStop = Math.max(live.hitStop, 0.12);
            sfx.hit();
            sfx.howl();
            live.hint = "Thornmantis folds into dry leaves...";
          } else if (live.coreQuiz === "wrong" || (live.coreQuiz === "open" && !g.doorQuiz && b.t > 0.5)) {
            live.coreQuiz = null;
            b.st = "getup";
            b.t = 0;
            sfx.growl();
            live.hint = "It shook free! Wait for another opening!";
          }
          break;
        }
        case "getup": {
          b.headDrop = Math.max(0, 1 - ease(clamp01(b.t / TIMES.getUp)));
          if (b.t > TIMES.getUp) toIdle(1.2);
          break;
        }
        case "defeat": {
          b.fold = ease(clamp01(b.t / TIMES.defeat));
          b.headDrop = 1;
          if (Math.floor(b.t * 5) !== Math.floor((b.t - dt) * 5)) {
            puffAt(b.x + (Math.random() - 0.5) * 3, b.z + (Math.random() - 0.5) * 3, 0.5 + Math.random() * 3, false);
          }
          if (b.t > TIMES.defeat) {
            b.st = "gone";
            g.setQuest(QUEST, 1);
            const got = g.grantHeartContainer("thornmantis");
            if (got) revealItem("container", true);
            sfx.secret();
            live.banner = "Thornmantis is defeated.";
            live.bannerMs = 3200;
            live.hint = got
              ? "A golden heart! Your life grew. Look: the Sun Jewel, on the root pedestal!"
              : "Look: the Sun Jewel, on the root pedestal!";
            live.bossTitle = null;
            live.bossHp = 0;
            live.bossMax = 0;
          }
          break;
        }
        default:
          break;
      }

    // touch sting
    if (fighting && (b.st === "idle" || b.st === "swipeTell" || b.st === "chopTell") && Math.hypot(live.x - b.x, live.z - b.z) < BODY_R + 0.7 && live.y < 3)
      hurtHero(HURT.touch, true);

    // boss bar
    if (fighting || b.st === "defeat") {
      live.bossSeen = live.playT;
      live.bossMax = MAX_HP;
      live.bossHp = b.hp;
      if (live.bossTitleT <= 0 || !live.bossTitle) live.bossTitle = "Thornmantis";
      live.bossTitleT = Math.max(0, live.bossTitleT - dt);
    }

    // --- pose ---
    const t = live.playT;
    const fx = Math.sin(b.yaw);
    const fz = Math.cos(b.yaw);
    const sx = Math.cos(b.yaw);
    const sz = -Math.sin(b.yaw);
    const aloft = b.st === "canopy" || (b.st === "shadow" && b.t < TIMES.shadow);
    const yOff = aloft ? 18 : b.st === "land" && b.t < 0.2 ? 2.5 * (1 - b.t / 0.2) : 0;
    const fold = b.fold;
    const scale = 1 - fold * 0.85;

    if (root.current) {
      root.current.position.set(b.x, yOff, b.z);
      root.current.rotation.y = b.yaw;
      root.current.scale.setScalar(Math.max(0.05, scale));
      root.current.visible = b.st !== "gone" && !(b.st === "shadow" && !aloft);
      if (b.st === "shadow") root.current.visible = false;
    }
    if (bodyG.current) {
      bodyG.current.position.y = 0;
      bodyG.current.rotation.x = b.headDrop * 0.15;
    }
    if (headG.current) {
      headG.current.position.set(0, 4.6 - b.headDrop * 2.0, 0.85 - b.headDrop * 0.4);
      headG.current.rotation.x = b.headDrop * 0.9;
    }

    // scythe poses
    const swipeK = b.st === "swipeTell" ? ease(clamp01(b.t / (TIMES.swipeTell / fast))) : b.st === "swipe" ? 1 - ease(clamp01(b.t / (TIMES.swipe / fast))) : 0;
    const chopK = b.st === "chopTell" ? ease(clamp01(b.t / (TIMES.chopTell / fast))) : b.st === "chop" || b.st === "stuck" ? 1 : b.st === "getup" ? 1 - ease(clamp01(b.t / TIMES.getUp)) : 0;
    if (scytheL.current) {
      scytheL.current.position.set(-1.25, 4.4 - b.headDrop * 0.5, 0.35);
      scytheL.current.rotation.set(-0.4 - swipeK * 1.1 - chopK * 1.4, 0.2, -0.6 - swipeK * 1.8 + chopK * 0.3);
    }
    if (scytheR.current) {
      scytheR.current.position.set(1.25, 4.4 - b.headDrop * 0.5, 0.35);
      scytheR.current.rotation.set(-0.4 - swipeK * 0.3 - chopK * 1.4, -0.2, 0.6 + swipeK * 1.8 - chopK * 0.3);
    }

    // legs idle sway
    legs.current.forEach((leg, i) => {
      if (!leg) return;
      const side = i < 2 ? -1 : 1;
      const row = i % 2;
      const baseX = side * (1.45 + row * 0.45);
      const baseZ = row === 0 ? 0.75 : -1.05;
      const bob = Math.sin(t * 2.2 + i) * 0.08;
      leg.position.set(baseX, 2.55 + bob, baseZ);
      leg.rotation.set(0.2 + bob, side * 0.25, side * (0.5 + row * 0.18));
    });

    // wings
    wings.current.forEach((w, i) => {
      if (!w) return;
      const side = i ? 1 : -1;
      const flap = b.st === "wind" || b.st === "canopy" ? Math.sin(t * 18) * 0.5 : Math.sin(t * 3) * 0.08;
      w.position.set(side * 1.05, 3.85, -0.95);
      w.rotation.set(-0.55 + flap, side * 0.55, side * (0.75 + flap));
      w.scale.setScalar(1.45);
    });

    // eye / seed glow
    const eyeLit = b.eyeOpen || b.st === "stuck" || b.st === "land";
    mats.eye.color.set(eyeLit ? "#ffe060" : "#a07820");
    mats.eye.opacity = 1;
    if (seedG.current) {
      seedG.current.visible = b.st === "reel" || b.st === "seed" || b.headDrop > 0.5;
      const pulse = 0.7 + Math.sin(t * 10) * 0.3;
      mats.seed.color.setRGB(0.55 * pulse + 0.25, 0.85 * pulse, 0.15);
    }

    // bramble walls
    if (wallRef.current) {
      const walls = b.walls || [];
      for (let i = 0; i < 3; i++) {
        const w = walls[i];
        if (w && w.t < WALL_LIFE) {
          const k = w.t < 0.3 ? ease(w.t / 0.3) : w.t > WALL_LIFE - 0.4 ? 1 - ease((w.t - (WALL_LIFE - 0.4)) / 0.4) : 1;
          _v.set(w.x, 1.1 * k, w.z);
          _s.set(k, k, k);
          _q.identity();
          _m.compose(_v, _q, _s);
        } else {
          _s.set(0, 0, 0);
          _m.compose(_v.set(0, -20, 0), _q.identity(), _s);
        }
        wallRef.current.setMatrixAt(i, _m);
      }
      wallRef.current.instanceMatrix.needsUpdate = true;
      wallRef.current.visible = Boolean(b.walls);
    }

    // canopy shadow
    if (shadowRef.current) {
      const on = b.st === "shadow" && b.drop;
      shadowRef.current.visible = Boolean(on);
      if (on && b.drop) {
        const k = clamp01(b.t / (TIMES.shadow / fast));
        shadowRef.current.position.set(b.drop.x, 0.08, b.drop.z);
        shadowRef.current.scale.setScalar(0.35 + k * 0.9);
        mats.shadow.opacity = 0.25 + k * 0.4;
      }
    }
  }, -1);

  return (
    <group ref={root} name="thornmantis">
      <group ref={bodyG}>
        <mesh geometry={geo.body} material={mats.bark} castShadow />
        <group ref={headG}>
          <mesh geometry={geo.eye} material={mats.eye} position={[0, 0.2, 0.6]} scale={[1.2, 1.25, 0.75]} />
          <mesh geometry={geo.sideEye} material={mats.eye} position={[-0.55, 0.1, 0.35]} />
          <mesh geometry={geo.sideEye} material={mats.eye} position={[0.55, 0.1, 0.35]} />
        </group>
        <group ref={seedG} position={[0, 3.5, -0.7]} visible={false}>
          <mesh geometry={geo.seed} material={mats.seed} />
        </group>
        <group ref={scytheL}>
          <mesh geometry={geo.scythe} material={mats.scythe} castShadow />
        </group>
        <group ref={scytheR}>
          <mesh geometry={geo.scythe} material={mats.scythe} scale={[-1, 1, 1]} castShadow />
        </group>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} ref={(el) => { legs.current[i] = el; }}>
            <mesh geometry={geo.leg} material={mats.bark} scale={[i < 2 ? -1 : 1, 1, 1]} castShadow />
          </group>
        ))}
        {[0, 1].map((i) => (
          <mesh key={i} ref={(el) => { wings.current[i] = el; }} geometry={geo.wing} material={mats.leaf} />
        ))}
      </group>
      <instancedMesh ref={wallRef} args={[geo.wall, mats.wall, 3]} frustumCulled={false} visible={false} />
      <mesh ref={shadowRef} geometry={geo.shadow} material={mats.shadow} visible={false} />
    </group>
  );
}

/** Brief 20 phase 12: woven root pedestal under the Sun Jewel; rises with live.liftUp (Ashmaw LiftStone family). */
function LiftRoots() {
  const g = useRef<THREE.Group>(null);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: "#c8e040", side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), []);
  useEffect(() => () => glow.dispose(), [glow]);
  useFrame(() => {
    if (!g.current) return;
    const lift = live.liftUp;
    g.current.position.y = lift ? Math.min(4.5, lift.t * 1.6) : 0;
    const k = lift ? 1 + Math.sin(live.playT * 12) * 0.3 : 0.55 + Math.sin(live.playT * 2) * 0.15;
    glow.color.setRGB(0.55 * k + 0.2, 0.85 * k, 0.15 * k);
    glow.opacity = 0.55 + k * 0.35;
  });
  return (
    <group ref={g} position={[ARENA.x, 0, ARENA.z]} name="thorn-lift-roots">
      {/* thick woven root drum */}
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[1.85, 1.7, 0.55, 14]} />
        <meshLambertMaterial color="#4a3420" flatShading />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[1.35, 1.5, 0.28, 12]} />
        <meshLambertMaterial color="#3a6a28" flatShading />
      </mesh>
      {/* root tendrils curling up the sides */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 1.55, 0.35, Math.cos(a) * 1.55]}
            rotation={[0.55, a, 0.35]}
          >
            <cylinderGeometry args={[0.12, 0.22, 1.5, 5]} />
            <meshLambertMaterial color="#5a3a22" flatShading />
          </mesh>
        );
      })}
      <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow}>
        <ringGeometry args={[1.15, 1.45, 28]} />
      </mesh>
    </group>
  );
}

export function Thornmantis() {
  const gone = useGame((s) => thornmantisGone(s.quests, s.gems.emerald, s.worldsCleared.includes("cavern")));
  return (
    <group>
      <GladeDress />
      {gone ? null : enemiesOn() ? <Mantis /> : (
        <PeaceClear quest={QUEST} heart="thornmantis" inArena={(x, z) => inGlade(x, z)} hint="The glade is quiet. Look: the Sun Jewel, on the root pedestal!" />
      )}
      {gone ? <LiftRoots /> : null}
    </group>
  );
}

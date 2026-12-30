// Brief 20 phase 10: BRINECOIL, THE TIDE SERPENT, in the Reed Crypt's last room (approved concept:
// screenshots/run161/boss-serpent.png). A round lake with five stone platforms and four tall pillars. A giant sea
// serpent, teal on top and pale underneath, with an orange spiky frill, glowing eyes and a glowing lure on a stalk
// over its head; armour shells down its neck, four of them carrying gold rings. Its body loops in and out of the
// water in arches.
//  10a: sleeps under the far water until you step onto a platform or swim out; rises (title). Then, in turn:
//  - water spout: rears back (mouth glows), spits a ball of water that bursts where you stood (raise the shield or
//    stand behind a pillar);
//  - dive and rise: sinks; ripples gather by you (1.2 s); it bursts up there - get away from the ripples;
//  - roar (the weak spot): rears up and roars, its gold rings glow: HOOKSHOT a ring and that shell pops off (plates
//    clatter into the water). Two shells off and it slumps onto a platform for a few seconds: hit its glowing gills
//    with the sword. When it gets up, new shells cover the rings.
//  - tail sweep (polish): frill peeks along a platform row, then the tail sweeps across — jump it.
//  Half health (phase 2): lake drops a bit, lure lights, room dims (unlit glow — lightBudget-safe). Lure trick: lure
//  bobs over a platform then the jaw snaps from below (watch the shadow). Coil squeeze: body loops a platform — jump
//  to the next before it closes. Faster, shorter roars.
//  Beaten: it sinks with a long sigh into bubbles and foam (bloodless); a heart
//  container; the Water Jewel on the middle platform; a water spout lifts you onto the village pond dock (liftUp).
//  Leave the room mid-fight and it is back asleep at full health.
// iPad: the lake is one merged mesh + the water; the serpent is instanced spheres (3 draw calls) + a merged head;
// no real-time lights (the eyes, lure and gills are unlit glow materials).
// Run 177 BRINECOIL_REBUILD: art rebuilt to the concept (brinecoilArt.ts): one smooth tapered tube body with ridge
// plates and pale belly scutes, a lofted head with jaw, teeth, glowing eyes and a fin crown, a lure on a stalk, and
// a dark-blue crypt (ring wall, dome with an oculus, god-ray cards, lily pads, deep water). The chase camera is kept
// out of the pillars, the body and the wall (brineCamDesired / brineCamFinal).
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
import { puffAt, splashAt } from "./fx";
import { hookMovers } from "./hookshot";
import { POOL_SURF, SWIRL_POOL_ON } from "./swirlPool";
import {
  BURST_R,
  COIL_HURT,
  HOME,
  HURT,
  LAKE,
  LAKE_BED,
  LAKE_DROP,
  LAKE_HOLE,
  LURE_GLOW_R,
  LURE_HURT,
  MAX_HP,
  NECK_R,
  PHASE1_SEQ,
  PHASE2_HP,
  PHASE2_SEQ,
  PILLARS,
  PILLAR_R,
  PLATFORMS,
  PLAT_R,
  PLAT_TOP,
  QUEST,
  SHELLS,
  SHELLS_TO_SLUMP,
  SWEEP_HURT,
  SWEEP_ROWS,
  TIMES,
  WAVE_R,
  ballAt,
  brinecoilGone,
  burstHits,
  burstSpot,
  coilHits,
  distLake,
  lureHits,
  nextCoilPlat,
  nextLurePlat,
  nextRise,
  nextSweepRow,
  pillarShelters,
  platformAt,
  sweepHits,
  waveHits,
} from "./brinecoilRules";
import {
  CRYPT_GAP,
  CRYPT_H,
  CRYPT_R,
  JAW_PIVOT,
  LURE_AT,
  PAL,
  archGeo,
  brineSpine,
  crownGeo,
  cryptGeo,
  deepWaterMaterial,
  dropGeo,
  eyeSpots,
  eyesGeo,
  gillGeo,
  haloTexture,
  headGeo,
  jawGeo,
  makeFrames,
  padGeo,
  pillarGeo,
  plateGeo,
  raysGeo,
  rayTexture,
  tubeGeo,
  writeTube,
} from "./brinecoilArt";

type St =
  | "sleep"
  | "rise"
  | "idle"
  | "rear"
  | "sink"
  | "tell"
  | "burst"
  | "under"
  | "roar"
  | "sweepTell"
  | "sweep"
  | "lureTell"
  | "lureSnap"
  | "coilTell"
  | "coil"
  | "slump"
  | "gill"
  | "getup"
  | "defeat"
  | "gone";
export const brineStats = {
  spouts: 0,
  waveHits: 0,
  waveBlocked: 0,
  dives: 0,
  burstHits: 0,
  roars: 0,
  shellsPopped: 0,
  slumps: 0,
  gillHits: 0,
  sweeps: 0,
  sweepHits: 0,
  lures: 0,
  lureHits: 0,
  coils: 0,
  coilHits: 0,
};
const brain = {
  st: "sleep" as St,
  t: 0,
  hp: MAX_HP,
  x: HOME.x,
  z: HOME.z,
  up: 0,
  yaw: 0,
  seq: 0,
  dur: 2.6,
  shells: Array.from({ length: SHELLS }, () => true),
  popped: 0,
  burst: { x: 0, z: 0 },
  ball: null as null | { fx: number; fy: number; fz: number; tx: number; tz: number; t: number },
  wave: null as null | { x: number; z: number; t: number },
  slumpAt: { x: 0, z: 0 },
  sweepRow: 0,
  sweepHit: false,
  lurePlat: 1,
  lureHit: false,
  coilPlat: 0,
  coilHit: false,
  hitLatch: false,
  hurtCool: 0,
  told: {} as Record<string, boolean>,
  pick: 0,
};
export type BrineBrain = typeof brain;
if (typeof window !== "undefined")
  (window as unknown as { __brinecoil?: unknown }).__brinecoil = { brain, brineStats, LAKE, PLATFORMS, PILLARS, set: (st: St, t = 0) => ((brain.st = st), (brain.t = t)), rings: () => hookMovers.list };

function resetBrain() {
  brain.st = "sleep";
  brain.t = 0;
  brain.hp = MAX_HP;
  brain.x = HOME.x;
  brain.z = HOME.z;
  brain.up = 0;
  brain.seq = 0;
  brain.shells = Array.from({ length: SHELLS }, () => true);
  brain.popped = 0;
  brain.ball = null;
  brain.wave = null;
  brain.hurtCool = 0;
  brain.sweepHit = false;
  brain.lureHit = false;
  brain.coilHit = false;
}


const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const ease = (u: number) => u * u * (3 - 2 * u);
/** Visible body radius at u (0 = in the water, 1 = the back of the head). Run 177: thicker at the base, tapering. */
const BODY_R = 1.32;
const bodyR = (u: number) => BODY_R * (1 - 0.5 * u);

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

// ---------- the lake ----------

function lakeGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const depth = -LAKE_BED + 0.05;
  // the stone surround: square hole minus the lake circle
  const H = LAKE_HOLE;
  const sh = new THREE.Shape();
  sh.moveTo(-H, -H);
  sh.lineTo(H, -H);
  sh.lineTo(H, H);
  sh.lineTo(-H, H);
  sh.lineTo(-H, -H);
  const hole = new THREE.Path();
  hole.absarc(0, 0, LAKE.r, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const sur = new THREE.ShapeGeometry(sh, 64);
  sur.rotateX(-Math.PI / 2);
  sur.translate(0, 0.045, 0);
  parts.push(paint(sur, "#233a48", 0.1, 5));
  // Run 177: a dark stone floor out to the crypt wall (covers the deck's daylight planks inside the crypt)
  {
    const fl = new THREE.Shape();
    fl.absarc(0, 0, CRYPT_R + 0.6, 0, Math.PI * 2, false);
    const sqHole = new THREE.Path();
    sqHole.moveTo(-H, -H);
    sqHole.lineTo(-H, H);
    sqHole.lineTo(H, H);
    sqHole.lineTo(H, -H);
    sqHole.lineTo(-H, -H);
    fl.holes.push(sqHole);
    const g = new THREE.ShapeGeometry(fl, 48);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.05, 0);
    parts.push(paint(g, "#1c2e3c", 0.14, 7));
  }
  const bed = new THREE.CircleGeometry(LAKE.r + 0.05, 64);
  bed.rotateX(-Math.PI / 2);
  bed.translate(0, LAKE_BED - 0.02, 0);
  parts.push(paint(bed, "#06121c", 0.12, 2));
  const wall = new THREE.CylinderGeometry(LAKE.r, LAKE.r, depth, 72, 1, true);
  wall.translate(0, -depth / 2 + 0.04, 0);
  if (wall.index) wall.setIndex(Array.from(wall.index.array).reverse());
  parts.push(paint(wall, "#0e2230", 0.1, 3));
  const lip = new THREE.TorusGeometry(LAKE.r + 0.05, 0.2, 6, 72);
  lip.rotateX(Math.PI / 2);
  lip.scale(1, 0.6, 1);
  lip.translate(0, 0.06, 0);
  parts.push(paint(lip, "#3e6272", 0.08, 8));
  // platforms (concept: round pale stone pads with a raised rim, like great lily pads)
  PLATFORMS.forEach((p, i) => {
    const h = PLAT_TOP - LAKE_BED + 0.02;
    const drum = new THREE.CylinderGeometry(PLAT_R, PLAT_R * 1.06, h, 32, 1);
    drum.translate(p.x - LAKE.x, LAKE_BED + h / 2 - 0.02, p.z - LAKE.z);
    parts.push(paint(drum, "#2e4c58", 0.12, 10 + i));
    const top = new THREE.CircleGeometry(PLAT_R - 0.2, 32);
    top.rotateX(-Math.PI / 2);
    top.translate(p.x - LAKE.x, PLAT_TOP + 0.005, p.z - LAKE.z);
    parts.push(paint(top, i === 0 ? "#7c9aa2" : "#6c8a94", 0.1, 20 + i));
    // concentric inlay ring on the top
    const inlay = new THREE.RingGeometry(PLAT_R * 0.5, PLAT_R * 0.56, 32);
    inlay.rotateX(-Math.PI / 2);
    inlay.translate(p.x - LAKE.x, PLAT_TOP + 0.012, p.z - LAKE.z);
    parts.push(paint(inlay, "#4f6c78", 0.06, 25 + i));
    const rim = new THREE.TorusGeometry(PLAT_R - 0.1, 0.14, 6, 32);
    rim.rotateX(Math.PI / 2);
    rim.scale(1, 0.55, 1);
    rim.translate(p.x - LAKE.x, PLAT_TOP, p.z - LAKE.z);
    parts.push(paint(rim, "#a4c2c4", 0.08, 30 + i));
  });
  return merge(parts);
}

/** Lake water: a disc with aEdge bright at the shore (for the painted water shader). */
function lakeWater() {
  const seg = 72;
  const rings = 5;
  const pos: number[] = [0, 0, 0];
  const edge: number[] = [0];
  const idx: number[] = [];
  for (let j = 1; j <= rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const r = (LAKE.r * j) / rings;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      edge.push(Math.pow(j / rings, 4) * 0.8);
    }
  for (let i = 0; i < seg; i++) idx.push(0, 1 + ((i + 1) % seg), 1 + i);
  for (let j = 1; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = 1 + (j - 1) * seg + i;
      const b = 1 + (j - 1) * seg + ((i + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lily pads drifting on the water (instanced; the concept's little green pads round the stones). */
const PADS = (() => {
  const out: { x: number; z: number; s: number; a: number }[] = [];
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70 && out.length < 34; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 3 + rnd() * (LAKE.r - 3.6);
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (PLATFORMS.some((p) => Math.hypot(p.x - LAKE.x - x, p.z - LAKE.z - z) < PLAT_R + 0.5)) continue;
    if (PILLARS.some((p) => Math.hypot(p.x - LAKE.x - x, p.z - LAKE.z - z) < PILLAR_R + 0.9)) continue;
    // cluster near the platforms' edges
    const nearPlat = PLATFORMS.some((p) => Math.hypot(p.x - LAKE.x - x, p.z - LAKE.z - z) < PLAT_R + 2.2);
    if (!nearPlat && rnd() > 0.35) continue;
    out.push({ x, z, s: 0.35 + rnd() * 0.55, a: rnd() * Math.PI * 2 });
  }
  return out;
})();

function LakeDress() {
  const geo = useMemo(
    () => ({
      room: lakeGeo(),
      water: lakeWater(),
      crypt: cryptGeo(LAKE_BED),
      pillars: pillarGeo(
        PILLARS.map((p) => ({ x: p.x - LAKE.x, z: p.z - LAKE.z })),
        PILLAR_R,
        LAKE_BED,
        POOL_SURF,
      ),
      rays: raysGeo(CRYPT_H + 4.2, POOL_SURF),
      pad: padGeo(),
    }),
    [],
  );
  const rayMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: rayTexture(),
        color: "#8fd0ff",
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    [],
  );
  const padMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const waterRef = useRef<THREE.Mesh>(null);
  const padsRef = useRef<THREE.InstancedMesh>(null);
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      rayMat.dispose();
      padMat.dispose();
    },
    [geo, rayMat, padMat],
  );
  useEffect(() => {
    const m = padsRef.current;
    if (!m) return;
    const q = new THREE.Quaternion();
    PADS.forEach((p, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.a);
      m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.02, p.z), q, new THREE.Vector3(p.s, 1, p.s)));
    });
    m.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(() => {
    if (!waterRef.current) return;
    const fighting = brain.st !== "sleep" && brain.st !== "gone" && brain.st !== "defeat";
    const want = POOL_SURF + (fighting && brain.hp <= PHASE2_HP ? LAKE_DROP : 0);
    waterRef.current.position.y += (want - waterRef.current.position.y) * 0.08;
    if (padsRef.current) padsRef.current.position.y = waterRef.current.position.y;
    // shafts breathe a little
    rayMat.opacity = 0.4 + Math.sin(live.playT * 0.7) * 0.06;
    (rayMat.map as THREE.Texture).offset.x = live.playT * 0.004;
  });
  return (
    <group position={[LAKE.x, 0, LAKE.z]}>
      <mesh geometry={geo.room} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={geo.crypt} name="brine-crypt">
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geo.pillars} receiveShadow name="brine-pillars">
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh ref={waterRef} geometry={geo.water} position={[0, POOL_SURF, 0]}>
        <primitive object={deepWaterMaterial()} attach="material" />
      </mesh>
      <instancedMesh ref={padsRef} args={[geo.pad, padMat, PADS.length]} position={[0, POOL_SURF, 0]} />
      <mesh geometry={geo.rays} material={rayMat} renderOrder={5} name="brine-rays" />
    </group>
  );
}

// ---------- camera guard + atmosphere (WorldCanvas) ----------

/** 0..1: how far into the crypt's dark-blue mood the hero is (1 inside the crypt). */
export function brineMood(x: number, z: number) {
  if (!SWIRL_POOL_ON) return 0;
  const d = distLake(x, z);
  const u = clamp01((CRYPT_R + 10 - d) / 12);
  return u * u * (3 - 2 * u);
}
const inGap = (x: number, z: number) => Math.abs(Math.atan2(x - LAKE.x, z - LAKE.z)) < CRYPT_GAP;
const camG = { pull: 1 };
/** First hit t (0..1) of segment e->e+v entering a circle (xz) round c, or 1; ignores circles the start is in. */
function segCircle(ex: number, ez: number, vx: number, vz: number, cx: number, cz: number, r: number) {
  const fx = ex - cx;
  const fz = ez - cz;
  const a = vx * vx + vz * vz;
  const c = fx * fx + fz * fz - r * r;
  if (c <= 0 || a < 1e-6) return 1;
  const b = 2 * (fx * vx + fz * vz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return 1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t > 0 && t < 1 ? t : 1;
}
function segSphere(e: THREE.Vector3, v: THREE.Vector3, cx: number, cy: number, cz: number, r: number) {
  const fx = e.x - cx;
  const fy = e.y - cy;
  const fz = e.z - cz;
  const a = v.lengthSq();
  const c = fx * fx + fy * fy + fz * fz - r * r;
  if (c <= 0 || a < 1e-6) return 1;
  const b = 2 * (fx * v.x + fy * v.y + fz * v.z);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return 1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t > 0 && t < 1 ? t : 1;
}
const _e = new THREE.Vector3();
const _vv = new THREE.Vector3();
/**
 * Run 177 BRINE_CAM: the chase camera's wanted spot, kept out of the four pillars, the serpent's body and the crypt
 * wall. If one stands between the hero and the camera, the camera eases in in front of it and rises to look over
 * (quick in, slow out, so it never pumps).
 */
export function brineCamDesired(d: THREE.Vector3, dt: number) {
  if (!SWIRL_POOL_ON || distLake(live.x, live.z) > CRYPT_R + 8) {
    camG.pull = 1;
    brineCamLook.y = 0;
    return;
  }
  _e.set(live.x, live.y + 1.3, live.z);
  _vv.copy(d).sub(_e);
  let f = 1;
  for (const p of PILLARS) f = Math.min(f, segCircle(_e.x, _e.z, _vv.x, _vv.z, p.x, p.z, PILLAR_R * 1.3 + 0.55));
  if (brineSpine.on) for (let i = 0; i < brineSpine.n; i++) {
    const s = brineSpine.pts[i]!;
    f = Math.min(f, segSphere(_e, _vv, s.x, s.y, s.z, s.r + 0.6));
  }
  const heroIn = distLake(live.x, live.z) < CRYPT_R - 1.2;
  if (heroIn && !inGap(d.x, d.z) && distLake(d.x, d.z) > CRYPT_R - 1.3) {
    // solve |e + v t - c| = R - 1.3 for the exit t
    const R = CRYPT_R - 1.3;
    const fx = _e.x - LAKE.x;
    const fz = _e.z - LAKE.z;
    const a = _vv.x * _vv.x + _vv.z * _vv.z;
    const b = 2 * (fx * _vv.x + fz * _vv.z);
    const c = fx * fx + fz * fz - R * R;
    const disc = b * b - 4 * a * c;
    if (a > 1e-6 && disc >= 0) f = Math.min(f, Math.max(0, (-b + Math.sqrt(disc)) / (2 * a)));
  }
  f = Math.max(0.22, f < 1 ? f - 0.05 : 1);
  camG.pull += (f - camG.pull) * (1 - Math.exp(-dt * (f < camG.pull ? 16 : 2.4)));
  const k = camG.pull;
  if (k < 0.999) {
    d.x = _e.x + (d.x - _e.x) * k;
    d.z = _e.z + (d.z - _e.z) * k;
    d.y += (1 - k) * 3.2;
  }
  if (heroIn) d.y = Math.min(d.y, CRYPT_H - 1);
  // boss framing: with its head high over him, aim up so the head (and the gold rings) stay in the frame
  let want = 0;
  const h = brineSpine.on && brineSpine.n ? brineSpine.pts[brineSpine.n - 1]! : null;
  if (h && h.r > 1.5 && heroIn) {
    const above = h.y - live.y;
    const far = Math.hypot(h.x - live.x, h.z - live.z);
    if (far < 26) want = clamp01((above - 2.5) / 4.5) * 2.6 * clamp01((26 - far) / 6);
  }
  brineCamLook.y += (want - brineCamLook.y) * (1 - Math.exp(-dt * 2.2));
}
/** Extra look-at height for the chase camera while Brinecoil's head is high (read by WorldCanvas). */
export const brineCamLook = { y: 0 };
/** After the lerp: the lens itself never sits inside a pillar, the serpent or past the crypt wall. */
export function brineCamFinal(c: THREE.Vector3) {
  if (!SWIRL_POOL_ON || distLake(live.x, live.z) > CRYPT_R + 8) return;
  for (const p of PILLARS) {
    const dx = c.x - p.x;
    const dz = c.z - p.z;
    const dd = Math.hypot(dx, dz);
    const R = PILLAR_R * 1.3 + 0.35;
    if (dd < R && dd > 1e-4) {
      c.x = p.x + (dx / dd) * R;
      c.z = p.z + (dz / dd) * R;
    }
  }
  if (brineSpine.on)
    for (let i = 0; i < brineSpine.n; i++) {
      const s = brineSpine.pts[i]!;
      const dx = c.x - s.x;
      const dy = c.y - s.y;
      const dz = c.z - s.z;
      const dd = Math.hypot(dx, dy, dz);
      const R = s.r + 0.4;
      if (dd < R && dd > 1e-4) {
        c.x = s.x + (dx / dd) * R;
        c.y = s.y + (dy / dd) * R;
        c.z = s.z + (dz / dd) * R;
      }
    }
  if (distLake(live.x, live.z) < CRYPT_R - 1.2 && !inGap(c.x, c.z)) {
    const dd = distLake(c.x, c.z);
    const R = CRYPT_R - 1.0;
    if (dd > R) {
      c.x = LAKE.x + ((c.x - LAKE.x) / dd) * R;
      c.z = LAKE.z + ((c.z - LAKE.z) / dd) * R;
    }
    c.y = Math.min(c.y, CRYPT_H - 0.8);
  }
}
/** Run 177: while it coils a platform its neck rises from the water just off that platform's far edge (it used to
 * come up through the stone right under the hero). */
function coilBase(plat: { x: number; z: number }, b: { x: number; z: number }) {
  let dx = plat.x - LAKE.x;
  let dz = plat.z - LAKE.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.5) {
    dx = 0;
    dz = -1;
  } else {
    dx /= d;
    dz /= d;
  }
  b.x = plat.x + dx * (PLAT_R + 1.7);
  b.z = plat.z + dz * (PLAT_R + 1.7);
}
/** Hero: the crypt wall is solid (except the north archway). */
function cryptCollide() {
  const d = distLake(live.x, live.z);
  if (d < CRYPT_R - 1.0 || d > CRYPT_R + 1.2 || inGap(live.x, live.z)) return;
  const R = d < CRYPT_R ? CRYPT_R - 1.0 : CRYPT_R + 1.2;
  live.x = LAKE.x + ((live.x - LAKE.x) / d) * R;
  live.z = LAKE.z + ((live.z - LAKE.z) / d) * R;
}

// ---------- the serpent ----------

const N = 18;
const RINGED = [4, 7, 10, 13];
const PLATES = 18;
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _bx = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function bez(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, out: THREE.Vector3) {
  const u = 1 - t;
  return out
    .copy(p0)
    .multiplyScalar(u * u * u)
    .addScaledVector(p1, 3 * u * u * t)
    .addScaledVector(p2, 3 * u * t * t)
    .addScaledVector(p3, t * t * t);
}

function Serpent() {
  const geo = useMemo(() => {
    const shell = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, 0.95);
    shell.scale(1, 0.55, 1);
    const ring = new THREE.TorusGeometry(0.42, 0.09, 8, 18);
    return {
      tube: tubeGeo(),
      plate: plateGeo(),
      shell,
      ring,
      skull: headGeo(),
      jaw: jawGeo(),
      eyes: eyesGeo(),
      crown: crownGeo(),
      gill: gillGeo(),
      lure: dropGeo(0.32, 0.62),
      arch: archGeo(),
      ball: dropGeo(0.75, 1.9),
      waveRing: new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2),
      geyser: new THREE.CylinderGeometry(0.9, 1.6, 1, 14, 1, true),
    };
  }, []);
  const frames = useMemo(() => makeFrames(), []);
  const mats = useMemo(
    () => ({
      body: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: "#0a2a34", emissiveIntensity: 1 }),
      plate: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: "#06202a", emissiveIntensity: 1 }),
      shell: new THREE.MeshLambertMaterial({ color: "#3a6a74", emissive: "#0a2a34" }),
      gold: new THREE.MeshLambertMaterial({ color: "#e0b030", emissive: "#a06a00", emissiveIntensity: 0.4 }),
      skin: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: "#0a2a34", emissiveIntensity: 1 }),
      crown: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: "#a04018", emissiveIntensity: 0.85 }),
      eye: new THREE.MeshBasicMaterial({ color: PAL.eye, toneMapped: false }),
      lure: new THREE.MeshBasicMaterial({ color: PAL.lure, toneMapped: false, transparent: true, opacity: 0.92 }),
      halo: new THREE.SpriteMaterial({ map: haloTexture(), color: "#6fdcff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
      eyeHalo: new THREE.SpriteMaterial({ map: haloTexture(), color: "#7ff4ff", transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
      gill: new THREE.MeshBasicMaterial({ color: "#ff9a7a", transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
      ball: new THREE.MeshBasicMaterial({ color: "#a8e4ff", transparent: true, opacity: 0.75, depthWrite: false }),
      foam: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(geo).forEach((g) => g.dispose());
      brineSpine.on = false;
    },
    [mats, geo],
  );
  const tube = useRef<THREE.Mesh>(null);
  const plates = useRef<THREE.InstancedMesh>(null);
  const ringShells = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const headLure = useRef<THREE.Group>(null);
  const gills = useRef<THREE.Group>(null);
  const arches = useRef<(THREE.Group | null)[]>([]);
  const ballRef = useRef<THREE.Mesh>(null);
  const waveRef = useRef<THREE.Mesh>(null);
  const tellRef = useRef<THREE.Mesh>(null);
  const geyserRef = useRef<THREE.Mesh>(null);
  const lureFloat = useRef<THREE.Group>(null);
  const floatHalo = useRef<THREE.Sprite>(null);
  const lureShadow = useRef<THREE.Mesh>(null);
  const dimRef = useRef<THREE.Mesh>(null);
  const root = useRef<THREE.Group>(null);
  const awayRef = useRef(true);
  const pts = useMemo(() => Array.from({ length: N }, () => new THREE.Vector3()), []);
  const ringPos = useMemo(() => RINGED.map(() => new THREE.Vector3()), []);
  const ctrl = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], []);
  const headPos = useMemo(() => new THREE.Vector3(), []);
  const mouth = useMemo(() => new THREE.Vector3(), []);
  const hint = useMemo(() => new THREE.Vector3(), []);


  useEffect(() => {
    resetBrain();
    hookMovers.onHit = (id: string) => {
      const k = Number(id.split(":")[2]);
      if (brain.st !== "roar" || !brain.shells[k]) return;
      brain.shells[k] = false;
      brain.popped++;
      brineStats.shellsPopped++;
      const r = ringPos[k]!;
      splashAt(r.x, r.z, Math.max(0.3, r.y), true);
      puffAt(r.x, r.z, r.y, false);
      sfx.material("metal", true);
      sfx.smash();
      live.trauma = Math.min(1, live.trauma + 0.25);
      live.hint = brain.popped >= SHELLS_TO_SLUMP ? "Its shells are off! It's falling!" : brain.told.pop ? "Another ring!" : "The shell popped off! Hook another ring!";
      brain.told.pop = true;
    };
    return () => {
      hookMovers.list = [];
      hookMovers.onHit = null;
    };
  }, [ringPos]);

  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    const b = brain;
    const g = useGame.getState();
    const dL = distLake(live.x, live.z);
    const near = dL < LAKE.r + 22;
    if (!near) {
      if (!awayRef.current && b.st !== "defeat" && b.st !== "gone") resetBrain();
      awayRef.current = true;
      delete live.bossTrack["brinecoil-boss"];
      hookMovers.list = [];
      if (root.current) root.current.visible = false;
      return;
    }
    awayRef.current = false;
    if (root.current) root.current.visible = true;
    // Run 264: the Time Freezer / Shiny Sword hold this boss too.
    if (b.st !== "sleep" && (b.st as string) !== "defeat" && (b.st as string) !== "gone" && (b.st as string) !== "crumble") live.bossTrack["brinecoil-boss"] = { x: b.x, z: b.z };
    else delete live.bossTrack["brinecoil-boss"];
    const frozen = (live.foeFreeze["brinecoil-boss"] ?? -9) > live.playT || live.paused || Boolean(live.story) || Boolean(live.talking) || Boolean(live.roomWarp) || Boolean(live.chestOpen);
    const p2 = b.hp <= PHASE2_HP;
    const fast = p2 ? 1.3 : 1;
    if (!frozen) {
      b.t += dt;
      b.hurtCool = Math.max(0, b.hurtCool - dt);
    }
    const hero = { x: live.x, z: live.z, y: live.y };
    const fighting = b.st !== "sleep" && b.st !== "defeat" && b.st !== "gone";
    const hurtHero = (n: number, raw: boolean) => {
      if (b.hurtCool > 0) return false;
      b.hurtCool = 1.0;
      const blocked = !raw && shieldFacing(b.x, b.z) && g.hasShield;
      g.hurtField(n, raw, { x: b.x, z: b.z });
      if (blocked) sfx.block();
      return !blocked;
    };
    // pillars and the neck are solid
    for (const p of PILLARS) {
      const dx = live.x - p.x;
      const dz = live.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < PILLAR_R + 0.35 && d > 1e-4) {
        live.x = p.x + (dx / d) * (PILLAR_R + 0.35);
        live.z = p.z + (dz / d) * (PILLAR_R + 0.35);
      }
    }
    if (b.up > 0.3 && fighting) {
      const dx = live.x - b.x;
      const dz = live.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d < BODY_R + 0.45 && d > 1e-4) {
        live.x = b.x + (dx / d) * (BODY_R + 0.45);
        live.z = b.z + (dz / d) * (BODY_R + 0.45);
      }
    }
    cryptCollide();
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
    };

    if (!frozen)
      switch (b.st) {
        case "sleep": {
          b.up = 0;
          // wakes when you step onto a platform or swim out into the lake
          if (dL < LAKE.r - 0.5 && (platformAt(live.x, live.z) >= 0 || live.swim)) {
            b.st = "rise";
            b.t = 0;
            b.x = HOME.x;
            b.z = HOME.z;
            b.yaw = want;
            sfx.splash();
            live.trauma = Math.min(1, live.trauma + 0.35);
          }
          break;
        }
        case "rise":
          faceHero(3);
          b.up = ease(clamp01(b.t / (TIMES.rise / fast)));
          if (Math.floor(b.t * 6) !== Math.floor((b.t - dt) * 6) && b.t < 1.2) splashAt(b.x + (Math.random() - 0.5) * 2, b.z + (Math.random() - 0.5) * 2, 0.2, true);
          if (b.t > TIMES.rise / fast) {
            if (!b.told.intro) {
              b.told.intro = true;
              live.bossTitle = "Brinecoil, the Tide Serpent";
              live.bossTitleT = 2.8;
              sfx.bossRoar();
              live.hint = "Brinecoil! Keep moving, and watch the water...";
            }
            toIdle();
          }
          break;
        case "idle":
          faceHero(3);
          b.up = 1;
          if (b.t > b.dur) {
            const list = p2 ? PHASE2_SEQ : PHASE1_SEQ;
            const mv = list[b.seq++ % list.length]!;
            b.t = 0;
            if (mv === "spout") b.st = "rear";
            else if (mv === "dive") {
              b.st = "sink";
              brineStats.dives++;
              sfx.splash();
            } else if (mv === "sweep") {
              b.st = "sweepTell";
              b.sweepRow = nextSweepRow(b.sweepRow, b.pick++);
              b.sweepHit = false;
              brineStats.sweeps++;
              sfx.splash();
              if (!b.told.sweep) {
                b.told.sweep = true;
                live.hint = "Its frill is peeking along a row of stones — jump when the tail sweeps!";
              }
            } else if (mv === "lure") {
              b.st = "lureTell";
              b.lurePlat = nextLurePlat(hero, b.lurePlat, b.pick++);
              b.lureHit = false;
              b.up = 0;
              brineStats.lures++;
              sfx.splash();
              if (!b.told.lure) {
                b.told.lure = true;
                live.hint = "Its lure is bobbing over a stone — watch the shadow, not the light!";
              }
            } else if (mv === "coil") {
              b.st = "coilTell";
              b.coilPlat = nextCoilPlat(b.coilPlat, b.pick++);
              b.coilHit = false;
              brineStats.coils++;
              sfx.growl();
              if (!b.told.coil) {
                b.told.coil = true;
                live.hint = "It's coiling round a platform — jump to the next before it closes!";
              }
            } else {
              b.st = "roar";
              b.popped = 0;
              brineStats.roars++;
              sfx.bossRoar();
              live.trauma = Math.min(1, live.trauma + 0.3);
              if (!b.told.roar && g.quests?.hook) {
                b.told.roar = true;
                live.hint = "Gold rings on its shells! Hookshot a ring while it roars!";
              }
            }
          }
          break;
        case "rear":
          faceHero(5);
          if (b.t > TIMES.rear / fast) {
            b.ball = { fx: mouth.x, fy: mouth.y, fz: mouth.z, tx: live.x, tz: live.z, t: 0 };
            brineStats.spouts++;
            sfx.splash();
            if (!b.told.spout) {
              b.told.spout = true;
              live.hint = "A water spout! Raise your shield, or hide behind a pillar!";
            }
            toIdle(1.6 + Math.random() * 0.8);
          }
          break;
        case "sink":
          b.up = 1 - ease(clamp01(b.t / (TIMES.sink / fast)));
          if (b.t > TIMES.sink / fast) {
            b.st = "tell";
            b.t = 0;
            b.burst = burstSpot(hero);
            if (!b.told.dive) {
              b.told.dive = true;
              live.hint = "Ripples by you! Move away from them!";
            }
          }
          break;
        case "tell":
          b.up = 0;
          if (b.t > TIMES.tell / fast) {
            b.st = "burst";
            b.t = 0;
            b.x = b.burst.x;
            b.z = b.burst.z;
            b.yaw = want;
            splashAt(b.x, b.z, 0.3, true);
            splashAt(b.x + 0.8, b.z - 0.6, 0.6, true);
            sfx.splash();
            live.trauma = Math.min(1, live.trauma + 0.4);
            if (burstHits(b.burst, hero)) {
              b.hurtCool = 0;
              if (hurtHero(HURT.burst, true)) {
                brineStats.burstHits++;
                const dx = live.x - b.x;
                const dz = live.z - b.z;
                const d = Math.hypot(dx, dz) || 1;
                live.knock = { vx: (dx / d) * 9, vz: (dz / d) * 9, t: 0.3 };
              }
            }
          }
          break;
        case "burst":
          faceHero(4);
          b.up = Math.min(0.75, ease(clamp01(b.t / 0.35)) * 0.75);
          if (b.t > TIMES.burst / fast) {
            b.st = "under";
            b.t = 0;
          }
          break;
        case "under":
          b.up = 0.75 * (1 - ease(clamp01(b.t / 0.6)));
          if (b.t > 0.9) {
            b.pick += 1 + Math.floor(Math.random() * 3);
            const s = nextRise(hero, { x: b.x, z: b.z }, b.pick);
            b.x = s.x;
            b.z = s.z;
            b.st = "rise";
            b.t = 0;
          }
          break;
        case "sweepTell": {
          // frill peeks above the water along the chosen platform row
          b.up = 0.15;
          faceHero(1.5);
          if (b.t > TIMES.sweepTell / fast) {
            b.st = "sweep";
            b.t = 0;
            b.sweepHit = false;
            sfx.howl();
            live.trauma = Math.min(1, live.trauma + 0.22);
          }
          break;
        }
        case "sweep": {
          // tail crosses the row; jump clear (or leave the platforms)
          const row = SWEEP_ROWS[b.sweepRow] ?? SWEEP_ROWS[0]!;
          const u = clamp01(b.t / (TIMES.sweep / fast));
          b.up = 0.35 + Math.sin(u * Math.PI) * 0.25;
          // face along the sweep line
          const a = PLATFORMS[row[0]!]!;
          const c = PLATFORMS[row[row.length - 1]!]!;
          b.yaw = Math.atan2(-(c.x - a.x), -(c.z - a.z));
          if (!b.sweepHit && sweepHits(row, hero, u)) {
            b.sweepHit = true;
            b.hurtCool = 0;
            if (hurtHero(SWEEP_HURT, true)) {
              brineStats.sweepHits++;
              const mid = PLATFORMS[row[1] ?? row[0]!]!;
              const dx = live.x - mid.x;
              const dz = live.z - mid.z;
              const d = Math.hypot(dx, dz) || 1;
              live.knock = { vx: (dx / d) * 8, vz: (dz / d) * 8, t: 0.28 };
            }
          }
          if (b.t > TIMES.sweep / fast) toIdle(1.5 + Math.random() * 0.6);
          break;
        }
        case "lureTell": {
          // sinks; lure floats over the baited platform (shadow on the stones is the real tell)
          b.up = 0;
          const plat = PLATFORMS[b.lurePlat] ?? PLATFORMS[1]!;
          b.x = plat.x;
          b.z = plat.z;
          faceHero(1.2);
          if (b.t > TIMES.lureTell / fast) {
            b.st = "lureSnap";
            b.t = 0;
            b.lureHit = false;
            sfx.splash();
            splashAt(plat.x, plat.z, 0.25, true);
            live.trauma = Math.min(1, live.trauma + 0.35);
          }
          break;
        }
        case "lureSnap": {
          // jaw snaps up from below the baited platform
          const plat = PLATFORMS[b.lurePlat] ?? PLATFORMS[1]!;
          b.x = plat.x;
          b.z = plat.z;
          b.up = Math.min(0.85, ease(clamp01(b.t / 0.28)) * 0.85);
          faceHero(6);
          if (!b.lureHit && b.t > 0.12 && lureHits(b.lurePlat, hero)) {
            b.lureHit = true;
            b.hurtCool = 0;
            if (hurtHero(LURE_HURT, true)) {
              brineStats.lureHits++;
              const dx = live.x - plat.x;
              const dz = live.z - plat.z;
              const d = Math.hypot(dx, dz) || 1;
              live.knock = { vx: (dx / d) * 9, vz: (dz / d) * 9, t: 0.3 };
            }
          }
          if (b.t > TIMES.lureSnap / fast) {
            b.st = "under";
            b.t = 0;
          }
          break;
        }
        case "coilTell": {
          // body arches gather around the chosen platform
          faceHero(2);
          b.up = 0.55;
          const plat = PLATFORMS[b.coilPlat] ?? PLATFORMS[0]!;
          coilBase(plat, b);
          if (b.t > TIMES.coilTell / fast) {
            b.st = "coil";
            b.t = 0;
            b.coilHit = false;
            sfx.howl();
            live.trauma = Math.min(1, live.trauma + 0.2);
          }
          break;
        }
        case "coil": {
          const plat = PLATFORMS[b.coilPlat] ?? PLATFORMS[0]!;
          const u = clamp01(b.t / (TIMES.coil / fast));
          b.up = 0.45 + Math.sin(u * Math.PI) * 0.25;
          coilBase(plat, b);
          faceHero(1.5);
          if (!b.coilHit && coilHits(b.coilPlat, hero, u)) {
            b.coilHit = true;
            b.hurtCool = 0;
            if (hurtHero(COIL_HURT, true)) {
              brineStats.coilHits++;
              // knock toward a neighbour platform
              const n = PLATFORMS[(b.coilPlat + 1) % PLATFORMS.length]!;
              const dx = n.x - live.x;
              const dz = n.z - live.z;
              const d = Math.hypot(dx, dz) || 1;
              live.knock = { vx: (dx / d) * 8, vz: (dz / d) * 8, t: 0.28 };
            }
          }
          if (b.t > TIMES.coil / fast) toIdle(1.4 + Math.random() * 0.5);
          break;
        }
        case "roar": {
          faceHero(2);
          b.up = 1;
          if (Math.floor(b.t * 1.2) !== Math.floor((b.t - dt) * 1.2) && b.t > 0.5) sfx.growl();
          // Old saves that reach this room without the hookshot (it moved here in 9d): a sword cut close to its neck
          // knocks the lowest shell off instead, so the fight can always be won.
          if ((g.quests?.hook ?? 0) < 1) {
            const swung = (live.swinging && live.swingU > 0.3 && live.swingU < 0.75) || (live.spinning && live.spinU > 0.15);
            if (!live.swinging && !live.spinning) b.hitLatch = false;
            const k = b.shells.findIndex((on) => on);
            if (swung && !b.hitLatch && k >= 0 && Math.hypot(live.x - b.x, live.z - b.z) < NECK_R + 2.4) {
              b.hitLatch = true;
              hookMovers.onHit?.(`mover:brine:${k}`);
            }
            if (!b.told.noHook) {
              b.told.noHook = true;
              live.hint = "Its shells! Get close and hit them with your sword!";
            }
          }
          if (b.popped >= SHELLS_TO_SLUMP) {
            // slumps onto the platform (or shore) between it and you
            b.st = "slump";
            b.t = 0;
            brineStats.slumps++;
            const dx = live.x - b.x;
            const dz = live.z - b.z;
            const d = Math.hypot(dx, dz) || 1;
            const reach = Math.max(3.5, Math.min(7, d - 1.6));
            b.slumpAt = { x: b.x + (dx / d) * reach, z: b.z + (dz / d) * reach };
            sfx.thud();
            live.trauma = Math.min(1, live.trauma + 0.45);
            live.hint = b.told.slump ? "It's down! Hit the gills!" : "It's down! Hit its glowing gills with your sword!";
            b.told.slump = true;
          } else if (b.t > (p2 ? TIMES.roar2 : TIMES.roar)) toIdle();
          break;
        }
        case "slump": {
          b.up = 1;
          const swung = (live.swinging && live.swingU > 0.3 && live.swingU < 0.75) || (live.spinning && live.spinU > 0.15);
          if (!live.swinging && !live.spinning) b.hitLatch = false;
          const dHead = Math.hypot(live.x - headPos.x, live.z - headPos.z);
          if (swung && !b.hitLatch && dHead < 2.9 && live.y < 2.2) {
            b.hitLatch = true;
            if (b.hp <= 1) {
              // Brief 20 phase 10: last gill hit opens a number puzzle ("Which shell is next?").
              b.st = "gill";
              b.t = 0;
              live.coreQuiz = "open";
              sfx.hit();
              live.swinging = false;
              g.startDoorQuiz("brinecoil", "core");
              break;
            }
            b.hp -= 1;
            if (live.blade === "shiny") live.foeFreeze["brinecoil-boss"] = live.playT + FREEZE_S; // Run 266: Shiny Sword freezes bosses too
            brineStats.gillHits++;
            live.hitStop = Math.max(live.hitStop, 0.09);
            live.spark = 1;
            live.trauma = Math.min(1, live.trauma + 0.3);
            sfx.hit();
            splashAt(headPos.x, headPos.z, 0.8, false);
            if (b.hp === PHASE2_HP) {
              live.bossTitle = "Brinecoil is angry!";
              live.bossTitleT = 1.8;
              sfx.howl();
              live.hint = "The lake drops! Its lure lights — the room goes dim...";
              b.st = "getup";
              b.t = 0;
            }
          }
          if (b.st === "slump" && b.t > TIMES.slump / (p2 ? 1.15 : 1)) {
            b.st = "getup";
            b.t = 0;
            sfx.growl();
          }
          break;
        }
        case "gill":
          b.up = 1;
          if (live.coreQuiz === "right") {
            live.coreQuiz = null;
            b.hp = 0;
            brineStats.gillHits++;
            dramaSlowmo(true);
            b.st = "defeat";
            b.t = 0;
            live.spark = 1;
            live.hitStop = Math.max(live.hitStop, 0.12);
            sfx.hit();
            sfx.howl();
            live.hint = "Brinecoil sinks with a long sigh...";
          } else if (live.coreQuiz === "wrong" || (live.coreQuiz === "open" && !g.doorQuiz && b.t > 0.5)) {
            live.coreQuiz = null;
            b.st = "getup";
            b.t = 0;
            sfx.growl();
            live.hint = "It shook free! Hook two shells again, then try the gills.";
          }
          break;
        case "getup":
          b.up = 1;
          if (b.t > TIMES.getUp) {
            // new shells cover the rings
            b.shells = b.shells.map(() => true);
            b.popped = 0;
            if (!b.told.regrow) {
              b.told.regrow = true;
              live.hint = "New shells grew over the rings. Wait for it to roar again!";
            }
            toIdle(1.4);
          }
          break;
        case "defeat": {
          b.up = 1 - ease(clamp01(b.t / TIMES.defeat));
          if (Math.floor(b.t * 5) !== Math.floor((b.t - dt) * 5)) {
            splashAt(b.x + (Math.random() - 0.5) * 3, b.z + (Math.random() - 0.5) * 3, 0.3, true);
            puffAt(b.x + (Math.random() - 0.5) * 3, b.z + (Math.random() - 0.5) * 3, 0.4 + Math.random() * 2, false);
          }
          if (Math.floor(b.t * 2) !== Math.floor((b.t - dt) * 2)) sfx.bubble?.();
          if (b.t > TIMES.defeat) {
            b.st = "gone";
            g.setQuest(QUEST, 1);
            const got = g.grantHeartContainer("brinecoil");
            if (got) revealItem("container", true);
            sfx.secret();
            live.banner = "Brinecoil is defeated.";
            live.bannerMs = 3200;
            live.hint = got
              ? "A golden heart! Your life grew. Look: the Water Jewel, on the middle stone!"
              : "Look: the Water Jewel, on the middle stone!";
            live.bossTitle = null;
            live.bossHp = 0;
            live.bossMax = 0;
          }
          break;
        }
        default:
          break;
      }

    // the water ball: flies in an arc, bursts into a splash wave where you stood
    if (b.ball && !frozen) {
      b.ball.t += dt / (TIMES.ballFly / fast);
      if (b.ball.t >= 1) {
        const at = { x: b.ball.tx, z: b.ball.tz };
        b.ball = null;
        b.wave = { ...at, t: 0 };
        splashAt(at.x, at.z, 0.3, true);
        sfx.splash();
        if (waveHits(at, hero)) {
          if (pillarShelters(at, hero)) brineStats.waveBlocked++;
          else {
            b.hurtCool = 0;
            if (hurtHero(HURT.wave, false)) brineStats.waveHits++;
            else brineStats.waveBlocked++;
          }
        }
      }
    }
    if (b.wave && !frozen) {
      b.wave.t += dt;
      if (b.wave.t > 0.7) b.wave = null;
    }
    // a light sting if you touch it while it stands
    if (fighting && (b.st === "idle" || b.st === "rear" || b.st === "roar") && Math.hypot(live.x - b.x, live.z - b.z) < BODY_R + 0.7 && live.y < 3) hurtHero(HURT.touch, true);

    // --- boss bar
    if (fighting || b.st === "defeat") {
      live.bossSeen = live.playT;
      live.bossMax = MAX_HP;
      live.bossHp = b.hp;
      if (live.bossTitleT <= 0 || !live.bossTitle) live.bossTitle = "Brinecoil";
      live.bossTitleT = Math.max(0, live.bossTitleT - dt);
    }

    // --- pose: the neck is a bezier from the water to the back of the head
    const t = live.playT;
    const fx = Math.sin(b.yaw);
    const fz = Math.cos(b.yaw);
    const sx = Math.cos(b.yaw);
    const sz = -Math.sin(b.yaw);
    const up = b.up;
    let hx = b.x + fx * 2.4;
    let hz = b.z + fz * 2.4;
    let hy = 7.4 + Math.sin(t * 1.3) * 0.25;
    let pitch = 0.15;
    let jawOpen = 0.12 + Math.sin(t * 1.7) * 0.04;
    let sway = Math.sin(t * 0.9) * 0.6;
    if (b.st === "rear") {
      const k = ease(clamp01(b.t / (TIMES.rear / fast)));
      hx -= fx * 2.2 * k;
      hz -= fz * 2.2 * k;
      hy += 0.9 * k;
      pitch = 0.15 - 0.35 * k;
      jawOpen = 0.12 + 0.5 * k;
    } else if (b.st === "roar") {
      const k = ease(clamp01(b.t / 0.5));
      hx -= fx * 2.6 * k;
      hz -= fz * 2.6 * k;
      hy += 1.3 * k;
      pitch = 0.15 - 0.75 * k;
      jawOpen = 0.12 + 0.6 * k + Math.sin(t * 20) * 0.04;
      sway *= 0.3;
    } else if (b.st === "slump" || b.st === "gill" || b.st === "getup") {
      const k = b.st === "slump" || b.st === "gill" ? ease(clamp01(b.t / 0.5)) : 1 - ease(clamp01(b.t / TIMES.getUp));
      hx = hx + (b.slumpAt.x - hx) * k;
      hz = hz + (b.slumpAt.z - hz) * k;
      hy = hy + (0.95 - hy) * k;
      pitch = 0.15 + 0.25 * k;
      jawOpen = 0.12 + 0.25 * k;
      sway *= 1 - k;
    } else if (b.st === "sweepTell") {
      hy = 2.4;
      pitch = 0.45;
      jawOpen = 0.2;
      sway = Math.sin(t * 4) * 1.4;
    } else if (b.st === "sweep") {
      const u = clamp01(b.t / (TIMES.sweep / (b.hp <= PHASE2_HP ? 1.2 : 1)));
      hy = 2.8 + Math.sin(u * Math.PI) * 1.1;
      pitch = 0.55;
      jawOpen = 0.35;
      sway = (u - 0.5) * 4.5;
    } else if (b.st === "lureTell") {
      hy = -2.5;
      pitch = 0.8;
      jawOpen = 0.05;
      sway = 0;
    } else if (b.st === "lureSnap") {
      const k = ease(clamp01(b.t / 0.28));
      hy = 1.2 + k * 4.2;
      pitch = -0.55 + k * 0.2;
      jawOpen = 0.15 + k * 0.85;
      sway = Math.sin(t * 18) * 0.15;
    } else if (b.st === "coilTell" || b.st === "coil") {
      const u = b.st === "coil" ? clamp01(b.t / (TIMES.coil / fast)) : clamp01(b.t / (TIMES.coilTell / fast));
      hy = 3.4 + Math.sin(u * Math.PI) * 0.6;
      pitch = 0.35;
      jawOpen = 0.25;
      sway = Math.sin(t * 2.2) * (0.4 + u);
    } else if (b.st === "burst") {
      hy = 4.2;
      jawOpen = 0.55;
    }
    hx += sx * sway;
    hz += sz * sway;
    // rise/sink: everything slides down into the water
    const drop = (1 - up) * (hy + 2.5);
    headPos.set(hx, hy - drop, hz);
    ctrl[0]!.set(b.x, -1.6 - drop * 0.2, b.z);
    ctrl[1]!.set(b.x - fx * 0.6, hy * 0.55 - drop, b.z - fz * 0.6);
    ctrl[2]!.set(hx - fx * 2.2, hy + 0.3 - drop, hz - fz * 2.2);
    ctrl[3]!.set(hx - fx * 0.95, hy - 0.1 - drop, hz - fz * 0.95);
    if (b.st === "slump" || b.st === "gill" || b.st === "getup") ctrl[2]!.y = Math.max(ctrl[2]!.y, 3.2 - drop);
    for (let i = 0; i < N; i++) bez(ctrl[0]!, ctrl[1]!, ctrl[2]!, ctrl[3]!, i / (N - 1), pts[i]!);
    // Run 177: the body is one smooth tapered tube along the same curve, pale belly toward the hero
    hint.set(-fx, 0, -fz);
    if (tube.current) {
      writeTube(tube.current.geometry, (u, out) => bez(ctrl[0]!, ctrl[1]!, ctrl[2]!, ctrl[3]!, u, out), bodyR, hint, frames);
      tube.current.visible = headPos.y > -3.5;
    }
    // camera guard: a few spheres down the body (above the water only)
    {
      let n = 0;
      for (let j = 2; j < frames.length && n < brineSpine.pts.length; j += 3) {
        const f = frames[j]!;
        if (f.p.y + f.r < POOL_SURF) continue;
        const o = brineSpine.pts[n++]!;
        o.x = f.p.x;
        o.y = f.p.y;
        o.z = f.p.z;
        o.r = f.r;
      }
      // the head (and its crown) too
      if (n < brineSpine.pts.length && headPos.y > POOL_SURF - 1) {
        const o = brineSpine.pts[n++]!;
        o.x = headPos.x + fx * 0.6;
        o.y = headPos.y + 0.3;
        o.z = headPos.z + fz * 0.6;
        o.r = 1.9;
      }
      brineSpine.n = n;
      brineSpine.on = n > 0 && b.st !== "gone";
    }
    const pm = plates.current;
    if (pm) {
      for (let i = 0; i < PLATES; i++) {
        const u = 0.14 + (i / (PLATES - 1)) * 0.82;
        const f = frames[Math.round(u * (frames.length - 1))]!;
        const vis = f.p.y > POOL_SURF - 0.2 ? 1 : 0;
        _bx.crossVectors(f.d, f.t).normalize();
        _m.makeBasis(_bx, f.d, f.t);
        _q.setFromRotationMatrix(_m);
        // Run 177 BRINE_SPIKES: taller dorsal fins; shrink toward the tail
        const sc = vis * (0.95 + f.r * 0.55);
        _s.set(sc * 0.9, sc * (1.35 - u * 0.2), sc * 0.85);
        _v.copy(f.p).addScaledVector(f.d, f.r * 0.92);
        _m.compose(_v, _q, _s);
        pm.setMatrixAt(i, _m);
      }
      pm.instanceMatrix.needsUpdate = true;
    }
    // ringed shells on the front sides (left, right, left, right up the neck), their rings facing out
    const rs = ringShells.current;
    const rr = rings.current;
    const roaring = b.st === "roar";
    const movers: { id: string; x: number; y: number; z: number }[] = [];
    if (rs && rr) {
      RINGED.forEach((si, k) => {
        const p = pts[si]!;
        const r = bodyR(si / (N - 1));
        const side = k % 2 ? 1 : -1;
        const dx = fx * 0.55 + sx * side * 0.83;
        const dz = fz * 0.55 + sz * side * 0.83;
        const on = b.shells[k] && p.y > POOL_SURF ? 1 : 0;
        _v.set(p.x + dx * r * 0.82, p.y, p.z + dz * r * 0.82);
        _q.setFromUnitVectors(UP, new THREE.Vector3(dx, 0.1, dz).normalize());
        _s.set(r * 0.6 * on, r * 0.5 * on, r * 0.6 * on);
        _m.compose(_v, _q, _s);
        rs.setMatrixAt(k, _m);
        const ring = ringPos[k]!.set(p.x + dx * (r + 0.3), p.y, p.z + dz * (r + 0.3));
        _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx, 0, dz).normalize());
        _s.setScalar(on * (roaring ? 1.15 + Math.sin(t * 9) * 0.08 : 1));
        _m.compose(ring, _q, _s);
        rr.setMatrixAt(k, _m);
        if (roaring && on) movers.push({ id: `mover:brine:${k}`, x: ring.x, y: ring.y, z: ring.z });
      });
      rs.instanceMatrix.needsUpdate = true;
      rr.instanceMatrix.needsUpdate = true;
    }
    hookMovers.list = movers;
    mats.gold.emissiveIntensity = roaring ? 0.9 + Math.sin(t * 9) * 0.3 : 0.35;
    // head
    const hd = head.current;
    if (hd) {
      hd.position.copy(headPos);
      hd.rotation.set(pitch, b.yaw, 0, "YXZ");
      hd.visible = headPos.y > -1.2;
      mouth.set(headPos.x + fx * 2.3, headPos.y - 0.3, headPos.z + fz * 2.3);
    }
    if (jaw.current) jaw.current.rotation.x = jawOpen;
    // the lure sways on its stalk
    if (headLure.current) {
      headLure.current.position.set(LURE_AT.x + Math.sin(t * 1.7) * 0.08, LURE_AT.y + Math.sin(t * 2.3) * 0.06, LURE_AT.z);
      headLure.current.rotation.z = Math.sin(t * 1.7) * 0.15;
    }
    const down = b.st === "slump" || b.st === "gill";
    if (gills.current) {
      gills.current.visible = down || b.st === "getup";
      // on the neck just behind the head (glowing frills)
      gills.current.position.set(headPos.x - fx * 1.1, headPos.y - 0.25, headPos.z - fz * 1.1);
      gills.current.rotation.set(0, b.yaw, 0);
      mats.gill.color.setHSL(0.02, 1, 0.62 + Math.sin(t * 10) * 0.12);
    }
    const p2Lit = p2 && fighting;
    const lureing = b.st === "lureTell" || b.st === "lureSnap";
    const lk = (p2Lit ? 1.15 : 0.85) + Math.sin(t * (lureing ? 7 : 3)) * (p2Lit ? 0.35 : 0.15);
    // Run 177: keep a cyan angler glow (the old RGB pulse washed the bulb to a flat white ball).
    const pulse = Math.min(1, 0.55 + lk * 0.4);
    mats.lure.color.setRGB(0.35 * pulse + 0.2, 0.92 * pulse + 0.08, Math.min(1, pulse + 0.15));
    mats.halo.color.setRGB(0.35, 0.85, 1.0);
    mats.halo.opacity = Math.min(1, 0.55 + lk * 0.35);
    const dim = b.st === "slump" || b.st === "gill";
    mats.eye.color.set(dim ? "#5f8a8a" : PAL.eye);
    mats.eyeHalo.opacity = dim ? 0.1 : 0.65 + Math.sin(t * 2.2) * 0.1;
    // body arches: normal loops, or squeeze tight around the coiled platform
    arches.current.forEach((a, i) => {
      if (!a) return;
      const coiling = b.st === "coilTell" || b.st === "coil";
      if (coiling) {
        const plat = PLATFORMS[b.coilPlat] ?? PLATFORMS[0]!;
        const u = b.st === "coil" ? clamp01(b.t / (TIMES.coil / fast)) : clamp01(b.t / (TIMES.coilTell / fast)) * 0.45;
        const ang = t * (1.2 + u * 2.4) + i * Math.PI;
        const d = PLAT_R + 1.15 - u * 0.85 + i * 0.35;
        a.position.set(plat.x + Math.sin(ang) * d, PLAT_TOP + 0.35 + Math.sin(ang * 2) * 0.3, plat.z + Math.cos(ang) * d);
        a.rotation.set(0.15, ang + Math.PI / 2, 0.2);
        a.scale.setScalar(0.85 + u * 0.35);
        a.visible = true;
      } else if (b.st === "sweep" && i === 0) {
        // Run 177: the tail itself sweeps the row - a low spiny loop rolling across the stones (hop it)
        const row = SWEEP_ROWS[b.sweepRow] ?? SWEEP_ROWS[0]!;
        const u = clamp01(b.t / (TIMES.sweep / fast));
        const pa = PLATFORMS[row[0]!]!;
        const pc = PLATFORMS[row[row.length - 1]!]!;
        const dirA = Math.atan2(pc.x - pa.x, pc.z - pa.z);
        a.position.set(pa.x + (pc.x - pa.x) * u, PLAT_TOP - 0.45, pa.z + (pc.z - pa.z) * u);
        a.rotation.set(0, dirA, 0);
        a.scale.set(1.25, 0.62, 1.1);
        a.visible = true;
      } else {
        const ang = b.yaw + Math.PI + (i ? 0.9 : -0.9) + Math.sin(t * 0.4 + i) * 0.15;
        const d = 4.4 + i * 1.8;
        a.position.set(b.x + Math.sin(ang) * d, POOL_SURF - 0.5 - (1 - up) * 3.4 + Math.sin(t * 0.8 + i * 2) * 0.15, b.z + Math.cos(ang) * d);
        a.rotation.set(0, ang + Math.PI / 2, 0);
        a.scale.setScalar(1.1 - i * 0.12);
        a.visible = up > 0.05;
      }
    });

    // floating lure + soft glow (MeshBasic — no PointLight) + shadow disc on the stones
    if (lureFloat.current) {
      const on = b.st === "lureTell";
      lureFloat.current.visible = on;
      if (on) {
        const plat = PLATFORMS[b.lurePlat] ?? PLATFORMS[1]!;
        const bob = Math.sin(t * 4.2) * 0.28;
        lureFloat.current.position.set(plat.x, PLAT_TOP + 2.15 + bob, plat.z);
        lureFloat.current.rotation.y = t * 0.8;
        if (floatHalo.current) floatHalo.current.scale.setScalar(LURE_GLOW_R * 1.6 * (0.85 + Math.sin(t * 5) * 0.1));
      }
    }
    if (lureShadow.current) {
      const on = b.st === "lureTell";
      lureShadow.current.visible = on;
      if (on) {
        const plat = PLATFORMS[b.lurePlat] ?? PLATFORMS[1]!;
        const bob = Math.sin(t * 4.2) * 0.28;
        // shadow drifts a touch off-centre so it reads as the real tell (not under the bright lure)
        lureShadow.current.position.set(plat.x + 0.35, PLAT_TOP + 0.08, plat.z - 0.25);
        const sk = 0.9 + (2.15 + bob) * 0.12;
        lureShadow.current.scale.setScalar(sk);
        (lureShadow.current.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 4.2) * 0.08;
      }
    }
    if (dimRef.current) {
      const want = p2Lit ? 0.42 : 0;
      const mat = dimRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity += (want - mat.opacity) * 0.06;
      dimRef.current.visible = mat.opacity > 0.02;
    }
    // hide the head-mounted lure while the decoy floats (so only one lure reads)
    if (headLure.current) headLure.current.visible = !lureing || b.st === "lureSnap";
    // spout ball, its splash ring, the dive ripples, the burst geyser
    if (ballRef.current) {
      ballRef.current.visible = Boolean(b.ball);
      if (b.ball) {
        const p = ballAt({ x: b.ball.fx, y: b.ball.fy, z: b.ball.fz }, { x: b.ball.tx, z: b.ball.tz }, b.ball.t);
        ballRef.current.position.set(p.x, p.y + 0.4, p.z);
        ballRef.current.scale.setScalar(0.8 + Math.sin(t * 25) * 0.06);
      }
    }
    if (waveRef.current) {
      const sweeping = b.st === "sweep";
      waveRef.current.visible = Boolean(b.wave) || b.st === "tell" || sweeping;
      if (b.wave) {
        const k = clamp01(b.wave.t / 0.7);
        waveRef.current.position.set(b.wave.x, POOL_SURF + 0.12, b.wave.z);
        waveRef.current.scale.setScalar(0.6 + k * WAVE_R);
        mats.foam.opacity = 0.85 * (1 - k);
      } else if (sweeping) {
        const row = SWEEP_ROWS[b.sweepRow] ?? SWEEP_ROWS[0]!;
        const u = clamp01(b.t / (TIMES.sweep / fast));
        const a = PLATFORMS[row[0]!]!;
        const c = PLATFORMS[row[row.length - 1]!]!;
        const x = a.x + (c.x - a.x) * u;
        const z = a.z + (c.z - a.z) * u;
        waveRef.current.position.set(x, PLAT_TOP + 0.35, z);
        waveRef.current.scale.setScalar(1.2 + Math.sin(u * Math.PI) * 1.6);
        mats.foam.opacity = 0.75;
      }
    }
    if (tellRef.current) {
      const on = b.st === "tell" || b.st === "sweepTell" || b.st === "coilTell";
      tellRef.current.visible = on;
      if (b.st === "tell") {
        const k = clamp01(b.t / (TIMES.tell / fast));
        const y = Math.max(POOL_SURF, platformAt(b.burst.x, b.burst.z) >= 0 ? PLAT_TOP : POOL_SURF) + 0.1;
        tellRef.current.position.set(b.burst.x, y, b.burst.z);
        // rings gather inward toward the spot
        tellRef.current.scale.setScalar(BURST_R * (1.25 - 0.85 * ((b.t * 1.8) % 1)));
        (tellRef.current.material as THREE.MeshBasicMaterial).color.set("#e8fbff");
        (tellRef.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + k * 0.5;
      } else if (b.st === "sweepTell") {
        // frill peek: soft ring hops between platforms on the chosen row
        const row = SWEEP_ROWS[b.sweepRow] ?? SWEEP_ROWS[0]!;
        const slot = Math.floor((b.t * 3.2) % row.length);
        const plat = PLATFORMS[row[slot]!]!;
        const k = clamp01(b.t / (TIMES.sweepTell / fast));
        tellRef.current.position.set(plat.x, PLAT_TOP + 0.55 + Math.sin(t * 10) * 0.08, plat.z);
        tellRef.current.scale.setScalar(1.1 + 0.35 * Math.sin(t * 8));
        (tellRef.current.material as THREE.MeshBasicMaterial).color.set("#ff9a40");
        (tellRef.current.material as THREE.MeshBasicMaterial).opacity = 0.45 + k * 0.4;
      } else if (b.st === "coilTell") {
        const plat = PLATFORMS[b.coilPlat] ?? PLATFORMS[0]!;
        const k = clamp01(b.t / (TIMES.coilTell / fast));
        tellRef.current.position.set(plat.x, PLAT_TOP + 0.2, plat.z);
        tellRef.current.scale.setScalar(PLAT_R * (1.4 - k * 0.55));
        (tellRef.current.material as THREE.MeshBasicMaterial).color.set("#3a9aaa");
        (tellRef.current.material as THREE.MeshBasicMaterial).opacity = 0.4 + k * 0.35;
      }
    }
    if (geyserRef.current) {
      const on = (b.st === "burst" && b.t < 0.8) || (b.st === "lureSnap" && b.t < 0.55);
      geyserRef.current.visible = on;
      if (b.st === "burst" && b.t < 0.8) {
        const k = clamp01(b.t / 0.8);
        geyserRef.current.position.set(b.x, 1.6 + k * 1.5, b.z);
        geyserRef.current.scale.set(1 + k * 0.5, 3.2 + k * 2, 1 + k * 0.5);
      } else if (b.st === "sweep") {
        const row = SWEEP_ROWS[b.sweepRow] ?? SWEEP_ROWS[0]!;
        const u = clamp01(b.t / (TIMES.sweep / fast));
        const a = PLATFORMS[row[0]!]!;
        const c = PLATFORMS[row[row.length - 1]!]!;
        geyserRef.current.position.set(a.x + (c.x - a.x) * u, 1.1, a.z + (c.z - a.z) * u);
        geyserRef.current.scale.set(1.6, 1.4 + Math.sin(u * Math.PI) * 1.2, 1.6);
      } else if (b.st === "lureSnap") {
        const plat = PLATFORMS[b.lurePlat] ?? PLATFORMS[1]!;
        const k = clamp01(b.t / 0.55);
        geyserRef.current.position.set(plat.x, 1.4 + k * 1.8, plat.z);
        geyserRef.current.scale.set(1.3 + k * 0.6, 2.8 + k * 2.2, 1.3 + k * 0.6);
      }
    }
  }, -1);

  const tellMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#e8fbff", transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), []);
  useEffect(() => () => tellMat.dispose(), [tellMat]);
  const eyes = useMemo(() => eyeSpots(), []);
  return (
    <group ref={root} name="brinecoil">
      <mesh ref={tube} geometry={geo.tube} material={mats.body} castShadow frustumCulled={false} name="brine-body" />
      <instancedMesh ref={plates} args={[geo.plate, mats.plate, PLATES]} frustumCulled={false} />
      <instancedMesh ref={ringShells} args={[geo.shell, mats.shell, SHELLS]} frustumCulled={false} />
      <instancedMesh ref={rings} args={[geo.ring, mats.gold, SHELLS]} frustumCulled={false} />
      <group ref={head} name="brine-head">
        <mesh geometry={geo.skull} material={mats.skin} castShadow />
        <mesh geometry={geo.crown} material={mats.crown} />
        <mesh geometry={geo.eyes} material={mats.eye} />
        {eyes.map((e, i) => (
          <sprite key={i} material={mats.eyeHalo} position={[e.x * 1.08, e.y, e.z + 0.05]} scale={0.75} />
        ))}
        <group ref={jaw} position={[JAW_PIVOT.x, JAW_PIVOT.y, JAW_PIVOT.z]}>
          <mesh geometry={geo.jaw} material={mats.skin} />
        </group>
        <group ref={headLure} position={[LURE_AT.x, LURE_AT.y, LURE_AT.z]}>
          {/* Run 177: bigger cyan bulb + halo so the lure reads as a glowing angler light, not a flat white ball. */}
          <mesh geometry={geo.lure} material={mats.lure} scale={1.35} />
          <sprite material={mats.halo} scale={3.4} />
        </group>
      </group>
      <group ref={gills} visible={false}>
        <mesh geometry={geo.gill} material={mats.gill} />
      </group>
      {[0, 1].map((i) => (
        <group key={i} ref={(el) => { arches.current[i] = el; }}>
          <mesh geometry={geo.arch} material={mats.skin} />
        </group>
      ))}
      <mesh ref={ballRef} geometry={geo.ball} material={mats.ball} visible={false} />
      <mesh ref={waveRef} geometry={geo.waveRing} material={mats.foam} visible={false} />
      <mesh ref={tellRef} geometry={geo.waveRing} material={tellMat} visible={false} />
      <mesh ref={geyserRef} geometry={geo.geyser} material={mats.foam} visible={false} />
      {/* Phase 2 lure trick: decoy lure + soft unlit halo (no PointLight) + shadow disc */}
      <group ref={lureFloat} visible={false} name="brine-lure-float">
        <mesh geometry={geo.lure} material={mats.lure} scale={0.85} />
        <sprite ref={floatHalo} material={mats.halo} scale={LURE_GLOW_R * 1.6} />
      </group>
      <mesh ref={lureShadow} rotation={[-Math.PI / 2, 0, 0]} visible={false} name="brine-lure-shadow">
        <circleGeometry args={[0.55, 16]} />
        <meshBasicMaterial color="#0a1218" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {/* Phase 2 room dim: soft black veil over the lake (MeshBasic — lightBudget-safe) */}
      <mesh ref={dimRef} position={[LAKE.x, 4, LAKE.z]} visible={false} name="brine-phase2-dim">
        <cylinderGeometry args={[LAKE.r + 6, LAKE.r + 6, 14, 24, 1, true]} />
        <meshBasicMaterial color="#02060c" transparent opacity={0} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Brief 20 phase 10 polish: water-column pedestal under the Water Jewel; rises with live.liftUp (Ashmaw LiftStone family). */
function LiftSpout() {
  const g = useRef<THREE.Group>(null);
  const foam = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#d8f4ff", transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }),
    [],
  );
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: "#7ec8ff", side: THREE.DoubleSide, transparent: true, opacity: 0.7 }), []);
  useEffect(() => () => { foam.dispose(); glow.dispose(); }, [foam, glow]);
  useFrame(() => {
    if (!g.current) return;
    const lift = live.liftUp;
    g.current.position.y = lift ? Math.min(4.5, lift.t * 1.6) : 0;
    const k = lift ? 1 + Math.sin(live.playT * 14) * 0.28 : 0.55 + Math.sin(live.playT * 2.2) * 0.15;
    foam.opacity = 0.45 + k * 0.4;
    glow.color.setRGB(0.35 * k + 0.2, 0.7 * k + 0.15, k);
    glow.opacity = 0.45 + k * 0.4;
  });
  return (
    <group ref={g} position={[LAKE.x, PLAT_TOP, LAKE.z]} name="brine-lift-spout">
      {/* stone drum the jewel sits on */}
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[1.55, 1.45, 0.4, 16]} />
        <meshLambertMaterial color="#5a6a78" flatShading />
      </mesh>
      {/* rising water column */}
      <mesh position={[0, 1.1, 0]} material={foam}>
        <cylinderGeometry args={[0.85, 1.15, 2.4, 14]} />
      </mesh>
      <mesh position={[0, 2.35, 0]} material={foam}>
        <cylinderGeometry args={[0.55, 0.85, 1.1, 12]} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow}>
        <ringGeometry args={[1.05, 1.4, 28]} />
      </mesh>
    </group>
  );
}

export function Brinecoil() {
  const gone = useGame((s) => brinecoilGone(s.quests, s.gems.sapphire, s.worldsCleared.includes("marsh")));
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      <LakeDress />
      {gone ? null : enemiesOn() ? <Serpent /> : (
        <PeaceClear quest={QUEST} heart="brinecoil" inArena={(x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r - 0.5} hint="The lake is calm. Look: the Water Jewel, on the middle stone!" />
      )}
      {gone ? <LiftSpout /> : null}
    </group>
  );
}
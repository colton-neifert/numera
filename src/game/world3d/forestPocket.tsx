import { cachedSeat, seatProps } from "./rockSeating";
import { rockGround } from "./rockGround";
import { RockDressing } from "./rockDressing";
import { useMemo, useRef } from "react";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, TREE_HOME, TREE_LADDER, FOREST_GATE } from "./field";
import { live } from "./live";
import { useDisposable } from "./useDisposable";
import { LushForest, LushTree, treeTop, type TreeSpec } from "./lush/trees";
import { enterDeepwood } from "./deepEnter";
import { GLADES } from "./deepShape";
import { ISLAND_ON } from "./island/islandShape";

/**
 * Run 148 FOREST_POCKET (Payton: "start in a small dense forest like OoT"): the great oak home now stands in an
 * enclosed wood. A ring of tall trees and boulders walls it in (taller than the camera ever rises, which is also
 * clamped inside), the canopy darkens it (WorldCanvas reads live.inForest: dark green fog that hides the outside),
 * and sun flecks dapple the floor. The only way in or out is a hollow log through the wall: walking in fades to
 * black and brings you out on the other side (live.tunnel), with a re-arm guard so it never bounces.
 */
export const FOREST = { x: TREE_HOME.x - 2, z: TREE_HOME.z + 5, r: 19 };
/** The log runs through the wall toward Oakstead (north-east, +z). */
const LOG_A = Math.atan2(0 - FOREST.x, -108 - FOREST.z);
const dir = { x: Math.sin(LOG_A), z: Math.cos(LOG_A) };
const at = (rr: number) => ({ x: FOREST.x + dir.x * rr, z: FOREST.z + dir.z * rr });
export const LOG_IN = at(FOREST.r - 3.0); // inner mouth (trigger from inside; the big log starts at r-2.6)
// Run 149 FOREST_APART (Payton: the log was see-through and came out right beside the wall): the wood's log is a
// dead-end tube into the wall, black inside; the field-side mouth is a separate log in a rock outcrop at Oakstead's
// north-east edge (FOREST_GATE), and inside the wood everything beyond the ring is hidden (Isolate).
const LOG_MID = at(FOREST.r + 0.4);
const GA = FOREST_GATE.a;
const gdir = { x: Math.sin(GA), z: Math.cos(GA) };
/** Field-side mouth (trigger point, just inside the outcrop log) and the spot in front of it. */
export const LOG_OUT = { x: FOREST_GATE.x + gdir.x * 3.1, z: FOREST_GATE.z + gdir.z * 3.1 };
const GATE_DEEP = { x: FOREST_GATE.x + gdir.x * 1.5, z: FOREST_GATE.z + gdir.z * 1.5 };
const GATE_R = 4.4;
/** New games start here: on the path below the tree-house ladder. */
export const FOREST_SPAWN = { x: TREE_LADDER.x, z: TREE_LADDER.z + 2.2 };

export function hash(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Run 156 DEEPWOOD: a second hollow log through the south wall leads deeper into the woods. */
export const DEEP_A = Math.PI;
const ddir = { x: Math.sin(DEEP_A), z: Math.cos(DEEP_A) };
const dat = (rr: number) => ({ x: FOREST.x + ddir.x * rr, z: FOREST.z + ddir.z * rr });
export const DEEP_IN = dat(FOREST.r - 3.0);
const DEEP_MID = dat(FOREST.r + 0.4);
const angOff = (a: number) => Math.min(angOff1(a, LOG_A), angOff1(a, DEEP_A));
const angOff1 = (a: number, at0: number) => {
  let d = a - at0;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  return Math.abs(d);
};

export type Tree = { x: number; z: number; h: number; r: number; tone: number };
function wallTrees(): Tree[] {
  const out: Tree[] = [];
  const n = 46;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < n; i++) {
      const a = ((i + row * 0.5) / n) * Math.PI * 2;
      if (row === 0 && angOff(a) < 0.16) continue; // the log goes into the wall here (the outer row stays closed)
      const rr = FOREST.r + 1.4 + row * 2.3 + (hash(i + row * 91) - 0.5) * 1.2;
      out.push({ x: FOREST.x + Math.sin(a) * rr, z: FOREST.z + Math.cos(a) * rr, h: 15 + hash(i * 3 + row) * 7, r: 1.5 + hash(i * 7 + row) * 0.7, tone: hash(i * 11 + row) });
    }
  }
  return out;
}
/** A few trees inside (kept clear of the oak, the ladder path and the log path). */
function innerTrees(): Tree[] {
  const out: Tree[] = [];
  for (let i = 0; out.length < 14 && i < 200; i++) {
    const a = hash(i * 5.3) * Math.PI * 2;
    const rr = 6 + hash(i * 9.1) * (FOREST.r - 8.5);
    const x = FOREST.x + Math.sin(a) * rr;
    const z = FOREST.z + Math.cos(a) * rr;
    if (Math.hypot(x - (TREE_HOME.x - 12.2), z - TREE_HOME.z) < 9.5) continue; // the great oak
    if (Math.hypot(x - TREE_LADDER.x, z - TREE_LADDER.z) < 5) continue;
    if (Math.hypot(x - FOREST_SPAWN.x, z - FOREST_SPAWN.z) < 3.5) continue;
    if (angOff(a) < 0.35) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
    out.push({ x, z, h: 9 + hash(i) * 5, r: 1.1 + hash(i * 2) * 0.5, tone: hash(i * 3) });
  }
  return out;
}
export const WALL_TREES = wallTrees();
export const INNER_TREES = innerTrees();

/**
 * Run 158 PINES (Payton: single-cone "party hat" pines): the wood walls now use the lush conifer (4-5 drooping,
 * offset tiers, darker lower skirts, tapered trunk with root flare), instanced per variant. Size follows each
 * tree's old height; the collision list is unchanged.
 */
export function Trees({ list }: { list: Tree[] }) {
  const spots = useMemo<TreeSpec[]>(
    () =>
      list.map((t, i) => ({
        x: t.x,
        z: t.z,
        s: Math.max(0.6, t.h / 7.6) * (0.92 + t.tone * 0.16),
        kind: "pine" as const,
        y: heightAt(t.x, t.z) - 0.08,
        seed: Math.round(t.x * 7 + t.z * 13 + i),
      })),
    [list],
  );
  return <LushForest spots={spots} castShadow={live.quality === "high"} />;
}

/** Boulders between the wall trunks so nothing shows through at eye height. */
function Rocks() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const g = useMemo(() => rockGeo(1, 1), []); // Run 158 BRIEF19_ROCKS (shared, not disposed)
  const n = 40;
  useFrame(() => {
    if (!ref.current || ref.current.userData.done) return;
    const m = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.25) / n) * Math.PI * 2;
      if (angOff(a) < 0.16) continue;
      const rr = FOREST.r + 1.9;
      const x = FOREST.x + Math.sin(a) * rr;
      const z = FOREST.z + Math.cos(a) * rr;
      const s = 1.5 + hash(i * 13) * 0.9;
      ref.current.setMatrixAt(k++, cachedSeat(g, x, z, [s * 1.4, s, s * 1.2], hash(i * 2) * 3, rockGround).matrix);
    }
    ref.current.count = k;
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
    ref.current.userData.done = true;
  });
  return (
    <instancedMesh ref={ref} args={[g, fieldRockMaterial("#866b48"), n]} receiveShadow />
  );
}

/** The hollow log into the wall. Run 149: black a short way in (an unlit cap), and closed behind by the outer row. */
function Log() {
  const y = heightAt(LOG_MID.x, LOG_MID.z);
  const y2 = heightAt(DEEP_MID.x, DEEP_MID.z);
  return (
    <group>
      <group position={[LOG_MID.x, y + LOG_R * 0.7, LOG_MID.z]} rotation={[0, LOG_A, 0]}>
        <HollowLog len={6} />
      </group>
      <group position={[DEEP_MID.x, y2 + LOG_R * 0.7, DEEP_MID.z]} rotation={[0, DEEP_A, 0]}>
        <HollowLog len={6} />
      </group>
    </group>
  );
}

/** Dark heartwood textures (made once): bark-grain streaks for the inside wall, and growth rings that fade to
 * deep shadow for the plug a way in, so the tunnel reads as deep and dark, never see-through or a flat black disc. */
let woodTex: { grain: THREE.Texture; rings: THREE.Texture } | null = null;
function woodTextures() {
  if (woodTex) return woodTex;
  const g = document.createElement("canvas");
  g.width = 64;
  g.height = 256;
  const gx = g.getContext("2d")!;
  gx.fillStyle = "#2a1a0e";
  gx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 46; i++) {
    const x = (hash(i * 3.3) * 64) | 0;
    gx.fillStyle = hash(i) > 0.5 ? "rgba(70,44,22,0.55)" : "rgba(12,7,3,0.6)";
    gx.fillRect(x, 0, 1 + ((hash(i * 7) * 3) | 0), 256);
  }
  // Deeper in = darker (v runs along the log).
  const fade = gx.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,0.85)");
  gx.fillStyle = fade;
  gx.fillRect(0, 0, 64, 256);
  const r = document.createElement("canvas");
  r.width = r.height = 128;
  const rx = r.getContext("2d")!;
  rx.fillStyle = "#000";
  rx.fillRect(0, 0, 128, 128);
  for (let k = 14; k > 0; k--) {
    const rad = (k / 14) * 64;
    const l = Math.round(10 + (k / 14) * 34 + (k % 2) * 6);
    rx.beginPath();
    rx.arc(64 + Math.sin(k) * 1.5, 64 + Math.cos(k) * 1.5, rad, 0, Math.PI * 2);
    rx.fillStyle = `rgb(${l},${Math.round(l * 0.62)},${Math.round(l * 0.32)})`;
    rx.fill();
  }
  const vig = rx.createRadialGradient(64, 64, 0, 64, 64, 64);
  vig.addColorStop(0, "rgba(0,0,0,0.97)");
  vig.addColorStop(0.55, "rgba(0,0,0,0.8)");
  vig.addColorStop(1, "rgba(0,0,0,0.15)");
  rx.fillStyle = vig;
  rx.fillRect(0, 0, 128, 128);
  const grain = new THREE.CanvasTexture(g);
  grain.wrapS = THREE.RepeatWrapping;
  grain.repeat.set(3, 1);
  woodTex = { grain, rings: new THREE.CanvasTexture(r) };
  return woodTex;
}

/** A big hollow log (Run 149: 1.5x wider, longer), mouth toward -z (local). NUM-179: the old end was a flat tan
 * polygon ring ("cracked ring"). Now: ridged bark outside, an uneven broken rim, a cut end face with growth rings
 * and a split, and a natural hollow inside (pale wood at the mouth fading into the dark). */
export const LOG_R = 2.2;

const LOG_SEG = 44;
/** How far the rim sticks out (or is broken back) at angle a, for end sg. */
function rimOut(a: number, sg: number) {
  const ph = sg > 0 ? 0.9 : 2.6;
  let j = 0.1 * Math.sin(a * 3 + ph) + 0.07 * Math.sin(a * 7 + ph * 2.1) + 0.04 * Math.sin(a * 13 + ph * 0.7);
  // Two broken bites where a chunk of the rim snapped off.
  for (const [c, w, d] of [[ph + 1.3, 0.42, 0.55], [ph + 4.1, 0.3, 0.38]] as const) {
    let da = a - c;
    da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    if (Math.abs(da) < w) j -= d * (0.5 + 0.5 * Math.cos((da / w) * Math.PI));
  }
  return j;
}
/** Outer bark radius: long ridges and grooves running along the log, plus small lumps. */
function barkR(a: number, z: number, base: number) {
  const ridge =
    0.05 * Math.sin(a * 9 + 0.8 * Math.sin(z * 0.6 + a)) +
    0.028 * Math.sin(a * 19 + z * 0.9) +
    0.02 * Math.sin(a * 4 - z * 0.45) +
    0.012 * Math.sin(z * 2.7 + a * 3);
  return base * (1.0 + ridge);
}
function innerR(a: number, base: number) {
  return base * (1 + 0.025 * Math.sin(a * 6 + 1.1) + 0.015 * Math.sin(a * 11));
}

type Built = { pos: number[]; col: number[]; idx: number[] };
const mk = (): Built => ({ pos: [], col: [], idx: [] });
function toGeo(b: Built) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  return g;
}
function push(b: Built, x: number, y: number, z: number, c: THREE.Color) {
  b.pos.push(x, y, z);
  b.col.push(c.r, c.g, c.b);
}

const logGeos: { bark: THREE.BufferGeometry; face: THREE.BufferGeometry; inside: THREE.BufferGeometry; len: number }[] = [];
function hollowLogGeos(len: number) {
  const hit = logGeos.find((g) => g.len === len);
  if (hit) return hit;
  const h = len / 2;
  const ri = LOG_R * 0.78;
  const N = LOG_SEG;
  const tmp = new THREE.Color();

  // Bark: outer wall, rows from one broken end to the other.
  const bark = mk();
  const ROWS = 9;
  const barkCol = new THREE.Color("#5e4129");
  const groove = new THREE.Color("#34210f");
  const ridgeC = new THREE.Color("#7a5838");
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const z0 = -h + rimOut(a, -1) * 0.6;
      const z1 = h + rimOut(a, 1) * 0.6;
      const z = z0 + (z1 - z0) * t;
      const rr = barkR(a, z, LOG_R);
      const k = (rr / LOG_R - 1) / 0.09; // -1 groove .. 1 ridge
      tmp.copy(barkCol).lerp(k > 0 ? ridgeC : groove, Math.min(1, Math.abs(k)) * 0.85);
      tmp.multiplyScalar(0.94 + 0.1 * hash(i * 1.7 + r * 3.1));
      push(bark, Math.cos(a) * rr, Math.sin(a) * rr, z, tmp);
    }
  }
  for (let r = 0; r < ROWS; r++)
    for (let i = 0; i < N; i++) {
      const a0 = r * (N + 1) + i;
      const b0 = a0 + N + 1;
      bark.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }

  // Cut end faces with growth rings and a radial split.
  const face = mk();
  const sap = new THREE.Color("#d2aa74");
  const heart = new THREE.Color("#a87a48");
  const ringDark = new THREE.Color("#7a5230");
  const splitC = new THREE.Color("#4a2e18");
  const BANDS = 12;
  for (const sg of [-1, 1]) {
    const base = face.pos.length / 3;
    for (let k = 0; k <= BANDS; k++) {
      const f = k / BANDS;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const rIn = innerR(a, ri);
        const rOut = barkR(a, sg * h, LOG_R);
        const rr = rIn + (rOut - rIn) * f;
        const ring = Math.sin(f * Math.PI * 2 * 7 + 0.6 * Math.sin(a * 2 + sg) + 0.3 * Math.sin(a * 5));
        tmp.copy(heart).lerp(sap, f);
        if (ring > 0.72) tmp.lerp(ringDark, (ring - 0.72) / 0.28);
        let ds = a - (sg > 0 ? 0.7 : 3.9);
        ds -= Math.round(ds / (Math.PI * 2)) * Math.PI * 2;
        if (Math.abs(ds) < 0.035 + 0.02 * f) tmp.lerp(splitC, 0.8);
        const zEnd = sg * (h + rimOut(a, sg) * 0.6 * f);
        push(face, Math.cos(a) * rr, Math.sin(a) * rr, zEnd, tmp);
      }
    }
    for (let k = 0; k < BANDS; k++)
      for (let i = 0; i < N; i++) {
        const a0 = base + k * (N + 1) + i;
        const b0 = a0 + N + 1;
        if (sg > 0) face.idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
        else face.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
      }
  }

  // Inside: hollow wall from each mouth to the dark plug, pale near the mouth, dark deeper in.
  const inside = mk();
  const inNear = new THREE.Color("#9a7046");
  const inFar = new THREE.Color("#1c110a");
  const IR = 6;
  for (const sg of [-1, 1]) {
    const base = inside.pos.length / 3;
    for (let r = 0; r <= IR; r++) {
      const t = r / IR;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const zMouth = sg * (h + rimOut(a, sg) * 0.6);
        const z = zMouth - sg * t * 1.7;
        const rr = innerR(a, ri) * (1 + 0.02 * Math.sin(a * 15 + t * 4));
        tmp.copy(inNear).lerp(inFar, Math.pow(t, 0.7));
        const streak = 0.5 + 0.5 * Math.sin(a * 23 + 0.5 * Math.sin(t * 5));
        tmp.multiplyScalar(0.86 + 0.2 * streak);
        push(inside, Math.cos(a) * rr, Math.sin(a) * rr, z, tmp);
      }
    }
    for (let r = 0; r < IR; r++)
      for (let i = 0; i < N; i++) {
        const a0 = base + r * (N + 1) + i;
        const b0 = a0 + N + 1;
        inside.idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      }
  }
  const out = { bark: toGeo(bark), face: toGeo(face), inside: toGeo(inside), len };
  logGeos.push(out);
  return out;
}

export function HollowLog({ len }: { len: number }) {
  const h = len / 2;
  const ri = LOG_R * 0.78;
  const t = useMemo(() => woodTextures(), []);
  const g = useMemo(() => hollowLogGeos(len), [len]);
  return (
    <group>
      <mesh geometry={g.bark} castShadow>
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.face}>
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.inside}>
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
      {[-1, 1].map((sg) => (
        <mesh key={"p" + sg} position={[0, 0, sg * (h - 1.6)]} rotation={[0, sg > 0 ? 0 : Math.PI, 0]}>
          <circleGeometry args={[ri + 0.06, 24]} />
          <meshBasicMaterial map={t.rings} side={THREE.DoubleSide} fog={false} />
        </mesh>
      ))}
      <mesh position={[0, -ri + 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ri * 1.4, len - 0.1]} />
        <meshBasicMaterial color="#1a1008" fog={false} />
      </mesh>
    </group>
  );
}

/** Field side: a mossy rock outcrop at Oakstead's edge with a hollow log set into it. */
function Gate() {
  const rocks = useMemo(() => {
    const out: { x: number; z: number; s: number; r: number }[] = [];
    // Run 149: the boulders sit behind and beside the log (the mouth and its face stay clear).
    for (let i = 0; i < 9; i++) {
      const a = GA + Math.PI * 0.5 + (i / 8) * Math.PI;
      const rr = 3.9 + hash(i * 4.1) * 0.8;
      out.push({ x: FOREST_GATE.x + Math.sin(a) * rr, z: FOREST_GATE.z + Math.cos(a) * rr, s: 1.8 + hash(i * 2.7) * 1.0, r: hash(i) * 3 });
    }
    out.push({ x: FOREST_GATE.x - gdir.x * 2.6, z: FOREST_GATE.z - gdir.z * 2.6, s: 3.0, r: 1 });
    return out;
  }, []);
  const y = heightAt(FOREST_GATE.x, FOREST_GATE.z);
  return (
    <group>
      {rocks.map((r, i) => (
        <group key={i}>
          <mesh geometry={rockGeo(1, i % 6)} material={fieldRockMaterial(i % 3 ? "#866b48" : "#7e6144")} {...seatProps(cachedSeat(rockGeo(1, i % 6), r.x, r.z, [r.s * 1.2, r.s * 1.1, r.s], r.r * 2, rockGround))} scale={[r.s * 1.2, r.s * 1.1, r.s]} castShadow receiveShadow />
          <RockDressing x={r.x} z={r.z} rx={r.s * 1.2} rz={r.s} seed={r.r + i} ground={rockGround} />
        </group>
      ))}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = GA + Math.PI + (i - 2) * 0.5;
        const rr = 3.4;
        const x = FOREST_GATE.x + Math.sin(a) * rr;
        const z = FOREST_GATE.z + Math.cos(a) * rr;
        const h = 9 + hash(i * 5) * 4;
        return (
          <group key={`t${i}`} position={[x, heightAt(x, z), z]} rotation={[0, i * 1.7, 0]}>
            <LushTree kind="pine" variant={i % 4} solid={false} scale={[i % 4 === 3 ? 0.92 : 1.08, (h * 1.03) / treeTop("pine", i % 4), i % 4 === 3 ? 0.92 : 1.08]} />
          </group>
        );
      })}
      <group position={[FOREST_GATE.x, y + LOG_R * 0.7, FOREST_GATE.z]} rotation={[0, GA + Math.PI, 0]}>
        <HollowLog len={5.6} />
      </group>
    </group>
  );
}

/** Inside the wood nothing past the ring is drawn (like an interior): houses, roofs, NPCs, props. */
const hidden = new Set<THREE.Object3D>();
const _v = new THREE.Vector3();
const _s = new THREE.Sphere();
function Isolate() {
  const acc = useRef(9);
  const isoKey = useRef("");
  useFrame(({ scene }, dt) => {
    if (!live.inForest || live.house) {
      if (hidden.size) {
        for (const o of hidden) o.visible = true;
        hidden.clear();
      }
      acc.current = 9;
      return;
    }
    acc.current += dt;
    if (acc.current < 0.25) return;
    acc.current = 0;
    // Run 156 DEEPWOOD: in the glades, keep only the glade you stand in (and restore everything when that changes).
    let C: { x: number; z: number; r: number } = FOREST;
    if (live.realm === "deepwood") {
      C = GLADES.reduce((b, g) => (Math.hypot(live.x - g.x, live.z - g.z) < Math.hypot(live.x - b.x, live.z - b.z) ? g : b), GLADES[0]);
    }
    const key = `${C.x},${C.z}`;
    if (key !== isoKey.current) {
      isoKey.current = key;
      for (const o of hidden) o.visible = true;
      hidden.clear();
    }
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Line).isLine && !(o as THREE.Sprite).isSprite) return;
      if (!o.visible || o.userData.forestKeep) return;
      // Run 173 fix (Payton: "the Skull Mask didn't show"): a part mounted this frame (a new outfit's mask, cape,
      // boots...) has not been placed yet - its world matrix is still the origin, far outside the wood - so it was
      // hidden here and stayed hidden. Wait for the next pass, once it has its real place.
      const e = o.matrixWorld.elements;
      if (e[12] === 0 && e[13] === 0 && e[14] === 0) return;
      const g = m.geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere) return;
      _s.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      if ((m as unknown as THREE.InstancedMesh).isInstancedMesh) {
        const im = m as unknown as THREE.InstancedMesh;
        if (!im.boundingSphere) im.computeBoundingSphere();
        if (im.boundingSphere) _s.copy(im.boundingSphere).applyMatrix4(o.matrixWorld);
      }
      if (_s.radius > 90) return; // ground, sky, water sheets
      _v.copy(_s.center);
      const d = Math.hypot(_v.x - C.x, _v.z - C.z) - _s.radius;
      if (d > C.r + 10) {
        o.visible = false;
        hidden.add(o);
      }
    });
  });
  return null;
}

/** NUM-179: soft light-shaft texture: fades out at both side edges and at the top and bottom, so a shaft is a faint
 * glow instead of a flat rectangle. Shared by the home wood and the deep woods. */
let shaftTexCache: THREE.Texture | null = null;
export function shaftTexture() {
  if (shaftTexCache) return shaftTexCache;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const x = c.getContext("2d")!;
  const img = x.createImageData(64, 128);
  for (let j = 0; j < 128; j++) {
    const v = j / 127;
    const ends = Math.pow(Math.sin(Math.PI * v), 1.3);
    for (let i = 0; i < 64; i++) {
      const u = i / 63;
      const side = Math.pow(Math.sin(Math.PI * u), 1.6);
      const streak = 0.8 + 0.2 * Math.sin(u * 19 + v * 3);
      const a = Math.round(255 * ends * side * streak);
      const o = (j * 64 + i) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = a;
    }
  }
  x.putImageData(img, 0, 0);
  shaftTexCache = new THREE.CanvasTexture(c);
  return shaftTexCache;
}

/** Dappled light: soft sun flecks on the forest floor and two faint light shafts. */
function Dapple() {
  const flecks = useMemo(() => {
    const out: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const a = hash(i * 3.7) * Math.PI * 2;
      const rr = hash(i * 1.9) * (FOREST.r - 2);
      out.push({ x: FOREST.x + Math.sin(a) * rr, z: FOREST.z + Math.cos(a) * rr, s: 0.6 + hash(i * 5.1) * 1.3 });
    }
    return out;
  }, []);
  // Run 149 DECLUTTER: hard-edged flat 10-gons read as random circles on the floor; a soft radial fleck instead.
  const soft = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = live.inForest && !live.night;
  });
  return (
    <group ref={g}>
      {flecks.map((f, i) => (
        <mesh key={i} position={[f.x, heightAt(f.x, f.z) + 0.05, f.z]} rotation={[-Math.PI / 2, 0, hash(i) * 3]} scale={[f.s, f.s * 0.7, 1]}>
          <planeGeometry args={[2, 2]} />
          <meshBasicMaterial color="#fff2b0" map={soft} transparent opacity={0.2} depthWrite={false} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => {
        const f = flecks[i * 5]!;
        return (
          <mesh key={`s${i}`} position={[f.x, heightAt(f.x, f.z) + 6, f.z]} rotation={[0, hash(i) * 3, 0.25]}>
            <planeGeometry args={[1.8, 13]} />
            <meshBasicMaterial color="#fff4c0" map={shaftTexture()} transparent opacity={0.09} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
          </mesh>
        );
      })}
    </group>
  );
}

const armed = { in: true, out: true };
/** Keeps the hero inside (or outside) the wall, pushes him off inner trunks, and runs the log transitions. */
export function stepForest() {
  if (live.house || live.tunnel || live.mounted) {
    live.inForest = !live.house && Math.hypot(live.x - FOREST.x, live.z - FOREST.z) < FOREST.r + 0.5 ? live.inForest : live.inForest;
    return;
  }
  const d = Math.hypot(live.x - FOREST.x, live.z - FOREST.z);
  const inside = d < FOREST.r + 0.6;
  live.inForest = inside || live.realm === "deepwood";
  const ux = (live.x - FOREST.x) / (d || 1);
  const uz = (live.z - FOREST.z) / (d || 1);
  // The log mouths.
  const dIn = Math.hypot(live.x - LOG_IN.x, live.z - LOG_IN.z);
  const dOut = Math.hypot(live.x - LOG_OUT.x, live.z - LOG_OUT.z);
  if (dIn > 2.4) armed.in = true;
  if (dOut > 2.4) armed.out = true;
  // Run 156 DEEPWOOD: the south log fades to the Mossy Hollow.
  const dDeep = Math.hypot(live.x - DEEP_IN.x, live.z - DEEP_IN.z);
  // Run 482 FADES: on the island the glades are walked to through The Hollow, so the south log no longer fades.
  if (!ISLAND_ON && inside && !live.realmWarp && dDeep < 1.15) {
    enterDeepwood();
    return;
  }
  if (inside && armed.in && dIn < 1.15) {
    armed.out = false;
    const ex = FOREST_GATE.x + gdir.x * 6.2;
    const ez = FOREST_GATE.z + gdir.z * 6.2;
    live.tunnel = { t: 0, phase: "walk", tx: LOG_IN.x + dir.x * 1.4, tz: LOG_IN.z + dir.z * 1.4, ex, ez, fy: Math.atan2(-gdir.x, -gdir.z) };
    return;
  }
  if (!inside && armed.out && dOut < 1.15) {
    armed.in = false;
    live.tunnel = { t: 0, phase: "walk", tx: GATE_DEEP.x, tz: GATE_DEEP.z, ex: LOG_IN.x - dir.x * 2.8, ez: LOG_IN.z - dir.z * 2.8, fy: Math.atan2(dir.x, dir.z) };
    return;
  }
  // NUM-103 (Kal): the home wood is open. The old invisible ring that held new games inside (and pushed them
  // out of the band outside the wall) is gone; the trees, rocks and hollow logs stay as scenery. The single
  // trunks and the field-side outcrop are still solid, and the logs still fade him through as before.
  void ux;
  void uz;
  if (!inside) {
    // The outcrop is solid except its log mouth.
    const gx = live.x - FOREST_GATE.x;
    const gz = live.z - FOREST_GATE.z;
    const gd = Math.hypot(gx, gz);
    const front = (gx * gdir.x + gz * gdir.z) / (gd || 1);
    const inMouth = front > 0.6 && Math.abs(gx * gdir.z - gz * gdir.x) < 1.0;
    if (gd < GATE_R && !inMouth && gd > 0.001) {
      live.x = FOREST_GATE.x + (gx / gd) * GATE_R;
      live.z = FOREST_GATE.z + (gz / gd) * GATE_R;
    }
  }
  if (inside) {
    // The big log's flanks (only its mouth lane is open; walking in there triggers the tunnel).
    const lx = live.x - FOREST.x;
    const lz = live.z - FOREST.z;
    const along = lx * dir.x + lz * dir.z;
    const side = lx * dir.z - lz * dir.x;
    if (along > FOREST.r - 2.8 && Math.abs(side) < LOG_R + 0.4 && Math.abs(side) > 1.0) {
      const sg = Math.sign(side);
      const ns = sg * (LOG_R + 0.4);
      live.x = FOREST.x + dir.x * along + dir.z * ns;
      live.z = FOREST.z + dir.z * along - dir.x * ns;
    }
    {
      const a2 = lx * ddir.x + lz * ddir.z;
      const s2 = lx * ddir.z - lz * ddir.x;
      if (a2 > FOREST.r - 2.8 && Math.abs(s2) < LOG_R + 0.4 && Math.abs(s2) > 1.0) {
        const ns = Math.sign(s2) * (LOG_R + 0.4);
        live.x = FOREST.x + ddir.x * a2 + ddir.z * ns;
        live.z = FOREST.z + ddir.z * a2 - ddir.x * ns;
      }
    }
    for (const t of INNER_TREES) {
      const tx = live.x - t.x;
      const tz = live.z - t.z;
      const td = Math.hypot(tx, tz);
      const min = t.r * 0.55 + 0.35;
      if (td < min && td > 0.001) {
        live.x = t.x + (tx / td) * min;
        live.z = t.z + (tz / td) * min;
      }
    }
  }
}

/** Keeps the camera inside the wood (so it can never look out over the wall). */
export function clampForestCam(cam: THREE.Camera) {
  if (!live.inForest || live.realm === "deepwood") return;
  const dx = cam.position.x - FOREST.x;
  const dz = cam.position.z - FOREST.z;
  const d = Math.hypot(dx, dz);
  const max = FOREST.r - 1.2;
  if (d > max) {
    cam.position.x = FOREST.x + (dx / d) * max;
    cam.position.z = FOREST.z + (dz / d) * max;
  }
}

export function ForestPocket() {
  useFrame(() => stepForest());
  return (
    <group>
      <Trees list={WALL_TREES} />
      <Trees list={INNER_TREES} />
      <Rocks />
      <Log />
      <Gate />
      <Isolate />
      <Dapple />
    </group>
  );
}

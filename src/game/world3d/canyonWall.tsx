import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CASTLE_FIELD, castleDent, fieldEdgePoint, fieldEdgeR, heightAt } from "./field";
import { FIELD_GATES, GATE_HALF } from "./castleField";
import { PATH_CUT, PATH_R0, PATH_R1, blockHeight, pathFrames, toWorld } from "./wallPath";
import { live } from "./live";
import { isChestOpen, markChestOpen } from "./puzzles";
import { secretFound } from "./discovery";
import { sfx } from "../audio";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { lamb } from "./mats";
import { rockDetailMaterial, rockGeo, rockSolidMaterial, smoothByPosition, subdivideRock } from "./rockMat";

/**
 * Run 158 CANYON_WALL (Payton, OoT reference): Oakstead Field's border was three rows of stacked pine cones and a
 * bush hedge. It is now one tall canyon cliff of warm brown/tan rock running the whole ring: a near-vertical inner
 * face in chunky strata with a few stepped ledges, darker toward the foot, a clean bare-rock top (no trees or props)
 * 15–20 m up so you can't see over it, and an outer face down to the village side. The rock body spans exactly the
 * old collision band (R+1.9 … R+12.4), so what you see is what stops you. Each gate is a canyon cut with closed
 * rock faces either side. A few cracked doorway patches on the inner face blow open with a bomb (saved).
 */

const R = CASTLE_FIELD.r;
const IN = 1.9;
/** Arc step along the edge (m). */
const STEP = 1.25;

type Row = { off: number; y: number; abs: boolean };
// Inner foot (buried) → strata up the inner face → crest → outer face → outer foot (buried).
const ROWS: Row[] = [
  { off: IN - 0.35, y: -1.4, abs: true },
  { off: IN, y: 0.15, abs: true },
  { off: IN + 0.12, y: 1.7, abs: true },
  { off: IN + 0.05, y: 3.4, abs: true },
  { off: IN + 0.6, y: 3.75, abs: true }, // ledge
  { off: IN + 0.75, y: 0.4, abs: false },
  { off: IN + 1.3, y: 0.43, abs: false }, // ledge
  { off: IN + 1.45, y: 0.68, abs: false },
  { off: IN + 2.0, y: 0.72, abs: false }, // ledge
  { off: IN + 2.55, y: 0.95, abs: false },
  { off: 6.4, y: 1.0, abs: false },
  { off: 8.6, y: 0.96, abs: false },
  { off: 10.6, y: 0.66, abs: false },
  { off: 11.9, y: 0.3, abs: false },
  { off: 12.4, y: 0.05, abs: true },
  { off: 12.8, y: -1.4, abs: true },
];
/** Rows of the doorway recess (pushed back into the rock at a nook). */
const NOOK_ROWS = 4;
const NOOK_DEPTH = 3.4;
const NOOK_HALF = 1.05;

export type Nook = { id: string; a: number; prize: "coins" | "heart" | "owl"; coins: number };
/** Cracked doorway patches on the inner face, away from the gates. */
export const NOOKS: Nook[] = [
  { id: "cw-west", a: 2.55, prize: "coins", coins: 40 },
  { id: "cw-southwest", a: -2.35, prize: "heart", coins: 10 },
  { id: "cw-southeast", a: -0.95, prize: "coins", coins: 25 },
  { id: "cw-north", a: 1.18, prize: "owl", coins: 15 },
];
const nookFlag = (n: Nook) => `meadow:${n.id}`;
const prizeFlag = (n: Nook) => `meadow:${n.id}:prize`;
export const nookOpen = (n: Nook) => isChestOpen(nookFlag(n));

function hash(i: number, j: number) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
function ringNoise(t: number, n: number, seed: number) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash(((i % n) + n) % n, seed);
  const b = hash((((i + 1) % n) + n) % n, seed);
  return a + (b - a) * u;
}

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** Metres along the edge between two angles (at the inner face). */
function arcM(a: number, b: number) {
  return Math.abs(angDiff(a, b)) * (fieldEdgeR(Math.cos(b), Math.sin(b)) + IN);
}
function inGate(a: number) {
  // Run 158 b29: the ring stops where a gate's wall-path rock block (wallPathArt) takes over.
  // Run 177 CLIFFS: the ring's cut end now sits 1.8 m inside the path block (was 0.6), so the two never leave a slit.
  return FIELD_GATES.some((g) => arcM(a, g.a) < PATH_CUT - 1.8) || GATE_HALF < 0;
}
function nookOf(a: number) {
  return NOOKS.find((n) => arcM(a, n.a) < NOOK_HALF + 0.2) ?? null;
}

// Warm brown/tan canyon rock (OoT reference): darker at the foot, strata bands, small per-vertex variation.
const C_FOOT = new THREE.Color("#6a5238");
const C_MID = new THREE.Color("#8e7350");
const C_HIGH = new THREE.Color("#a48862");
const C_BAND = new THREE.Color("#6a5238");
const C_TOP = new THREE.Color("#8a7252");

let rockTex177: THREE.Texture | null = null;
/** Smooth value noise on a wrapping grid (period p). */
function vnoise(x: number, y: number, p: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const h = (i: number, j: number) => hash((((i % p) + p) % p) + seed * 131, ((j % p) + p) % p);
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
/** A 256px tiling canyon-rock texture: soft blotchy multi-octave noise, faint wavy strata and a few dark crevices
 *  (multiplies the vertex colour). */
export function canyonTex() {
  if (rockTex177 || typeof document === "undefined") return rockTex177;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      let n = 0;
      n += vnoise(u * 4, v * 4, 4, 1) * 0.4;
      n += vnoise(u * 8, v * 8, 8, 2) * 0.24;
      n += vnoise(u * 16, v * 16, 16, 3) * 0.18;
      n += vnoise(u * 32, v * 32, 32, 4) * 0.12;
      n += vnoise(u * 64, v * 64, 64, 5) * 0.08;
      // Run 177 CLIFF_SOLID: blotchy rock grain + sparse crevices (not smear-stripe strata).
      const blot = (vnoise(u * 5.5, v * 4.2, 8, 7) - 0.5) * 0.1;
      const blot2 = (vnoise(u * 11, v * 9, 16, 11) - 0.5) * 0.06;
      const r = Math.abs(vnoise(u * 3.5, v * 5.5, 4, 9) * 2 - 1);
      const r2 = Math.abs(vnoise(u * 7.2 + 0.3, v * 3.1, 8, 13) * 2 - 1);
      const crev = (r < 0.022 ? (0.022 - r) * 4.5 : 0) + (r2 < 0.016 ? (0.016 - r2) * 3.2 : 0);
      // Faint broken ledge chips only where blot is high — never continuous bands.
      const chipGate = Math.max(0, vnoise(u * 2.2, v * 2.8, 4, 17) - 0.62);
      const chip = chipGate * Math.max(0, 0.04 - Math.abs(((v * 9 + vnoise(u * 2, v, 4, 19) * 0.4) % 1) - 0.5)) * 2.5;
      const val = Math.min(1.06, Math.max(0.5, 0.74 + (n - 0.5) * 0.38 + blot + blot2 - crev - chip));
      const k = (y * S + x) * 4;
      img.data[k] = Math.min(255, val * 238);
      img.data[k + 1] = Math.min(255, val * 228);
      img.data[k + 2] = Math.min(255, val * 214);
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  rockTex177 = t;
  return t;
}

function buildRing() {
  const perim = 2 * Math.PI * Math.sqrt((CASTLE_FIELD.rx ** 2 + CASTLE_FIELD.rz ** 2) / 2);
  const N = Math.round(perim / STEP);
  const cols: { a: number; skip: boolean }[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI;
    cols.push({ a, skip: inGate(a) });
  }
  // Rotate so index 0 is a skipped column (runs never wrap).
  const first = cols.findIndex((c) => c.skip);
  const ordered = first >= 0 ? [...cols.slice(first), ...cols.slice(0, first)] : cols;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const nr = ROWS.length;
  const vert = (a: number, ci: number, ri: number, arc: number) => {
    const row = ROWS[ri]!;
    // Run 158 b19: the cliff the castle is set into stands taller (frames the keep's back).
    const H = 15 + ringNoise((ci / N) * 64, 64, 3) * 5 + ringNoise((ci / N) * 260, 260, 9) * 1.6 + castleDent(a) * 9;
    const nook = nookOf(a);
    const recess = nook && ri < NOOK_ROWS ? NOOK_DEPTH * Math.max(0, 1 - Math.max(0, arcM(a, nook.a) - NOOK_HALF + 0.6) / 0.8) : 0;
    const jit = row.abs && row.y < 0 ? 0 : 1;
    const off = row.off + recess + (hash(ci, ri * 7 + 1) - 0.5) * 0.28 * jit; // CLIFF_SOLID: tighter face, fewer slits
    const p = fieldEdgePoint(a, off);
    const gIn = heightAt(fieldEdgePoint(a, IN).x, fieldEdgePoint(a, IN).z);
    const gOut = heightAt(fieldEdgePoint(a, 12.6).x, fieldEdgePoint(a, 12.6).z);
    const g = row.off > 7 ? gOut : gIn;
    const top = Math.max(gIn, gOut);
    let y = row.abs ? g + row.y : top + row.y * H;
    if (!row.abs || row.y > 0.5) y += (hash(ci * 3 + 5, ri) - 0.5) * 0.7 * jit;
    pos.push(p.x, y, p.z);
    const h = (y - gIn) / H;
    c.copy(C_FOOT).lerp(C_MID, Math.min(1, Math.max(0, h * 1.8)));
    if (h > 0.55) c.lerp(C_HIGH, Math.min(1, (h - 0.55) * 2.2));
    if (ri >= 9 && ri <= 11) c.lerp(C_TOP, 0.5);
    // Run 177 CLIFF_SOLID: faint blotch only (was strong sine bands = mud stripes).
    const blot = ringNoise((ci / N) * 40, 40, 5) - 0.5;
    if (blot > 0.28) c.lerp(C_BAND, 0.1);
    c.offsetHSL(0, 0, (hash(ci, ri) - 0.5) * 0.05);
    col.push(c.r, c.g, c.b);
    uv.push(arc / 16, y / 12);
  };
  let run: number[] = [];
  const flush = () => {
    if (run.length < 2) {
      run = [];
      return;
    }
    const base = pos.length / 3;
    run.forEach((ci, k) => {
      for (let ri = 0; ri < nr; ri++) vert(ordered[ci]!.a, ci + first, ri, k * STEP);
    });
    for (let k = 0; k < run.length - 1; k++) {
      for (let ri = 0; ri < nr - 1; ri++) {
        const a0 = base + k * nr + ri;
        const b0 = base + (k + 1) * nr + ri;
        // Faces point into the field on the inner face (rows run inner → outer).
        idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1);
      }
    }
    // Close both cut ends (the gate canyons): fan from the profile's middle.
    for (const [k, flip] of [[0, true], [run.length - 1, false]] as const) {
      const s = base + k * nr;
      let cx = 0,
        cy = 0,
        cz = 0;
      for (let ri = 0; ri < nr; ri++) {
        cx += pos[(s + ri) * 3]!;
        cy += pos[(s + ri) * 3 + 1]!;
        cz += pos[(s + ri) * 3 + 2]!;
      }
      const m = pos.length / 3;
      pos.push(cx / nr, (cy / nr) * 0.6 + pos[(s + 9) * 3 + 1]! * 0.4, cz / nr);
      c.copy(C_MID);
      col.push(c.r, c.g, c.b);
      uv.push(0.5, cy / nr / 7);
      for (let ri = 0; ri < nr - 1; ri++) {
        if (flip) idx.push(m, s + ri + 1, s + ri);
        else idx.push(m, s + ri, s + ri + 1);
      }
    }
    run = [];
  };
  ordered.forEach((cc, ci) => {
    if (cc.skip) flush();
    else run.push(ci);
  });
  flush();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  // Run 177 CLIFFS: one subdivision pushed by smooth 3-D noise breaks the straight per-column fluting (it read as
  // vertical smear stripes) into bulges, shelves and gullies. Shared edges move together (no cracks) and the foot
  // is held on the ground so walking bounds don't change.
  const rough = subdivideRock(geo.toNonIndexed(), { levels: 1, amp: 0.85, freq: 0.11, ground: heightAt });
  geo.dispose();
  smoothByPosition(rough, 44);
  rough.computeBoundingSphere();
  return rough;
}

/** Nook frame in world space: the doorway's centre on the inner face, its inward (into the rock) unit vector and yaw. */
function nookFrame(n: Nook) {
  const p = fieldEdgePoint(n.a, IN);
  const q = fieldEdgePoint(n.a, IN + 1);
  const ox = q.x - p.x;
  const oz = q.z - p.z;
  const l = Math.hypot(ox, oz) || 1;
  return { x: p.x, z: p.z, y: heightAt(p.x, p.z), ox: ox / l, oz: oz / l, yaw: Math.atan2(ox, oz) };
}

/** Called from explodeAt: a bomb near a cracked doorway blows it open (saved). */
export function blastCanyonNook(x: number, z: number) {
  for (const n of NOOKS) {
    if (nookOpen(n)) continue;
    const f = nookFrame(n);
    if (Math.hypot(x - f.x, z - f.z) > 3.2) continue;
    markChestOpen(nookFlag(n));
    nookBurst.set(n.id, 0);
    sfx.grind();
    secretFound(nookFlag(n));
    live.listen = "The cracked rock falls in. There's a hollow behind it.";
  }
}
const nookBurst = new Map<string, number>();

/** How far past the inner face the hero may step here (an open nook lets him in). */
export function nookReach(x: number, z: number) {
  for (const n of NOOKS) {
    if (!nookOpen(n)) continue;
    const f = nookFrame(n);
    const dx = x - f.x;
    const dz = z - f.z;
    const into = dx * f.ox + dz * f.oz;
    const side = -dx * f.oz + dz * f.ox;
    if (Math.abs(side) < NOOK_HALF - 0.35 && into > -2 && into < NOOK_DEPTH) return NOOK_DEPTH - 0.6;
  }
  return 0;
}

let caveG: THREE.BufferGeometry | null = null;
/** Upper half of a lumpy ellipsoid seen from inside: the nook's cave. Vertex colours fade from the lit mouth to a dark back. */
function caveGeo() {
  if (caveG) return caveG;
  const g = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const c = new THREE.Color();
  const mouth = new THREE.Color("#a08462");
  const back = new THREE.Color("#4a3826");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const bump = 1 + Math.sin(x * 7.1 + z * 3.3) * 0.07 + Math.sin(y * 9.2 + x * 4.1) * 0.05 + Math.sin(z * 11.3 - y * 5.7) * 0.04;
    const k = y < 0.02 ? 1 : bump;
    p.setXYZ(i, x * NOOK_HALF * k, y * 3.0 * k, z * NOOK_DEPTH * 0.52 * k);
    const depth = Math.min(1, Math.max(0, (z + 1) / 2));
    c.copy(mouth).lerp(back, 0.15 + depth * 0.6);
    col.push(c.r, c.g, c.b);
  }
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.5);
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  caveG = g;
  return g;
}

function NookView({ n }: { n: Nook }) {
  const f = useMemo(() => nookFrame(n), [n]);
  const plug = useRef<THREE.Group>(null);
  const hole = useRef<THREE.Group>(null);
  const prize = useRef<THREE.Group>(null);
  const debris = useRef<THREE.Group>(null);
  const crackTone = useMemo(() => lamb("#8c7150", { flat: true }), []);
  useFrame((_, dt) => {
    const open = nookOpen(n);
    if (plug.current) plug.current.visible = !open;
    if (hole.current) hole.current.visible = open;
    const got = isChestOpen(prizeFlag(n));
    if (prize.current) {
      prize.current.visible = open && !got;
      if (n.prize === "owl") prize.current.rotation.y += dt * 1.6;
    }
    // Debris: chunks fly out of the doorway for a second after the blast, then settle as rubble.
    const t0 = nookBurst.get(n.id);
    if (debris.current) {
      debris.current.visible = open;
      if (t0 !== undefined) {
        const t = Math.min(1, t0 + dt);
        nookBurst.set(n.id, t);
        debris.current.children.forEach((ch, i) => {
          const a = (i / 7) * Math.PI - Math.PI / 2;
          const u = Math.min(1, t * 1.6);
          ch.position.set(Math.sin(a) * 1.4 * u, Math.max(0.12, 1.6 * (1 - u) + Math.sin(u * Math.PI) * 1.2), -0.6 - Math.cos(a) * 1.2 * u);
        });
        if (t >= 1) nookBurst.delete(n.id);
      }
    }
    if (open && !got && !live.house) {
      const dx = live.x - (f.x + f.ox * 2.2);
      const dz = live.z - (f.z + f.oz * 2.2);
      if (Math.hypot(dx, dz) < 1.6) {
        markChestOpen(prizeFlag(n));
        const st = useGame.getState();
        if (n.prize === "heart") useGame.setState({ hp: playerMaxHp(st.xp, st.outfit, st.heartsExtra ?? 0), coins: st.coins + n.coins });
        else useGame.setState({ coins: st.coins + n.coins });
        sfx.secretFound();
        live.banner =
          n.prize === "heart" ? `A spring of warm air. Hearts full! +${n.coins} coins` : n.prize === "owl" ? `A stone owl winks at you. "Hoo found me?" +${n.coins} coins` : `A stash in the rock! +${n.coins} coins`;
        live.bannerMs = 2800;
      }
    }
  });
  return (
    <group position={[f.x, f.y, f.z]} rotation={[0, f.yaw, 0]}>
      {/* Closed: a recessed doorway of lighter, cracked rock (the same cue everywhere). Local +z runs into the rock. */}
      <group ref={plug}>
        <mesh position={[0, 1.6, 0.55]} castShadow receiveShadow>
          <boxGeometry args={[NOOK_HALF * 2 + 0.2, 3.4, 1.0]} />
          {crackTone}
        </mesh>
        {[
          [0, 2.4, 0.5, 0.9, 0.0],
          [-0.25, 1.7, 0.5, 0.7, 0.9],
          [0.3, 1.1, 0.45, 0.8, -0.7],
          [-0.1, 0.5, 0.5, 0.6, 0.4],
          [0.45, 2.0, 0.6, 0.5, -1.2],
          [-0.55, 2.6, 0.4, 0.5, 1.1],
        ].map(([x, y, w, h, r], i) => (
          <mesh key={i} position={[x!, y!, 0.03]} rotation={[0, 0, r!]}>
            <boxGeometry args={[0.07, h! * 1.4, 0.06]} />
            <meshBasicMaterial color="#2a1e14" />
          </mesh>
        ))}
        {/* Doorway arch rim, a shade darker, so the shape reads from across the field. */}
        <mesh position={[0, 3.35, 0.02]}>
          <boxGeometry args={[NOOK_HALF * 2 + 0.5, 0.28, 0.2]} />
          {lamb("#5e4a34", { flat: true })}
        </mesh>
      </group>
      {/* Open: a dark hollow (floor, walls, back, roof) with rubble and the prize. */}
      <group ref={hole} visible={false}>
        {/* Run 158: a real little rock cave (lumpy dome, dirt floor, a few stones), lit warm at the mouth and dark at the back. */}
        <mesh geometry={caveGeo()} position={[0, 0, NOOK_DEPTH * 0.55]}>
          <meshLambertMaterial vertexColors map={canyonTex()} side={THREE.BackSide} emissive="#3a2a1c" />
        </mesh>
        <mesh position={[0, 0.03, NOOK_DEPTH * 0.55]} rotation={[-Math.PI / 2, 0, 0]} scale={[NOOK_HALF * 0.98, NOOK_DEPTH * 0.5, 1]}>
          <circleGeometry args={[1, 20]} />
          {lamb("#5a4532")}
        </mesh>
        {[
          [-0.6, 2.6, 0.22],
          [0.55, 2.9, 0.28],
          [-0.45, 1.3, 0.16],
          [0.7, 1.7, 0.14],
        ].map(([x, z, r], i) => (
          <mesh key={i} position={[x!, r! * 0.6, z!]} rotation={[i, i * 1.3, 0]}>
            <dodecahedronGeometry args={[r!, 1]} />
            {lamb(i % 2 ? "#6a5238" : "#7c6446", { kind: "stone" })}
          </mesh>
        ))}
      </group>
      <group ref={debris} visible={false}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[(i - 3) * 0.4, 0.15, -0.8]} rotation={[i, i * 2, 0]} castShadow>
            <dodecahedronGeometry args={[0.22 + (i % 3) * 0.08, 0]} />
            {lamb(i % 2 ? "#7c6446" : "#8c7150", { flat: true })}
          </mesh>
        ))}
      </group>
      <group ref={prize} position={[0, 0.9, 2.2]} visible={false}>
        {n.prize === "owl" ? (
          <>
            <mesh>
              <sphereGeometry args={[0.38, 14, 10]} />
              {lamb("#9a8e7a", { kind: "stone" })}
            </mesh>
            {[-0.13, 0.13].map((x) => (
              <mesh key={x} position={[x, 0.1, -0.33]}>
                <sphereGeometry args={[0.09, 10, 8]} />
                <meshBasicMaterial color="#ffd860" />
              </mesh>
            ))}
          </>
        ) : (
          // Run 158 FREE_RUPEES: a small treasure chest, not a loose floating gem.
          <group position={[0, -0.62, 0]}>
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.86, 0.5, 0.58]} />
              {lamb("#7a4a26", { kind: "wood" })}
            </mesh>
            <mesh position={[0, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.29, 0.29, 0.86, 14, 1, false, 0, Math.PI]} />
              {lamb("#8a5630", { kind: "wood" })}
            </mesh>
            {[-0.3, 0.3].map((x) => (
              <mesh key={x} position={[x, 0.42, 0]}>
                <boxGeometry args={[0.07, 0.62, 0.62]} />
                {lamb(n.prize === "heart" ? "#d0506a" : "#d8b040", { kind: "metal" })}
              </mesh>
            ))}
            <mesh position={[0, 0.46, -0.3]}>
              <boxGeometry args={[0.12, 0.14, 0.04]} />
              {lamb("#e8c860", { kind: "metal" })}
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}


/**
 * Run 158 b29 WALL_PATHS: each gate's rock block, one displaced grid per gate. The rock stands full cliff height
 * (16 m+, taller by the castle) everywhere except the bent path, whose floor is bare dusty rock just above the
 * ground. Its ends run on inside the ring's closed cut ends, so ring and block read as one wall.
 */
function buildPaths() {
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const floorC = new THREE.Color("#9a8464");
  const STEPG = 0.34;
  for (const f of pathFrames()) {
    const s0 = -PATH_CUT;
    const ns = Math.ceil((PATH_CUT * 2) / STEPG);
    const nr = Math.ceil((PATH_R1 - PATH_R0 + 0.6) / STEPG);
    const base = pos.length / 3;
    for (let i = 0; i <= ns; i++) {
      for (let j = 0; j <= nr; j++) {
        // Full height out to the block ends (they sit inside the ring's shell), dropping only in the last 0.5 m.
        const sRaw = s0 + i * STEPG;
        const r = PATH_R0 - 0.3 + j * STEPG;
        const sEval = Math.sign(sRaw) * Math.min(Math.abs(sRaw), PATH_CUT - 0.55);
        const nz = ringNoise((sRaw + 40) * 0.35, 64, 11) * 3.2 + ringNoise((r + 40) * 0.9, 64, 13) * 1.2 - 1.6;
        let h = blockHeight(f, sEval, r, nz);
        if (Math.abs(sRaw) > PATH_CUT - 0.5) h *= Math.max(0, (PATH_CUT - Math.abs(sRaw)) / 0.5);
        const w = toWorld(f, sRaw, r);
        const g = heightAt(w.x, w.z);
        const jit = h > 1.5 ? (hash(i * 7 + 3, j * 13 + 1) - 0.5) * 0.15 : 0; // Run 177 CLIFFS: less per-vertex comb
        const y = g + (h > 0.08 ? h + jit : 0.06);
        const wx = w.x;
        const wz = w.z;
        pos.push(wx, y, wz);
        const hh = h / f.hTop;
        if (h < 0.3) c.copy(floorC).offsetHSL(0, 0, (hash(i * 3, j * 7) - 0.5) * 0.06);
        else {
          c.copy(C_FOOT).lerp(C_MID, Math.min(1, hh * 1.8));
          if (hh > 0.55) c.lerp(C_HIGH, Math.min(1, (hh - 0.55) * 2.2));
          const blot = (nz / 4) - 0.1;
          if (blot > 0.25) c.lerp(C_BAND, 0.1);
          // Run 177 CLIFFS: no per-vertex lightness hash on the rock — each wall column is one tall sliver, so it
          // painted a vertical stripe per column. The triplanar rock material carries the grain instead.
        }
        col.push(c.r, c.g, c.b);
        uv.push((sRaw + r) / 9, y / 9);
      }
    }
    const row = nr + 1;
    // Run 177 CLIFFS: the path walls are a heightfield on an (s, r) grid, so where the S-bend runs diagonal the wall
    // stepped cell by cell into thin vertical fins (comb streaks, "paper strips" with dark slits). Two relax passes
    // over the rock vertices (never the floor) round those steps into one continuous wall surface.
    {
      const n = (ns + 1) * row;
      const isRock = new Uint8Array(n);
      for (let k = 0; k < n; k++) {
        const vi = base + k;
        const wx = pos[vi * 3]!, wy = pos[vi * 3 + 1]!, wz = pos[vi * 3 + 2]!;
        isRock[k] = wy - heightAt(wx, wz) > 0.3 ? 1 : 0;
      }
      const ys = new Float32Array(n);
      for (let pass = 0; pass < 2; pass++) {
        for (let k = 0; k < n; k++) ys[k] = pos[(base + k) * 3 + 1]!;
        for (let i = 1; i < ns; i++)
          for (let j = 1; j < nr; j++) {
            const k = i * row + j;
            if (!isRock[k]) continue;
            const avg = (ys[k - 1]! + ys[k + 1]! + ys[k - row]! + ys[k + row]!) * 0.25;
            pos[(base + k) * 3 + 1] = ys[k]! * 0.4 + avg * 0.6;
          }
      }
    }
    for (let i = 0; i < ns; i++) {
      for (let j = 0; j < nr; j++) {
        const a = base + i * row + j;
        const b = a + row;
        // Up-facing (s x r runs clockwise seen from above).
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  // Run 177 CLIFFS: crisp normals at the wall/floor crease (averaged normals smeared the wall shading and its
  // triplanar rock into the floor); gentle facets stay soft.
  // Then the same noise push as the ring: the per-row heightfield walls read as vertical comb streaks.
  const flat = subdivideRock(geo.toNonIndexed(), { levels: 1, amp: 0.7, freq: 0.13, ground: heightAt });
  geo.dispose();
  smoothByPosition(flat, 78);
  flat.computeBoundingSphere();
  return flat;
}

export function CanyonRing() {
  const geo = useMemo(buildRing, []);
  const paths = useMemo(buildPaths, []);
  const gatePlugs = useMemo(() => {
    const out: { k: string; pos: [number, number, number]; ry: number; size: [number, number, number]; v: number }[] = [];
    for (const f of pathFrames()) {
      for (const sd of [-1, 1]) {
        const rc = 7.2;
        const w = toWorld(f, sd * 7.7, rc);
        const g = heightAt(w.x, w.z);
        const H = f.hTop * 0.9;
        out.push({ k: `${f.g.id}${sd}`, pos: [w.x, g + H * 0.3, w.z], ry: Math.atan2(-f.tz, f.tx), size: [2.3, H * 0.95, 7.2], v: sd > 0 ? 2 : 4 });
      }
    }
    return out;
  }, []);
  return (
    <group userData={{ noCull: true }}>
      {/* Run 177 CLIFFS: triplanar cracked-rock material (world-position mapped). The old UV map stretched down the
          near-vertical heightfield walls of the gate paths into blurry vertical smears. */}
      <mesh geometry={geo} castShadow receiveShadow>
        <primitive object={rockDetailMaterial(0.075, 1.2)} attach="material" />
      </mesh>
      <mesh geometry={paths} castShadow receiveShadow>
        <primitive object={rockDetailMaterial(0.075, 1.2)} attach="material" />
      </mesh>
      {/* Run 191 PLACE_LOOK: seal the thin sky slit where a gate's rock block meets the ring's cut end. Hidden solid
          plugs that overlap both (buried in the rock, never in the walking path). */}
      {gatePlugs.map((pl) => (
        <mesh key={pl.k} geometry={rockGeo(1, pl.v)} position={pl.pos} rotation={[0, pl.ry, 0]} scale={pl.size} castShadow receiveShadow>
          <primitive object={rockSolidMaterial("#8a7252", 0.075, 1.2)} attach="material" />
        </mesh>
      ))}
      {NOOKS.map((n) => (
        <NookView key={n.id} n={n} />
      ))}
    </group>
  );
}

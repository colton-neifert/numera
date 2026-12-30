import { oakScatterClearsTree } from "./oakScatterPaths";
import { payOnce } from "./discovery";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { useEasedJoints } from "./lush/motion";
import { LizardArm, LizardHead, LizardKit, LizardLeg, LizardSpear, LizardTail, LizardTorso } from "./lush/lizard";
import { LushTree, trunkRadius, treeTop, PINE_VARIANTS, BUSH_VARIANTS, OAK_VARIANTS, SHAPE_VARIANTS, type TreeKind } from "./lush/trees";
import { chopFx, dropBundle } from "./treeChop";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, ROCKS, TREES, vWorld, rockGone, blownRocks, type TreeSpot, treeSolids } from "./field";
import { live } from "./live";
import { sparkleListers } from "./sparkSpotsRegistry";
import { offerPickup } from "../groundPickup";
import { GRAB_T } from "./grabPose";
import { sfx } from "../audio";
import { useGame } from "../store";
import { revealItem } from "../items";
import { fangTrait, isRegionalFang, type FangTrait } from "./fangTypes";

import { lamb as stdLamb, GroundBlob, type MatKind } from "./mats";

function lamb(color: string, opts?: { emissive?: string; emit?: number; flat?: boolean; map?: THREE.Texture | null; kind?: MatKind; opacity?: number }) {
  return stdLamb(color, { ...opts, rim: true, kind: opts?.kind ?? (opts?.flat ? "scale" : "default") });
}

export type FighterAct = "idle" | "hop" | "slam" | "hurt";
export type FangPose = "walk" | "idle" | "yell" | "hiss" | "tell" | "chase" | "gallop" | "swipe" | "guard" | "sit" | "lean" | "carry";
export type FangArm = "claw" | "sword" | "spear";

export function fangArm(kind: string, seed: number, guard = false): FangArm {
  if (guard || kind === "timesprout") return "spear";
  if (kind === "greenfang") return "claw"; // Run 152: the cage fang (green lizard, claws)
  if (kind.startsWith("greenfangsword")) return "sword"; // Run 150: the sword-carrying green fangs
  if (kind === "grayfang" || kind === "plusling" || kind === "umbral" || isRegionalFang(kind)) return "claw";
  if (kind === "nag" || kind === "leftover" || kind === "remainder" || kind === "warden") return "claw";
  const u = Math.abs(Math.sin(seed * 12.9898 + 78.23));
  if (u < 0.33) return "spear";
  if (u < 0.66) return "sword";
  return "claw";
}

/** Run 151 FANG_VARIETY (Payton): seeded, deterministic per foe. r(k) in [0,1). */
export function foeRand(seed: number, k: number) {
  return Math.abs(Math.sin((seed + 3) * 12.9898 + k * 78.233) * 43758.5453) % 1;
}
type Coat = ReturnType<typeof coatOf>;
function tintCoat(c: Coat, seed: number): Coat {
  const dh = (foeRand(seed, 11) - 0.5) * 0.05;
  const dl = (foeRand(seed, 12) - 0.5) * 0.1;
  const sh = (hex: string) => "#" + new THREE.Color(hex).offsetHSL(dh, 0, dl).getHexString();
  return { ...c, fur: sh(c.fur), shade: sh(c.shade), snout: sh(c.snout), dark: sh(c.dark) };
}
export function foeTusk(seed: number) {
  return { len: 0.07 + foeRand(seed, 6) * 0.09, curl: foeRand(seed, 7) * 0.55, spread: 0.06 + foeRand(seed, 8) * 0.04 };
}
/** Tusk root in the head group: [y, z] (snout is +z). */
/** Run 152 WOLF_REAR: rearing pitch (rad, nose up) and the hind-hip pivot [y, z] in the root group. */
const REAR_PITCH = -1.05;
const REAR_HIP: [number, number] = [0.8, -0.45];
const TUSK_HEAD = { wolf: [-0.07, 0.3], scaled: [-0.06, 0.24] } as const;
function FoeTusks({ len, curl, spread, y, z }: { len: number; curl: number; spread: number; y: number; z: number }) {
  return (
    <group position={[0, y, z]}>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * spread, len / 2, 0]} rotation={[-curl * 0.5, 0, -sd * curl]}>
          <coneGeometry args={[0.028, len, 5]} />
          <meshLambertMaterial color="#f4ecd8" />
        </mesh>
      ))}
    </group>
  );
}

function coatOf(kind: string, world?: string) {
  // Run 252: Far Tower shadow knights - the armored Fang in black-violet plate with purple eyes.
  if (world === "tower" && kind === "armoredfang") {
    return { fur: "#2c2838", belly: "#4c4460", dark: "#0e0a16", shade: "#1c1828", snout: "#3c3650", paw: "#16121e", eye: "#b070ff", scaled: false };
  }
  const regional = fangTrait(kind);
  if (regional) return regional.coat;
  const snow = world === "grave" || world === "spire";
  const meadow = !world || world === "meadow" || world === "grove" || world === "ridge" || world === "field";
  if (kind === "nag" || kind === "leftover" || kind === "remainder") {
    // Meadow raiders: green-brown monitor flanks, readable against grass.
    return { fur: "#3a6a34", belly: "#d8c890", dark: "#1a3018", shade: "#4a5430", snout: "#5a7a40", paw: "#2a4020", eye: "#ffe080", scaled: true };
  }
  if (kind === "umbral") {
    return { fur: "#7a746c", belly: "#d8d0c4", dark: "#2c2824", shade: "#4e4840", snout: "#c4bbb2", paw: "#2a2622", eye: "#ff5a38", scaled: false };
  }
  if (snow) {
    return { fur: "#9a9388", belly: "#d6cfc4", dark: "#3e3a34", shade: "#6a645c", snout: "#cfc6ba", paw: "#2e2c28", eye: "#ff2a28", scaled: false };
  }
  if (kind === "driplet" || world === "marsh" || world === "fen" || world === "lake") {
    return { fur: "#2e6e5c", belly: "#d0c490", dark: "#142e28", shade: "#1e4a3c", snout: "#3e7e6c", paw: "#245848", eye: "#88e0c8", scaled: true };
  }
  if (kind === "emberling" || world === "crater" || world === "hollow") {
    return { fur: "#8a4830", belly: "#d0b080", dark: "#4a2018", shade: "#7a3828", snout: "#9a5840", paw: "#7a3820", eye: "#e07040", scaled: true };
  }
  if (kind === "timesprout") {
    return { fur: "#3a6a28", belly: "#d4c890", dark: "#1a3014", shade: "#2a4a1c", snout: "#4a7a32", paw: "#243c18", eye: "#c8e070", scaled: true };
  }
  if (kind === "glyphite") {
    return { fur: "#6a6858", belly: "#c8b898", dark: "#2a2820", shade: "#4a4838", snout: "#8a8068", paw: "#3a3828", eye: "#e8d080", scaled: true };
  }
  if (kind === "greenfangsword2" || kind === "greenfang2") {
    return { fur: "#4e8a34", belly: "#e0d4a0", dark: "#22401a", shade: "#3a6a28", snout: "#6a9a48", paw: "#284620", eye: "#ffd060", scaled: true };
  }
  if (kind === "greenfangsword3" || kind === "greenfang3") {
    return { fur: "#2e6a40", belly: "#d0caa0", dark: "#143020", shade: "#245236", snout: "#4a7a58", paw: "#1a3422", eye: "#f0f080", scaled: true };
  }
  if (kind.startsWith("greenfang")) {
    // Run 152 (Payton): GREEN Fangs are the scaly LIZARD Fangs (the furry wolves stay gray). Lizard build, green scales.
    return { fur: "#3e7a3a", belly: "#d8d0a0", dark: "#1a3418", shade: "#2e5a2a", snout: "#5a8a48", paw: "#203a1c", eye: "#ffe070", scaled: true };
  }
  if (kind === "grayfang" || kind === "plusling") {
    // Soft wolf silhouette for fang-kin, not a scaled blob.
    return { fur: "#7b7e84", belly: "#e8e7e4", dark: "#2c2e33", shade: "#5a5d63", snout: "#c0bebb", paw: "#322e2a", eye: "#e8c060", scaled: false };
  }
  // Default meadow / overworld: green-brown lizardfolk.
  if (meadow) {
    return { fur: "#4a6a38", belly: "#dccaa0", dark: "#243820", shade: "#5a6a40", snout: "#6a8050", paw: "#2e3c22", eye: "#e8d070", scaled: true };
  }
  return { fur: "#7b7e84", belly: "#e8e7e4", dark: "#2c2e33", shade: "#5a5d63", snout: "#c0bebb", paw: "#322e2a", eye: "#e8c060", scaled: false };
}

function SlimTail({
  fur,
  dark,
  long,
  sway,
}: {
  fur: string;
  dark: string;
  long?: boolean;
  sway: RefObject<THREE.Group | null>;
}) {
  const h = long ? 1.15 : 0.92;
  return (
    <group ref={sway} position={[0, 0.7, -0.13]} rotation={[1.05, 0, 0]}>
      <mesh position={[0, -h * 0.48, 0]} rotation={[Math.PI, 0, 0]} castShadow>
        <coneGeometry args={[0.09, h, 10]} />
        {lamb(fur)}
      </mesh>
      <mesh position={[0, -h * 0.22, -0.02]} scale={[1.15, 0.4, 1.05]} castShadow>
        <sphereGeometry args={[0.07, 8, 6]} />
        {lamb(dark)}
      </mesh>
      <mesh position={[0, -h * 0.55, -0.03]} scale={[1.1, 0.38, 1]} castShadow>
        <sphereGeometry args={[0.055, 8, 6]} />
        {lamb(dark)}
      </mesh>
      <mesh position={[0, -h * 0.98, 0]} castShadow>
        <sphereGeometry args={[0.035, 8, 6]} />
        {lamb(dark)}
      </mesh>
    </group>
  );
}

const TUFT_GEO = (() => {
  // Run 146: a rounded teardrop lock (fat soft root, curved taper, blunt tip) turned on a lathe, 6 sides: a cone's
  // straight sides and needle tip read as spikes. Same unit height (root at 0, tip at 1).
  const prof = [[0, 0], [0.5, 0.06], [0.86, 0.2], [0.92, 0.34], [0.78, 0.52], [0.52, 0.72], [0.26, 0.9], [0.08, 0.99], [0, 1]].map(
    ([r, y]) => new THREE.Vector2(r, y),
  );
  const g = new THREE.LatheGeometry(prof, 6);
  g.computeVertexNormals();
  return g;
})();

type TuftBit = { p: [number, number, number]; q: [number, number, number, number]; s: [number, number, number]; c: string };

function tuftBits(
  samples: { x: number; y: number; z: number; nx: number; ny: number; nz: number; h: number; w: number; col: string }[],
) {
  const up = new THREE.Vector3(0, 1, 0);
  const n = new THREE.Vector3();
  const q = new THREE.Quaternion();
  return samples.map((s) => {
    n.set(s.nx, s.ny, s.nz).normalize();
    q.setFromUnitVectors(up, n);
    return { p: [s.x, s.y, s.z] as [number, number, number], q: q.toArray() as [number, number, number, number], s: [s.w, s.h, s.w * 0.42] as [number, number, number], c: s.col };
  });
}

function FurTufts({ bits }: { bits: TuftBit[] }) {
  return (
    <group>
      {bits.map((t, i) => (
        <mesh key={i} geometry={TUFT_GEO} position={t.p} quaternion={t.q} scale={t.s} castShadow>
          {lamb(t.c, { kind: "wool" })}
        </mesh>
      ))}
    </group>
  );
}

type TubePt = { c: [number, number, number]; a: number; b: number };

/** Run 146b: one smooth low-poly tube through elliptical rings (a = half-width across x, b = half-height in the
 * plane that holds the path), closed with a pole at each end, coloured per vertex. col(i, up) gets the ring index
 * and the cosine from the ring's "top" (1 top, -1 underside). */
function tubeGeo(pts: TubePt[], m: number, col: (i: number, up: number) => THREE.Color, caps: [number, number]) {
  const pos: number[] = [];
  const cols: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const n = pts.length;
  const X = new THREE.Vector3(1, 0, 0);
  const c = pts.map((q) => new THREE.Vector3(...q.c));
  for (let i = 0; i < n; i++) {
    const t = c[Math.min(n - 1, i + 1)]!.clone().sub(c[Math.max(0, i - 1)]!).normalize();
    const xp = X.clone().sub(t.clone().multiplyScalar(X.dot(t))).normalize();
    const nn = t.clone().cross(xp).normalize();
    for (let k = 0; k < m; k++) {
      const ang = (k / m) * Math.PI * 2;
      const q = c[i]!.clone().addScaledVector(xp, Math.sin(ang) * pts[i]!.a).addScaledVector(nn, Math.cos(ang) * pts[i]!.b);
      pos.push(q.x, q.y, q.z);
      // UVs so the shared wool texture tiles over the coat (without them it samples one flat texel).
      uvs.push((k / m) * 2, i / Math.max(1, n - 1));
      const cc = col(i, Math.cos(ang));
      cols.push(cc.r, cc.g, cc.b);
    }
  }
  const t0 = c[1]!.clone().sub(c[0]!).normalize();
  const t1 = c[n - 1]!.clone().sub(c[n - 2]!).normalize();
  const p0 = c[0]!.clone().addScaledVector(t0, -caps[0]);
  const p1 = c[n - 1]!.clone().addScaledVector(t1, caps[1]);
  pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  const e0 = col(0, 0), e1 = col(n - 1, 0);
  cols.push(e0.r, e0.g, e0.b, e1.r, e1.g, e1.b);
  uvs.push(0.5, 0, 0.5, 1);
  const i0 = n * m, i1 = n * m + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m;
      idx.push(i * m + k, (i + 1) * m + k, i * m + k2, i * m + k2, (i + 1) * m + k, (i + 1) * m + k2);
    }
  }
  for (let k = 0; k < m; k++) {
    const k2 = (k + 1) % m;
    idx.push(i0, k2, k, i1, (n - 1) * m + k, (n - 1) * m + k2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const smooth01 = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function wolfCoatMat() {
  return stdLamb("#ffffff", { kind: "wool", vertexColors: true, rim: true, side: THREE.DoubleSide });
}

/** Rump (-z) to chest (+z): a deep chest, a tucked waist, lean hips. */
const WOLF_TORSO: { z: number; cy: number; hh: number; hw: number }[] = [
  { z: -0.48, cy: 0.79, hh: 0.1, hw: 0.09 },
  { z: -0.4, cy: 0.79, hh: 0.15, hw: 0.135 },
  { z: -0.3, cy: 0.79, hh: 0.155, hw: 0.14 },
  { z: -0.18, cy: 0.8, hh: 0.13, hw: 0.12 },
  { z: -0.06, cy: 0.81, hh: 0.125, hw: 0.115 },
  { z: 0.07, cy: 0.79, hh: 0.17, hw: 0.135 },
  { z: 0.2, cy: 0.77, hh: 0.235, hw: 0.155 },
  { z: 0.33, cy: 0.79, hh: 0.24, hw: 0.155 },
  { z: 0.44, cy: 0.83, hh: 0.19, hw: 0.135 },
  { z: 0.52, cy: 0.87, hh: 0.11, hw: 0.09 },
];

/** Flame roots slightly inside the wolf's upper surface. Indices are shared across the one flame mesh. */
const wolfTorsoFlame = (index: number, ring: number) => {
  const r = WOLF_TORSO[ring]!;
  return { index, point: [0, r.cy + r.hh - 0.035, r.z] as [number, number, number] };
};
// The first four also cover the whole wolf when distance halves the number of flames.
const WOLF_TORSO_FLAMES = { flameAnchors: [wolfTorsoFlame(1, 6), wolfTorsoFlame(4, 2), wolfTorsoFlame(5, 8), wolfTorsoFlame(7, 4)] };
const WOLF_NECK_FLAMES = {
  flameAnchors: [
    { index: 2, point: [0, 0.985, 0.39] as [number, number, number] },
    { index: 6, point: [0, 1.02, 0.435] as [number, number, number] },
  ],
};
const WOLF_HEAD_FLAMES = { flameAnchors: [{ index: 0, point: [0, 0.115, -0.035] as [number, number, number] }] };
const WOLF_TAIL_FLAMES = { flameAnchors: [{ index: 3, point: [0, -0.08, -0.045] as [number, number, number] }] };

function WolfBody({ fur, dark, belly, highlight = false }: { fur: string; dark: string; belly: string; highlight?: boolean }) {
  // Run 146b: one smooth torso (was chest ball + waist capsule + hip ball, which read as lumps) with the wolf
  // colouring painted on: dark saddle along the back, grey flanks, pale belly and throat.
  const geo = useMemo(() => {
    const F = new THREE.Color(fur), D = new THREE.Color(dark), B = new THREE.Color(belly);
    const torso = tubeGeo(
      WOLF_TORSO.map((r) => ({ c: [0, r.cy, r.z], a: r.hw, b: r.hh })),
      12,
      (i, up) => {
        const z = WOLF_TORSO[i]!.z;
        const saddle = smooth01(-0.05, 0.5, up) * smooth01(-0.48, -0.32, z) * (1 - smooth01(0.4, 0.52, z));
        const pale = smooth01(-0.15, -0.6, up);
        const c = F.clone().lerp(D, saddle * 0.8).lerp(B, pale * 0.92);
        if (highlight) {
          // Lavender streaks along the Hollow Warden's upper flanks.
          const streak = Math.max(0, 1 - Math.abs(Math.abs(up) - 0.45) / 0.3) * (up > 0 ? 1 : 0);
          c.lerp(new THREE.Color("#a987c4"), streak * (0.45 + 0.25 * Math.sin(i * 1.7) ** 2));
        }
        return c;
      },
      [0.07, 0.05],
    );
    const neck = tubeGeo(
      [
        { c: [0, 0.84, 0.38], a: 0.13, b: 0.16 },
        { c: [0, 0.95, 0.5], a: 0.115, b: 0.13 },
        { c: [0, 1.04, 0.6], a: 0.095, b: 0.1 },
      ],
      10,
      (_i, up) => F.clone().lerp(D, smooth01(0.4, 0.9, up) * 0.6).lerp(B, smooth01(-0.2, -0.7, up) * 0.9),
      [0.04, 0.04],
    );
    return { torso, neck };
  }, [fur, dark, belly, highlight]);
  return (
    <group>
      <mesh geometry={geo.torso} castShadow userData={WOLF_TORSO_FLAMES}>
        {wolfCoatMat()}
      </mesh>
      <mesh geometry={geo.neck} castShadow userData={WOLF_NECK_FLAMES}>
        {wolfCoatMat()}
      </mesh>
    </group>
  );
}

/** Run 146b: smooth tapered legs. Front: one shape shoulder-elbow-wrist. Hind: the thigh (moves with the hip pivot);
 * the shin group carries the hock bend back and the cannon down to the paw (the dog-leg). */
const FRONT_LEG: TubePt[] = [
  { c: [0, 0.1, -0.01], a: 0.08, b: 0.1 },
  { c: [0, -0.08, -0.03], a: 0.068, b: 0.08 },
  { c: [0, -0.26, 0], a: 0.054, b: 0.06 },
  { c: [0, -0.44, 0.01], a: 0.044, b: 0.047 },
  { c: [0, -0.54, 0.03], a: 0.04, b: 0.043 },
];
const HIND_THIGH: TubePt[] = [
  { c: [0, 0.1, 0], a: 0.095, b: 0.13 },
  { c: [0, -0.06, 0.04], a: 0.085, b: 0.12 },
  { c: [0, -0.22, 0.07], a: 0.058, b: 0.07 },
  { c: [0, -0.3, 0.08], a: 0.05, b: 0.055 },
];
const HIND_SHIN: TubePt[] = [
  { c: [0, 0.02, 0], a: 0.048, b: 0.052 },
  { c: [0, -0.15, -0.09], a: 0.04, b: 0.045 },
  { c: [0, -0.25, -0.07], a: 0.033, b: 0.036 },
  { c: [0, -0.29, -0.05], a: 0.032, b: 0.034 },
];

function WolfLeg({ part, fur, light }: { part: "front" | "thigh" | "shin"; fur: string; light: string }) {
  const geo = useMemo(() => {
    const F = new THREE.Color(fur), L = new THREE.Color(light);
    const pts = part === "front" ? FRONT_LEG : part === "thigh" ? HIND_THIGH : HIND_SHIN;
    const n = pts.length;
    return tubeGeo(
      pts,
      9,
      (i) => (part === "shin" ? L.clone() : F.clone().lerp(L, part === "front" ? smooth01(0.8, n - 1.5, i) : smooth01(1.5, n - 1, i) * 0.6)),
      part === "front" ? [0.05, 0.02] : part === "thigh" ? [0.06, 0.03] : [0.03, 0.02],
    );
  }, [part, fur, light]);
  const lock = useMemo(
    () =>
      part === "thigh"
        ? tuftBits([
            // Back of the thigh: two long locks lying down the "trousers".
            { x: 0, y: 0.02, z: -0.1, nx: 0, ny: -1, nz: -0.32, h: 0.2, w: 0.13, col: fur },
            { x: 0, y: -0.1, z: -0.07, nx: 0, ny: -1, nz: -0.2, h: 0.16, w: 0.1, col: fur },
          ])
        : null,
    [part, fur],
  );
  return (
    <group>
      <mesh geometry={geo} castShadow>
        {wolfCoatMat()}
      </mesh>
      {lock ? <FurTufts bits={lock} /> : null}
    </group>
  );
}

function wolfTailGeo(fur: string, dark: string) {
  const prof = [[0.04, 0.02], [0.075, -0.08], [0.11, -0.24], [0.128, -0.42], [0.108, -0.6], [0.064, -0.76], [0.014, -0.87], [0, -0.88]];
  const segs = 8;
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  const p = g.attributes.position as THREE.BufferAttribute;
  const np = prof.length;
  const F = new THREE.Color(fur), D = new THREE.Color(dark);
  const cols: number[] = [];
  for (let v = 0; v < p.count; v++) {
    const seg = Math.floor(v / np);
    // Alternate segments a little thinner: a soft fluted brush silhouette rather than a smooth rod.
    const k = seg % 2 ? 0.86 : 1;
    p.setX(v, p.getX(v) * k);
    p.setZ(v, p.getZ(v) * k);
    const c = F.clone().lerp(D, smooth01(-0.58, -0.72, p.getY(v)) * 0.9);
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function WolfTail({
  fur,
  dark,
  sway,
}: {
  fur: string;
  dark: string;
  shade?: string;
  sway: RefObject<THREE.Group | null>;
}) {
  // Run 146b: one tapered bushy brush (fat in the middle, dark tip), held low toward the hocks.
  const geo = useMemo(() => wolfTailGeo(fur, dark), [fur, dark]);
  return (
    <group ref={sway} position={[0, 0.86, -0.46]} rotation={[0.62, 0, 0]}>
      <mesh geometry={geo} castShadow userData={WOLF_TAIL_FLAMES}>
        {wolfCoatMat()}
      </mesh>
    </group>
  );
}

function WolfCheeks({ belly }: { belly: string }) {
  // Run 146b: pale cheek tufts swept back off the jaw (the wolf face mask).
  const bits = useMemo(
    () =>
      tuftBits(
        [-1, 1].map((sd) => ({ x: sd * 0.15, y: -0.05, z: 0.03, nx: sd * 0.55, ny: -0.35, nz: -1, h: 0.13, w: 0.09, col: belly })),
      ),
    [belly],
  );
  return <FurTufts bits={bits} />;
}

function WolfFur({ fur, dark, shade, belly }: { fur: string; dark: string; shade: string; belly: string }) {
  // Run 146b: only a few big locks, lying flat along the body: the neck ruff, the hackles down the spine and over
  // the shoulders, and a pale bib. (Rows of small locks all over read as a pinecone.)
  const bits = useMemo(() => {
    const samples: { x: number; y: number; z: number; nx: number; ny: number; nz: number; h: number; w: number; col: string }[] = [];
    const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, h: number, w: number, col: string) =>
      samples.push({ x, y, z, nx, ny, nz, h, w, col });
    // Ruff round the neck, swept back over the shoulders.
    for (let k = 0; k < 9; k++) {
      const a = -2.3 + (k / 8) * 4.6;
      push(Math.sin(a) * 0.12, 0.95 + Math.cos(a) * 0.12, 0.5, Math.sin(a) * 0.32, Math.cos(a) * 0.22, -1, 0.24, 0.17, k % 2 ? shade : fur);
    }
    // Hackles: soft locks lying almost flat down the spine from the withers (sunk into the coat, the saddle's own
    // shade so they read as fur, not a row of dark bumps), plus one either side over the shoulder blades.
    for (const [z, y] of [[0.42, 1.0], [0.27, 0.99], [0.12, 0.95]] as const) push(0, y - 0.045, z, 0, 0.06, -1, 0.2, 0.17, shade);
    for (const sd of [-1, 1]) push(sd * 0.09, 0.95, 0.34, sd * 0.3, 0.04, -1, 0.19, 0.15, shade);
    // Pale bib under the throat.
    for (const x of [-0.045, 0.045]) push(x, 0.8, 0.55, x * 3, -1, -0.3, 0.18, 0.13, belly);
    return tuftBits(samples);
  }, [fur, dark, shade, belly]);
  return <FurTufts bits={bits} />;
}

function BackSpikes({ color, tip }: { color: string; tip: string }) {
  const ridge = [
    { y: 1.14, z: -0.16, r: 0.034, h: 0.16, tilt: -1.05 },
    { y: 1.04, z: -0.20, r: 0.048, h: 0.26, tilt: -1.14 },
    { y: 0.92, z: -0.24, r: 0.064, h: 0.36, tilt: -1.22 },
    { y: 0.80, z: -0.26, r: 0.070, h: 0.40, tilt: -1.28 },
    { y: 0.68, z: -0.24, r: 0.056, h: 0.30, tilt: -1.34 },
    { y: 0.58, z: -0.20, r: 0.040, h: 0.20, tilt: -1.40 },
  ];
  return (
    <group>
      {ridge.map((s, i) => {
        const along = s.h * 0.42;
        return (
          <mesh
            key={i}
            position={[0, s.y + Math.cos(s.tilt) * along, s.z + Math.sin(s.tilt) * along]}
            rotation={[s.tilt, 0, 0]}
            castShadow
          >
            <coneGeometry args={[s.r * 0.7, s.h * 0.42, 5]} />
            {lamb(i % 2 ? tip : color, { kind: "scale" })}
          </mesh>
        );
      })}
    </group>
  );
}

function FangInk({ seed }: { seed: number }) {
  const mark = seed % 4;
  if (mark === 3) return null;
  const ink = "#1a2414";
  return (
    <group>
      {mark === 0 || mark === 2 ? (
        <group position={[0, 0.96, 0.28]} rotation={[0.2, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.055, 8, 6]} />
            {lamb(ink)}
          </mesh>
          {[-0.018, 0.018].map((x) => (
            <mesh key={x} position={[x, 0.01, 0.03]}>
              <sphereGeometry args={[0.012, 6, 5]} />
              {lamb("#0c100c")}
            </mesh>
          ))}
          <mesh position={[0, -0.028, 0.02]} rotation={[0.4, 0, 0]}>
            <boxGeometry args={[0.05, 0.016, 0.01]} />
            {lamb("#0c100c")}
          </mesh>
        </group>
      ) : null}
      {mark === 1 || mark === 2 ? (
        <group position={[0.22, 1.02, 0.12]} rotation={[0.2, 0.6, 0.4]}>
          <mesh rotation={[0.4, 0.2, 0.8]}>
            <capsuleGeometry args={[0.012, 0.16, 3, 6]} />
            {lamb(ink)}
          </mesh>
          <mesh position={[0.04, -0.08, 0.02]} rotation={[-0.6, 0.3, 0.4]}>
            <capsuleGeometry args={[0.01, 0.1, 3, 6]} />
            {lamb(ink)}
          </mesh>
          <mesh position={[0.07, -0.14, 0.03]}>
            <sphereGeometry args={[0.016, 6, 5]} />
            {lamb(ink)}
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

function DragonWing({
  side,
  membrane,
  bone,
  flap,
}: {
  side: number;
  membrane: string;
  bone: string;
  flap: RefObject<THREE.Group | null>;
}) {
  const sail = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.28, 0.62);
    s.lineTo(0.48, 0.12);
    s.lineTo(0.78, 0.78);
    s.lineTo(1.02, 0.08);
    s.lineTo(1.42, 0.55);
    s.lineTo(1.62, -0.05);
    s.lineTo(2.05, -0.42);
    s.lineTo(1.55, -0.28);
    s.lineTo(1.22, -0.72);
    s.lineTo(0.92, -0.32);
    s.lineTo(0.58, -0.68);
    s.lineTo(0.32, -0.22);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 4);
    g.computeVertexNormals();
    return g;
  }, []);
  const fingers = [
    { x: 0.42, y: 0.28, rot: -0.7, len: 0.85 },
    { x: 0.85, y: 0.18, rot: -0.25, len: 1.05 },
    { x: 1.25, y: -0.02, rot: 0.22, len: 0.95 },
    { x: 1.55, y: -0.22, rot: 0.55, len: 0.72 },
  ];
  return (
    <group ref={flap} position={[side * 0.28, 1.32, -0.2]} rotation={[0.08, side * 0.15, side * 0.35]} scale={1.25}>
      <mesh geometry={sail} scale={[side * 1.15, 1.2, 1]} position={[side * 0.05, 0, 0]} castShadow>
        <meshLambertMaterial color={membrane} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={sail} scale={[side * 1.02, 1.05, 1]} position={[side * 0.08, -0.02, 0.02]}>
        <meshLambertMaterial color="#1a100c" side={THREE.DoubleSide} />
      </mesh>
      {fingers.map((f, i) => (
        <group key={i} position={[side * f.x, f.y, 0.03]} rotation={[0.15, 0, side * f.rot]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.02, 0.034, f.len, 5]} />
            {lamb(bone)}
          </mesh>
          <mesh position={[0, f.len * 0.5, 0]} rotation={[0, 0, side * 0.4]} castShadow>
            <coneGeometry args={[0.045, 0.16, 5]} />
            {lamb("#e8d8b0")}
          </mesh>
        </group>
      ))}
      {[0.35, 0.7, 1.05, 1.4].map((x, i) => (
        <mesh key={`sc${i}`} position={[side * x, -0.08 - i * 0.04, 0.05]} rotation={[0.6, 0, side * 0.3]} castShadow>
          <coneGeometry args={[0.055, 0.09, 4]} />
          {lamb(i % 2 ? "#3a2418" : "#4a3020")}
        </mesh>
      ))}
    </group>
  );
}

function KingMantle() {
  return (
    <group position={[0, 1.2, -0.06]} rotation={[0.48, 0, 0]}>
      <mesh position={[0, -0.38, -0.08]} castShadow>
        <coneGeometry args={[0.46, 1.02, 8, 1, true]} />
        {lamb("#163018", { kind: "cloth" })}
      </mesh>
      <mesh position={[0, -0.52, -0.12]} rotation={[0.08, 0, 0]} castShadow>
        <coneGeometry args={[0.38, 0.72, 8, 1, true]} />
        {lamb("#1e4020", { kind: "cloth" })}
      </mesh>
      <mesh position={[0, 0.02, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.035, 6, 12]} />
        {lamb("#c9a227")}
      </mesh>
    </group>
  );
}

function ChampionBody() {
  // Run 128: the Temple Warden was a stack of plain boxes (no neck: the head floated 13 cm over the torso; the
  // arms sat inside the torso, so only two flat stubs showed). Now an armoured temple knight: tapered breastplate
  // with a gold sun, gorget, brass pauldrons, belt and buckle, a red tabard; the greatsword stays on the back.
  return (
    <group>
      <mesh position={[0, 1.04, 0.02]} scale={[1, 1, 0.62]} castShadow>
        <cylinderGeometry args={[0.4, 0.3, 0.82, 8]} />
        {lamb("#7c38c5", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 1.5, 0.02]} castShadow>
        <cylinderGeometry args={[0.15, 0.22, 0.18, 8]} />
        {lamb("#451977", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 1.14, 0.25]} rotation={[0, 0, Math.PI / 4]} scale={[1, 1, 0.35]}>
        <octahedronGeometry args={[0.11, 0]} />
        {lamb("#e0b83a", { kind: "metal", emissive: "#c08020", emit: 0.35 })}
      </mesh>
      <mesh position={[0, 0.62, 0.02]} castShadow>
        <boxGeometry args={[0.56, 0.16, 0.38]} />
        {lamb("#2e2824", { kind: "leather" })}
      </mesh>
      <mesh position={[0, 0.62, 0.21]}>
        <boxGeometry args={[0.12, 0.12, 0.04]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.34, 0.17]} rotation={[-0.06, 0, 0]} castShadow>
        <boxGeometry args={[0.32, 0.46, 0.03]} />
        {lamb("#7a2430", { kind: "cloth" })}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.44, 1.34, 0.02]} scale={[1.1, 0.75, 1.05]} castShadow>
          <sphereGeometry args={[0.19, 10, 8]} />
          {lamb("#6a6044", { kind: "metal" })}
        </mesh>
      ))}
      {/* Run 130: a sheathed greatsword slung across the back, hilt over the left shoulder (it was a bare pale plank
          standing up behind the head with no hilt, which read as a mystery shape). */}
      {/* Run 131: flat on the back plate (it stood 4 cm off it), leaning with the plate's taper, held by a strap. */}
      <mesh position={[0, 1.05, 0.245]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.06, 0.95, 0.02]} />
        {lamb("#3a2a1e", { kind: "leather" })}
      </mesh>
      <group position={[0, 1.1, -0.225]} rotation={[-0.07, 0, 0.5]}>
        <mesh castShadow>
          <boxGeometry args={[0.15, 1.2, 0.06]} />
          {lamb("#3a2a1e", { kind: "leather" })}
        </mesh>
        <mesh position={[0, -0.61, 0]}>
          <boxGeometry args={[0.17, 0.08, 0.075]} />
          {lamb("#c9a227", { kind: "metal" })}
        </mesh>
        <mesh position={[0, 0.57, 0]}>
          <boxGeometry args={[0.18, 0.07, 0.08]} />
          {lamb("#c9a227", { kind: "metal" })}
        </mesh>
        <mesh position={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[0.38, 0.06, 0.08]} />
          {lamb("#c9a227", { kind: "metal" })}
        </mesh>
        <mesh position={[0, 0.81, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 0.26, 8]} />
          {lamb("#2a1c14", { kind: "leather" })}
        </mesh>
        <mesh position={[0, 0.97, 0]} castShadow>
          <sphereGeometry args={[0.055, 8, 6]} />
          {lamb("#c9a227", { kind: "metal" })}
        </mesh>
      </group>
    </group>
  );
}


/** Run 176: cheap silhouette extras (shared geo, few meshes) for regional Fang types — wolf-mounted. */
function FangKit({ trait }: { trait: FangTrait }) {
  const metal = "#8a9098";
  const horn = "#e8dcc0";
  const membrane = trait.membrane ?? "#3a2850";
  const bone = trait.bone ?? "#2a1a38";
  return (
    <group name="fangKit">
      {trait.armor ? (
        <group name="fangArmor">
          {/* Dorsal plates seated on the saddle ridge (torso top ~0.94–1.03). */}
          <mesh position={[0, 1.02, 0.18]} rotation={[0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.36, 0.08, 0.38]} />
            {lamb(metal, { kind: "metal" })}
          </mesh>
          <mesh position={[0, 0.96, -0.12]} rotation={[0.08, 0, 0]} castShadow>
            <boxGeometry args={[0.32, 0.07, 0.42]} />
            {lamb("#5a6068", { kind: "metal" })}
          </mesh>
          {[-1, 1].map((sd) => (
            <mesh key={`pauldron${sd}`} position={[sd * 0.28, 0.96, 0.1]} rotation={[0.2, sd * 0.12, sd * -0.6]} castShadow>
              <boxGeometry args={[0.15, 0.09, 0.18]} />
              {lamb(metal, { kind: "metal" })}
            </mesh>
          ))}
          {/* Cheek guards beside the muzzle (head root ~1.08 / 0.64). */}
          {[-1, 1].map((sd) => (
            <mesh key={`cheek${sd}`} position={[sd * 0.16, 1.06, 0.7]} rotation={[0.15, 0, sd * 0.25]} castShadow>
              <boxGeometry args={[0.07, 0.09, 0.13]} />
              {lamb("#6a7078", { kind: "metal" })}
            </mesh>
          ))}
        </group>
      ) : null}
      {trait.spikes ? (
        <group name="fangSpikes">
          {[
            { y: 1.08, z: 0.08, h: 0.2 },
            { y: 1.02, z: -0.1, h: 0.26 },
            { y: 0.96, z: -0.26, h: 0.22 },
            { y: 0.9, z: -0.4, h: 0.16 },
            { y: 1.06, z: 0.28, h: 0.14, x: -0.12 },
            { y: 1.06, z: 0.28, h: 0.14, x: 0.12 },
          ].map((s, i) => (
            <mesh key={i} position={[s.x ?? 0, s.y, s.z]} rotation={[-1.05, 0, 0]} castShadow>
              <coneGeometry args={[0.04, s.h, 5]} />
              {lamb(i % 2 ? "#f0e8d8" : trait.coat.shade, { kind: "scale" })}
            </mesh>
          ))}
        </group>
      ) : null}
      {trait.horns ? (
        <group name="fangHorns" position={[0, 1.12, 0.55]}>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.11, 0.18, -0.02]} rotation={[-0.85, sd * 0.25, sd * 0.35]} castShadow>
              <coneGeometry args={[0.038, 0.34, 5]} />
              {lamb(horn)}
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <mesh key={`b${sd}`} position={[sd * 0.07, 0.08, 0.08]} rotation={[-0.35, 0, sd * 0.2]} castShadow>
              <coneGeometry args={[0.022, 0.12, 5]} />
              {lamb("#d0c4a0")}
            </mesh>
          ))}
        </group>
      ) : null}
      {trait.wings ? (
        <group name="fangWings">
          {([-1, 1] as const).map((sd) => (
            <group key={sd} position={[sd * 0.22, 0.98, -0.05]} rotation={[0.15, sd * 0.35, sd * 0.55]}>
              {/* Arm bone */}
              <mesh position={[sd * 0.18, 0.08, 0]} rotation={[0, 0, sd * 1.15]} castShadow>
                <capsuleGeometry args={[0.03, 0.42, 4, 6]} />
                {lamb(bone)}
              </mesh>
              {/* Membrane sail — flat readable wing from the wolf shoulder. */}
              <mesh position={[sd * 0.42, 0.12, -0.02]} rotation={[0.2, sd * -0.1, sd * 0.2]} castShadow>
                <planeGeometry args={[0.72, 0.48]} />
                <meshLambertMaterial color={membrane} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[sd * 0.55, -0.02, -0.04]} rotation={[0.35, sd * 0.05, sd * 0.35]} castShadow>
                <planeGeometry args={[0.4, 0.28]} />
                <meshLambertMaterial color={membrane} side={THREE.DoubleSide} />
              </mesh>
              {/* Finger tips */}
              {[0.15, 0.35, 0.55].map((t, i) => (
                <mesh key={i} position={[sd * (0.25 + t * 0.55), 0.2 - i * 0.06, 0.02]} rotation={[0.4, 0, sd * 0.8]} castShadow>
                  <coneGeometry args={[0.02, 0.12, 4]} />
                  {lamb("#e8d8b0")}
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ) : null}
      {trait.mottled ? (
        <group name="fangMottle">
          {[
            [-0.12, 0.88, 0.2],
            [0.14, 0.78, -0.1],
            [-0.08, 0.62, -0.25],
            [0.1, 0.95, -0.05],
            [0, 0.7, 0.28],
            [-0.16, 0.72, 0.05],
          ].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} scale={[1.1, 0.7, 0.9]}>
              <sphereGeometry args={[0.07, 8, 6]} />
              {lamb(trait.mottled![i % 2]!, { kind: "wool" })}
            </mesh>
          ))}
        </group>
      ) : null}
      {trait.spectral != null && trait.spectral < 0.85 ? (
        <mesh name="fangGhostShell" position={[0, 0.85, 0]} scale={[1.2, 0.75, 1.4]}>
          <sphereGeometry args={[0.32, 12, 10]} />
          {lamb(trait.coat.fur, { opacity: Math.min(0.28, trait.spectral * 0.4), emissive: trait.eyeEmit ?? "#80c0ff", emit: 0.3 })}
        </mesh>
      ) : null}
    </group>
  );
}

export function N64Foe({
  kind,
  seed = 0,
  act,
  world,
  pose = "walk",
  poseRef,
  side = 1,
  purpleCoat = false,
  vary = false,
}: {
  kind: string;
  seed?: number;
  /** Run 151 FANG_VARIETY: seeded green shade + upward tusks (field foes; the shape is set in FoeBody). */
  vary?: boolean;
  purpleCoat?: boolean;
  act?: FighterAct;
  world?: string;
  pose?: FangPose;
  poseRef?: MutableRefObject<FangPose>;
  side?: number;
}) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const glint = useRef<THREE.Group>(null);
  const tellU = useRef(0);
  const tellT = useRef(0);
  const lArm = useRef<THREE.Group>(null);
  const rArm = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Group>(null);
  const rLeg = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  const rShin = useRef<THREE.Group>(null);
  const spear = useRef<THREE.Group>(null);
  const blade = useRef<THREE.Group>(null);
  const tongue = useRef<THREE.Group>(null);
  const wingL = useRef<THREE.Group>(null);
  const wingR = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const phase = useRef(seed * 1.7);
  const hopY = useRef(0);
  const swipeU = useRef(0);
  // Run 152 WOLF_REAR (Payton): gray wolf Fangs run on all fours and rear up onto their hind legs to strike.
  const rearU = useRef(0);
  const flick = useRef(0);
  const flyH = useRef(0);
  const wingT = useRef(seed * 0.4);
  const blob = useRef<THREE.Group>(null);
  const boss = kind === "leftover" || kind === "warden";
  const champion = boss;
  const trait = fangTrait(kind);
  const winged = (kind === "nag" || kind === "remainder") && !champion; // regional wolf wings live in FangKit
  const baseCoat = vary && !boss ? tintCoat(coatOf(kind, world), seed) : coatOf(kind, world);
  const coat = purpleCoat
    ? { ...baseCoat, fur: "#7c38c5", shade: "#451977", dark: "#451977", snout: "#8a48d0", paw: "#451977" }
    : kind === "warden"
      ? { ...baseCoat, fur: "#4b2455", shade: "#351a40", dark: "#29132f", belly: "#b79acb", snout: "#6b3c78", paw: "#8d68a5" }
      : baseCoat;
  const tusk = vary && !boss ? foeTusk(seed) : null;
  const wolf = !coat.scaled || isRegionalFang(kind);
  const ghostOp = trait?.spectral;
  const guard = pose === "guard";
  const arm = fangArm(kind, seed, guard);

  useFrame((_, dt) => {
    const now = poseRef?.current ?? pose;
    const flying = winged && (now === "walk" || now === "chase" || now === "gallop" || now === "carry");
    phase.current += dt * (flying ? 2.4 : now === "carry" ? 6 : now === "yell" ? 8.4 : now === "gallop" ? 14.5 : now === "chase" || now === "swipe" ? 9.2 : now === "walk" ? 5.4 : 1.6);
    const breath = Math.sin(phase.current) * 0.035;
    const swing = Math.sin(phase.current);
    const hop = act === "hop";
    const slam = act === "slam";
    const hurt = act === "hurt";
    const sit = now === "sit";
    const lean = now === "lean";
    const hiss = now === "hiss" || now === "yell" || now === "tell";
    // Run 115: the attack tell. A deeper crouch (body down and pitched at you) and a glint over the head that pops
    // and fades over ~0.35 s, so every common foe shows its wind-up the same way.
    const tell = now === "tell";
    // Run 119: clamped like the game clock: a long frame (tab hitch, slow device) jumped tellT past the 0.35 s
    // window on the tell's first frame, so the glint never showed.
    const dtT = Math.min(dt, 0.05);
    tellU.current += ((tell ? 1 : 0) - tellU.current) * (1 - Math.exp(-dtT * (tell ? 16 : 8)));
    tellT.current = tell ? tellT.current + dtT : 0;
    if (glint.current) {
      const u = Math.min(1, tellT.current / 0.35);
      glint.current.visible = tell && u < 1;
      glint.current.scale.setScalar(0.25 + Math.sin(u * Math.PI) * 1.1);
      glint.current.rotation.z = u * 1.6;
    }
    const swipe = now === "swipe";
    const gallop = now === "gallop";
    const chase = now === "chase" || gallop;
    const walking = now === "walk";
    hopY.current += ((hop ? 0.55 : slam ? 0 : hurt ? 0.08 : 0) - hopY.current) * (1 - Math.exp(-dt * (slam ? 18 : 9)));
    if (flying) {
      wingT.current += dt;
      const period = 1.45;
      const u = (wingT.current % period) / period;
      const down = 0.3;
      let stroke = 0;
      let lift = 0;
      if (u < down) {
        const k = u / down;
        const e = k * k * (3 - 2 * k);
        stroke = e;
        lift = e;
      } else {
        const k = (u - down) / (1 - down);
        const e = k * k * (3 - 2 * k);
        stroke = 1 - e;
        lift = 1 - e * 0.9;
      }
      const wantH = 0.28 + lift * 1.25;
      flyH.current += (wantH - flyH.current) * (1 - Math.exp(-dt * (u < down ? 9 : 2.1)));
      const amp = 1.65;
      if (wingL.current) {
        wingL.current.rotation.z = -1.35 + stroke * amp;
        wingL.current.rotation.y = -0.08 - stroke * 0.75;
        wingL.current.rotation.x = -0.5 + stroke * 0.62;
      }
      if (wingR.current) {
        wingR.current.rotation.z = 1.35 - stroke * amp;
        wingR.current.rotation.y = 0.08 + stroke * 0.75;
        wingR.current.rotation.x = -0.5 + stroke * 0.62;
      }
    } else {
      flyH.current += (0 - flyH.current) * (1 - Math.exp(-dt * 4.2));
      const flap = now === "yell" ? Math.sin(phase.current * 0.45) * 0.22 : Math.sin(phase.current * 0.22) * 0.03;
      if (wingL.current) {
        wingL.current.rotation.z = -0.55 - flap;
        wingL.current.rotation.y = -0.22 - flap * 0.2;
        wingL.current.rotation.x = 0.05;
      }
      if (wingR.current) {
        wingR.current.rotation.z = 0.55 + flap;
        wingR.current.rotation.y = 0.22 + flap * 0.2;
        wingR.current.rotation.x = 0.05;
      }
    }
    if (blob.current) blob.current.visible = flyH.current < 0.18;

    if (spear.current) spear.current.visible = arm === "spear";
    if (blade.current) blade.current.visible = arm === "sword" && now !== "sit";
    if (wolf) {
      // Run 146: longer legs (pivots 0.1 m higher, paws still on the ground).
      if (lLeg.current) lLeg.current.position.set(-0.13, 0.6, -0.36);
      if (rLeg.current) rLeg.current.position.set(0.13, 0.6, -0.36);
      if (lArm.current) lArm.current.position.set(-0.12, 0.62, 0.34);
      if (rArm.current) rArm.current.position.set(0.12, 0.62, 0.34);
    } else {
      if (lLeg.current) lLeg.current.position.set(-0.18, sit ? 0.62 : 0.80, sit ? 0.16 : 0.04);
      if (rLeg.current) rLeg.current.position.set(0.18, sit ? 0.62 : 0.80, sit ? 0.16 : 0.04);
    }
    if (lShin.current) lShin.current.rotation.x = 0;
    if (rShin.current) rShin.current.rotation.x = 0;

    if (sit) {
      if (lLeg.current) lLeg.current.rotation.set(-0.15, 0.08, 0.12);
      if (rLeg.current) rLeg.current.rotation.set(-0.12, -0.08, -0.12);
      if (lArm.current) lArm.current.rotation.set(-0.35, 0, 0.28);
      if (rArm.current) rArm.current.rotation.set(-0.32, 0, -0.28);
      if (head.current) head.current.rotation.set(0.08 + breath, 0, 0);
    } else if (lean) {
      if (lLeg.current) lLeg.current.rotation.set(0.15, 0, 0.2);
      if (rLeg.current) rLeg.current.rotation.set(0.35, 0, -0.08);
      if (lArm.current) lArm.current.rotation.set(-0.8, 0.2, 0.55);
      if (rArm.current) rArm.current.rotation.set(-0.15, 0, -0.25);
    } else if (now === "carry") {
      const beat = Math.sin(phase.current);
      if (lLeg.current) lLeg.current.rotation.set(1.05 + beat * 0.06, 0.12, 0.2);
      if (rLeg.current) rLeg.current.rotation.set(1.12 - beat * 0.06, -0.12, -0.2);
      if (lArm.current) lArm.current.rotation.set(1.18 + beat * 0.06, 0.62, 0.12);
      if (rArm.current) rArm.current.rotation.set(1.18 - beat * 0.06, -0.62, -0.12);
      if (head.current) head.current.rotation.set(0.42, 0, 0);
    } else if (flying) {
      const beat = Math.sin(phase.current);
      if (lLeg.current) lLeg.current.rotation.set(0.95 + beat * 0.08, 0.1, 0.22);
      if (rLeg.current) rLeg.current.rotation.set(1.05 - beat * 0.08, -0.1, -0.22);
      if (lArm.current) lArm.current.rotation.set(-0.55 + beat * 0.12, 0.15, 0.85);
      if (rArm.current) rArm.current.rotation.set(-0.55 - beat * 0.12, -0.15, -0.85);
      if (head.current) head.current.rotation.set(0.18, 0, 0);
    } else if (hiss) {
      swipeU.current = Math.max(0, swipeU.current - dt * 6);
      if (lLeg.current) lLeg.current.rotation.set(0.72, 0.08, 0.06);
      if (rLeg.current) rLeg.current.rotation.set(0.28, -0.06, -0.04);
      if (lArm.current) lArm.current.rotation.set(-0.2, 0.15, 0.7);
      if (rArm.current) rArm.current.rotation.set(1.15, -0.85, -0.35);
      if (head.current) head.current.rotation.set(now === "yell" ? -0.42 : 0.46, 0, 0);
    } else if (swipe) {
      swipeU.current = Math.min(1, swipeU.current + dt * (arm === "sword" ? 16 : 12));
      const u = swipeU.current;
      if (lLeg.current) lLeg.current.rotation.set(0.15 + u * 0.85, 0, 0);
      if (rLeg.current) rLeg.current.rotation.set(0.85 - u * 0.7, 0, 0);
      if (lArm.current) lArm.current.rotation.set(-0.2, 0.1, 0.35);
      if (arm === "spear") {
        if (rArm.current) rArm.current.rotation.set(0.85 - u * 2.15, -0.15, -0.2);
      } else {
        if (rArm.current) rArm.current.rotation.set(1.25 - u * 3.1, -0.9 + u * 1.2, -0.4 + u * 1.05);
      }
      if (head.current) head.current.rotation.set(0.55 - u * 0.7, u * 0.15, 0);
    } else if (gallop) {
      swipeU.current = 0;
      const s = Math.sin(phase.current);
      const c = Math.cos(phase.current);
      if (lLeg.current) lLeg.current.rotation.set(-s * 1.05, 0, 0);
      if (rLeg.current) rLeg.current.rotation.set(s * 1.05, 0, 0);
      if (lShin.current) lShin.current.rotation.x = Math.max(0, c) * 1.15;
      if (rShin.current) rShin.current.rotation.x = Math.max(0, -c) * 1.15;
      if (lArm.current) lArm.current.rotation.set(s * 0.95 - 1.05, 0, 0.15);
      if (rArm.current) rArm.current.rotation.set(-s * 0.95 - 1.05, 0, -0.15);
      // Run 146b: the wolf's head dips less at the gallop (at 0.42 the long muzzle nearly touched the ground).
      if (head.current) head.current.rotation.set(wolf ? 0.22 : 0.42, s * 0.06, 0);
    } else if (chase) {
      const s = Math.sin(phase.current);
      const c = Math.cos(phase.current);
      const amp = wolf ? 0.72 : 0.55;
      if (lLeg.current) lLeg.current.rotation.set(s * amp, 0, 0);
      if (rLeg.current) rLeg.current.rotation.set(-s * amp, 0, 0);
      if (lShin.current) lShin.current.rotation.x = Math.max(0, c) * (wolf ? 0.95 : 0.7);
      if (rShin.current) rShin.current.rotation.x = Math.max(0, -c) * (wolf ? 0.95 : 0.7);
      if (lArm.current) lArm.current.rotation.set(-s * 0.55 - 0.35, 0, 0.18);
      if (rArm.current) rArm.current.rotation.set(s * 0.55 - 0.35, 0, -0.18);
      if (head.current) head.current.rotation.set(wolf ? 0.22 : 0.12, 0, 0);
    } else if (guard) {
      const stab = live.guardStab;
      if (lLeg.current) lLeg.current.rotation.x = 0.04;
      if (rLeg.current) rLeg.current.rotation.x = 0.08;
      if (lArm.current) lArm.current.rotation.set(0.08, 0, 0.16);
      if (rArm.current) rArm.current.rotation.set(0.1 - stab * 1.05, -0.06 - stab * 0.35 * side, -0.28 + stab * 0.85 * side);
      if (spear.current) spear.current.rotation.set(0.06 + stab * 1.05, 0, 0.04 + stab * 0.7 * side);
    } else {
      const s = swing;
      const c = Math.cos(phase.current);
      const amp = wolf ? 0.58 : 0.42;
      if (lLeg.current) lLeg.current.rotation.set(walking ? s * amp : hop ? -0.35 : slam ? 0.2 : 0.04, 0, 0);
      if (rLeg.current) rLeg.current.rotation.set(walking ? -s * amp : hop ? -0.15 : slam ? 0.28 : 0.04, 0, 0);
      if (lShin.current) lShin.current.rotation.x = walking ? Math.max(0, c) * (wolf ? 0.85 : 0.6) : hop ? 0.4 : 0;
      if (rShin.current) rShin.current.rotation.x = walking ? Math.max(0, -c) * (wolf ? 0.85 : 0.6) : hop ? 0.25 : 0;
      if (lArm.current) lArm.current.rotation.set(slam ? -2.2 : hop ? -1.15 : walking ? -s * 0.4 : wolf ? 0.15 : 0.08 + breath, 0, wolf ? 0.12 : 0.55);
      if (rArm.current) rArm.current.rotation.set(slam ? -2.2 : hop ? -1.15 : walking ? s * 0.4 : wolf ? 0.15 : 0.08 + breath, 0, wolf ? -0.12 : -0.55);
      if (head.current) head.current.rotation.set(walking ? (wolf ? 0.18 : 0.05) : wolf ? 0.32 + Math.sin(phase.current * 0.45) * 0.1 : breath * 0.4, 0, 0);
    }

    flick.current -= dt;
    if (tongue.current) {
      // Run 131: no lizard tongue flicking out through the Warden's visor (a thin red sliver in front of the helm).
      if (wolf || champion) {
        tongue.current.visible = false;
      } else {
        if (flick.current <= 0 && Math.random() < dt * 0.35) flick.current = 0.14;
        const show = flick.current > 0;
        tongue.current.visible = show;
        if (show) {
          tongue.current.rotation.y = Math.sin(flick.current * 92) * 0.85;
          tongue.current.position.z = 0.42 + (0.14 - flick.current) * 0.55;
        }
      }
    }
    if (root.current) {
      const plant = !flying && (walking || chase) ? Math.abs(Math.sin(phase.current)) * (gallop ? 0.09 : chase ? 0.05 : 0.028) : 0;
      root.current.position.y = hopY.current + flyH.current - 0.08 - plant - tellU.current * 0.09;
      root.current.rotation.x = hop
        ? -0.08
        : slam
          ? 0.22
          : hurt
            ? 0.2
            : sit
              ? 0.28 + breath * 0.08
              : swipe
                ? 0.18
                : now === "carry"
                  ? 0.16
                  : flying
                  ? 0.38 + Math.sin(phase.current * 0.5) * 0.06
                  : now === "yell"
                    ? -0.12
                    : hiss
                      ? 0.22 + tellU.current * 0.16
                      : gallop
                        ? wolf
                          ? 0.14 // Run 146b: a level wolf body barely pitches (0.48 drove the muzzle into the grass).
                          : 0.48
                        : chase
                        ? wolf
                          ? 0.28
                          : 0.18
                        : walking
                          ? wolf
                            ? 0.12
                            : -0.04
                          : breath * 0.05;
      root.current.rotation.z = lean ? 0.18 : swipe ? swipeU.current * -0.22 : chase && wolf ? swing * 0.06 : 0;
    }
    {
      const now2 = poseRef?.current ?? pose;
      const want = wolf && !boss && (now2 === "swipe" || now2 === "tell" || now2 === "yell") ? 1 : 0;
      rearU.current += (want - rearU.current) * (1 - Math.exp(-Math.min(dt, 0.05) * (want ? 9 : 6)));
      const r = rearU.current * rearU.current * (3 - 2 * rearU.current);
      if (root.current && r > 0.001) {
        // Pitch up about the hind hips so the hind paws stay planted; the hind legs counter-rotate to stand.
        const a = THREE.MathUtils.lerp(root.current.rotation.x, REAR_PITCH, r);
        root.current.rotation.x = a;
        const [py, pz] = REAR_HIP;
        root.current.position.y += py - (py * Math.cos(a) - pz * Math.sin(a));
        root.current.position.z = pz - (py * Math.sin(a) + pz * Math.cos(a));
        if (lLeg.current) lLeg.current.rotation.x = THREE.MathUtils.lerp(lLeg.current.rotation.x, -a + 0.1, r);
        if (rLeg.current) rLeg.current.rotation.x = THREE.MathUtils.lerp(rLeg.current.rotation.x, -a - 0.05, r);
        if (lShin.current) lShin.current.rotation.x *= 1 - r;
        if (rShin.current) rShin.current.rotation.x *= 1 - r;
        // Fore paws up: the off paw raised, the striking paw swings down through the swipe.
        const u = now2 === "swipe" ? swipeU.current : 0;
        if (lArm.current) lArm.current.rotation.x = THREE.MathUtils.lerp(lArm.current.rotation.x, -a - 0.9, r);
        if (rArm.current) rArm.current.rotation.x = THREE.MathUtils.lerp(rArm.current.rotation.x, -a - 1.6 + u * 1.9, r);
        if (head.current) head.current.rotation.x = THREE.MathUtils.lerp(head.current.rotation.x, -a * 0.7, r);
      } else if (root.current) root.current.position.z = 0;
    }
    if (tail.current) {
      const wag = walking || chase ? Math.sin(phase.current * 0.85) * 0.16 : Math.sin(phase.current * 0.35) * 0.05;
      tail.current.rotation.y = wag;
      tail.current.rotation.z = wag * 0.25;
    }
  });

  // Blend between poses; strikes stay sharp.
  useEasedJoints([head, lArm, rArm, lLeg, rLeg, lShin, rShin, tail], () => {
    const now = poseRef?.current ?? pose;
    return now === "swipe" || now === "chase" || act === "slam" || act === "hurt" ? 34 : 14;
  });
  const royal0 = kind === "nag" || kind === "leftover" || kind === "remainder";
  // Rank-and-file lizards are hero-sized and big-headed; bosses still loom.
  const s = (champion ? 2.05 : kind === "nag" ? 2.15 : boss ? 1.72 : royal0 ? 1.5 : 1.28) * (trait?.scale ?? 1);
  const royal = royal0;
  const { fur, belly, dark, shade, snout, paw, eye } = coat;
  // Run 146b: wolf legs fade from the coat grey to a pale cream toward the paws.
  const legLight = useMemo(() => "#" + new THREE.Color(fur).lerp(new THREE.Color(belly), 0.5).getHexString(), [fur, belly]);
  return (
    <group rotation={[0, Math.PI, 0]} scale={[s * 1.2, s * 1.14, s * 1.2]} position={[0, -0.04, 0]}>
      <group ref={blob}>
        <GroundBlob radius={0.52} opacity={0.34} y={0.04} />
      </group>
      <group ref={root}>
        {wolf ? (
          <>
        <WolfBody fur={fur} dark={dark} belly={belly} highlight={kind === "warden" && !purpleCoat} />
        {wolf ? null : (
          <>
            <mesh position={[-0.09, 1.06, 0.14]} scale={[1.05, 0.72, 0.82]} castShadow>
              <sphereGeometry args={[0.11, 16, 12]} />
              {lamb(fur, { kind: coat.scaled ? "scale" : "wool" })}
            </mesh>
            <mesh position={[0.09, 1.06, 0.14]} scale={[1.05, 0.72, 0.82]} castShadow>
              <sphereGeometry args={[0.11, 16, 12]} />
              {lamb(fur, { kind: coat.scaled ? "scale" : "wool" })}
            </mesh>
          </>
        )}
        {wolf ? null : (
          <>
            <mesh position={[-0.22, 1.14, 0.02]} rotation={[0.08, 0, 0.45]} castShadow>
              <sphereGeometry args={[0.13, 16, 12]} />
              {lamb(fur, { kind: coat.scaled ? "scale" : "wool" })}
            </mesh>
            <mesh position={[0.22, 1.14, 0.02]} rotation={[0.08, 0, -0.45]} castShadow>
              <sphereGeometry args={[0.13, 16, 12]} />
              {lamb(fur, { kind: coat.scaled ? "scale" : "wool" })}
            </mesh>
          </>
        )}
        {wolf ? (
          <>
          {/* Run 127/128: the old upright chest lump and quill ruff are gone; the coat is authored for the lying torso. */}
          <WolfFur fur={fur} dark={dark} shade={shade} belly={belly} />
          {trait ? <FangKit trait={trait} /> : null}
          </>
        ) : (
          <>
            <mesh position={[0, 1.26, 0.05]} rotation={[0.22, 0, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.18, 6, 10]} />
              {lamb(fur, { kind: coat.scaled ? "scale" : "wool" })}
            </mesh>
            <BackSpikes color={belly} tip="#f0e6b8" />
          </>
        )}
        {/* Run 146: no war-paint marks on a wolf (they floated off the old torso). */}
          </>
        ) : (
          <>
            {champion ? <ChampionBody /> : <LizardTorso coat={coat} seed={seed} />}
            {royal || champion ? null : <LizardKit seed={seed} />}
          </>
        )}
        {winged ? (
          <>
            <mesh position={[-0.16, 1.22, -0.02]} rotation={[0.1, 0, 0.4]} castShadow>
              <capsuleGeometry args={[0.06, 0.12, 6, 14]} />
              {lamb("#3a3228")}
            </mesh>
            <mesh position={[0.16, 1.22, -0.02]} rotation={[0.1, 0, -0.4]} castShadow>
              <capsuleGeometry args={[0.06, 0.12, 6, 14]} />
              {lamb("#3a3228")}
            </mesh>
            <DragonWing side={-1} membrane={trait?.membrane ?? (royal ? "#4a221c" : "#1a2e18")} bone={trait?.bone ?? (royal ? "#6a4030" : "#2a2018")} flap={wingL} />
            <DragonWing side={1} membrane={trait?.membrane ?? (royal ? "#4a221c" : "#1a2e18")} bone={trait?.bone ?? (royal ? "#6a4030" : "#2a2018")} flap={wingR} />
          </>
        ) : null}
        {royal && !champion ? <KingMantle /> : null}
        <group ref={head} position={[0, wolf ? 1.08 : champion ? 1.72 : 1.56, wolf ? 0.64 : 0.1]}>
          {tusk ? <FoeTusks {...tusk} len={tusk.len * (wolf ? 1 : 1.6)} y={wolf ? TUSK_HEAD.wolf[0] : TUSK_HEAD.scaled[0]} z={wolf ? TUSK_HEAD.wolf[1] : TUSK_HEAD.scaled[1]} /> : null}
          <group ref={glint} name="foeTellGlint" position={[0.1, 0.36, 0.12]} visible={false}>
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <planeGeometry args={[0.05, 0.4]} />
              <meshBasicMaterial color="#fff4b8" toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation={[0, 0, -Math.PI / 4]}>
              <planeGeometry args={[0.05, 0.4]} />
              <meshBasicMaterial color="#fff4b8" toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, Math.PI / 4]}>
              <planeGeometry args={[0.05, 0.4]} />
              <meshBasicMaterial color="#fff4b8" toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh>
              <octahedronGeometry args={[0.06, 0]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
          </group>
          {champion ? (
            // Great helm: barrel, rounded crown and a red crest (was a plain box).
            <group>
              <mesh position={[0, 0, 0.03]} castShadow>
                <cylinderGeometry args={[0.18, 0.19, 0.34, 8]} />
                {lamb("#7c38c5", { kind: "metal" })}
              </mesh>
              <mesh position={[0, 0.17, 0.03]} scale={[1, 0.6, 1]} castShadow>
                <sphereGeometry args={[0.18, 8, 6]} />
                {lamb("#7c38c5", { kind: "metal" })}
              </mesh>
              <mesh position={[0, 0.3, 0]} castShadow>
                <boxGeometry args={[0.05, 0.14, 0.36]} />
                {lamb("#7a2430", { kind: "cloth" })}
              </mesh>
            </group>
          ) : null}
          {wolf ? (
            <mesh castShadow scale={[1.18, 0.78, 1.05]} userData={WOLF_HEAD_FLAMES}>
              <sphereGeometry args={[0.17, 16, 12]} />
              {lamb(fur, { kind: "wool" })}
            </mesh>
          ) : null}
          {wolf ? (
            <>
              {/* Run 130: a tapered wolf muzzle (it was a 0.5 m straight rod): thick where it meets the brow, narrowing to
                  a dark nose, a little shorter, with a pale lower jaw under it and a brow lump joining it to the skull. */}
              <mesh position={[0, 0.035, 0.14]} scale={[1.1, 0.72, 1.15]} castShadow>
                <sphereGeometry args={[0.1, 12, 8]} />
                {lamb(fur, { kind: "wool" })}
              </mesh>
              {/* Run 146: a long narrow muzzle (0.4 m, was 0.32 and wide) with a pale underside and a dark nose. */}
              <mesh name="wolfSnout" position={[0, -0.03, 0.34]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[0.92, 1, 0.8]} castShadow>
                <cylinderGeometry args={[0.042, 0.1, 0.36, 10]} />
                {lamb(fur, { kind: "wool" })}
              </mesh>
              <mesh position={[0, -0.06, 0.33]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.02, 1, 0.62]} castShadow>
                <cylinderGeometry args={[0.042, 0.098, 0.33, 10]} />
                {lamb(snout, { kind: "wool" })}
              </mesh>
              <mesh position={[0, -0.095, 0.3]} rotation={[Math.PI / 2 + 0.2, 0, 0]} scale={[1, 1, 0.5]} castShadow>
                <cylinderGeometry args={[0.028, 0.068, 0.32, 8]} />
                {lamb(belly, { kind: "wool" })}
              </mesh>
              <mesh position={[0, -0.012, 0.52]} scale={[1.2, 0.85, 0.95]} castShadow>
                <sphereGeometry args={[0.038, 12, 8]} />
                {lamb("#1a1410")}
              </mesh>
              {/* Pale brow spots over the eyes, the wolf face mask. */}
              {[-1, 1].map((sd) => (
                <mesh key={`wb${sd}`} position={[sd * 0.075, 0.105, 0.13]} scale={[1.2, 0.55, 0.7]}>
                  <sphereGeometry args={[0.032, 8, 6]} />
                  {lamb(belly, { kind: "wool" })}
                </mesh>
              ))}
              {[-1, 1].map((sd) => (
                <group key={`we${sd}`} position={[sd * 0.095, 0.18, -0.04]} rotation={[-0.08, sd * 0.2, sd * 0.12]}>
                  {/* Run 128: upright, pointed wolf ears (they splayed sideways at 0.38 rad). */}
                  <mesh scale={[1.05, 1.0, 0.42]} castShadow>
                    <coneGeometry args={[0.1, 0.27, 5]} />
                    {lamb(fur, { kind: "wool" })}
                  </mesh>
                  <mesh position={[0, 0.02, 0.018]} scale={[0.28, 0.82, 0.08]}>
                    <coneGeometry args={[0.1, 0.24, 5]} />
                    {lamb("#c4a090")}
                  </mesh>
                  <mesh position={[0, 0.06, 0.004]} rotation={[0.1, 0, 0]} scale={[0.62, 0.5, 0.36]}>
                    <coneGeometry args={[0.08, 0.1, 4]} />
                    {lamb(shade, { kind: "wool" })}
                  </mesh>
                </group>
              ))}
              {[-1, 1].map((sd) => (
                <mesh key={`chk${sd}`} position={[sd * 0.125, -0.035, 0.1]} scale={[0.9, 0.62, 0.95]} castShadow>
                  <sphereGeometry args={[0.075, 16, 12]} />
                  {lamb(belly, { kind: "wool" })}
                </mesh>
              ))}
              <WolfCheeks belly={belly} />
              {[-1, 1].map((sd) => (
                <group key={`e${sd}`} position={[sd * 0.085, 0.055, 0.14]}>
                  <mesh scale={[1.1, 0.82, 0.55]}>
                    <sphereGeometry args={[0.042, 16, 12]} />
                    {lamb("#1a0808")}
                  </mesh>
                  <mesh position={[0, 0.002, 0.024]}>
                    <sphereGeometry args={[0.022, 16, 12]} />
                    {lamb(trait?.eyeEmit ?? eye ?? "#ff2a28", { emissive: trait?.eyeEmit ?? "#ff2020", emit: 1.6 })}
                  </mesh>
                  <mesh position={[0.007, 0.01, 0.034]}>
                    <sphereGeometry args={[0.007, 16, 12]} />
                    {lamb("#ffd0d0", { emissive: "#ffffff", emit: 0.8 })}
                  </mesh>
                  <mesh position={[0, 0.028, 0.01]} scale={[1.15, 0.28, 0.7]}>
                    <sphereGeometry args={[0.04, 6, 4]} />
                    {lamb(dark, { kind: "wool" })}
                  </mesh>
                </group>
              ))}
              {[-1, 1].map((sd) => (
                <mesh key={`wf${sd}`} name="wolfFang" position={[sd * 0.028, -0.085, 0.46]} rotation={[Math.PI * 0.95, 0, sd * 0.18]} castShadow>
                  <coneGeometry args={[0.014, 0.08, 5]} />
                  {lamb("#f4eee6")}
                </mesh>
              ))}
            </>
          ) : champion ? (
            <group>
              {/* Visor slit with two amber eyes glowing in it. */}
              <mesh position={[0, 0.03, 0.205]}>
                <boxGeometry args={[0.27, 0.055, 0.04]} />
                {lamb("#14161a")}
              </mesh>
              {[-0.065, 0.065].map((x) => (
                <mesh key={x} position={[x, 0.03, 0.222]}>
                  <boxGeometry args={[0.05, 0.026, 0.012]} />
                  {lamb("#ffc850", { emissive: "#ffb030", emit: 1.4 })}
                </mesh>
              ))}
            </group>
          ) : (
            <LizardHead coat={coat} royal={royal} />
          )}
          {royal && !champion ? (
            <group position={[0, 0.16, -0.04]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.13, 0.14, 0.09, 8]} />
                {lamb("#c9a227")}
              </mesh>
              {[-1, 0, 1].map((i) => (
                <mesh key={`c${i}`} position={[i * 0.08, 0.1, 0.02]} castShadow>
                  <coneGeometry args={[0.032, 0.14, 5]} />
                  {lamb("#e8d48a")}
                </mesh>
              ))}
            </group>
          ) : null}
          <group ref={tongue} visible={false} position={[0, -0.075, wolf ? 0.4 : royal ? 0.52 : 0.46]}>
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.012, 0, 0.05]} rotation={[Math.PI / 2, 0, sd * -0.22]}>
                <coneGeometry args={[0.009, 0.2, 4]} />
                {lamb("#8a2a30")}
              </mesh>
            ))}
          </group>
        </group>
        <group ref={lArm} position={[-0.28, 1.1, 0.02]}>
          {wolf ? (
            <>
          <WolfLeg part="front" fur={fur} light={legLight} />
          <mesh position={[0, -0.578, 0.045]} scale={[1.15, 0.68, 1.5]} castShadow>
            <sphereGeometry args={[0.062, 12, 8]} />
            {lamb(paw)}
          </mesh>
          {[-0.025, 0.025].map((x) => (
            <mesh key={`lc${x}`} position={[x, -0.6, 0.12]} rotation={[1.35, 0, 0]}>
              <coneGeometry args={[0.012, 0.06, 5]} />
              {lamb("#e8e0d4")}
            </mesh>
          ))}
            </>
          ) : champion ? (
            // Out from under the breastplate (the arm pivots sit inside its 0.4 m half-width), steel with a gauntlet.
            <group position={[-0.2, 0, 0]}>
              <mesh position={[0, -0.3, 0.02]} castShadow>
                <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
                {lamb("#451977", { kind: "metal" })}
              </mesh>
              <mesh position={[0, -0.62, 0.04]} castShadow>
                <boxGeometry args={[0.17, 0.16, 0.18]} />
                {lamb("#3a342c", { kind: "leather" })}
              </mesh>
            </group>
          ) : (
            <group rotation={[0, 0, -0.5]}>
              <LizardArm coat={coat} side={-1} pauldron={seed % 2 === 0} />
            </group>
          )}
        </group>
        <group ref={rArm} position={[0.28, 1.1, 0.02]}>
          {wolf ? (
            <>
          <WolfLeg part="front" fur={fur} light={legLight} />
          <mesh position={[0, -0.578, 0.045]} scale={[1.15, 0.68, 1.5]} castShadow>
            <sphereGeometry args={[0.062, 12, 8]} />
            {lamb(paw)}
          </mesh>
          {[-0.025, 0.025].map((x) => (
            <mesh key={`rc${x}`} position={[x, -0.6, 0.12]} rotation={[1.35, 0, 0]}>
              <coneGeometry args={[0.012, 0.06, 5]} />
              {lamb("#e8e0d4")}
            </mesh>
          ))}
            </>
          ) : champion ? (
            // Out from under the breastplate (the arm pivots sit inside its 0.4 m half-width), steel with a gauntlet.
            <group position={[0.2, 0, 0]}>
              <mesh position={[0, -0.3, 0.02]} castShadow>
                <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
                {lamb("#451977", { kind: "metal" })}
              </mesh>
              <mesh position={[0, -0.62, 0.04]} castShadow>
                <boxGeometry args={[0.17, 0.16, 0.18]} />
                {lamb("#3a342c", { kind: "leather" })}
              </mesh>
            </group>
          ) : (
            <group rotation={[0, 0, 0.5]}>
              <LizardArm coat={coat} side={1} pauldron={seed % 3 === 0} />
            </group>
          )}
          <group ref={spear} visible={false} position={[0.08, -0.18, 0.04]} rotation={[0.08, 0, 0.06]}>
            {wolf ? (
              <>
            <mesh position={[0, 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.028, 1.25, 6]} />
              {lamb("#5a3d24")}
            </mesh>
            <mesh position={[0, 1.22, 0]} rotation={[Math.PI, 0, 0]} castShadow>
              <coneGeometry args={[0.05, 0.2, 5]} />
              {lamb("#c8d0d4")}
            </mesh>
              </>
            ) : (
              <LizardSpear />
            )}
          </group>
          <group ref={blade} visible={false} position={[0.04, -0.48, 0.1]} rotation={[1.22, 0.12, -0.18]}>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.028, 0.12, 6]} />
              {lamb("#3a2818")}
            </mesh>
            <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <boxGeometry args={[0.16, 0.028, 0.03]} />
              {lamb("#8a8070")}
            </mesh>
            <mesh position={[0, 0.5, 0]} castShadow>
              <boxGeometry args={[0.04, 0.72, 0.012]} />
              {lamb("#c8d0d8")}
            </mesh>
          </group>
        </group>
        <group ref={lLeg} position={[-0.18, 0.80, 0.04]}>
          {wolf ? (
            <>
          <WolfLeg part="thigh" fur={fur} light={legLight} />
          <group ref={lShin} position={[0, -0.3, 0.08]}>
            <WolfLeg part="shin" fur={fur} light={legLight} />
            <mesh position={[0, -0.262, -0.02]} scale={[1.1, 0.68, 1.5]} castShadow>
              <sphereGeometry args={[0.058, 12, 8]} />
              {lamb(paw)}
            </mesh>
          </group>
            </>
          ) : champion ? (
            <group>
              <mesh position={[0, -0.42, 0.02]} castShadow>
                <capsuleGeometry args={[0.11, 0.64, 4, 8]} />
                {lamb("#451977", { kind: "metal" })}
              </mesh>
              {/* Boot: same sole height as the old leg capsule (-0.91), so the feet stay on the floor. */}
              <mesh position={[0, -0.84, 0.06]} castShadow>
                <boxGeometry args={[0.22, 0.14, 0.3]} />
                {lamb("#2a2622", { kind: "leather" })}
              </mesh>
            </group>
          ) : (
            <LizardLeg coat={coat} side={-1} />
          )}
        </group>
        <group ref={rLeg} position={[0.18, 0.80, 0.04]}>
          {wolf ? (
            <>
          <WolfLeg part="thigh" fur={fur} light={legLight} />
          <group ref={rShin} position={[0, -0.3, 0.08]}>
            <WolfLeg part="shin" fur={fur} light={legLight} />
            <mesh position={[0, -0.262, -0.02]} scale={[1.1, 0.68, 1.5]} castShadow>
              <sphereGeometry args={[0.058, 12, 8]} />
              {lamb(paw)}
            </mesh>
          </group>
            </>
          ) : champion ? (
            <group>
              <mesh position={[0, -0.42, 0.02]} castShadow>
                <capsuleGeometry args={[0.11, 0.64, 4, 8]} />
                {lamb("#451977", { kind: "metal" })}
              </mesh>
              {/* Boot: same sole height as the old leg capsule (-0.91), so the feet stay on the floor. */}
              <mesh position={[0, -0.84, 0.06]} castShadow>
                <boxGeometry args={[0.22, 0.14, 0.3]} />
                {lamb("#2a2622", { kind: "leather" })}
              </mesh>
            </group>
          ) : (
            <LizardLeg coat={coat} side={1} />
          )}
        </group>
        {wolf ? <WolfTail fur={fur} dark={dark} sway={tail} /> : champion ? (
          <group ref={tail} />
        ) : (
          <group ref={tail} position={[0, 0.72, -0.17]} rotation={[1.05, 0, 0]}>
            <LizardTail coat={coat} long={winged} />
          </group>
        )}
      </group>
    </group>
  );
}

export function treeKey(x: number, z: number) {
  return `${x.toFixed(2)},${z.toFixed(2)}`;
}

export const fallenTrees = new Set<string>();
export const treeChops = new Map<string, number>();

export type AppleDrop = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  taken: boolean;
};
export const dropApples: AppleDrop[] = [];

const orchard = vWorld(-24.2, -80.8);
export const ORCHARD_TREE: TreeSpot = { x: orchard.x, z: orchard.z, s: 1.85, r: 0.2, h: 1.45 };

/** The grove trees actually drawn (N64Grove). Shared so apples only grow on trees you can see. */
export function groveSpots(denser: boolean, skipValley?: boolean) {
  let list = denser ? TREES : TREES.filter((_, i) => i % 3 === 0);
  if (skipValley) list = list.filter((t) => t.z < -250 || t.z > 110 || Math.abs(t.x) > 210);
  return list.slice(0, denser ? 48 : 28);
}
// Apples were picked as TREES[i % 6 === 2], which the grove (i % 3 === 0) never draws: 22 invisible apple trees.
// Now every other drawn meadow grove tree, plus the orchard tree.
export const APPLE_SPOTS: TreeSpot[] = [ORCHARD_TREE, ...groveSpots(false, true).filter((_, i) => i % 2 === 0)];
export const APPLE_KEYS = new Set(APPLE_SPOTS.map((t) => treeKey(t.x, t.z)));
const JACKPOT = APPLE_SPOTS[11] ? treeKey(APPLE_SPOTS[11].x, APPLE_SPOTS[11].z) : "";

const appleStock = new Map<string, number>();
const appleReady = new Map<string, number>();

export function applesLeft(k: string) {
  const until = appleReady.get(k) ?? 0;
  if (until > performance.now()) return 0;
  if (appleStock.has(k)) return appleStock.get(k)!;
  return k === JACKPOT ? 30 : 2;
}

export function shakeAppleTree(k: string, x: number, z: number) {
  const n = applesLeft(k);
  if (n <= 0) return;
  const drop = k === JACKPOT ? Math.min(n, 8) : Math.min(n, 1 + Math.floor(Math.random() * 2));
  const y = heightAt(x, z);
  for (let i = 0; i < drop; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.55 + Math.random() * 0.85;
    dropApples.push({
      x: x + Math.cos(a) * r,
      y: y + 5.2 + Math.random() * 1.2,
      z: z + Math.sin(a) * r,
      vx: Math.cos(a) * (1.1 + Math.random()),
      vy: 0.4 + Math.random() * 1.4,
      vz: Math.sin(a) * (1.1 + Math.random()),
      grounded: false,
      taken: false,
    });
  }
  appleStock.set(k, 0);
  appleReady.set(k, performance.now() + 42000);
  if (dropApples.length > 24) dropApples.splice(0, dropApples.length - 24);
  sfx.rustle();
}

const APPLE_GEO = new THREE.SphereGeometry(0.13, 7, 6);
const APPLE_MAT = new THREE.MeshLambertMaterial({ color: "#c43c32" });
const STEM_GEO = new THREE.CylinderGeometry(0.012, 0.016, 0.08, 4);
const STEM_MAT = new THREE.MeshLambertMaterial({ color: "#4a3220" });

/** Knock fruit from orchard trees, watch it bounce, pick it up. */
export function FallingApples() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const stem = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastSlash = useRef<object | null>(null);
  const lastShake = useRef(0);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (live.house || live.dungeon) return;
    const now = performance.now();
    const hit =
      (live.slash && live.slash !== lastSlash.current) ||
      live.rolling ||
      (Math.abs(live.speed) > 5.4 && live.grounded);
    lastSlash.current = live.slash;
    if (hit && now - lastShake.current > 280) {
      for (const t of APPLE_SPOTS) {
        // Grove apple trees only when the grove is drawn (cheap/iPad meadow skips it); the orchard tree always is.
        if (t !== ORCHARD_TREE && !treeSolids.has("grove")) continue;
        if (Math.hypot(live.x - t.x, live.z - t.z) > 7) continue;
        const sx = live.slash?.x ?? live.x;
        const sz = live.slash?.z ?? live.z;
        const reach = live.slash ? 2.4 : live.rolling ? 1.7 : 1.25;
        if (Math.hypot(sx - t.x, sz - t.z) < reach) {
          shakeAppleTree(treeKey(t.x, t.z), t.x, t.z);
          lastShake.current = now;
          break;
        }
      }
    }
    for (let i = dropApples.length - 1; i >= 0; i--) {
      const p = dropApples[i]!;
      if (p.taken) {
        dropApples.splice(i, 1);
        continue;
      }
      if (!p.grounded) {
        p.vy -= 22 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= Math.max(0, 1 - dt * 0.8);
        p.vz *= Math.max(0, 1 - dt * 0.8);
        const gy = heightAt(p.x, p.z) + 0.12;
        if (p.y <= gy) {
          p.y = gy;
          if (p.vy < -3.2) {
            p.vy = -p.vy * 0.32;
            p.vx *= 0.55;
            p.vz *= 0.55;
          } else {
            p.grounded = true;
            p.vy = 0;
            p.vx = 0;
            p.vz = 0;
          }
        }
      }
      // NUM-80: press the action button to take it.
      if (p.grounded && Math.hypot(live.x - p.x, live.z - p.z) < 1.5 && Math.abs(live.y - p.y) < 1.35) {
        const ap = p;
        offerPickup({
          key: "apple-" + i,
          x: p.x,
          z: p.z,
          r: 1.5,
          verb: "Pick up",
          name: "Apple",
          take: () => {
            if (ap.taken) return;
            ap.taken = true;
            const g = useGame.getState();
            const had = g.apples ?? 0;
            g.addApple();
            if (had === 0) revealItem("apple");
            sfx.pick();
            live.grabT = GRAB_T;
          },
        });
      }
    }
    const m = mesh.current;
    const s = stem.current;
    if (!m) return;
    const n = Math.min(dropApples.length, m.count);
    for (let i = 0; i < m.count; i++) {
      const p = i < n ? dropApples[i] : null;
      if (!p || p.taken) {
        dummy.position.set(0, -40, 0);
        dummy.scale.setScalar(0.001);
      } else {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(1);
        dummy.rotation.set(p.grounded ? 0.4 : p.vy * 0.08, i * 1.7, p.grounded ? 0.5 : 0.2);
      }
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (s) {
        dummy.position.set(p && !p.taken ? p.x : 0, p && !p.taken ? p.y + 0.1 : -40, p && !p.taken ? p.z : 0);
        dummy.scale.setScalar(p && !p.taken ? 1 : 0.001);
        dummy.updateMatrix();
        s.setMatrixAt(i, dummy.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    m.count = Math.max(1, n);
    if (s) {
      s.instanceMatrix.needsUpdate = true;
      s.count = Math.max(1, n);
    }
  });
  return (
    <group>
      <instancedMesh ref={mesh} args={[APPLE_GEO, APPLE_MAT, 24]} frustumCulled={false} castShadow />
      <instancedMesh ref={stem} args={[STEM_GEO, STEM_MAT, 24]} frustumCulled={false} />
    </group>
  );
}

const TRUNK_GEO = (() => {
  const pts = [0.22, 0, 0.2, 0.2, 0.18, 0.55, 0.16, 1, 0.14, 1.35].reduce<THREE.Vector2[]>((a, v, i, src) => {
    if (i % 2 === 0) a.push(new THREE.Vector2(v, src[i + 1]!));
    return a;
  }, []);
  return new THREE.LatheGeometry(pts, 14);
})();
const CROWN_GEO = new THREE.IcosahedronGeometry(1, 1);
const ROCK_GEO = (() => {
  const g = new THREE.DodecahedronGeometry(0.62, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1 + Math.sin(x * 7.1 + z * 5.3) * 0.08 + Math.cos(y * 6.2) * 0.05;
    pos.setXYZ(i, x * n, y * n * 0.78, z * n);
  }
  g.computeVertexNormals();
  return g;
})();

function TreeApples({ k, y, s }: { k: string; y: number; s: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = applesLeft(k) > 0;
  });
  const n = 11;
  return (
    <group ref={g}>
      {Array.from({ length: n }, (_, i) => {
        const a = i * 2.15 + s;
        const r = (0.72 + (i % 3) * 0.22) * s;
        const py = y + ((i % 4) * 0.18 - 0.22) * s;
        return (
          <mesh key={i} position={[Math.cos(a) * r, py, Math.sin(a) * r]} castShadow>
            <sphereGeometry args={[0.11 * Math.min(1.35, s), 8, 6]} />
            {lamb(i % 2 ? "#c43c32" : "#d45438")}
          </mesh>
        );
      })}
    </group>
  );
}

// The grove was one oak silhouette (5 variants) stamped 28 times. Mix in the shaped kinds; apple trees stay oaks.
const GROVE_KINDS: TreeKind[] = ["oak", "wide", "tall", "oak", "crooked", "short", "pine", "oak"];
function groveKind(t: TreeSpot): TreeKind {
  if (APPLE_KEYS.has(treeKey(t.x, t.z))) return "oak";
  return GROVE_KINDS[Math.abs(Math.round(t.x * 7 + t.z * 13)) % GROVE_KINDS.length]!;
}
/** Keeps each kind near the oak's overall height (tall is 4.6 m at scale 1, short 1.6 m, oak ~3.2 m). */
function groveFit(k: TreeKind) {
  return k === "tall" ? 0.78 : k === "short" ? 1.5 : k === "wide" ? 1.2 : k === "pine" ? 0.95 : 1;
}
function groveVariants(k: TreeKind) {
  return k === "pine" ? PINE_VARIANTS : k === "bush" ? BUSH_VARIANTS : k === "oak" ? OAK_VARIANTS : SHAPE_VARIANTS;
}
export function groveScale(t: TreeSpot) {
  const grow = APPLE_KEYS.has(treeKey(t.x, t.z)) ? 3.15 : 2.45;
  return ((3.4 * t.s * t.h * grow) / 3.4) * 0.8 * groveFit(groveKind(t));
}

/**
 * NUM-89 Run 552 GROVE_FALL (Kal): a chopped grove tree no longer snaps flat in one frame. It shudders, tips over slowly
 * away from the hero, bounces as it lands, lies a moment, sinks away and leaves a stump and two wood bundles (picked
 * up like the forest's; TreeChopFx). State per felled tree, keyed like fallenTrees.
 */
export const GROVE_FALL = { creak: 0.55, fall: 2.3, bounce: 0.4, lie: 3.0, sink: 1.5 };
export type GroveFall = { t: number; dx: number; dz: number; landed: boolean; bundled: boolean };
export const groveFalls = new Map<string, GroveFall>();
if (typeof window !== "undefined") (window as unknown as { __groveFalls?: typeof groveFalls }).__groveFalls ??= groveFalls; // QA probes
/** Tip angle (rad from upright), sink (0..1) and whether the trunk is gone, at t seconds after the last hit. */
export function groveFallPose(t: number): { tip: number; sink: number; landed: boolean; gone: boolean } {
  const F = GROVE_FALL;
  const flat = Math.PI / 2 - 0.08;
  if (t < F.creak) return { tip: 0.035 * Math.sin(t * 38) * (t / F.creak), sink: 0, landed: false, gone: false };
  const tf = t - F.creak;
  if (tf < F.fall) {
    const u = tf / F.fall;
    return { tip: flat * u * u * (0.35 + 0.65 * u), sink: 0, landed: false, gone: false };
  }
  const tb = tf - F.fall;
  if (tb < F.bounce) return { tip: flat - 0.09 * Math.sin((tb / F.bounce) * Math.PI), sink: 0, landed: true, gone: false };
  const tl = tb - F.bounce;
  if (tl < F.lie) return { tip: flat, sink: 0, landed: true, gone: false };
  const s = Math.min(1, (tl - F.lie) / F.sink);
  return { tip: flat, sink: s, landed: true, gone: s >= 1 };
}
const _fallAxis = new THREE.Vector3();

function SculptTree({ t, rev }: { t: TreeSpot; leaf: string; rev: number }) {
  const k = treeKey(t.x, t.z);
  const down = fallenTrees.has(k);
  const dent = treeChops.get(k) ?? 0;
  const y = heightAt(t.x, t.z);
  const apple = APPLE_KEYS.has(k);
  const grow = apple ? 3.15 : 2.45;
  const h = 3.4 * t.s * t.h * grow;
  const pivot = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = pivot.current;
    if (!g) return;
    const f = groveFalls.get(k);
    if (!f) {
      g.visible = !fallenTrees.has(k);
      g.quaternion.identity();
      g.position.y = 0;
      g.scale.setScalar(1);
      return;
    }
    const p = groveFallPose(f.t);
    g.visible = !p.gone;
    _fallAxis.set(f.dz, 0, -f.dx).normalize();
    g.quaternion.setFromAxisAngle(_fallAxis, p.tip);
    g.position.y = -p.sink * 0.9;
    g.scale.setScalar(1 - p.sink * 0.35);
  });
  const stumpR = trunkRadius(groveKind(t)) * groveScale(t) * 1.02;
  return (
    <group position={[t.x, y - 0.22, t.z]}>
      <group ref={pivot} position={[0, 0, 0]}>
        <group rotation={[0, t.r, 0]}>
          <LushTree solid={false} kind={groveKind(t)} variant={Math.round(Math.abs(t.x * 3 + t.z * 5))} scale={(h / 3.4) * 0.8 * groveFit(groveKind(t))} />
          {dent >= 2 && !down ? (
            <mesh position={[0, 0.9, 0.34 * (h / 3.4)]} rotation={[0.3, 0, 0]}>
              <boxGeometry args={[0.5 * t.s, 0.34, 0.2]} />
              {lamb("#e2c48a")}
            </mesh>
          ) : null}
          {apple && !down ? <TreeApples k={k} y={h * 1.0} s={t.s * grow * 2.3} /> : null}
        </group>
      </group>
      {down ? (
        <group key={rev} name="groveStump">
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[stumpR * 0.92, stumpR * 1.12, 0.6, 12]} />
            {lamb("#6a4a30")}
          </mesh>
          <mesh position={[0, 0.725, 0]} rotation={[0, t.r, 0]}>
            <cylinderGeometry args={[stumpR * 0.86, stumpR * 0.9, 0.02, 12]} />
            {lamb("#e2c48a")}
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

export function N64Grove({ denser, leaf, skipValley }: { denser: boolean; leaf: string; skipValley?: boolean }) {
  const spots = useMemo(() => {
    return groveSpots(denser, skipValley).filter((t) => !oakScatterClearsTree(t.x, t.z, trunkRadius(groveKind(t)) * groveScale(t) * 1.15));
  }, [denser, skipValley]);
  useEffect(() => {
    // NUM-89: h is the drawn tree's top, for the full-height climb and the branch perch (0 once it is felled).
    treeSolids.set("grove", spots.map((t) => ({ x: t.x, z: t.z, r: trunkRadius(groveKind(t)) * groveScale(t) * 1.15, k: treeKey(t.x, t.z), pine: groveKind(t) === "pine", h: fallenTrees.has(treeKey(t.x, t.z)) ? 0 : treeTop(groveKind(t), Math.round(Math.abs(t.x * 3 + t.z * 5)) % groveVariants(groveKind(t))) * groveScale(t) - 0.22 })));
    return () => void treeSolids.delete("grove");
  }, [spots]);
  const [rev, setRev] = useState(0);
  const last = useRef(0);
  const chopLatch = useRef(false);
  useFrame((_, dtRaw) => {
    const dt = Math.min(0.1, Math.max(0, dtRaw));
    let n = fallenTrees.size;
    for (const v of treeChops.values()) n += v;
    // NUM-89 GROVE_FALL: run the tip-and-fall clocks; on landing, two wood bundles roll off the trunk.
    for (const [k, f] of groveFalls) {
      f.t += dt;
      const p = groveFallPose(f.t);
      if (p.landed && !f.landed) {
        f.landed = true;
        sfx.chop();
      }
      if (p.landed && !f.bundled) {
        f.bundled = true;
        const t = spots.find((s) => treeKey(s.x, s.z) === k);
        if (t) {
          const len = treeTop(groveKind(t), 0) * groveScale(t);
          if (chopFx.mounted > 0) {
            for (const a of [0.32, 0.58]) {
              const bx = t.x + f.dx * len * a;
              const bz = t.z + f.dz * len * a;
              dropBundle(bx, bz, heightAt(bx, bz) + 0.7, -f.dz * 1.2 * (a < 0.5 ? 1 : -1), f.dx * 1.2 * (a < 0.5 ? 1 : -1), 2.6);
            }
          } else {
            // No bundle pickup drawn in this world: the wood goes straight into the bag, as before.
            const g = useGame.getState();
            const had = g.wood ?? 0;
            g.addWood(2);
            if (had === 0) revealItem("wood", true);
          }
        }
      }
      if (p.gone) {
        // Done: only the stump is left (fallenTrees keeps it felled and walk-through).
        groveFalls.delete(k);
      }
    }
    if (!live.swinging) chopLatch.current = false;
    else if (!chopLatch.current && live.slash && live.holding === "axe" && useGame.getState().hasAxe && !live.house) {
      for (const t of spots) {
        if (fallenTrees.has(treeKey(t.x, t.z))) continue;
        if (Math.hypot(live.slash.x - t.x, live.slash.z - t.z) < 1.55) {
          chopLatch.current = true;
          const k = treeKey(t.x, t.z);
          const c = (treeChops.get(k) ?? 0) + 1;
          treeChops.set(k, c);
          sfx.chop();
          if (c >= 3) {
            // NUM-89 GROVE_FALL: it tips over away from the hero instead of snapping flat; the wood drops on landing.
            fallenTrees.add(k);
            const dx = t.x - live.x;
            const dz = t.z - live.z;
            const dl = Math.hypot(dx, dz) || 1;
            groveFalls.set(k, { t: 0, dx: dx / dl, dz: dz / dl, landed: false, bundled: false });
            const sol = treeSolids.get("grove")?.find((s) => s.k === k);
            if (sol) sol.h = 0; // no branch perch on a felled tree
          }
          break;
        }
      }
    }
    if (n !== last.current) {
      last.current = n;
      setRev(n);
    }
  });
  return (
    <group>
      {spots.map((t, i) => (
        <SculptTree key={i} rev={rev} t={t} leaf={leaf} />
      ))}
      <FallingLeaves leaf={leaf} />
    </group>
  );
}

function FallingLeaves({ leaf }: { leaf: string }) {
  const g = useRef<THREE.Group>(null);
  const bits = useRef(
    Array.from({ length: 6 }, (_, i) => {
      const t = TREES[i * 3] ?? TREES[i] ?? { x: 0, z: 0 };
      return {
        x: t.x + (Math.random() - 0.5) * 4,
        y: heightAt(t.x, t.z) + 4 + Math.random() * 3,
        z: t.z + (Math.random() - 0.5) * 4,
        s: 0.08 + Math.random() * 0.06,
        spin: Math.random() * 6,
      };
    }),
  );
  useFrame((_, dt) => {
    if (!g.current || live.house || live.cave) return;
    const rain = live.rainT > 0 ? 2.4 : 1;
    bits.current.forEach((b, i) => {
      b.y -= dt * (0.85 * rain);
      b.x += Math.sin(b.spin + b.y) * dt * 0.45;
      b.z += Math.cos(b.spin * 0.7) * dt * 0.3;
      b.spin += dt * 2.4;
      const floor = heightAt(b.x, b.z) + 0.04;
      if (b.y <= floor) {
        const t = TREES[(i * 5 + (live.dayCycle % 9)) % TREES.length] ?? TREES[0]!;
        b.x = t.x + (Math.random() - 0.5) * 5;
        b.z = t.z + (Math.random() - 0.5) * 5;
        b.y = heightAt(b.x, b.z) + 5.2 + Math.random() * 2.4;
      }
      const c = g.current!.children[i];
      if (c) {
        c.position.set(b.x, b.y, b.z);
        c.rotation.set(b.spin, b.spin * 0.7, b.spin * 0.4);
      }
      if (Math.hypot(live.x - b.x, live.z - b.z) < 0.55 && Math.abs(live.y - b.y) < 0.7 && !live.sit) {
        const t = TREES[(i * 3) % TREES.length] ?? TREES[0]!;
        b.x = t.x;
        b.z = t.z;
        b.y = heightAt(t.x, t.z) + 6;
        live.leafN += 1;
        sfx.rustle();
        if (live.leafN === 8 && !live.smashed.leaves) {
          live.smashed.leaves = true;
          const n = payOnce("n64#1", 10);
          if (n > 0) revealItem("coin");
          live.hint = "Eight leaves. You caught the wind.";
          sfx.chime();
        } else live.hint = live.leafN === 1 ? "A falling leaf." : `${live.leafN} leaves.`;
      }
    });
  });
  return (
    <group ref={g}>
      {bits.current.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]}>
          <planeGeometry args={[b.s * 2.2, b.s * 1.4]} />
          <meshLambertMaterial color={i % 3 ? leaf : "#c45c48"} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

export function N64Rocks() {
  const [n, setN] = useState(0);
  useFrame(() => {
    if (blownRocks.size !== n) setN(blownRocks.size);
  });
  const spots = useMemo(() => ROCKS.filter((_, i) => i % 3 === 0).slice(0, 36), []);
  return (
    <group>
      {spots.map((r, i) => {
        if (rockGone(r.x, r.z)) return null;
        const y = heightAt(r.x, r.z);
        const big = r.s >= 1.1;
        return (
          <mesh
            key={i}
            geometry={ROCK_GEO}
            position={[r.x, y + (big ? 0.42 : 0.16) * r.s, r.z]}
            rotation={[0.15, r.r, 0.08]}
            scale={[r.s * (big ? 1.35 : 0.72), r.s * (big ? 1.05 : 0.55), r.s * (big ? 1.28 : 0.7)]}
          >
            {lamb(i % 3 === 0 ? "#8a8680" : i % 3 === 1 ? "#7a7468" : "#6a6860")}
          </mesh>
        );
      })}
    </group>
  );
}

export function Boulder({ s = 1, r = 0, moss = false }: { s?: number; r?: number; moss?: boolean }) {
  return (
    <mesh geometry={ROCK_GEO} rotation={[0.12, r, 0.06]} scale={[s * 1.15, s * 0.82, s * 1.08]} castShadow>
      {lamb(moss ? "#6a7460" : "#7a7468")}
    </mesh>
  );
}

export function ThrownBoulder({ scale = 1 }: { scale?: number }) {
  return (
    <mesh geometry={ROCK_GEO} scale={scale} castShadow>
      {lamb("#7a7468")}
    </mesh>
  );
}

export function N64Nag({
  laugh,
  seed = 0,
  pose,
  poseRef,
}: {
  laugh?: boolean;
  seed?: number;
  pose?: FangPose;
  poseRef?: MutableRefObject<FangPose>;
}) {
  return <N64Foe kind="nag" seed={seed} pose={pose ?? (laugh ? "yell" : "idle")} poseRef={poseRef} world="grove" />;
}

// NUM-123 (Kal 2026-12-22): apples on the ground twinkle a little now and then until picked up.
sparkleListers.push((out) => {
  for (const p of dropApples) if (p.grounded && !p.taken) out.push({ x: p.x, z: p.z, y0: p.y + 0.3 });
});

// Run 163 OUTFITS_V2 (Payton): the ten outfits as real gear on the real hero rig, matched to the concept pictures in
// numera-outfits-out (not just recolours). Each slot below is mounted inside one joint group of the hero
// (head, chest, torso back, upper arm, forearm, hand, thigh, shin, boot), so every piece moves with the rig.
// Shapes are lathed shells, swept tubes and extruded outlines (no balls, no boxes). One merged draw per slot where
// the piece is rigid; capes, scarf tails and wings sway on their own.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { HeroOutfitId } from "../heroOutfits";
import { useGame } from "../store";
import { heroWearShown } from "../freshStart";
import { useFreshHero } from "./freshHero";
import { live } from "./live";
import { lamb } from "./mats";
import { StaticMerge } from "./staticMerge";

export type GearSlot = "head" | "chest" | "back" | "arm" | "fore" | "hand" | "thigh" | "shin" | "boot";

/** Which outfit the hero shows gear for (none while a temple suit is worn). */
export function useOutfit(): HeroOutfitId | "" {
  const fresh = useFreshHero();
  const id = useGame((s) => heroWearShown(s, fresh).heroOutfit) as HeroOutfitId | "" | undefined;
  const suit = useGame((s) => heroWearShown(s, fresh).wearSuit);
  return suit ? "" : id || "";
}
/**
 * Run 165 OUTFITS_V4: how much of the hero's own tunic skirt shows under each outfit (1 = all of it, 0 = hidden) so the
 * concept's trousers show (Fire Suit's red trousers, Iron Boots' blue ones, the Skull suit's dark legs, ...).
 */
export function outfitSkirt(id: string) {
  switch (id) {
    case "fire": case "iron": case "skull": case "cliff": case "heavy":
      return 0;
    case "snow":
      return 0.55;
    case "royal":
      return 0.55;
    case "desert":
      return 0.7;
  }
  return 1;
}
/** The closed helm hides the hair. */
export function outfitHidesHair(id: string) {
  return id === "heavy";
}

// ---------------------------------------------------------------- shape helpers
const V2 = (r: number, y: number) => new THREE.Vector2(Math.max(0.0005, r), y);
/** Lathe from a top-to-bottom [r, y] profile, optionally a partial turn (phi 0 = +z, the hero's back; PI = front). */
function lat(profile: [number, number][], segs = 20, phi0 = 0, phiLen = Math.PI * 2) {
  const g = new THREE.LatheGeometry([...profile].reverse().map(([r, y]) => V2(r, y)), segs, phi0, phiLen);
  g.computeVertexNormals();
  return g;
}
/** The hero tunic's outline (bodice + skirt), used to fit garments over it. Use with TORSO_FIT. */
const TUNIC_OUT: [number, number][] = [
  [0.001, 0.578], [0.09, 0.572], [0.165, 0.54], [0.214, 0.48], [0.244, 0.4], [0.246, 0.33], [0.228, 0.24], [0.206, 0.15],
  [0.212, 0.09], [0.234, 0.03], [0.262, -0.025], [0.292, -0.12], [0.335, -0.2], [0.362, -0.3],
];
function tunicR(y: number) {
  const P = TUNIC_OUT;
  if (y >= P[0]![1]) return P[0]![0];
  for (let i = 0; i < P.length - 1; i++) {
    const [r0, y0] = P[i]!, [r1, y1] = P[i + 1]!;
    if (y <= y0 && y >= y1) return r0 + ((y0 - y) / (y0 - y1)) * (r1 - r0);
  }
  return P[P.length - 1]![0] + (P[P.length - 1]![1] - y) * 0.3;
}
function torsoShell(d: number, yTop: number, yBot: number, phi0 = 0, phiLen = Math.PI * 2, flare = 0, n = 14, segs = 28) {
  const prof: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const y = yTop + ((yBot - yTop) * i) / n;
    prof.push([tunicR(y) + d + flare * Math.max(0, (0.05 - y) / 0.35), y]);
  }
  return lat(prof, segs, phi0, phiLen);
}
const TORSO_FIT = { position: [0, 0, 0.02] as [number, number, number], scale: [0.96, 1, 0.74] as [number, number, number] };
/** A tube along points. */
function tube(pts: [number, number, number][], r: number, seg = 24, rs = 6, closed = false) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed);
}
/** A flat outline (leaf, feather, emblem) extruded a little with a soft bevel. */
function plate(shape: THREE.Shape, depth = 0.01, bevel = 0.004) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}
function leafShape(w: number, L: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(w, L * 0.35, 0, L);
  s.quadraticCurveTo(-w, L * 0.35, 0, 0);
  return s;
}
/** Run 164: a flame tongue (Fire Suit vest hem). */
function flameShape(w: number, L: number, lean = 0.3) {
  const s = new THREE.Shape();
  s.moveTo(-w, 0);
  s.quadraticCurveTo(-w * 1.1, L * 0.45, -w * 0.2 + lean * w, L * 0.7);
  s.quadraticCurveTo(lean * w * 0.6, L * 0.85, lean * w * 1.6, L);
  s.quadraticCurveTo(w * 0.9, L * 0.55, w * 0.55, L * 0.38);
  s.quadraticCurveTo(w * 1.2, L * 0.2, w, 0);
  s.closePath();
  return s;
}
function featherShape(w: number, L: number) {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.3, 0);
  s.quadraticCurveTo(-w, L * 0.5, -w * 0.15, L);
  s.quadraticCurveTo(w * 0.4, L * 0.98, w * 0.55, L * 0.75);
  s.quadraticCurveTo(w * 0.7, L * 0.3, w * 0.3, 0);
  s.lineTo(-w * 0.3, 0);
  return s;
}
/** A boot foot: side outline (toe forward = -z) extruded across the foot. Bottom at y0. */
function footGeo(len: number, h: number, w: number, y0: number, toeUp = 0.02) {
  const s = new THREE.Shape();
  // shape x = forward, y = up
  s.moveTo(-0.11, y0);
  s.lineTo(len - 0.13, y0);
  s.quadraticCurveTo(len - 0.04, y0, len - 0.03, y0 + h * 0.35 + toeUp);
  s.quadraticCurveTo(len - 0.05, y0 + h * 0.85, len - 0.2, y0 + h);
  s.lineTo(-0.06, y0 + h * 1.15);
  s.quadraticCurveTo(-0.13, y0 + h * 0.7, -0.11, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -w / 2);
  g.rotateY(Math.PI / 2); // shape x (forward) -> -z
  g.computeVertexNormals();
  return g;
}
/**
 * Run 174 IRON_BOOTS: a rounded shoe body (no flat extruded sides): rings along the foot from the heel (z0) to the toe
 * tip (z1, toward -z), each a soft rounded section with a flat-ish bottom at y0; the heel and toe close smoothly.
 * t0/t1 cut a part of it (a toe cap), grow scales it out a little to sit over the shoe.
 */
function shoeGeo(z0: number, z1: number, W: number, H: number, y0: number, t0 = 0, t1 = 1, grow = 1, toeW = 0.02, toeH = 0.07) {
  const NT = 22, NA = 20;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NT; i++) {
    const t = t0 + ((t1 - t0) * i) / NT;
    const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 2.6)), 0.5);
    const w = (W + toeW * t) * e * grow;
    const sm = Math.min(1, Math.max(0, (t - 0.3) / 0.6));
    const h = (H - toeH * sm * sm * (3 - 2 * sm)) * Math.pow(e, 0.55) * grow;
    const z = z0 + (z1 - z0) * t;
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      const x = w * Math.sign(c) * Math.pow(Math.abs(c), 0.75);
      const yy = sn >= 0 ? 0.3 + 0.7 * Math.pow(sn, 0.8) : 0.3 - 0.3 * Math.pow(-sn, 0.35);
      pos.push(x, y0 - (grow - 1) * 0.02 + h * yy, z);
    }
  }
  for (let i = 0; i < NT; i++)
    for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      if (z1 < z0) idx.push(a, b, a + 1, a + 1, b, b + 1);
      else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A cloth sheet hanging from the shoulders round the back: u across, v down; jag = tattered hem. */
function capeGeo(top: number, len: number, w0: number, w1: number, jag: number, seed = 1) {
  const NU = 16, NV = 12;
  const pos: number[] = [];
  const idx: number[] = [];
  const hem = (u: number) => (jag ? jag * (0.5 + 0.5 * Math.sin(u * 37 + seed) * Math.cos(u * 11)) * (Math.abs(Math.sin(u * 23 + seed * 3)) > 0.4 ? 1 : 0.2) : 0);
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU - 0.5;
      const w = w0 + (w1 - w0) * v;
      const x = u * 2 * w;
      const yy = top - v * (len - hem(u) * v);
      // wraps round the back: shoulders hug the body, the lower part hangs out behind the shield
      const z = 0.06 + Math.sqrt(Math.max(0, 1 - (u * 2) ** 2)) * (0.16 + 0.14 * Math.min(1, v * 3)) + 0.06 * v + Math.sin(u * 9) * 0.012 * v;
      pos.push(x, yy, z);
    }
  }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A hanging ribbon (scarf tail), from the origin down/back. */
function ribbonGeo(len: number, w: number, fork = false) {
  const NV = 8;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const y = -v * len;
    const z = v * v * 0.08;
    const hw = w * (fork && j === NV ? 0.2 : 1);
    pos.push(-hw, y, z, hw, y + (fork && j === NV ? 0.04 : 0), z);
  }
  for (let j = 0; j < NV; j++) {
    const a = j * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A fur roll: a fat torus whose tube swells in tufts. */
function furRing(R: number, r: number, tufts = 14) {
  const g = new THREE.TorusGeometry(R, r, 8, 48);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.y, v.x);
    const cx = Math.cos(a) * R, cy = Math.sin(a) * R;
    const k = 1 + 0.28 * Math.max(0, Math.sin(a * tufts)) + 0.08 * Math.sin(a * 37);
    p.setXYZ(i, cx + (v.x - cx) * k, cy + (v.y - cy) * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
const DS = THREE.DoubleSide;

// ---------------------------------------------------------------- palette
const C = {
  steel: "#a2aab4", steelDk: "#6e7680", iron: "#4a4f58", ironLt: "#6c727c", gold: "#d4a634", brass: "#b8862e",
  leather: "#6a4326", leatherDk: "#3e2616", cream: "#efe4cc", white: "#f4f6f8", teal: "#2f8a84", tealDk: "#1f5e5a",
  royal: "#2346a0", royalDk: "#16306e", leaf: "#5a8a3a", leafDk: "#3a6626", leafLt: "#8ab25a",
  bone: "#ece6d6", boneDk: "#a8a092", night: "#1c1626", purple: "#3c2458", scarfRed: "#c42a22", sky: "#4a9ad8", fur: "#f6f4ee",
  lens: "#2a3e48", rope: "#b89a5a",
};

// ---------------------------------------------------------------- shared pieces
function Goggles({ y = 1.02, z = -0.262, tilt = -0.55, lens = C.lens, rim = C.brass, strap = C.leatherDk }: { y?: number; z?: number; tilt?: number; lens?: string; rim?: string; strap?: string }) {
  const strapG = useMemo(() => new THREE.TorusGeometry(0.292, 0.018, 5, 40), []);
  const rimG = useMemo(() => lat([[0.058, 0.03], [0.064, 0.0], [0.06, -0.03], [0.045, -0.032]], 18), []);
  return (
    <group>
      <mesh geometry={strapG} position={[0, y - 0.02, 0.02]} rotation={[Math.PI / 2 + 0.38, 0, 0]} scale={[1.02, 1, 1]}>
        {lamb(strap, { kind: "leather" })}
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.088, y + 0.02, z - 0.03]} rotation={[Math.PI / 2 + tilt, 0, sd * -0.12]}>
          <mesh geometry={rimG}>{lamb(rim, { kind: "metal" })}</mesh>
          <mesh position={[0, -0.031, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.046, 18]} />
            {lamb(lens, { kind: "metal", side: DS })}
          </mesh>
        </group>
      ))}
      <mesh position={[0, y + 0.02, z - 0.025]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.06, 6]} />
        {lamb(rim, { kind: "metal" })}
      </mesh>
    </group>
  );
}

/** Run 164: the Fire Suit's single wide visor goggles pushed up on the forehead (concept 02). */
function FireVisor() {
  const g = useMemo(
    () => ({
      lens: lat([[0.322, 1.075], [0.33, 1.03], [0.326, 0.985]], 20, Math.PI - 0.95, 1.9),
      rimT: lat([[0.33, 1.088], [0.338, 1.075], [0.33, 1.065]], 20, Math.PI - 1.0, 2.0),
      rimB: lat([[0.334, 0.995], [0.34, 0.982], [0.33, 0.972]], 20, Math.PI - 1.0, 2.0),
      side: new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12),
      strap: new THREE.TorusGeometry(0.31, 0.02, 5, 40),
    }),
    [],
  );
  return (
    <group position={[0, 0.02, 0.0]}>
      <mesh geometry={g.strap} position={[0, 1.02, 0.02]} rotation={[Math.PI / 2 + 0.1, 0, 0]}>{lamb("#2a2420", { kind: "leather" })}</mesh>
      <mesh geometry={g.lens}>{lamb("#2e3a46", { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.rimT}>{lamb("#a8acb4", { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.rimB}>{lamb("#a8acb4", { kind: "metal", side: DS })}</mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} geometry={g.side} position={[sd * 0.27, 1.03, -0.19]} rotation={[0, 0, Math.PI / 2]} >{lamb("#8a8e96", { kind: "metal" })}</mesh>
      ))}
    </group>
  );
}

const HOOD_K = 1.1; // Run 165: closer-fitting hood (concept 03)
const CAP_K = 1.14;
/** A hood up over the head with the face open (head frame). */
function Hood({ color, rimColor, point = 0, leaves = false }: { color: string; rimColor?: string; point?: number; leaves?: boolean }) {
  const hood = useMemo(
    () =>
      lat(
        [[0.001, 1.2 + point], [0.12, 1.17 + point * 0.4], [0.27, 1.08], [0.37, 0.95], [0.395, 0.8], [0.37, 0.64], [0.3, 0.52], [0.26, 0.46]],
        28,
        Math.PI + 0.62,
        Math.PI * 2 - 1.24,
      ),
    [point],
  );
  // the hood's front brim over the forehead
  const brim = useMemo(() => lat([[0.001, 1.2 + point], [0.12, 1.17 + point * 0.4], [0.27, 1.08], [0.335, 1.0]], 16, Math.PI - 0.66, 1.32), [point]);
  const leafG = useMemo(() => plate(leafShape(0.05, 0.16), 0.006, 0.002), []);
  const fur = useMemo(() => furRing(0.27, 0.05, 11), []);
  // grown about the skull centre (0, 0.8) so it clears the hair crest
  return (
    <group position={[0, 0.8 * (1 - HOOD_K), 0.02]} scale={HOOD_K}>
      <StaticMerge>
        <mesh geometry={hood} castShadow>{lamb(color, { kind: "cloth", side: DS })}</mesh>
        <mesh geometry={brim} castShadow>{lamb(color, { kind: "cloth", side: DS })}</mesh>
        {rimColor ? (
          <mesh geometry={fur} position={[0, 0.8, -0.27]} scale={[1, 1.32, 0.6]}>
            {lamb(rimColor, { kind: "cloth" })}
          </mesh>
        ) : null}
        {leaves
          ? Array.from({ length: 13 }, (_, i) => {
              const a = -1 + (i / 12) * 2; // round the face opening
              const x = Math.sin(a * 1.45) * 0.33, y = 0.8 + Math.cos(a * 1.45) * 0.34;
              return (
                <mesh key={i} geometry={leafG} position={[x, y, -0.27 + Math.abs(a) * 0.08]} rotation={[0.3, 0, -a * 1.45 + Math.PI]}>
                  {lamb(i % 2 ? C.leafDk : C.leafLt, { kind: "leaf" })}
                </mesh>
              );
            })
          : null}
        {leaves
          ? Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2;
              // Run 174 CHIN (Payton: a stripe on his chin): the front leaves of this ring stood up over his chin; the
              // chest's leaf collar already fills the front, so the ring only goes round the sides and back
              if (Math.cos(a) < -0.45) return null;
              return (
                <mesh key={`b${i}`} geometry={leafG} position={[Math.sin(a) * 0.37, 0.58 + (i % 3) * 0.05, Math.cos(a) * 0.36]} rotation={[Math.cos(a) * -0.4 + Math.PI, a, 0]} scale={1.3}>
                  {lamb(i % 2 ? C.leaf : C.leafDk, { kind: "leaf" })}
                </mesh>
              );
            })
          : null}
      </StaticMerge>
    </group>
  );
}


/**
 * Run 165 OUTFITS_V4 (Payton): the Skull Mask rebuilt from the concept (04) - an animal-skull MASK worn over his face
 * (his own hair, ears and chin stay a person's; nothing skeletal on the body). Wide brow, big slanted angular eye
 * sockets with a teal glow, cheekbone points sticking out at the sides, a muzzle that tapers below the chin with an
 * inverted-heart nose hole and a row of long fangs hanging over the chin (the gaps show his chin behind). Built as
 * one curved sheet that follows the face (a grid bent round the head, the snout pushed forward, the sockets set back)
 * cut to the concept's outline by a painted texture (alpha test), with flat-shaded facets painted on.
 */
const MX0 = -0.4, MX1 = 0.4, MY0 = 0.34, MY1 = 1.1;
type P2 = [number, number];
const MASK_OUT: P2[] = (() => {
  const R: P2[] = [[0, 1.05], [0.07, 1.06], [0.16, 1.04], [0.24, 0.995], [0.29, 0.92], [0.295, 0.82], [0.36, 0.72], [0.245, 0.665], [0.175, 0.59], [0.15, 0.52], [0.138, 0.47]]; // Run 165c: the muzzle narrows hard below the cheekbones
  const fx = [0.11, 0.067, 0.023];
  const tip = [0.36, 0.3, 0.39];
  const F: P2[] = [];
  fx.forEach((x, i) => {
    F.push([x + 0.026, 0.468], [x - 0.005, tip[i]!], [x - 0.02, 0.468]);
    if (i < 2) F.push([(x + fx[i + 1]!) / 2, 0.455]);
  });
  F.push([0, 0.45]);
  const right = [...R, ...F];
  const left = [...right].reverse().map(([x, y]) => [-x, y] as P2).filter(([x]) => x < 0);
  return [...right.filter(([x]) => x >= 0), ...left];
})();
const SOCKET: P2[] = ([[0.045, 0.765], [0.08, 0.84], [0.135, 0.895], [0.2, 0.925], [0.27, 0.915], [0.29, 0.86], [0.245, 0.8], [0.16, 0.765], [0.09, 0.745]] as P2[]).map(([x, y]) => [0.165 + (x - 0.165) * 1.15, 0.835 + (y - 0.835) * 1.2] as P2); // Run 165c: a teardrop rising outward, inner tip low by the nose (concept)
function maskSurfZ(x: number, y: number) {
  const e = 1 - (x / 0.41) ** 2 - ((y - 0.8) / 0.52) ** 2 * 0.35;
  let z = -Math.sqrt(Math.max(0.12, e)) * 0.338;
  const low = Math.min(1, Math.max(0, (0.7 - y) / 0.22));
  z -= 0.045 * low * Math.max(0, 1 - (x / 0.26) ** 2); // the muzzle stands forward over the mouth and chin
  if (y < 0.62) z = Math.min(z, -0.275 - 0.03 * Math.max(0, 1 - (x / 0.2) ** 2));
  z -= 0.014 * Math.exp(-(((y - 0.955) / 0.05) ** 2)) * Math.max(0, 1 - (x / 0.3) ** 2); // brow ridge
  z -= 0.022 * Math.exp(-(((Math.abs(x) - 0.3) / 0.06) ** 2) - ((y - 0.73) / 0.06) ** 2); // cheekbones
  const ex = Math.abs(x) - 0.165, ey = y - 0.82;
  z += 0.018 * Math.exp(-((ex / 0.1) ** 2) - (ey / 0.07) ** 2); // sockets set back
  return z;
}
function maskTex() {
  const N = 512;
  const toPx = ([x, y]: P2): P2 => [((x - MX0) / (MX1 - MX0)) * N, ((MY1 - y) / (MY1 - MY0)) * N];
  const poly = (c: CanvasRenderingContext2D, pts: P2[], mirror = 1) => {
    c.beginPath();
    pts.forEach((p, i) => {
      const [a, b] = toPx([p[0] * mirror, p[1]]);
      if (i) c.lineTo(a, b);
      else c.moveTo(a, b);
    });
    c.closePath();
  };
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const c = cv.getContext("2d")!;
  // ivory base cut to the outline
  poly(c, MASK_OUT);
  c.fillStyle = "#f0ece4";
  c.fill();
  c.save();
  poly(c, MASK_OUT);
  c.clip();
  // painted facets (low-poly planes catching light differently, like the concept)
  const facet = (pts: P2[], col: string) => {
    for (const m of [1, -1]) {
      poly(c, pts, m);
      c.fillStyle = col;
      c.fill();
    }
  };
  facet([[0, 1.06], [0.16, 1.05], [0.06, 0.95], [0, 0.97]], "#f6f2ea");
  facet([[0.16, 1.05], [0.26, 0.99], [0.28, 0.9], [0.06, 0.95]], "#ece7dc");
  facet([[0.27, 0.9], [0.33, 0.9], [0.33, 0.8], [0.285, 0.8]], "#c9c1b0");
  facet([[0.29, 0.815], [0.34, 0.8], [0.4, 0.73], [0.31, 0.69], [0.235, 0.735]], "#d8d0c0");
  facet([[0.235, 0.735], [0.31, 0.69], [0.2, 0.6], [0.16, 0.53], [0.1, 0.6], [0.1, 0.735]], "#d6d0c4");
  facet([[0, 0.8], [0.055, 0.8], [0.12, 0.735], [0.12, 0.6], [0.06, 0.55], [0, 0.56]], "#eee8dc");
  facet([[0.1, 0.6], [0.16, 0.53], [0.15, 0.49], [0.06, 0.5], [0.06, 0.55]], "#c4bcae");
  // facet edges and a couple of cracks
  c.strokeStyle = "rgba(120,108,92,0.55)";
  c.lineWidth = 2;
  for (const m of [1, -1]) {
    for (const line of [[[0, 0.95], [0.06, 0.93], [0.27, 0.92]], [[0.12, 0.735], [0.12, 0.6], [0.06, 0.5]], [[0.235, 0.735], [0.25, 0.6]], [[0.2, 1.02], [0.17, 0.97], [0.19, 0.95]]] as P2[][]) {
      c.beginPath();
      line.forEach((p, i) => {
        const [a, b] = toPx([p[0] * m, p[1]]);
        if (i) c.lineTo(a, b);
        else c.moveTo(a, b);
      });
      c.stroke();
    }
  }
  // eye sockets: dark, with a soft teal light inside
  for (const m of [1, -1]) {
    poly(c, SOCKET, m);
    c.fillStyle = "#0b0a10";
    c.fill();
    poly(c, SOCKET, m);
    c.strokeStyle = "#9a917f";
    c.lineWidth = 4;
    c.stroke();
    const [gx, gy] = toPx([0.165 * m, 0.835]);
    const gr = c.createRadialGradient(gx, gy, 3, gx, gy, 44);
    gr.addColorStop(0, "#e8fffb");
    gr.addColorStop(0.28, "#5ff4e4");
    gr.addColorStop(0.7, "rgba(40,190,175,0.55)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = gr;
    c.save();
    poly(c, SOCKET, m);
    c.clip();
    c.beginPath();
    c.ellipse(gx, gy, 40, 24, m * 0.3, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // the nose hole: an upside-down heart
  const nose: P2[] = [[0, 0.585], [0.03, 0.62], [0.05, 0.665], [0.03, 0.69], [0.008, 0.672], [0, 0.66]];
  poly(c, [...nose, ...[...nose].reverse().map(([x, y]) => [-x, y] as P2)]);
  c.fillStyle = "#141018";
  c.fill();
  // fangs: a shade line down each one and darker gaps at the gum line
  c.strokeStyle = "rgba(140,128,110,0.8)";
  c.lineWidth = 2;
  for (const x of [0.13, 0.078, 0.027, -0.027, -0.078, -0.13]) {
    const [a0, b0] = toPx([x + 0.006, 0.465]);
    const [a1, b1] = toPx([x - 0.002, 0.39]);
    c.beginPath();
    c.moveTo(a0, b0);
    c.lineTo(a1, b1);
    c.stroke();
  }
  c.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  // glow map: only the teal eye light
  const ev = document.createElement("canvas");
  ev.width = ev.height = 256;
  const e = ev.getContext("2d")!;
  e.fillStyle = "#000";
  e.fillRect(0, 0, 256, 256);
  e.drawImage(cv, 0, 0, 256, 256);
  const id = e.getImageData(0, 0, 256, 256);
  for (let i = 0; i < id.data.length; i += 4) {
    const r = id.data[i]!, g = id.data[i + 1]!, b = id.data[i + 2]!;
    const teal = g > 120 && b > 110 && r < g - 40;
    const k = teal ? 1 : 0;
    id.data[i] = r * k;
    id.data[i + 1] = g * k;
    id.data[i + 2] = b * k;
  }
  e.putImageData(id, 0, 0);
  const et = new THREE.CanvasTexture(ev);
  et.colorSpace = THREE.SRGBColorSpace;
  return { t, et };
}
let MASK_TEX: { t: THREE.CanvasTexture; et: THREE.CanvasTexture } | null = null;
function maskGeo() {
  const NX = 40, NY = 40;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NY; j++)
    for (let i = 0; i <= NX; i++) {
      const u = i / NX, v = j / NY;
      const x = MX0 + u * (MX1 - MX0), y = MY0 + v * (MY1 - MY0);
      pos.push(x, y, maskSurfZ(x, y));
      uv.push(u, v);
    }
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c2 = a + NX + 1, d = c2 + 1;
      idx.push(a, b, c2, b, d, c2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function SkullMask() {
  const g = useMemo(() => ({ sheet: maskGeo(), strap: new THREE.TorusGeometry(0.315, 0.018, 5, 40, Math.PI * 0.82) }), []);
  MASK_TEX ??= maskTex();
  return (
    <group position={[0, 0.01, -0.02]} scale={1.04}>
      <mesh geometry={g.sheet} castShadow>
        <meshLambertMaterial map={MASK_TEX.t} emissiveMap={MASK_TEX.et} emissive="#ffffff" emissiveIntensity={2.05} alphaTest={0.5} side={DS} flatShading />
      </mesh>
      {/* the dark strap round the back of the head, above the ears */}
      <mesh geometry={g.strap} position={[0, 0.9, 0.02]} rotation={[Math.PI / 2 - 0.12, 0, Math.PI * 0.09]}>{lamb("#2a2026", { kind: "leather" })}</mesh>
    </group>
  );
}

/**
 * Run 173 (Payton: hair and elf ears poked through the Heavy Armor helmet): while the closed helm is on, everything
 * else on the hero's head (face, hair, ears, hats) is switched off, every frame, so nothing can ever stick out of it
 * whatever the head or hair is doing (Run 165 only hid the ears once, and the hair by a prop). Restored when the helm
 * comes off. The flute stays (the ocarina still plays).
 */
function HideHead() {
  const ref = useRef<THREE.Group>(null);
  const hidden = useRef(new Set<THREE.Object3D>());
  useFrame(() => {
    let mine: THREE.Object3D | null = ref.current;
    let head: THREE.Object3D | null = mine;
    while (head && head.name !== "heroHead") {
      mine = head;
      head = head.parent;
    }
    if (!head) return;
    for (const c of head.children) {
      if (c === mine || c.name === "heroFlute") continue;
      if (c.visible) {
        c.visible = false;
        hidden.current.add(c);
      }
    }
  });
  useEffect(() => {
    const set = hidden.current;
    return () => {
      for (const c of set) c.visible = true;
      set.clear();
    };
  }, []);
  return <group ref={ref} />;
}
// ---------------------------------------------------------------- HEAD
function HeadGear({ id }: { id: HeroOutfitId }) {
  const g = useMemo(() => {
    const socket = new THREE.Shape();
    socket.moveTo(-0.05, 0.02);
    socket.quadraticCurveTo(-0.055, 0.06, 0, 0.055);
    socket.quadraticCurveTo(0.06, 0.05, 0.05, 0.0);
    socket.quadraticCurveTo(0.03, -0.05, -0.01, -0.04);
    socket.quadraticCurveTo(-0.05, -0.03, -0.05, 0.02);
    const nose = new THREE.Shape();
    nose.moveTo(0, 0.03);
    nose.quadraticCurveTo(0.03, -0.02, 0.012, -0.035);
    nose.lineTo(0, -0.02);
    nose.lineTo(-0.012, -0.035);
    nose.quadraticCurveTo(-0.03, -0.02, 0, 0.03);
    const flap = new THREE.Shape();
    flap.moveTo(-0.07, 0.1);
    flap.lineTo(0.07, 0.1);
    flap.quadraticCurveTo(0.08, -0.08, 0.0, -0.13);
    flap.quadraticCurveTo(-0.08, -0.08, -0.07, 0.1);
    return {
      helm: lat([[0.001, 1.2], [0.15, 1.19], [0.29, 1.12], [0.37, 1.0], [0.385, 0.84], [0.38, 0.68], [0.35, 0.56], [0.33, 0.5], [0.3, 0.49]], 32), // Run 165: flatter bucket top
      slit: lat([[0.389, 0.91], [0.394, 0.875], [0.392, 0.85]], 16, Math.PI - 0.62, 1.24),
      visor: new THREE.PlaneGeometry(0.085, 0.17),
      slit2: lat([[0.405, 0.76], [0.408, 0.745]], 12, Math.PI - 0.55, 1.1),
      ridge: tube([[0, 1.2, 0.02], [0, 1.13, -0.27], [0, 1.0, -0.375], [0, 0.84, -0.39], [0, 0.66, -0.375], [0, 0.52, -0.34]], 0.016, 24, 6),
      feather: plate(featherShape(0.07, 0.34), 0.012, 0.004),
      skull: lat([[0.2, 1.04], [0.27, 0.98], [0.3, 0.88], [0.305, 0.78], [0.29, 0.69], [0.25, 0.62], [0.17, 0.55], [0.07, 0.5], [0.01, 0.49]], 24, Math.PI - 1.15, 2.3),
      socket: new THREE.ShapeGeometry(socket, 8),
      nose: new THREE.ShapeGeometry(nose, 6),
      mouth: lat([[0.262, 0.64], [0.258, 0.6]], 12, Math.PI - 0.5, 1.0),
      crack: [-1, 1].map((sd) => tube([[sd * 0.19, 0.74, -0.255], [sd * 0.16, 0.7, -0.27], [sd * 0.17, 0.66, -0.26]], 0.005, 6, 4)),
      brow: [-1, 1].map((sd) => tube([[sd * 0.03, 0.915, -0.31], [sd * 0.11, 0.93, -0.3], [sd * 0.2, 0.9, -0.25]], 0.014, 8, 5)),
      cap: lat([[0.001, 1.19], [0.14, 1.17], [0.27, 1.09], [0.33, 0.98], [0.345, 0.86], [0.34, 0.8]], 28, Math.PI + 0.9, Math.PI * 2 - 1.8),
      capFront: lat([[0.001, 1.19], [0.14, 1.17], [0.27, 1.09], [0.322, 1.0]], 14, Math.PI - 0.92, 1.84),
      flap: plate(flap, 0.02, 0.008),
      seam: tube([[0, 1.195, 0.1], [0, 1.2, -0.05], [0, 1.15, -0.2], [0, 1.05, -0.3]], 0.008, 10, 4),
      wrap: lat([[0.001, 1.2], [0.15, 1.18], [0.28, 1.1], [0.34, 1.0], [0.345, 0.92]], 28),
      wrapTail: tube([[0.1, 1.03, 0.3], [0.14, 0.9, 0.36], [0.16, 0.74, 0.34], [0.18, 0.6, 0.3]], 0.04, 12, 6),
    };
  }, []);
  if (id === "heavy") {
    return (
      <group position={[0, 0.05, 0.02]} scale={[0.92, 0.9, 0.92]}>
        <HideHead />
        {/* Run 165: the concept's T visor - a dark eye slot across and a dark split face opening below it */}
        {[-1, 1].map((sd) => (
          <mesh key={`v${sd}`} geometry={g.visor} position={[sd * 0.075, 0.76, -0.378]} rotation={[0, Math.PI - sd * 0.2, 0]}>{lamb("#0e1014", { side: DS })}</mesh>
        ))}
        <StaticMerge>
          <mesh geometry={g.helm} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
          <mesh geometry={g.slit}>{lamb("#101216", { kind: "metal" })}</mesh>
          <mesh geometry={g.ridge}>{lamb(C.steelDk, { kind: "metal" })}</mesh>
          <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.31, 0.022, 6, 32]} />
            {lamb(C.steelDk, { kind: "metal" })}
          </mesh>
          {/* the plume: a fan of teal feathers from the crown sweeping back */}
          {Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;
            const a = -0.5 + t * 2.3;
            return (
              <mesh key={i} geometry={g.feather} position={[0, 1.2 + Math.cos(a) * 0.06, 0.02 + t * 0.2]} rotation={[-a, Math.PI / 2, 0]} scale={[1.5, 1.6 - t * 0.5, 2.2]}>
                {lamb(i % 2 ? C.teal : C.tealDk, { kind: "cloth", side: DS })}
              </mesh>
            );
          })}
        </StaticMerge>
      </group>
    );
  }
  if (id === "skull") return <SkullMask />;
  if (id === "jungle") return <Hood color={C.leaf} point={0.1} leaves />;
  if (id === "fire") return <FireVisor />;
  if (id === "cliff") return <Goggles lens="#3a5a6a" rim={C.brass} />;
  if (id === "sky") {
    return (
      <group position={[0, 0.8 * (1 - CAP_K), 0.02]} scale={CAP_K}>
        <StaticMerge>
          <mesh geometry={g.cap} castShadow>{lamb("#7a4a2a", { kind: "leather", side: DS })}</mesh>
          <mesh geometry={g.capFront} castShadow>{lamb("#7a4a2a", { kind: "leather", side: DS })}</mesh>
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <mesh geometry={g.flap} position={[sd * 0.33, 0.72, 0.0]} rotation={[0, (sd * Math.PI) / 2, sd * 0.08]}>
                {lamb("#7a4a2a", { kind: "leather" })}
              </mesh>
              <mesh geometry={g.flap} position={[sd * 0.345, 0.73, 0.0]} rotation={[0, (sd * Math.PI) / 2, sd * 0.08]} scale={[0.82, 0.86, 0.6]}>
                {lamb(C.cream, { kind: "cloth" })}
              </mesh>
            </group>
          ))}
          <mesh geometry={g.seam}>{lamb("#4a2a16", { kind: "leather" })}</mesh>
        </StaticMerge>
        <Goggles y={1.06} z={-0.29} tilt={-0.7} lens="#2a3a4a" rim={C.brass} strap="#4a2a16" />
      </group>
    );
  }
  if (id === "desert") return null; // Run 164: concept 10 has no head wrap - his hair shows
  return null;
}

// ---------------------------------------------------------------- CHEST (moves with the breathing chest)
function scaleTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#b8601a";
  x.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 9; r++)
    for (let k = 0; k < 9; k++) {
      const cx = k * 16 + (r % 2 ? 8 : 0), cy = r * 16;
      const gr = x.createLinearGradient(cx, cy - 10, cx, cy + 12);
      gr.addColorStop(0, "#ffe070");
      gr.addColorStop(0.6, "#f4a630");
      gr.addColorStop(1, "#b0581a");
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(cx - 9, cy - 2);
      x.quadraticCurveTo(cx - 9, cy + 12, cx, cy + 14);
      x.quadraticCurveTo(cx + 9, cy + 12, cx + 9, cy - 2);
      x.closePath();
      x.fill();
      x.strokeStyle = "rgba(120,50,8,0.75)";
      x.lineWidth = 1.2;
      x.stroke();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let SCALES: THREE.CanvasTexture | null = null;
/** Run 164: the Snow Sledder coat - pale blue with white frost and snowflakes (like the concept). */
function frostTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  const gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#d4e8f8");
  gr.addColorStop(1, "#8cbbe4"); // Run 165: bluer, like the concept
  x.fillStyle = gr;
  x.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let k = 0; k < 26; k++) {
    const cx = rnd() * 256, cy = 40 + rnd() * 216, r = 6 + rnd() * 12;
    x.strokeStyle = rnd() > 0.5 ? "rgba(70,130,200,0.75)" : "rgba(255,255,255,0.95)";
    x.lineWidth = 1.6;
    for (let a = 0; a < 6; a++) {
      const ang = (a * Math.PI) / 3;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      x.moveTo(cx + Math.cos(ang) * r * 0.55, cy + Math.sin(ang) * r * 0.55);
      x.lineTo(cx + Math.cos(ang + 0.5) * r * 0.85, cy + Math.sin(ang + 0.5) * r * 0.85);
      x.moveTo(cx + Math.cos(ang) * r * 0.55, cy + Math.sin(ang) * r * 0.55);
      x.lineTo(cx + Math.cos(ang - 0.5) * r * 0.85, cy + Math.sin(ang - 0.5) * r * 0.85);
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let FROST: THREE.CanvasTexture | null = null;

function lionShape() {
  const s = new THREE.Shape();
  const N = 18;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = i % 2 ? 0.05 : 0.064;
    const px = Math.sin(a) * r, py = Math.cos(a) * r;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  return s;
}
/** Run 164: the Royal Knight's lion - a big lion face (scalloped mane, face with ears, muzzle) filling the breastplate. */
function maneShape(R: number) {
  const s = new THREE.Shape();
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = R * (i % 2 ? 0.86 : 1) * (1 - 0.12 * Math.max(0, -Math.cos(a)));
    const px = Math.sin(a) * r, py = Math.cos(a) * r * 1.08;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  return s;
}
function lionFaceShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.07);
  s.quadraticCurveTo(0.03, 0.075, 0.045, 0.085); // into the right ear
  s.lineTo(0.068, 0.06);
  s.quadraticCurveTo(0.075, 0.0, 0.05, -0.05);
  s.quadraticCurveTo(0.028, -0.085, 0.0, -0.09);
  s.quadraticCurveTo(-0.028, -0.085, -0.05, -0.05);
  s.quadraticCurveTo(-0.075, 0.0, -0.068, 0.06);
  s.lineTo(-0.045, 0.085);
  s.quadraticCurveTo(-0.03, 0.075, 0, 0.07);
  return s;
}
function muzzleShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.022, 0.01);
  s.quadraticCurveTo(0, 0.03, 0.022, 0.01);
  s.quadraticCurveTo(0.036, -0.03, 0, -0.04);
  s.quadraticCurveTo(-0.036, -0.03, -0.022, 0.01);
  return s;
}
/** Run 165: the Skull suit's spiky silver collar brooch - a diamond with thorny arms out to both sides. */
function broochShape() {
  const s = new THREE.Shape();
  const R: [number, number][] = [[0, 0.05], [0.025, 0.012], [0.06, 0.02], [0.075, 0.05], [0.085, 0.016], [0.13, 0.03], [0.1, 0.0], [0.135, -0.025], [0.08, -0.016], [0.06, -0.04], [0.04, -0.012], [0.0, -0.06]];
  const pts = [...R, ...[...R].reverse().slice(1, -1).map(([x, y]) => [-x, y] as [number, number])];
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}
function mountainShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.07, -0.03);
  s.lineTo(-0.025, 0.04);
  s.lineTo(0.0, 0.01);
  s.lineTo(0.03, 0.055);
  s.lineTo(0.075, -0.03);
  s.lineTo(-0.07, -0.03);
  return s;
}
const front = (y: number, d: number) => -(tunicR(y) + d) * 0.74 + 0.02;
function HemRing({ y, d, r, col, kind = "cloth" }: { y: number; d: number; r: number; col: string; kind?: "cloth" | "metal" | "leather" }) {
  return (
    <mesh position={[0, y, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.96, 0.74, 1]}>
      <torusGeometry args={[tunicR(y) + d, r, 6, 36]} />
      {lamb(col, { kind })}
    </mesh>
  );
}

function ChestGear({ id }: { id: HeroOutfitId }) {
  const g = useMemo(
    () => ({
      plate: torsoShell(0.03, 0.54, 0.02, 0, Math.PI * 2, 0, 12, 32),
      plateFront: torsoShell(0.035, 0.52, 0.06, Math.PI - 1.2, 2.4, 0, 10, 20),
      fauld: [0, 1, 2].map((k) => torsoShell(0.04 + k * 0.012, 0.03 - k * 0.07, -0.05 - k * 0.07, 0, Math.PI * 2, 0.02, 2, 32)),
      tabard: torsoShell(0.05, 0.44, -0.36, Math.PI - 0.62, 1.24, 0.05, 14, 10), // Run 165: wider, like the concept
      vest: torsoShell(0.022, 0.52, -0.16, Math.PI + 0.42, Math.PI * 2 - 0.84, 0.01, 12, 28),
      parka: torsoShell(0.05, 0.56, -0.25, 0, Math.PI * 2, 0.06, 16, 32), // Run 165: shorter parka (Payton)
      scales: torsoShell(0.006, 0.52, -0.15, 0, Math.PI * 2, 0, 16, 32), // Run 165: ends at the hips so the red trousers show
      // Run 165 OUTFITS_V4: the rope coil goes OVER his right shoulder (concept 06): loops round the shoulder and arm,
      // hanging to the hip at his right side, the arm through them.
      ropes: [0, 1, 2, 3, 4, 5].map((k) => {
        const t = new THREE.TorusGeometry(0.17 + (k % 3) * 0.012, 0.03, 6, 40);
        t.scale(1, 1.5, 1);
        t.rotateY(0.55 + k * 0.05);
        t.rotateZ(-0.12 + k * 0.025);
        t.translate(0.29 + k * 0.004, 0.26 - k * 0.01, -0.1 - k * 0.006);
        return t;
      }),
      fireVest: torsoShell(0.03, 0.54, -0.17, Math.PI + 0.62, Math.PI * 2 - 1.24, 0.03, 16, 28),
      fireCollar: lat([[0.215, 0.65], [0.2, 0.6], [0.19, 0.56], [0.19, 0.53]], 22, /* Run 173 CHIN: lower, wider */ Math.PI + 0.6, Math.PI * 2 - 1.2), // Run 165: lower, open V (his chin showed over it in the concept)
      flame: plate(flameShape(0.03, 0.13), 0.006, 0.002),
      flameSm: plate(flameShape(0.022, 0.085, -0.4), 0.006, 0.002),
      darkPlate: torsoShell(0.025, 0.54, 0.04, 0, Math.PI * 2, 0, 12, 28),
      jacket: torsoShell(0.012, 0.56, -0.15, Math.PI + 0.18, Math.PI * 2 - 0.36, 0.01, 16, 28), // Run 165: hip length so the trousers show
      leaf: plate(leafShape(0.055, 0.17), 0.006, 0.002),
      lion: plate(lionShape(), 0.012, 0.004),
      mane: plate(maneShape(0.125), 0.016, 0.006),
      lionFace: plate(lionFaceShape(), 0.014, 0.006),
      muzzle: plate(muzzleShape(), 0.012, 0.005),
      greyEye: new THREE.CircleGeometry(0.009, 8),
      mountain: plate(mountainShape(), 0.008, 0.003),
      collarDark: lat([[0.16, 0.66], [0.17, 0.6], [0.18, 0.54]], 20, Math.PI + 0.5, Math.PI * 2 - 1.0),
      collarFleece: lat([[0.17, 0.6], [0.2, 0.55], [0.21, 0.5]], 20, Math.PI + 0.45, Math.PI * 2 - 0.9),
      collarIron: lat([[0.172, 0.62], [0.178, 0.58], [0.195, 0.53]], 20, /* Run 173 CHIN: was up inside his jaw */ Math.PI + 0.35, Math.PI * 2 - 0.7),
      fur: furRing(0.3, 0.045, 18),
      frontFur: tube([0.56, 0.4, 0.2, 0.0, -0.12, -0.23].map((y) => [0, y, front(y, 0.07)] as [number, number, number]), 0.032, 16, 7),
      collarFur: furRing(0.24, 0.065, 12),
      hoodDown: lat([[0.17, 0.82], [0.225, 0.77], [0.252, 0.67], [0.246, 0.56], [0.2, 0.46]], 18, -1.2, 2.4), // Run 173 CHIN: off the back of his head
      panel: torsoShell(0.06, -0.02, -0.4, Math.PI - 0.34, 0.68, 0.05, 10, 8),
      brooch: plate(broochShape(), 0.014, 0.004),
      standCollar: lat([[0.228, 0.73], [0.205, 0.65], [0.182, 0.58], [0.182, 0.54]], 22, /* Run 173 CHIN: wider and a bit lower */ Math.PI + 1.15, Math.PI * 2 - 2.3), // Run 165: open wide in front, the fangs hang over it
      standRim: tube(Array.from({ length: 17 }, (_, i) => {
        const a = Math.PI + 1.15 + (i / 16) * (Math.PI * 2 - 2.3);
        return [Math.sin(a) * 0.228, 0.73, Math.cos(a) * 0.228] as [number, number, number];
      }), 0.01, 32, 5),
    }),
    [],
  );
  if (id === "heavy" || id === "royal") {
    const heavy = id === "heavy";
    return (
      <StaticMerge>
        <mesh geometry={heavy ? g.plate : g.plateFront} {...TORSO_FIT} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
        {heavy
          ? g.fauld.map((f, k) => (
              <mesh key={k} geometry={f} {...TORSO_FIT} castShadow>{lamb(k % 2 ? C.steelDk : C.steel, { kind: "metal", side: DS })}</mesh>
            ))
          : null}
        {heavy ? <mesh geometry={g.tabard} {...TORSO_FIT}>{lamb(C.teal, { kind: "cloth", side: DS })}</mesh> : null}
        {heavy ? (
          <>
            <mesh geometry={g.mountain} position={[0, 0.2, front(0.2, 0.09) - 0.02]} rotation={[0.08, 0, 0]} scale={1.5}>
              {lamb(C.white, { side: DS })}
            </mesh>
            <mesh geometry={tube([[-0.13, -0.3, front(-0.3, 0.09)], [-0.06, -0.35, front(-0.35, 0.1) - 0.01], [0.06, -0.35, front(-0.35, 0.1) - 0.01], [0.13, -0.3, front(-0.3, 0.09)]], 0.014, 16, 5)}>
              {lamb(C.gold, { kind: "metal" })}
            </mesh>
          </>
        ) : (
          <>
            {/* the big lion face across the breastplate */}
            <group position={[0, 0.3, front(0.3, 0.06) - 0.012]} rotation={[0.1, 0, 0]} scale={1.3}>
              <mesh geometry={g.mane}>{lamb("#c08a1e", { kind: "metal" })}</mesh>
              <mesh geometry={g.lionFace} position={[0, -0.005, -0.012]}>{lamb("#e8b83c", { kind: "metal" })}</mesh>
              <mesh geometry={g.muzzle} position={[0, -0.04, -0.022]}>{lamb("#f4d06a", { kind: "metal" })}</mesh>
              {[-1, 1].map((sd) => (
                <mesh key={sd} geometry={g.greyEye} position={[sd * 0.028, 0.012, -0.0215]} rotation={[0, Math.PI, 0]}>{lamb("#5a3a10", { side: DS })}</mesh>
              ))}
              <mesh geometry={g.greyEye} position={[0, -0.03, -0.03]} rotation={[0, Math.PI, 0]} scale={[1.6, 1.1, 1]}>{lamb("#5a3a10", { side: DS })}</mesh>
            </group>
            {/* gold studs at the shoulders */}
            {[-1, 1].map((sd) => (
              <mesh key={`st${sd}`} position={[sd * 0.15, 0.5, front(0.5, 0.05) + 0.03]} rotation={[Math.PI / 2 + 0.5, 0, 0]}>
                <cylinderGeometry args={[0.03, 0.034, 0.016, 14]} />
                {lamb(C.gold, { kind: "metal" })}
              </mesh>
            ))}
            <HemRing y={0.075} d={0.035} r={0.014} col={C.gold} kind="metal" />
          </>
        )}
        {heavy ? <HemRing y={0.52} d={0.035} r={0.02} col={C.steelDk} kind="metal" /> : <HemRing y={0.5} d={0.03} r={0.016} col={C.gold} kind="metal" />}
      </StaticMerge>
    );
  }
  if (id === "skull") {
    // Run 164 OUTFITS_V3: a dark leather suit with angular silver trim (no ribs, no bones), a high stand collar and a
    // purple panel hanging in front below the belt, like the concept.
    const silver = "#b4b8c2";
    const trim = (pts: [number, number, number][], r = 0.011) => tube(pts, r, 14, 5);
    const F = (x: number, y: number, d = 0.045): [number, number, number] => [x, y, front(y, d) + Math.abs(x) * Math.abs(x) * 2.2];
    return (
      <StaticMerge>
        <mesh geometry={g.darkPlate} {...TORSO_FIT} castShadow>{lamb("#1e1b24", { kind: "leather", side: DS })}</mesh>
        {[-1, 1].map((sd) => (
          <group key={sd}>
            {/* Run 165: straight angular silver trim down each side of the chest (the wavy seams read as noodles) */}
            <mesh geometry={trim([F(sd * 0.16, 0.4), F(sd * 0.1, 0.3), F(sd * 0.13, 0.2), F(sd * 0.1, 0.06)], 0.009)}>{lamb(silver, { kind: "metal" })}</mesh>
            {/* panel edges below the belt */}
            <mesh geometry={trim([F(sd * 0.1, -0.02, 0.06), F(sd * 0.11, -0.14, 0.07), F(sd * 0.09, -0.22, 0.075), F(sd * 0.12, -0.32, 0.08)], 0.009)}>{lamb(silver, { kind: "metal" })}</mesh>
          </group>
        ))}
        {/* Run 165: the spiky silver brooch across the collar (concept 04) */}
        <mesh geometry={g.brooch} position={[0, 0.43, front(0.43, 0.05) - 0.005]} rotation={[0.12, Math.PI, 0]}>{lamb(silver, { kind: "metal", side: DS })}</mesh>
        {/* the purple panel in front, below the belt */}
        <mesh geometry={g.panel} {...TORSO_FIT}>{lamb("#3e2660", { kind: "cloth", side: DS })}</mesh>
        {/* the high stand collar */}
        <mesh geometry={g.standCollar} position={[0, 0, 0.02]}>{lamb("#1a1720", { kind: "leather", side: DS })}</mesh>
        <mesh geometry={g.standRim} position={[0, 0, 0.02]}>{lamb(silver, { kind: "metal" })}</mesh>
      </StaticMerge>
    );
  }
  if (id === "cliff") {
    return (
      <StaticMerge>
        <mesh geometry={g.vest} {...TORSO_FIT} castShadow>{lamb("#b0602a", { kind: "leather", side: DS })}</mesh>
        <mesh geometry={g.collarFleece} position={[0, 0, 0.02]} scale={[1, 1, 0.85]}>{lamb("#e8d8b8", { kind: "cloth", side: DS })}</mesh>
        {/* the rope: coils slung across the chest, shoulder to hip */}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <mesh key={k} geometry={g.ropes[k]}>{lamb(k % 2 ? "#a88a50" : C.rope, { kind: "cloth" })}</mesh>
        ))}
        <mesh position={[0.18, -0.02, -0.17]} rotation={[0, 0.5, 0.2]}>
          <torusGeometry args={[0.03, 0.007, 5, 14]} />
          {lamb("#c0c4c8", { kind: "metal" })}
        </mesh>
      </StaticMerge>
    );
  }
  if (id === "snow") {
    // Run 164 OUTFITS_V3: no hood up (the concept's hood is down) - a pale blue frost-patterned parka, white fur down
    // the front, round the hem and in a big collar that stands up behind his head; brown toggles.
    const rr = tunicR(-0.25) + 0.08;
    FROST ??= frostTex();
    return (
      <>
        <mesh geometry={g.parka} {...TORSO_FIT} castShadow>{lamb("#ffffff", { kind: "cloth", map: FROST, side: DS })}</mesh>
        <StaticMerge>
          <mesh geometry={g.fur} position={[0, -0.25, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[(0.96 * rr) / 0.3, (0.74 * rr) / 0.3, 1]}>
            {lamb(C.fur, { kind: "cloth" })}
          </mesh>
          {/* Run 164 fix: brown belt with a gold buckle over the parka (concept 07) */}
          <HemRing y={0.04} d={0.07} r={0.024} col={C.leather} kind="leather" />
          <mesh position={[0, 0.04, front(0.04, 0.1)]}>
            <boxGeometry args={[0.075, 0.06, 0.014]} />
            {lamb(C.gold, { kind: "metal" })}
          </mesh>
          {/* fur down the front opening */}
          <mesh geometry={g.frontFur}>{lamb(C.fur, { kind: "cloth" })}</mesh>
          {/* the big fur collar, high behind the head, low in front */}
          <mesh geometry={g.collarFur} position={[0, 0.64, 0.07]} rotation={[Math.PI / 2 - 0.62, 0, 0]} scale={[1.16, 1.1, 1.05]} /* Run 173 CHIN: wider, clear of his jaw */>{lamb(C.fur, { kind: "cloth" })}</mesh>
          {/* the hood, down, lying on his back inside the collar */}
          <mesh geometry={g.hoodDown} position={[0, 0.0, 0.03]}>{lamb("#cfe2f2", { kind: "cloth", side: DS })}</mesh>
          {/* the red knitted scarf round the neck, one fringed tail down the front */}
          <mesh position={[0, 0.565, 0.0]} rotation={[Math.PI / 2 - 0.3, 0, 0]} scale={[1.08, 0.94, 1]} /* Run 173 CHIN: lower, wider */>
            <torusGeometry args={[0.212, 0.05, 8, 28]} />
            {lamb("#c8202a", { kind: "cloth" })}
          </mesh>
          <mesh geometry={tube([[-0.06, 0.56, front(0.56, 0.1)], [-0.1, 0.46, front(0.46, 0.14)], [-0.12, 0.36, front(0.36, 0.15)], [-0.13, 0.26, front(0.26, 0.15)]], 0.036, 12, 6)} scale={[1, 1, 0.6]}>{lamb("#c8202a", { kind: "cloth" })}</mesh>
          {[-0.025, -0.008, 0.009, 0.026].map((dx) => (
            <mesh key={dx} geometry={tube([[-0.13 + dx, 0.25, front(0.25, 0.15)], [-0.13 + dx * 1.3, 0.2, front(0.2, 0.16)]], 0.007, 3, 4)}>{lamb("#a8141e", { kind: "cloth" })}</mesh>
          ))}
          {[0.36, 0.2].map((y) => (
            <mesh key={y} position={[0.05, y, front(y, 0.075)]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.06, 6]} />
              {lamb("#8a5a32", { kind: "wood" })}
            </mesh>
          ))}
        </StaticMerge>
      </>
    );
  }
  if (id === "fire") {
    SCALES ??= scaleTex();
    return (
      <>
        <mesh geometry={g.scales} {...TORSO_FIT} castShadow>{lamb("#ffffff", { kind: "cloth", map: SCALES, side: DS })}</mesh>
        <StaticMerge>
          {/* Run 164: the red sleeveless vest open over the gold scale shirt, high collar, flames up the hem */}
          <mesh geometry={g.fireVest} {...TORSO_FIT} castShadow>{lamb("#c8281c", { kind: "cloth", side: DS })}</mesh>
          <mesh geometry={g.fireCollar} position={[0, 0, 0.02]}>{lamb("#b0221a", { kind: "cloth", side: DS })}</mesh>
          <HemRing y={-0.175} d={0.04} r={0.014} col="#7a1810" />
          {Array.from({ length: 16 }, (_, i) => {
            const a = Math.PI + 0.7 + (i / 15) * (Math.PI * 2 - 1.4);
            const y = -0.17;
            const r = tunicR(y) + 0.045;
            const big = i % 2 === 0;
            return (
              <group key={i} position={[Math.sin(a) * r * 0.96, y, Math.cos(a) * r * 0.74 + 0.02]} rotation={[0, a, 0]}>
                <mesh geometry={big ? g.flame : g.flameSm}>{lamb(big ? "#ff8a1c" : "#ffc838", { kind: "cloth", emissive: big ? "#5a1800" : "#5a3a00" })}</mesh>
                <mesh geometry={g.flameSm} position={[0.004, 0, 0.004]} scale={0.6}>{lamb("#ffe070", { kind: "cloth", emissive: "#5a4000" })}</mesh>
              </group>
            );
          })}
        </StaticMerge>
      </>
    );
  }
  if (id === "iron") {
    return (
      <StaticMerge>
        <mesh geometry={g.jacket} {...TORSO_FIT} castShadow>{lamb("#1f5a78", { kind: "cloth", side: DS })}</mesh>
        <HemRing y={-0.145} d={0.024} r={0.012} col={C.gold} kind="metal" />
        {[-1, 1].map((sd) => (
          <mesh key={sd} geometry={tube([[sd * 0.04, 0.56, front(0.56, 0.02) + 0.05], [sd * 0.05, 0.3, front(0.3, 0.02)], [sd * 0.05, 0.0, front(0.0, 0.02)], [sd * 0.06, -0.14, front(-0.14, 0.02)]], 0.011, 14, 4)}>
            {lamb(C.gold, { kind: "metal" })}
          </mesh>
        ))}
        <mesh geometry={g.collarIron} position={[0, 0, 0.02]}>{lamb("#1f5a78", { kind: "cloth", side: DS })}</mesh>
        {/* Run 164: gold ring medallion on the chest and the white shirt collar (concept 01) */}
        <mesh position={[0.075, 0.36, front(0.36, 0.04)]} rotation={[0.12, 0, 0]}>
          <torusGeometry args={[0.042, 0.011, 8, 24]} />
          {lamb(C.gold, { kind: "metal" })}
        </mesh>
        <mesh position={[0.075, 0.36, front(0.36, 0.035)]} rotation={[Math.PI / 2 + 0.12, 0, 0]}>
          <cylinderGeometry args={[0.026, 0.026, 0.008, 16]} />
          {lamb("#e8c058", { kind: "metal" })}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={`cw${sd}`} geometry={tube([[sd * 0.1, 0.58, front(0.58, 0.04)], [sd * 0.05, 0.53, front(0.53, 0.05)], [sd * 0.015, 0.47, front(0.47, 0.05)]], 0.018, 8, 5)}>
            {lamb(C.white, { kind: "cloth" })}
          </mesh>
        ))}
        {[0.42, 0.3, 0.18].map((y) => (
          <mesh key={y} position={[-0.075, y, front(y, 0.03)]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 0.01, 10]} />
            {lamb(C.gold, { kind: "metal" })}
          </mesh>
        ))}
      </StaticMerge>
    );
  }
  if (id === "jungle") {
    return (
      <StaticMerge>
        {Array.from({ length: 22 }, (_, i) => {
          const a = (i / 22) * Math.PI * 2;
          const r = tunicR(-0.27);
          return (
            <mesh key={i} geometry={g.leaf} position={[Math.sin(a) * r * 0.96, -0.26, Math.cos(a) * r * 0.74 + 0.02]} rotation={[Math.PI + Math.cos(a) * 0.35, a, -Math.sin(a) * 0.1]} scale={[1, 1.1, 1]}>
              {lamb(i % 3 === 0 ? C.leafLt : i % 3 === 1 ? C.leaf : C.leafDk, { kind: "leaf" })}
            </mesh>
          );
        })}
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2;
          const r = 0.225; // Run 173 CHIN: the leaf collar a little wider and lower, off his jaw
          return (
            <mesh key={`c${i}`} geometry={g.leaf} position={[Math.sin(a) * r * 1.05, 0.5, Math.cos(a) * r * 0.8 + 0.02]} rotation={[Math.PI - Math.cos(a) * 0.9, a, -Math.sin(a) * 0.9]} scale={1.15}>
              {lamb(i % 2 ? C.leaf : C.leafDk, { kind: "leaf" })}
            </mesh>
          );
        })}
      </StaticMerge>
    );
  }
  if (id === "sky") {
    return (
      <StaticMerge>
        <HemRing y={-0.27} d={0.01} r={0.022} col="#3a6aa8" />
        <HemRing y={-0.21} d={0.008} r={0.008} col="#3a6aa8" />
      </StaticMerge>
    );
  }
  if (id === "desert") {
    return (
      <StaticMerge>
        <mesh geometry={g.vest} {...TORSO_FIT} castShadow>{lamb(C.teal, { kind: "cloth", side: DS })}</mesh>
        {/* Run 164: compass medallion on a cord (concept 10) */}
        <mesh position={[0, 0.34, front(0.34, 0.045)]} rotation={[Math.PI / 2 + 0.1, 0, 0]}>
          <cylinderGeometry args={[0.042, 0.042, 0.014, 18]} />
          {lamb(C.brass, { kind: "metal" })}
        </mesh>
        <mesh position={[0, 0.34, front(0.34, 0.045) - 0.009]} rotation={[0, 0, Math.PI / 4]}>
          <circleGeometry args={[0.026, 4]} />
          {lamb("#e8dcc0", { side: DS })}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} geometry={tube([[sd * 0.1, 0.56, front(0.56, 0.03)], [sd * 0.05, 0.45, front(0.45, 0.045)], [sd * 0.012, 0.38, front(0.38, 0.05)]], 0.006, 8, 4)}>
            {lamb(C.leatherDk, { kind: "leather" })}
          </mesh>
        ))}
      </StaticMerge>
    );
  }
  return null;
}

// ---------------------------------------------------------------- BACK (torso, outside the breathing chest): capes, wings, scarves
function Sway({ children, amt = 1, k = 0 }: { children: ReactNode; amt?: number; k?: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const sp = Math.min(1, Math.abs(live.speed) / 8);
    const t = clock.elapsedTime;
    g.current.rotation.x = (sp * 0.55 + Math.sin(t * (2 + sp * 7) + k) * (0.03 + sp * 0.06)) * amt;
    g.current.rotation.z = Math.sin(t * 1.7 + k) * 0.03 * amt;
  });
  return <group ref={g}>{children}</group>;
}
function Wing({ sd }: { sd: number }) {
  const g = useRef<THREE.Group>(null);
  const rows = useMemo(
    () =>
      [
        { L: 0.7, w: 0.12, n: 7, col: "#7a5a3e", y: 0, z: 0.0 },
        { L: 0.5, w: 0.11, n: 6, col: "#c4ad8c", y: 0.03, z: -0.012 },
        { L: 0.3, w: 0.1, n: 5, col: "#f0e8d8", y: 0.06, z: -0.024 },
      ].map((r) => ({ ...r, geo: plate(featherShape(r.w, r.L), 0.008, 0.003) })),
    [],
  );
  const bone = useMemo(() => tube([[0, 0.12, 0], [sd * 0.2, 0.2, 0.0], [sd * 0.45, 0.12, 0.0]], 0.022, 10, 5), [sd]);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const open = live.gliding ? 1 : 0;
    const t = clock.elapsedTime;
    const tgt = 0.5 - open * 0.55 + Math.sin(t * 1.4) * 0.04;
    g.current.rotation.y += (sd * tgt - g.current.rotation.y) * 0.12;
    g.current.rotation.z += (sd * open * 1.25 - g.current.rotation.z) * 0.12; // Run 165: folded wings swing up and out to glide
  });
  return (
    <group position={[sd * 0.08, 0.36, 0.3]}>
      <group ref={g}>
        <StaticMerge>
          {rows.map((r, ri) =>
            Array.from({ length: r.n }, (_, i) => {
              const a = 1.55 + (i / (r.n - 1)) * 0.85; // Run 165: folded, hanging down his sides like the concept (opens when gliding)
              return (
                <mesh key={`${ri}-${i}`} geometry={r.geo} position={[sd * (0.05 + i * 0.03), r.y + 0.12 - i * 0.015, r.z + 0.01 * i]} rotation={[0, 0, sd * (-0.5 - a)]} scale={[sd, 1, 1]}>
                  {lamb(r.col, { kind: "cloth", side: DS })}
                </mesh>
              );
            }),
          )}
          <mesh geometry={bone}>{lamb("#7a4a2a", { kind: "leather" })}</mesh>
        </StaticMerge>
      </group>
    </group>
  );
}
/** Run 165 OUTFITS_V4: the Sky Glider's scarf tails stream out sideways in the wind (concept 09) and flutter. */
function FlyTail({ color, color2 = "#3a86c8" }: { color: string; color2?: string }) {
  const g = useRef<THREE.Group>(null);
  const rib = useMemo(() => ribbonGeo(0.62, 0.055, true), []);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    g.current.rotation.x = Math.sin(t * 5.2) * 0.12;
    g.current.rotation.z = -1.32 + Math.sin(t * 3.1) * 0.08;
  });
  return (
    <group position={[-0.12, 0.54, -0.04]} rotation={[0, -0.25, 0]}>
      <group ref={g}>
        <mesh geometry={rib} castShadow>{lamb(color, { kind: "cloth", side: DS })}</mesh>
        <mesh geometry={rib} position={[0.0, 0.0, 0.05]} rotation={[0.25, 0, 0.12]} scale={[0.9, 0.78, 1]}>{lamb(color2, { kind: "cloth", side: DS })}</mesh>
      </group>
    </group>
  );
}
function Scarf({ color, tail = true, fly = false, flyCol2 }: { color: string; tail?: boolean; fly?: boolean; flyCol2?: string }) {
  const ring = useMemo(() => furRing(0.155, 0.04, 6), []); // Run 173 CHIN: wider round the neck (it cut into his jaw)
  const rib = useMemo(() => ribbonGeo(0.34, 0.05, true), []);
  if (fly) {
    return (
      <group>
        <mesh geometry={ring} position={[0, 0.535, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.12, 0.95, 1.2]} castShadow>
          {lamb(color, { kind: "cloth" })}
        </mesh>
        <FlyTail color={color} color2={flyCol2} />
      </group>
    );
  }
  return (
    <group>
      <mesh geometry={ring} position={[0, 0.535, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.05, 0.9, 1.1]} castShadow>
        {lamb(color, { kind: "cloth" })}
      </mesh>
      {tail ? (
        <group position={[0.1, 0.52, 0.12]} rotation={[0.25, 0.4, 0.15]}>
          <Sway amt={1.3} k={1}>
            <mesh geometry={rib} castShadow>{lamb(color, { kind: "cloth", side: DS })}</mesh>
            <mesh geometry={rib} position={[0.07, 0.02, 0.01]} rotation={[0, 0, 0.2]} scale={[1, 0.8, 1]}>{lamb(color, { kind: "cloth", side: DS })}</mesh>
          </Sway>
        </group>
      ) : null}
    </group>
  );
}
function BackGear({ id }: { id: HeroOutfitId }) {
  const g = useMemo(
    () => ({
      royalCape: capeGeo(0.54, 1.02, 0.2, 0.34, 0, 1),
      heavyCape: capeGeo(0.5, 0.95, 0.24, 0.34, 0, 2),
      skullCape: capeGeo(0.6, 1.42, 0.3, 0.95, 0.42, 3), // Run 165: the concept's cape billows wide to both sides
      collarFlap: plate((() => { const f = new THREE.Shape(); f.moveTo(-0.07, 0); f.lineTo(0.08, 0); f.lineTo(0.11, 0.26); f.quadraticCurveTo(0.0, 0.17, -0.06, 0.2); f.closePath(); return f; })(), 0.014, 0.004),
      skullCollar: lat([[0.285, 0.98], [0.255, 0.84], [0.225, 0.7], [0.205, 0.6]], 20, /* Run 173 CHIN */ -1.75, 3.5),
      mantle: lat([[0.165, 0.6], [0.22, 0.56], [0.28, 0.49], [0.3, 0.42]], 24, /* Run 173 CHIN: the neck hole was inside his jaw */ -Math.PI / 2 - 0.2, Math.PI + 0.4),
      coils: [0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.1 - k * 0.006, 0.016, 6, 24)),
    }),
    [],
  );
  if (id === "heavy") {
    // Run 164: the teal cape hanging behind the plate armour (concept 05)
    return (
      <group position={[0, 0.54, 0.08]}>
        <Sway amt={0.6}>
          <group position={[0, -0.54, -0.05]}>
            <mesh geometry={g.heavyCape} castShadow>{lamb(C.teal, { kind: "cloth", side: DS })}</mesh>
          </group>
        </Sway>
      </group>
    );
  }
  if (id === "royal" || id === "skull") {
    const royal = id === "royal";
    return (
      <group>
        <mesh geometry={g.mantle} position={[0, 0, 0.03]} scale={[1, 1, 0.8]}>{lamb(royal ? C.royalDk : C.night, { kind: "cloth", side: DS })}</mesh>
        {royal ? null : <mesh geometry={g.skullCollar} position={[0, 0, 0.03]} castShadow>{lamb("#2c1c44", { kind: "cloth", side: DS })}</mesh>}
        {/* Run 165: the tall pointed collar flaps standing up beside his jaw (concept 04) */}
        {royal ? null : [-1, 1].map((sd) => (
          <mesh key={sd} geometry={g.collarFlap} position={[sd * 0.205, 0.72, -0.07]} rotation={[0.15, sd * -0.6, sd * -0.32]} /* Run 173 CHIN: out from the jaw */ scale={[sd, 1, 1]} castShadow>{lamb("#1e1a26", { kind: "cloth", side: DS })}</mesh>
        ))}
        <group position={[0, 0.54, 0.05]}>
          <Sway amt={royal ? 0.8 : 1}>
            <group position={[0, -0.54, -0.05]}>
              <mesh geometry={royal ? g.royalCape : g.skullCape} castShadow>
                {lamb(royal ? C.royal : C.purple, { kind: "cloth", side: DS })}
              </mesh>
            </group>
          </Sway>
        </group>
      </group>
    );
  }
  if (id === "sky")
    return (
      <>
        <Wing sd={-1} />
        <Wing sd={1} />
        <Scarf color={C.sky} fly />
      </>
    );
  if (id === "snow") return <Scarf color={C.scarfRed} fly flyCol2="#a8141e" />; // Run 165: the red scarf tail blows out like the concept
  if (id === "desert") return <group scale={[1.2, 1.15, 1.2]} position={[0, -0.09, 0]}><Scarf color={C.cream} tail={false} /></group>; // Run 165: a fuller cowl
  if (id === "cliff") {
    return (
      <StaticMerge>
        {g.coils.map((geo, k) => (
          <mesh key={k} geometry={geo} position={[-0.2, 0.02 + k * 0.012, 0.18]} rotation={[0.3, 0.9, 0.1 + k * 0.08]}>
            {lamb(C.rope, { kind: "cloth" })}
          </mesh>
        ))}
      </StaticMerge>
    );
  }
  return null;
}

// ---------------------------------------------------------------- ARMS (sd: -1 left, +1 right)
function ArmGear({ id, sd }: { id: HeroOutfitId; sd: number }) {
  const g = useMemo(
    () => ({
      pauldron: lat([[0.001, 0.105], [0.07, 0.098], [0.115, 0.07], [0.135, 0.02], [0.135, -0.04], [0.125, -0.07]], 20),
      lame: lat([[0.118, -0.06], [0.13, -0.09], [0.128, -0.12], [0.11, -0.125]], 20),
      sleeve: lat([[0.085, 0.04], [0.088, -0.05], [0.08, -0.18], [0.072, -0.3], [0.07, -0.33]], 16),
      fireCap: lat([[0.06, 0.09], [0.1, 0.06], [0.112, 0.0], [0.108, -0.08], [0.1, -0.13]], 18),
      puff: lat([[0.095, 0.05], [0.11, -0.06], [0.105, -0.2], [0.09, -0.31], [0.085, -0.34]], 16),
      vine: tube(Array.from({ length: 14 }, (_, i) => [Math.sin(i * 1.2) * 0.075, -0.02 - i * 0.02, Math.cos(i * 1.2) * 0.075] as [number, number, number]), 0.01, 40, 5),
    }),
    [],
  );
  if (id === "heavy" || id === "royal" || id === "skull") {
    const col = id === "skull" ? "#2a2632" : C.steel;
    return (
      <StaticMerge>
        {/* Run 164 fix: the skull suit's shoulder caps are dark leather (metal shading made them shine white) */}
        <mesh geometry={g.pauldron} position={[sd * 0.02, 0.0, 0]} rotation={[0, 0, sd * -0.25]} castShadow>{lamb(col, { kind: id === "skull" ? "leather" : "metal", side: DS })}</mesh>
        <mesh geometry={g.lame} position={[sd * 0.02, 0.0, 0]} rotation={[0, 0, sd * -0.25]}>{lamb(id === "royal" ? C.gold : C.steelDk, { kind: "metal", side: DS })}</mesh>
        {id !== "skull" ? <mesh geometry={g.lame} position={[sd * 0.02, -0.05, 0]} rotation={[0, 0, sd * -0.25]} scale={0.92}>{lamb(col, { kind: "metal", side: DS })}</mesh> : null}
        {id === "heavy" ? <mesh geometry={g.sleeve} scale={[0.92, 0.9, 0.92]} position={[0, -0.04, 0]}>{lamb(C.steelDk, { kind: "metal" })}</mesh> : null}
        {id === "skull" ? <mesh geometry={g.sleeve} scale={[0.95, 0.95, 0.95]} position={[0, -0.02, 0]}>{lamb("#1e1b24", { kind: "leather" })}</mesh> : null}
        {id === "royal" ? <mesh geometry={g.sleeve} scale={[0.95, 0.95, 0.95]} position={[0, -0.03, 0]}>{lamb("#efe2c4", { kind: "cloth" })}</mesh> : null}
        {id === "skull" ? <mesh geometry={g.lame} position={[sd * 0.02, 0.0, 0]} rotation={[0, 0, sd * -0.25]} scale={1.03}>{lamb("#b4b8c2", { kind: "metal", side: DS })}</mesh> : null}
      </StaticMerge>
    );
  }
  if (id === "snow") return <mesh geometry={g.puff} castShadow>{lamb("#d4e6f6", { kind: "cloth" })}</mesh>;
  if (id === "iron") return <mesh geometry={g.sleeve} castShadow>{lamb("#1f5a78", { kind: "cloth" })}</mesh>;
  if (id === "fire") {
    SCALES ??= scaleTex();
    return (
      <>
        <mesh geometry={g.sleeve} scale={[0.95, 0.85, 0.95]} position={[0, -0.03, 0]} castShadow>{lamb("#f0e8dc", { kind: "cloth" })}</mesh>
        <mesh geometry={g.fireCap} castShadow>{lamb("#ffffff", { kind: "cloth", map: SCALES, side: DS })}</mesh>
      </>
    );
  }
  if (id === "desert")
    // Run 165: bare arms with a brass band round each upper arm (concept 10 is sleeveless)
    return (
      <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.072, 0.02, 6, 20]} />
        {lamb(C.brass, { kind: "metal" })}
      </mesh>
    );
  if (id === "sky" || id === "cliff")
    return (
      <mesh geometry={g.sleeve} scale={[0.95, 0.85, 0.95]} position={[0, -0.03, 0]} castShadow>
        {lamb(id === "cliff" ? C.cream : C.white, { kind: "cloth" })}
      </mesh>
    );
  if (id === "jungle") return <mesh geometry={g.vine}>{lamb("#3e6a1e", { kind: "leaf" })}</mesh>;
  return null;
}
/** Run 165: carried props stay put while walking but tuck away while the sword swings or the shield is up. */
function Carry({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = !live.swinging && !live.shieldUp;
  });
  return <group ref={g}>{children}</group>;
}
/** Run 165 OUTFITS_V4: the Snow Sledder's wooden sled with red runners, held under his left arm (concept 07). */
function Sled() {
  const g = useMemo(() => {
    const runner = (z: number) =>
      tube([[-0.24, -0.075, z], [0.1, -0.075, z], [0.22, -0.06, z], [0.27, 0.0, z], [0.245, 0.05, z], [0.2, 0.03, z]], 0.014, 24, 6);
    return { r0: runner(-0.07), r1: runner(0.07) };
  }, []);
  return (
    <StaticMerge>
      {[-0.05, 0.0, 0.05].map((z, i) => (
        <mesh key={z} position={[0, 0, z]} castShadow>
          <boxGeometry args={[0.44, 0.022, 0.044]} />
          {lamb(i === 1 ? "#a8743e" : "#b8844a", { kind: "wood" })}
        </mesh>
      ))}
      {[-0.17, 0.14].map((x) => (
        <mesh key={x} position={[x, -0.02, 0]}>
          <boxGeometry args={[0.04, 0.022, 0.17]} />
          {lamb("#8a5a32", { kind: "wood" })}
        </mesh>
      ))}
      {[-0.07, 0.07].map((z) =>
        [-0.17, 0.14].map((x) => (
          <mesh key={`${z}${x}`} position={[x, -0.05, z]}>
            <boxGeometry args={[0.022, 0.05, 0.016]} />
            {lamb("#8a5a32", { kind: "wood" })}
          </mesh>
        )),
      )}
      <mesh geometry={g.r0}>{lamb("#c8202a", { kind: "metal" })}</mesh>
      <mesh geometry={g.r1}>{lamb("#c8202a", { kind: "metal" })}</mesh>
    </StaticMerge>
  );
}
/** Run 165 OUTFITS_V4: the Royal Knight's helm carried under his right arm (concept 08): steel, visor slits, gold trim. */
function CarriedHelm() {
  const g = useMemo(
    () => ({
      helm: lat([[0.001, 0.25], [0.11, 0.235], [0.19, 0.17], [0.225, 0.07], [0.23, -0.04], [0.215, -0.14], [0.19, -0.2]], 22),
      slit: lat([[0.233, 0.04], [0.236, 0.025], [0.234, 0.01]], 14, Math.PI - 0.8, 1.6),
      slit2: lat([[0.229, -0.04], [0.232, -0.055], [0.23, -0.07]], 14, Math.PI - 0.6, 1.2),
      ridge: tube([[0, 0.25, 0.05], [0, 0.2, -0.16], [0, 0.07, -0.23], [0, -0.08, -0.22], [0, -0.19, -0.18]], 0.012, 20, 5),
      rim: new THREE.TorusGeometry(0.19, 0.014, 6, 28),
    }),
    [],
  );
  return (
    <StaticMerge>
      <mesh geometry={g.helm} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.slit}>{lamb("#101216", { kind: "metal" })}</mesh>
      <mesh geometry={g.slit2}>{lamb("#101216", { kind: "metal" })}</mesh>
      <mesh geometry={g.ridge}>{lamb(C.gold, { kind: "metal" })}</mesh>
      <mesh geometry={g.rim} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.gold, { kind: "metal" })}</mesh>
    </StaticMerge>
  );
}
function ForeGear({ id, sd = 1 }: { id: HeroOutfitId; sd?: number }) {
  const g = useMemo(
    () => ({
      bracer: lat([[0.058, -0.06], [0.062, -0.1], [0.058, -0.18], [0.068, -0.23], [0.07, -0.25]], 16),
      sleeve: lat([[0.062, 0.03], [0.064, -0.08], [0.058, -0.18], [0.056, -0.21]], 16),
      elbow: lat([[0.001, 0.06], [0.05, 0.05], [0.07, 0.01], [0.072, -0.03], [0.064, -0.05]], 14),
      vine: tube(Array.from({ length: 16 }, (_, i) => [Math.sin(i * 1.3) * 0.058, -0.04 - i * 0.012, Math.cos(i * 1.3) * 0.058] as [number, number, number]), 0.009, 40, 5),
      cuff: furRing(0.068, 0.025, 7),
      ring: new THREE.TorusGeometry(0.06, 0.01, 5, 20),
    }),
    [],
  );
  switch (id) {
    case "heavy":
      return (
        <StaticMerge>
          <mesh geometry={g.elbow} position={[0, 0.01, 0.03]} rotation={[-1.2, 0, 0]} scale={[1, 1, 0.8]}>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
          <mesh geometry={g.bracer} castShadow>{lamb(C.steel, { kind: "metal" })}</mesh>
        </StaticMerge>
      );
    case "royal":
      // Run 164: brown leather gauntlets with a gold cuff, cream sleeve above (concept)
      return (
        <StaticMerge>
          <mesh geometry={g.sleeve} scale={[1, 0.6, 1]}>{lamb("#efe2c4", { kind: "cloth" })}</mesh>
          <mesh geometry={g.bracer} scale={[1.08, 1, 1.08]} castShadow>{lamb("#6e4526", { kind: "leather" })}</mesh>
          <mesh geometry={g.ring} position={[0, -0.075, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.18}>{lamb(C.gold, { kind: "metal" })}</mesh>
        </StaticMerge>
      );
    case "skull":
      // black bracers with silver bands (Run 164: no bone spikes)
      return (
        <StaticMerge>
          <mesh geometry={g.sleeve}>{lamb("#1e1b24", { kind: "leather" })}</mesh>
          <mesh geometry={g.bracer} castShadow>{lamb("#1e1b24", { kind: "leather" })}</mesh>
          <mesh geometry={g.ring} position={[0, -0.235, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.18}>{lamb("#b4b8c2", { kind: "metal" })}</mesh>
          <mesh geometry={g.ring} position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.08}>{lamb("#b4b8c2", { kind: "metal" })}</mesh>
        </StaticMerge>
      );
    case "fire":
      return (
        <StaticMerge>
          <mesh geometry={g.sleeve} scale={[1, 0.6, 1]}>{lamb("#f0e8dc", { kind: "cloth" })}</mesh>
          <mesh geometry={g.bracer} scale={[1.05, 1, 1.05]} castShadow>{lamb("#c8301e", { kind: "leather" })}</mesh>
        </StaticMerge>
      );
    case "iron":
      return (
        <StaticMerge>
          <mesh geometry={g.sleeve}>{lamb("#1f5a78", { kind: "cloth" })}</mesh>
          <mesh geometry={g.ring} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.gold, { kind: "metal" })}</mesh>
        </StaticMerge>
      );
    case "snow":
      return (
        <StaticMerge>
          <mesh geometry={g.sleeve} scale={[1.25, 1, 1.25]} castShadow>{lamb("#c8def2", { kind: "cloth" })}</mesh>
          <mesh geometry={g.cuff} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.fur, { kind: "cloth" })}</mesh>
        </StaticMerge>
      );
    case "jungle":
      // Run 165: green leaf-wrapped bracers with a vine round them (concept 03)
      return (
        <StaticMerge>
          <mesh geometry={g.bracer} scale={[1.12, 1, 1.12]} castShadow>{lamb("#4e7a30", { kind: "cloth" })}</mesh>
          <mesh geometry={g.vine}>{lamb("#3e6a1e", { kind: "leaf" })}</mesh>
        </StaticMerge>
      );
    case "cliff":
    case "desert":
    case "sky":
      return <mesh geometry={g.bracer} scale={[1, 0.7, 1]} position={[0, -0.07, 0]} castShadow>{lamb(id === "sky" ? "#7a4a2a" : C.leather, { kind: "leather" })}</mesh>;
  }
  return null;
}
/** Gloves and mittens over the fist (hand frame). */
function HandGear({ id }: { id: HeroOutfitId }) {
  const mitt = useMemo(() => lat([[0.04, 0.03], [0.055, 0.0], [0.062, -0.04], [0.058, -0.08], [0.035, -0.105], [0.001, -0.11]], 14), []);
  const col =
    id === "fire" ? "#c8301e" : id === "snow" ? "#3a6ab8" : id === "heavy" ? C.steel : id === "royal" ? "#6e4526" : id === "skull" ? "#1e1b24" : id === "cliff" ? C.leather : id === "iron" ? "#4a3220" : null;
  if (!col) return null;
  return (
    <mesh geometry={mitt} scale={[0.95, 1, 1.05]} castShadow>
      {lamb(col, { kind: id === "heavy" ? "metal" : "leather" })}
    </mesh>
  );
}

// ---------------------------------------------------------------- LEGS
const TROUSERS: Partial<Record<HeroOutfitId, [string, number]>> = { fire: ["#c4261c", 0.98], iron: ["#2a4068", 1.22] /* Run 177: fuller calves so boots do not read as buckets on sticks */, cliff: ["#8a6e44", 1.0], snow: ["#3a5a8a", 0.95], skull: ["#16121c", 0.86], royal: ["#2a3e78", 0.9], sky: ["#1e3e5e", 0.88] };
function ThighGear({ id }: { id: HeroOutfitId }) {
  const g = useMemo(
    () => ({
      cuisse: lat([[0.118, -0.02], [0.122, -0.1], [0.112, -0.2], [0.1, -0.27]], 16, Math.PI - 1.3, 2.6),
      baggy: lat([[0.12, 0.0], [0.135, -0.1], [0.13, -0.22], [0.115, -0.3]], 16),
    }),
    [],
  );
  if (id === "heavy") return <mesh geometry={g.cuisse} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>;
  if (id === "desert") return <mesh geometry={g.baggy} castShadow>{lamb("#d8c39a", { kind: "cloth" })}</mesh>;
  // Run 165 OUTFITS_V4: with the skirt gone the concept trousers show - loose cloth over the thigh
  const pants = TROUSERS[id];
  if (pants) return <mesh geometry={g.baggy} scale={[pants[1], 1, pants[1]]} castShadow>{lamb(pants[0], { kind: "cloth" })}</mesh>;
  return null;
}
function ShinGear({ id }: { id: HeroOutfitId }) {
  const g = useMemo(() => {
    const knee = lat([[0.001, 0.075], [0.05, 0.066], [0.075, 0.03], [0.08, -0.01]], 14);
    knee.rotateX(-Math.PI / 2);
    return {
      knee,
      baggy: lat([[0.115, 0.02], [0.11, -0.12], [0.1, -0.22], [0.075, -0.27]], 16),
      baggyShort: lat([[0.118, 0.02], [0.118, -0.06], [0.11, -0.12], [0.092, -0.15]], 16),
      // Run 177: fills the iron boot cuff (shared baggy tapers too skinny at the ankle).
      ironShin: lat([[0.14, 0.02], [0.138, -0.08], [0.134, -0.16], [0.136, -0.22], [0.14, -0.28]], 18),
      greave: lat([[0.098, -0.03], [0.1, -0.1], [0.094, -0.2], [0.09, -0.26]], 14, Math.PI - 1.15, 2.3),
      greaveEdge: tube([[-0.09, -0.04, -0.045], [-0.1, -0.03, -0.0], [0, -0.03, -0.1], [0.1, -0.03, -0.0], [0.09, -0.04, -0.045]].map(([x, y, z]) => [x, y, z] as [number, number, number]), 0.01, 20, 4),
      vine: tube(Array.from({ length: 12 }, (_, i) => [Math.sin(i * 1.4) * 0.09, 0.0 - i * 0.012, Math.cos(i * 1.4) * 0.1] as [number, number, number]), 0.01, 30, 5),
    };
  }, []);
  switch (id) {
    case "heavy":
      return <mesh geometry={g.knee} position={[0, 0.012, -0.05]} scale={[1, 1, 0.9]} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>;
    case "royal":
      // steel greave with gold edges over the shin, knee cop above (concept)
      return (
        <StaticMerge>
          <mesh geometry={g.knee} position={[0, 0.012, -0.05]} scale={[1, 1, 0.9]} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
          <mesh geometry={g.greave} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
          <mesh geometry={g.greaveEdge}>{lamb(C.gold, { kind: "metal" })}</mesh>
        </StaticMerge>
      );
    case "cliff":
      // Run 165: khaki trousers to the boots and big grey knee pads (concept 06)
      return (
        <>
          <mesh geometry={g.baggy} castShadow>{lamb("#8a6e44", { kind: "cloth", side: DS })}</mesh>
          <mesh geometry={g.knee} position={[0, 0.0, -0.08]} scale={[1.3, 1.4, 1.0]} castShadow>{lamb("#5a5c62", { kind: "leather", side: DS })}</mesh>
        </>
      );
    case "skull":
      return <mesh geometry={g.knee} position={[0, 0.012, -0.05]} scale={[0.95, 1, 0.9]} castShadow>{lamb("#2a2632", { kind: "metal", side: DS })}</mesh>;
    case "desert":
      // Run 164: baggy trousers end mid-calf in a gathered cuff, bare calf below (concept 10)
      return (
        <StaticMerge>
          <mesh geometry={g.baggyShort} castShadow>{lamb("#d8c39a", { kind: "cloth", side: DS })}</mesh>
          <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.1, 1]}><torusGeometry args={[0.088, 0.018, 6, 20]} />{lamb("#c8b088", { kind: "cloth" })}</mesh>
        </StaticMerge>
      );
    case "jungle":
      return <mesh geometry={g.vine} position={[0, -0.08, 0]}>{lamb("#3e6a1e", { kind: "leaf" })}</mesh>;
    case "iron":
      // Run 177: navy trousers fill the iron boot cuff (no skinny stick into a bucket).
      return <mesh geometry={g.ironShin} castShadow>{lamb("#2a4068", { kind: "cloth", side: DS })}</mesh>;
    case "fire":
      // Run 165: loose red trousers down into the short grey boots (concept 02)
      return <mesh geometry={g.baggy} scale={[1.05, 1, 1.05]} castShadow>{lamb("#c4261c", { kind: "cloth", side: DS })}</mesh>;
  }
  return null;
}
/** Outfits whose boots replace the hero's own boot (the boot slot draws the whole boot). */
export function outfitHidesBoot(id: string) {
  return id === "iron" || id === "heavy" || id === "royal" || id === "skull" || id === "fire" || id === "sky" || id === "snow" || id === "desert";
}
type BootLook = { shaft: [number, number][]; col: string; foot: string; sole: string; kind: "metal" | "leather" | "cloth"; len: number; h: number; w: number };
const BOOTS: Partial<Record<HeroOutfitId, BootLook>> = {
  iron: { shaft: [[0.165, 0.18], [0.158, 0.13], [0.15, 0.06], [0.145, 0.0], [0.15, -0.08]], col: C.iron, foot: C.iron, sole: "#2a2c30", kind: "metal", len: 0.44, h: 0.14, w: 0.19 },
  heavy: { shaft: [[0.15, 0.32], [0.138, 0.27], [0.118, 0.17], [0.104, 0.06], [0.1, -0.02], [0.11, -0.08]], col: C.steel, foot: C.steelDk, sole: "#3a3e44", kind: "metal", len: 0.38, h: 0.11, w: 0.15 },
  royal: { shaft: [[0.15, 0.32], [0.138, 0.27], [0.118, 0.17], [0.104, 0.06], [0.1, -0.02], [0.11, -0.08]], col: C.steel, foot: "#5a3a22", sole: "#2a1c12", kind: "metal", len: 0.36, h: 0.1, w: 0.14 },
  skull: { shaft: [[0.13, 0.2], [0.118, 0.15], [0.105, 0.08], [0.1, 0.02], [0.098, -0.02], [0.108, -0.08]], col: "#24202c", foot: "#1a1620", sole: "#0e0c10", kind: "metal", len: 0.37, h: 0.1, w: 0.14 },
  fire: { shaft: [[0.128, 0.15], [0.12, 0.1], [0.108, 0.04], [0.1, 0.0], [0.105, -0.08]], col: "#8a8c94", foot: "#6e7078", sole: "#2a2a2e", kind: "leather", len: 0.36, h: 0.1, w: 0.14 },
  sky: { shaft: [[0.15, 0.22], [0.14, 0.16], [0.122, 0.08], [0.108, 0.02], [0.11, -0.08]], col: "#ece4d4", foot: "#e2d8c4", sole: "#8a6a4a", kind: "leather", len: 0.35, h: 0.1, w: 0.14 },
  // Run 164: concept 10 - bare calves and feet in flat leather sandals
  desert: { shaft: [[0.088, 0.3], [0.09, 0.22], [0.084, 0.12], [0.074, 0.02], [0.072, -0.08]], col: "#e8b898", foot: "#e8b898", sole: "#7a4e2c", kind: "cloth", len: 0.34, h: 0.085, w: 0.14 },
  snow: { shaft: [[0.14, 0.26], [0.136, 0.2], [0.126, 0.12], [0.12, 0.02], [0.122, -0.08]], col: "#d6d2ca", foot: "#c8c2b8", sole: "#4a3e34", kind: "leather", len: 0.37, h: 0.12, w: 0.16 },
};
/** Whole boots (boot frame: sole at y -0.144, toe toward -z, top ~0.32). */
/**
 * Run 173 IRON_BOOTS (Payton: "flat boxes with his skinny legs poking in"): real rounded iron boots like concept 01 -
 * a shaft that fits round the tucked-in trousers up to mid-shin with a rolled iron cuff, a big round toe cap, a thick
 * sole and heel, brass bands with rivets, a brass strap over the instep and an iron ring on each side.
 * One merged draw per material (StaticMerge); boot frame: sole at y -0.144, toe toward -z.
 */
function IronBoot() {
  const g = useMemo(() => {
    const heel = lat([[0.001, 0.025], [0.07, 0.025], [0.078, 0.012], [0.078, -0.022], [0.001, -0.022]], 18);
    return {
      // Run 177: flared shaft + rolled cuff; navy plug + collar fill the mouth from boot space (side-gap fix).
      shaft: lat([[0.15, 0.305], [0.144, 0.275], [0.136, 0.2], [0.128, 0.11], [0.128, 0.03], [0.136, -0.03], [0.146, -0.08], [0.14, -0.12]], 24),
      plug: lat([[0.001, 0.304], [0.146, 0.304], [0.144, 0.24], [0.14, 0.16]], 20),
      collar: lat([[0.128, 0.318], [0.146, 0.312], [0.146, 0.28], [0.132, 0.255]], 18),
      cuff: new THREE.TorusGeometry(0.14, 0.022, 8, 30),
      band: new THREE.TorusGeometry(0.13, 0.013, 6, 30),
      ankle: new THREE.TorusGeometry(0.128, 0.014, 6, 30),
      // Run 174: a rounded iron shoe, a raised round toe cap over its front and a thick rounded sole under it
      foot: shoeGeo(0.13, -0.38, 0.098, 0.2, -0.14),
      dome: shoeGeo(0.13, -0.38, 0.098, 0.2, -0.14, 0.58, 1, 1.07),
      sole: shoeGeo(0.15, -0.405, 0.112, 0.06, -0.19, 0, 1, 1, 0.02, 0),
      heel,
      strap: new THREE.TorusGeometry(0.105, 0.015, 6, 20, Math.PI),
      ring: new THREE.TorusGeometry(0.048, 0.013, 6, 20),
      stud: new THREE.CylinderGeometry(0.024, 0.026, 0.026, 12),
      rivet: lat([[0.001, 0.012], [0.01, 0.009], [0.014, 0.0]], 8),
    };
  }, []);
  const rivets = (y: number, r: number, n: number, off = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = off + (i / n) * Math.PI * 2;
      return (
        <mesh key={`${y}-${i}`} geometry={g.rivet} position={[Math.sin(a) * r, y, Math.cos(a) * r]} rotation={[Math.PI / 2, 0, -a]} scale={[1, 1, 1]}>
          {lamb(C.brass, { kind: "metal" })}
        </mesh>
      );
    });
  return (
    <StaticMerge>
      <mesh geometry={g.shaft} castShadow>{lamb(C.iron, { kind: "metal", side: DS })}</mesh>
      {/* the trousers tucked in: a navy top over the gap between the leg and the shaft (no open bucket) */}
      <mesh geometry={g.plug}>{lamb("#2a4068", { kind: "cloth", side: DS })}</mesh>
      <mesh geometry={g.collar}>{lamb("#2a4068", { kind: "cloth", side: DS })}</mesh>
      <mesh position={[0, 0.303, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.145, 24]} />{lamb("#2a4068", { kind: "cloth" })}</mesh>
      <mesh geometry={g.cuff} position={[0, 0.302, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>{lamb(C.ironLt, { kind: "metal" })}</mesh>
      <mesh geometry={g.band} position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.9]}>{lamb(C.brass, { kind: "metal" })}</mesh>
      {rivets(0.22, 0.142, 6, Math.PI / 6)}
      <mesh geometry={g.ankle} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.brass, { kind: "metal" })}</mesh>
      {/* the foot: a long rounded iron shoe with a big round toe cap */}
      <mesh geometry={g.foot} castShadow>{lamb(C.iron, { kind: "metal" })}</mesh>
      <mesh geometry={g.dome} castShadow>{lamb(C.ironLt, { kind: "metal" })}</mesh>
      {/* a brass strap over the instep, ends riveted to the sides */}
      <mesh geometry={g.strap} position={[0, -0.075, -0.085]} rotation={[0, 0, 0]} scale={[1.02, 0.9, 1]}>{lamb(C.brass, { kind: "metal" })}</mesh>
      {/* thick dark sole and heel */}
      <mesh geometry={g.sole}>{lamb("#24262a", { kind: "metal" })}</mesh>
      <mesh geometry={g.heel} position={[0, -0.172, 0.075]} scale={[1, 1, 1.1]}>{lamb("#24262a", { kind: "metal" })}</mesh>
      {/* a heavy iron ring hanging from a stud on each side */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh geometry={g.stud} position={[sd * 0.118, 0.13, 0.0]} rotation={[0, 0, Math.PI / 2]}>{lamb(C.brass, { kind: "metal" })}</mesh>
          <mesh geometry={g.ring} position={[sd * 0.138, 0.085, 0.0]} rotation={[0, Math.PI / 2, 0]}>{lamb(C.brass, { kind: "metal" })}</mesh>
        </group>
      ))}
    </StaticMerge>
  );
}
function BootGear({ id }: { id: HeroOutfitId }) {
  if (id === "iron") return <IronBoot />;
  return <BootGearShaft id={id} />;
}
function BootGearShaft({ id }: { id: HeroOutfitId }) {
  const b = BOOTS[id];
  const g = useMemo(
    () => ({
      shaft: b ? lat(b.shaft, 22) : null,
      top: b ? new THREE.TorusGeometry(b.shaft[0]![0], 0.018, 6, 28) : null,
      foot: b ? footGeo(b.len, b.h, b.w, -0.13, 0.03) : null,
      sole: b ? footGeo(b.len + 0.02, 0.03, b.w + 0.02, -0.16, 0) : null,
      cop: (() => {
        const k = lat([[0.001, 0.07], [0.05, 0.062], [0.075, 0.03], [0.08, -0.01]], 14);
        k.rotateX(-Math.PI / 2);
        return k;
      })(),
      furTop: furRing(0.15, 0.05, 9),
      rimLow: new THREE.TorusGeometry(0.148, 0.016, 6, 28),
      sideRing: new THREE.TorusGeometry(0.075, 0.017, 6, 20), // Run 165: big iron rings like the concept
      strap: new THREE.TorusGeometry(0.135, 0.012, 5, 24),
      toe: footGeo(0.2, 0.1, 0.16, -0.13, 0.03),
      // criss-cross laces up the front of the shaft
      laces: tube(Array.from({ length: 9 }, (_, i) => [(i % 2 ? 1 : -1) * 0.05, -0.02 + i * 0.03, -0.128 - (i < 3 ? 0.012 * (3 - i) : 0)] as [number, number, number]), 0.008, 40, 4),
    }),
    [b],
  );
  if (!b || !g.shaft || !g.foot || !g.sole || !g.top) return null;
  const metal = b.kind === "metal";
  return (
    <StaticMerge>
      <mesh geometry={g.shaft} castShadow>{lamb(b.col, { kind: b.kind, side: DS })}</mesh>
      {/* Run 164 OUTFITS_V3 fix: a dark plug just inside the rim so the boot top reads solid round the leg (it was an open hoop you could see through) */}
      <mesh position={[0, b.shaft[0]![1] - 0.012, 0]}>
        <cylinderGeometry args={[b.shaft[0]![0] - 0.004, b.shaft[1]![0] - 0.004, 0.02, 22]} />
        {lamb(id === "desert" ? "#d8a888" : "#1a1612", { kind: "leather" })}
      </mesh>
      {id === "desert" ? null : <mesh geometry={g.top} position={[0, b.shaft[0]![1], 0]} rotation={[Math.PI / 2, 0, 0]}>
        {lamb(id === "royal" ? C.gold : id === "iron" ? C.brass : id === "skull" ? "#6a6e78" : id === "sky" ? "#c8b898" : b.col, { kind: metal ? "metal" : b.kind })}
      </mesh>}
      <mesh geometry={g.foot} castShadow>{lamb(b.foot, { kind: b.kind })}</mesh>
      <mesh geometry={g.sole}>{lamb(b.sole, { kind: "leather" })}</mesh>
      {id === "iron" || id === "heavy" ? <mesh geometry={g.toe} position={[0, 0.006, -0.17]} scale={[1.06, 1.04, 1]}>{lamb(id === "iron" ? C.ironLt : C.steel, { kind: "metal" })}</mesh> : null}
      {id === "iron" ? (
        <>
          <mesh geometry={g.rimLow} position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.brass, { kind: "metal" })}</mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.158, 0.1, Math.cos(a) * 0.158]} rotation={[Math.PI / 2, 0, -a]}>
                <cylinderGeometry args={[0.014, 0.016, 0.014, 6]} />
                {lamb(C.ironLt, { kind: "metal" })}
              </mesh>
            );
          })}
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <mesh position={[sd * 0.162, 0.11, 0.02]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.028, 0.028, 0.03, 10]} />{lamb(C.ironLt, { kind: "metal" })}</mesh>
              <mesh geometry={g.sideRing} position={[sd * 0.18, 0.03, 0.02]} rotation={[0, Math.PI / 2, 0]}>{lamb("#8a909a", { kind: "metal" })}</mesh>
            </group>
          ))}
        </>
      ) : null}
      {id === "desert" ? (
        <>
          {/* sandal: a thick sole, a strap over the toes and one round the ankle, thongs criss-crossing up the calf */}
          <mesh geometry={g.sole} position={[0, 0.012, 0]} scale={[1, 1.6, 1]}>{lamb("#7a4e2c", { kind: "leather" })}</mesh>
          <mesh position={[0, -0.09, -0.2]} rotation={[0.25, 0, Math.PI / 2]} scale={[1, 1, 1.25]}>
            <torusGeometry args={[0.07, 0.014, 5, 16, Math.PI]} />
            {lamb("#6a4326", { kind: "leather" })}
          </mesh>
          <mesh position={[0, -0.03, 0.0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.082, 0.013, 5, 22]} />{lamb("#6a4326", { kind: "leather" })}</mesh>
          {[0.04, 0.12, 0.2].map((y, k) => (
            <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2 + (k % 2 ? 0.28 : -0.28), 0, 0]}>
              <torusGeometry args={[0.083 + (y > 0.1 ? 0.008 : 0), 0.011, 5, 22]} />
              {lamb("#5a3820", { kind: "leather" })}
            </mesh>
          ))}
        </>
      ) : null}
      {id === "snow" ? <mesh geometry={g.furTop} position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.08, 1.08, 1.7]} /* Run 164 fix: the fur cuff sits low enough to show under the parka (concept 07) */>{lamb(C.fur, { kind: "cloth" })}</mesh> : null}
      {id === "snow" || id === "cliff" ? <mesh geometry={g.laces}>{lamb(id === "snow" ? "#efe8dc" : "#d8c8a0", { kind: "cloth" })}</mesh> : null}
      {id === "sky" || id === "fire" ? (
        <mesh geometry={g.strap} position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.82}>{lamb(id === "sky" ? "#8a6a4a" : "#2a2a2e", { kind: "leather" })}</mesh>
      ) : null}
    </StaticMerge>
  );
}

/** Mount point: one per joint group in the hero rig. Renders nothing without an outfit. */

// ================================================================ Run 176 HEAVY_PLATE
// Payton: "the helmet is an oversized round ball with a slit, the tabard a flat pasted panel, the hip skirt a plain
// tube, the arms and legs skinny; the visor is two black boxes and a line". Rebuilt as real full plate after concept 05:
// a head-sized great helm (a keeled front, a real recessed eye slit cut through the shell with rolled rims over a dark
// liner, rows of rimmed breathing holes, a centre ridge, a visor-plate border, temple bosses and rivets, a plume crest),
// layered pauldrons, a sculpted breastplate with a plackart and centre ridge, a thick hanging tabard with gold trim and
// fringe, layered faulds with rolled edges and rivets, tassets over the thighs, cuisses, couters with side wings and
// bulky vambraces, flared gauntlets with knuckle lames, full greaves with poleyns, and sabatons with overlapping lames.
// All lathed or swept or parametric shells, one merged draw per material per slot (StaticMerge).
const H_STEEL = "#a9b1ba", H_STEEL_DK = "#737b85", H_STEEL_LT = "#c4cbd2", H_LINER = "#2a2e35";
/** Helm surface radius at (y, phi): phi 0 = back (+z), PI = front (-z). Head frame. */
function helmR(y: number, phi: number) {
  const P: [number, number][] = [[1.135, 0.0], [1.125, 0.11], [1.095, 0.2], [1.05, 0.262], [0.98, 0.3], [0.9, 0.318], [0.8, 0.324], [0.7, 0.32], [0.62, 0.312], [0.56, 0.305], [0.52, 0.31], [0.5, 0.322]];
  let r = P[P.length - 1]![1];
  for (let i = 0; i < P.length - 1; i++) {
    const [y0, r0] = P[i]!, [y1, r1] = P[i + 1]!;
    if (y <= y0 && y >= y1) { const t = (y0 - y) / (y0 - y1); r = r0 + (r1 - r0) * Math.sin((t * Math.PI) / 2) ** (i < 3 ? 1 : 1); break; }
  }
  const fr = Math.max(0, -Math.cos(phi)); // 1 at the front
  const keelK = y > 1.04 ? Math.max(0, (1.12 - y) / 0.08) : 1;
  r *= 1 + 0.085 * Math.pow(fr, 10) * keelK - 0.035 * fr * fr; // a pointed keel down the face, flatter cheeks
  return r;
}
/** A parametric helm shell; `hole(y, dphi)` cuts cells out (dphi = angle from the front). */
function helmShell(scale: number, hole?: (y: number, dphi: number) => boolean) {
  const NY = 56, NP = 72, yT = 1.135, yB = 0.5;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NY; i++) {
    const y = yT - ((yT - yB) * i) / NY;
    for (let j = 0; j <= NP; j++) {
      const ph = (j / NP) * Math.PI * 2;
      const r = Math.max(0.0005, helmR(y, ph) * scale);
      pos.push(Math.sin(ph) * r, y, Math.cos(ph) * r);
    }
  }
  for (let i = 0; i < NY; i++)
    for (let j = 0; j < NP; j++) {
      const y = yT - ((yT - yB) * (i + 0.5)) / NY;
      const ph = ((j + 0.5) / NP) * Math.PI * 2;
      if (hole && hole(y, Math.abs(ph - Math.PI))) continue;
      const a = i * (NP + 1) + j, b = a + NP + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A point on the helm surface (pushed out by `out`). */
function helmPt(y: number, dphi: number, sd: number, out = 0): [number, number, number] {
  const ph = Math.PI + sd * dphi;
  const r = helmR(y, ph) + out;
  return [Math.sin(ph) * r, y, Math.cos(ph) * r];
}
const SLIT = { y0: 0.818, y1: 0.858, a0: 0.075, a1: 0.66 };
function rivetGeo(r = 0.012) {
  return lat([[0.001, r * 0.8], [r * 0.7, r * 0.6], [r, 0.0]], 8);
}
/** Orient a rivet / boss lying on the helm at (y, dphi, sd). */
function helmStud(y: number, dphi: number, sd: number, out = 0.002) {
  const ph = Math.PI + sd * dphi;
  const p = helmPt(y, dphi, sd, out);
  return { position: p, rotation: [Math.PI / 2, 0, 0] as [number, number, number], quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(ph), 0, Math.cos(ph))) };
}
function Stud({ geo, y, dphi, sd, col = H_STEEL_LT, s = 1 }: { geo: THREE.BufferGeometry; y: number; dphi: number; sd: number; col?: string; s?: number }) {
  const st = helmStud(y, dphi, sd);
  return <mesh geometry={geo} position={st.position} quaternion={st.quat} scale={s}>{lamb(col, { kind: "metal" })}</mesh>;
}
function HeavyHelm() {
  const g = useMemo(() => {
    // Run 177 HEAVY_TVISOR: concept T-visor — wide eye bar + short vertical stem (not two black boxes + a line).
    const inSlit = (y: number, d: number) =>
      (y > SLIT.y0 - 0.01 && y < SLIT.y1 + 0.012 && d > SLIT.a0 && d < SLIT.a1) ||
      (y > 0.64 && y < SLIT.y0 && d < 0.11);
    const slitRim = (sd: number, yy: number) => tube(Array.from({ length: 9 }, (_, k) => helmPt(yy, SLIT.a0 + ((SLIT.a1 - SLIT.a0) * k) / 8, sd, 0.002)), 0.0075, 24, 5);
    const slitEnd = (sd: number, a: number) => tube([helmPt(SLIT.y1, a, sd, 0.002), helmPt((SLIT.y0 + SLIT.y1) / 2, a, sd, 0.003), helmPt(SLIT.y0, a, sd, 0.002)], 0.0075, 6, 5);
    // the visor plate border: across the brow above the slit and down both sides to the jaw
    const border = (sd: number) => tube([helmPt(0.905, 0.02, sd, 0.004), helmPt(0.905, 0.4, sd, 0.004), helmPt(0.9, 0.85, sd, 0.004), helmPt(0.86, 1.12, sd, 0.004), helmPt(0.74, 1.2, sd, 0.004), helmPt(0.6, 1.15, sd, 0.004), helmPt(0.53, 1.0, sd, 0.004)], 0.009, 28, 5);
    const ridge = tube([[0, 1.135, 0.02], helmPt(1.12, 0.3, 1, 0.006).map((v, i) => (i === 0 ? 0 : v)) as [number, number, number], ...[1.07, 1.0, 0.93, 0.86, 0.78, 0.7, 0.62, 0.55].map((y) => helmPt(y, 0, 1, 0.004))], 0.013, 32, 6);
    const crest = tube([[0, 1.14, 0.2], [0, 1.15, 0.05], [0, 1.135, -0.1], [0, 1.1, -0.2]], 0.016, 16, 6);
    const hole = new THREE.TorusGeometry(0.0135, 0.0045, 5, 14);
    const holeIn = new THREE.CircleGeometry(0.0125, 12);
    const rim = new THREE.TorusGeometry(0.318, 0.014, 6, 40);
    return {
      shell: helmShell(1, inSlit),
      liner: helmShell(0.93),
      rims: [-1, 1].flatMap((sd) => [slitRim(sd, SLIT.y1), slitRim(sd, SLIT.y0), slitEnd(sd, SLIT.a0), slitEnd(sd, SLIT.a1)]),
      border: [-1, 1].map(border),
      ridge,
      crest,
      hole,
      holeIn,
      rim,
      rivet: rivetGeo(0.011),
      boss: lat([[0.001, 0.014], [0.03, 0.011], [0.04, 0.0]], 14),
      bossRing: new THREE.TorusGeometry(0.04, 0.006, 5, 18),
      feather: plate(featherShape(0.07, 0.34), 0.012, 0.004),
      gorget: lat([[0.3, 0.52], [0.318, 0.495], [0.338, 0.465], [0.342, 0.45]], 32),
    };
  }, []);
  // breathing grille: 3 rows x 4 holes each side of the ridge, below the slit
  const holes: { y: number; d: number; sd: number }[] = [];
  for (const sd of [-1, 1]) for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) holes.push({ y: 0.735 - r * 0.052, d: 0.16 + k * 0.1 + (r % 2) * 0.05, sd });
  return (
    <group>
      <StaticMerge>
        <mesh geometry={g.shell} castShadow>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>
        {g.rims.map((r, i) => <mesh key={`r${i}`} geometry={r}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>)}
        {g.border.map((r, i) => <mesh key={`b${i}`} geometry={r}>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>)}
        <mesh geometry={g.ridge}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
        <mesh geometry={g.crest}>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
        <mesh geometry={g.rim} position={[0, 0.505, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.01, 1.0, 1]}>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
        <mesh geometry={g.gorget} castShadow>{lamb(H_STEEL_DK, { kind: "metal", side: DS })}</mesh>
        {holes.map((h, i) => {
          const st = helmStud(h.y, h.d, h.sd, 0.001);
          return <mesh key={`h${i}`} geometry={g.hole} position={st.position} quaternion={new THREE.Quaternion().multiplyQuaternions(st.quat, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2))}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>;
        })}
        {/* rivets along the visor border and the neck band, bosses at the temples */}
        {[-1, 1].flatMap((sd) => [0.3, 0.6].map((d) => <Stud key={`bv${sd}${d}`} geo={g.rivet} y={0.92} dphi={d} sd={sd} />))}
        {[-1, 1].flatMap((sd) => [0.78, 0.66].map((y) => <Stud key={`sv${sd}${y}`} geo={g.rivet} y={y} dphi={1.22} sd={sd} />))}
        {Array.from({ length: 12 }, (_, k) => <Stud key={`n${k}`} geo={g.rivet} y={0.545} dphi={(k / 12) * Math.PI} sd={k % 2 ? 1 : -1} />)}
        {[-1, 1].map((sd) => <Stud key={`bs${sd}`} geo={g.boss} y={0.86} dphi={Math.PI / 2 + 0.12} sd={sd} col={H_STEEL_DK} />)}
        {[-1, 1].map((sd) => {
          const st = helmStud(0.86, Math.PI / 2 + 0.12, sd, 0.004);
          return <mesh key={`br${sd}`} geometry={g.bossRing} position={st.position} quaternion={new THREE.Quaternion().multiplyQuaternions(st.quat, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2))}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>;
        })}
        {/* the plume: a crest of teal feathers along the top, sweeping back */}
        {Array.from({ length: 11 }, (_, i) => {
          const t = i / 10;
          const a = -0.35 + t * 2.0;
          return (
            <mesh key={`f${i}`} geometry={g.feather} position={[0, 1.13 + Math.cos(a) * 0.05, -0.08 + t * 0.3]} rotation={[-a, Math.PI / 2, 0]} scale={[1.3, 1.25 - t * 0.35, 4.5]}>
              {lamb(i % 2 ? C.teal : C.tealDk, { kind: "cloth", side: DS })}
            </mesh>
          );
        })}
      </StaticMerge>
      <StaticMerge>
        {/* the dark liner behind the cut eye slit and the dark of each breathing hole */}
        <mesh geometry={g.liner}>{lamb(H_LINER, { side: DS })}</mesh>
        {holes.map((h, i) => {
          const st = helmStud(h.y, h.d, h.sd, 0.0015);
          return <mesh key={`hi${i}`} geometry={g.holeIn} position={st.position} quaternion={new THREE.Quaternion().multiplyQuaternions(st.quat, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2))}>{lamb(H_LINER, { side: DS })}</mesh>;
        })}
      </StaticMerge>
    </group>
  );
}

/** A thick cloth panel: an outline extruded `thick`, bent round the body (curve) with soft folds. */
function thickPanel(shape: THREE.Shape, thick: number, curve: number, fold = 0.004) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 6, steps: 1 });
  // subdivide-free bend: displace z by x^2 (vertices only exist on the outline + caps, enough for a gentle curve)
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, p.getZ(i) - thick / 2 + curve * x * x + Math.sin(x * 38 + y * 4) * fold);
  }
  g.computeVertexNormals();
  return g;
}
function HeavyChest() {
  const g = useMemo(() => {
    const tab = new THREE.Shape();
    const tw = 0.17, bw = 0.155;
    tab.moveTo(-tw, 0);
    tab.lineTo(tw, 0);
    for (let k = 1; k <= 8; k++) tab.lineTo(tw + (bw - tw) * (k / 8), -0.5 * (k / 8));
    tab.lineTo(-bw, -0.5);
    for (let k = 7; k >= 0; k--) tab.lineTo(-(tw + (bw - tw) * (k / 8)), -0.5 * (k / 8));
    const fr = new THREE.Shape();
    fr.moveTo(-0.15, 0);
    for (let k = 0; k <= 30; k++) fr.lineTo(-0.15 + (0.3 * k) / 30, k % 2 ? -0.03 : -0.012);
    fr.lineTo(0.15, 0);
    fr.closePath();
    return {
      plate: torsoShell(0.032, 0.54, 0.02, 0, Math.PI * 2, 0, 16, 36),
      plackart: torsoShell(0.046, 0.2, 0.02, Math.PI - 1.05, 2.1, 0, 6, 20),
      plackRim: tube(Array.from({ length: 13 }, (_, k) => { const a = Math.PI - 1.05 + (2.1 * k) / 12; const r = tunicR(0.2) + 0.048; return [Math.sin(a) * r * 0.96, 0.2 + Math.cos((k / 12 - 0.5) * Math.PI) * 0.035, Math.cos(a) * r * 0.74 + 0.02] as [number, number, number]; }), 0.009, 30, 5),
      keel: tube([0.5, 0.42, 0.32, 0.22, 0.12, 0.04].map((y) => [0, y, front(y, 0.045)] as [number, number, number]), 0.012, 20, 6),
      faulds: [0, 1, 2].map((k) => torsoShell(0.05 + k * 0.022, 0.03 - k * 0.065, -0.06 - k * 0.065, 0, Math.PI * 2, 0.05, 3, 36)),
      fauldRims: [0, 1, 2].map((k) => new THREE.TorusGeometry(tunicR(-0.06 - k * 0.065) + 0.05 + k * 0.022 + 0.004, 0.009, 5, 40)),
      tabUp: torsoShell(0.06, 0.45, 0.04, Math.PI - 0.72, 1.44, 0, 12, 12),
      tabEdge: [-1, 1].map((sd) => tube([0.45, 0.35, 0.25, 0.15, 0.05].map((y) => { const a = Math.PI + sd * 0.72; const r = tunicR(y) + 0.062; return [Math.sin(a) * r * 0.96, y, Math.cos(a) * r * 0.74 + 0.02] as [number, number, number]; }), 0.008, 16, 4)),
      tabDown: thickPanel(tab, 0.014, 0, 0), // flat thick cloth (a bent extrude cap shaded as a white crescent)
      tabTrim: tube([[-0.145, 0, 0], [-0.135, -0.44, 0], [0.135, -0.44, 0], [0.145, 0, 0]], 0.0065, 30, 4),
      fringe: plate(fr, 0.006, 0.0015),
      rivet: rivetGeo(0.01),
      mountain: plate(mountainShape(), 0.008, 0.003),
    };
  }, []);
  const tabZ = -0.305; // hangs clear in front of the faulds
  return (
    <StaticMerge>
      <mesh geometry={g.plate} {...TORSO_FIT} castShadow>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.plackart} {...TORSO_FIT} castShadow>{lamb(H_STEEL_LT, { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.plackRim}>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
      <mesh geometry={g.keel}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <HemRing y={0.53} d={0.04} r={0.022} col={H_STEEL_DK} kind="metal" />
      {g.faulds.map((f, k) => <mesh key={`f${k}`} geometry={f} {...TORSO_FIT} castShadow>{lamb(k % 2 ? H_STEEL_DK : H_STEEL, { kind: "metal", side: DS })}</mesh>)}
      {g.fauldRims.map((f, k) => <mesh key={`fr${k}`} geometry={f} position={[0, -0.06 - k * 0.065, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.96 + k * 0.01, 0.74 + k * 0.01, 1]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>)}
      {[0, 1, 2].flatMap((k) => [-1, 1].map((sd) => { const y = -0.02 - k * 0.065; const a = Math.PI + sd * 0.95; const r = tunicR(y) + 0.056 + k * 0.022; return <mesh key={`fv${k}${sd}`} geometry={g.rivet} position={[Math.sin(a) * r * 0.97, y, Math.cos(a) * r * 0.75 + 0.02]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)))}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>; }))}
      {/* the tabard: over the breastplate, then hanging free and thick down the front */}
      <mesh geometry={g.tabUp} {...TORSO_FIT}>{lamb(C.teal, { kind: "cloth", side: DS })}</mesh>
      {g.tabEdge.map((e, i) => <mesh key={`te${i}`} geometry={e}>{lamb(C.gold, { kind: "metal" })}</mesh>)}
      <mesh geometry={g.mountain} position={[0, 0.27, front(0.27, 0.07) - 0.012]} rotation={[0.08, 0, 0]} scale={1.6}>{lamb(C.white, { side: DS })}</mesh>
      <group position={[0, 0.06, tabZ]} rotation={[0.04, 0, 0]}>
        <mesh geometry={g.tabDown} castShadow>{lamb(C.teal, { kind: "cloth" })}</mesh>
        <mesh geometry={g.tabTrim} position={[0, 0, -0.01]}>{lamb(C.gold, { kind: "metal" })}</mesh>
        <mesh geometry={g.fringe} position={[0, -0.495, 0]}>{lamb(C.gold, { kind: "cloth", side: DS })}</mesh>
      </group>
    </StaticMerge>
  );
}
/** Layered pauldron + rerebrace (arm frame: shoulder at the origin, arm down -y, sd = side). */
function HeavyArm({ sd }: { sd: number }) {
  // Run 177 HEAVY_BULK: thicker pauldrons + rerebrace so arms read as knight plate, not skinny tubes.
  const g = useMemo(() => ({
    dome: lat([[0.001, 0.13], [0.095, 0.122], [0.15, 0.095], [0.178, 0.04], [0.182, -0.02], [0.172, -0.05]], 22),
    lames: [0, 1, 2].map((k) => lat([[0.17 - k * 0.007, -0.03 - k * 0.048], [0.182 - k * 0.007, -0.055 - k * 0.048], [0.176 - k * 0.007, -0.088 - k * 0.048], [0.158 - k * 0.007, -0.095 - k * 0.048]], 22)),
    rims: [0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.175 - k * 0.007, 0.0085, 5, 26)),
    rere: lat([[0.112, -0.1], [0.118, -0.16], [0.112, -0.25], [0.105, -0.31], [0.108, -0.33]], 18),
    rereRim: new THREE.TorusGeometry(0.108, 0.009, 5, 22),
    rivet: rivetGeo(0.011),
  }), []);
  return (
    <StaticMerge>
      <group position={[sd * 0.025, 0.01, 0]} rotation={[0, 0, sd * -0.28]}>
        <mesh geometry={g.dome} castShadow>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>
        <mesh geometry={g.rims[0]} position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
        {g.lames.map((l, k) => <mesh key={k} geometry={l} castShadow>{lamb(k % 2 ? H_STEEL : H_STEEL_DK, { kind: "metal", side: DS })}</mesh>)}
        {[1, 2, 3].map((k) => <mesh key={`r${k}`} geometry={g.rims[k]!} position={[0, -0.095 - (k - 1) * 0.048, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>)}
        {[0, 1, 2].map((k) => <mesh key={`v${k}`} geometry={g.rivet} position={[sd * 0.178, -0.06 - k * 0.048, 0]} rotation={[0, 0, -sd * Math.PI / 2]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>)}
      </group>
      <mesh geometry={g.rere} castShadow>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
      <mesh geometry={g.rereRim} position={[0, -0.325, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
    </StaticMerge>
  );
}
/** Couter (elbow cop with a side wing) + bulky vambrace (forearm frame: elbow at the origin, down -y). */
function HeavyFore({ sd }: { sd: number }) {
  const g = useMemo(() => {
    const cop = lat([[0.001, 0.07], [0.055, 0.062], [0.08, 0.025], [0.084, -0.02], [0.074, -0.045]], 16);
    const wing = new THREE.Shape();
    wing.moveTo(0, -0.05); wing.quadraticCurveTo(0.075, -0.03, 0.06, 0.06); wing.quadraticCurveTo(0.0, 0.03, -0.05, 0.065); wing.quadraticCurveTo(-0.06, -0.02, 0, -0.05);
    return {
      cop,
      wing: plate(wing, 0.012, 0.004),
      // Run 177 HEAVY_BULK: thicker vambrace
      vamb: lat([[0.096, -0.05], [0.1, -0.09], [0.096, -0.15], [0.09, -0.2], [0.094, -0.225]], 18),
      rims: [new THREE.TorusGeometry(0.098, 0.009, 5, 22), new THREE.TorusGeometry(0.092, 0.009, 5, 22)],
      ridge: tube([[0, -0.06, -0.102], [0, -0.13, -0.102], [0, -0.2, -0.094]], 0.008, 8, 4),
      rivet: rivetGeo(0.009),
    };
  }, []);
  return (
    <StaticMerge>
      <mesh geometry={g.cop} position={[0, 0.0, 0.035]} rotation={[-1.25, 0, 0]} castShadow>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.wing} position={[sd * 0.075, -0.0, 0.03]} rotation={[0, sd * Math.PI / 2, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.vamb} castShadow>{lamb(H_STEEL, { kind: "metal" })}</mesh>
      <mesh geometry={g.rims[0]!} position={[0, -0.052, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.rims[1]!} position={[0, -0.222, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.ridge}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.rivet} position={[sd * 0.098, -0.075, 0]} rotation={[0, 0, -sd * Math.PI / 2]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
    </StaticMerge>
  );
}
/** Gauntlet: flared cuff, plated hand with knuckle lames (hand frame: wrist at the origin, down -y). */
function HeavyHand() {
  const g = useMemo(() => ({
    cuff: lat([[0.092, 0.05], [0.084, 0.03], [0.07, 0.0], [0.064, -0.015]], 18),
    cuffRim: new THREE.TorusGeometry(0.092, 0.007, 5, 22),
    mitt: lat([[0.045, 0.0], [0.06, -0.02], [0.068, -0.05], [0.064, -0.085], [0.04, -0.112], [0.001, -0.118]], 16),
    lames: [0, 1].map((k) => lat([[0.066 - k * 0.002, -0.03 - k * 0.028], [0.071 - k * 0.002, -0.045 - k * 0.028], [0.066 - k * 0.002, -0.056 - k * 0.028]], 16)),
  }), []);
  return (
    <StaticMerge>
      <mesh geometry={g.cuff} castShadow>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.cuffRim} position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.mitt} castShadow>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
      {g.lames.map((l, k) => <mesh key={k} geometry={l}>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>)}
    </StaticMerge>
  );
}
/** Cuisse round the thigh + two-plate tasset over its front and outside (thigh frame: hip at the origin). */
function HeavyThigh() {
  const g = useMemo(() => ({
    // Run 177 HEAVY_BULK: thicker cuisse + tassets
    cuisse: lat([[0.148, -0.02], [0.156, -0.1], [0.146, -0.2], [0.132, -0.27]], 20),
    tasset: [0, 1].map((k) => lat([[0.172 + k * 0.007, 0.04 - k * 0.075], [0.182 + k * 0.007, -0.02 - k * 0.075], [0.184 + k * 0.007, -0.06 - k * 0.075], [0.174 + k * 0.007, -0.075 - k * 0.075]], 18, Math.PI - 1.5, 3.0)),
    tRims: [0, 1].map((k) => tube(Array.from({ length: 13 }, (_, i) => { const a = Math.PI - 1.5 + (3.0 * i) / 12; const r = 0.178 + k * 0.007; return [Math.sin(a) * r, -0.075 - k * 0.075, Math.cos(a) * r] as [number, number, number]; }), 0.008, 24, 4)),
    rivet: rivetGeo(0.009),
  }), []);
  return (
    <StaticMerge>
      <mesh geometry={g.cuisse} castShadow>{lamb(H_STEEL_DK, { kind: "metal", side: DS })}</mesh>
      {g.tasset.map((t, k) => <mesh key={k} geometry={t} castShadow>{lamb(k ? H_STEEL : H_STEEL_LT, { kind: "metal", side: DS })}</mesh>)}
      {g.tRims.map((t, k) => <mesh key={`r${k}`} geometry={t}>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>)}
      {[-0.6, 0, 0.6].map((a) => <mesh key={`v${a}`} geometry={g.rivet} position={[Math.sin(Math.PI + a) * 0.184, 0.0, Math.cos(Math.PI + a) * 0.184]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(Math.PI + a), 0, Math.cos(Math.PI + a)))}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>)}
    </StaticMerge>
  );
}
/** Poleyn (knee cop with side wings) + full greave with a front ridge (shin frame: knee at the origin). */
function HeavyShin() {
  const g = useMemo(() => {
    const knee = lat([[0.001, 0.085], [0.06, 0.076], [0.088, 0.035], [0.094, -0.01], [0.086, -0.03]], 16);
    knee.rotateX(-Math.PI / 2);
    const wing = new THREE.Shape();
    wing.moveTo(0, -0.045); wing.quadraticCurveTo(0.07, -0.02, 0.05, 0.055); wing.quadraticCurveTo(0, 0.03, -0.045, 0.05); wing.quadraticCurveTo(-0.05, -0.02, 0, -0.045);
    return {
      knee,
      wing: plate(wing, 0.012, 0.004),
      // Run 177 HEAVY_BULK: thicker greave
      greave: lat([[0.124, -0.04], [0.13, -0.1], [0.122, -0.18], [0.11, -0.25], [0.114, -0.28]], 20),
      ridge: tube([[0, -0.05, -0.13], [0, -0.14, -0.128], [0, -0.24, -0.114]], 0.009, 10, 4),
      rim: new THREE.TorusGeometry(0.126, 0.009, 5, 24),
    };
  }, []);
  return (
    <StaticMerge>
      <mesh geometry={g.knee} position={[0, 0.01, -0.06]} castShadow>{lamb(H_STEEL_LT, { kind: "metal", side: DS })}</mesh>
      {[-1, 1].map((sd) => <mesh key={sd} geometry={g.wing} position={[sd * 0.085, 0.0, -0.04]} rotation={[0, sd * Math.PI / 2, 0]}>{lamb(H_STEEL, { kind: "metal" })}</mesh>)}
      <mesh geometry={g.greave} castShadow>{lamb(H_STEEL, { kind: "metal" })}</mesh>
      <mesh geometry={g.ridge}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.rim} position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
    </StaticMerge>
  );
}
/** Sabaton: greave foot over a rounded steel shoe with overlapping lames down to a pointed-round toe (boot frame). */
function HeavyBoot() {
  const g = useMemo(() => ({
    shaft: lat([[0.112, 0.3], [0.11, 0.22], [0.104, 0.12], [0.108, 0.03], [0.12, -0.04], [0.128, -0.1]], 22),
    shaftRim: new THREE.TorusGeometry(0.112, 0.009, 5, 24),
    foot: shoeGeo(0.13, -0.37, 0.1, 0.185, -0.15),
    lames: [0, 1, 2, 3].map((k) => shoeGeo(0.13, -0.37, 0.1, 0.185, -0.15, 0.38 + k * 0.15, Math.min(1, 0.56 + k * 0.15), 1.05 + (k % 2) * 0.02)),
    sole: shoeGeo(0.145, -0.39, 0.108, 0.05, -0.19, 0, 1, 1, 0.02, 0),
    heel: lat([[0.001, 0.025], [0.07, 0.025], [0.078, 0.012], [0.078, -0.022], [0.001, -0.022]], 18),
  }), []);
  return (
    <StaticMerge>
      <mesh geometry={g.shaft} castShadow>{lamb(H_STEEL, { kind: "metal", side: DS })}</mesh>
      <mesh geometry={g.shaftRim} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(H_STEEL_LT, { kind: "metal" })}</mesh>
      <mesh geometry={g.foot} castShadow>{lamb(H_STEEL_DK, { kind: "metal" })}</mesh>
      {g.lames.map((l, k) => <mesh key={k} geometry={l} castShadow>{lamb(k % 2 ? H_STEEL : H_STEEL_LT, { kind: "metal" })}</mesh>)}
      <mesh geometry={g.sole}>{lamb("#3a3e44", { kind: "metal" })}</mesh>
      <mesh geometry={g.heel} position={[0, -0.17, 0.075]}>{lamb("#3a3e44", { kind: "metal" })}</mesh>
    </StaticMerge>
  );
}

export function OutfitGear({ slot, sd = 1 }: { slot: GearSlot; sd?: number }) {
  const id = useOutfit();
  if (!id) return null;
  if (id === "heavy") {
    // Run 176 HEAVY_PLATE: the full plate set (the cape still comes from BackGear)
    switch (slot) {
      case "head":
        return (
          <group key="heavy">
            <HideHead />
            <HeavyHelm />
          </group>
        );
      case "chest":
        return <HeavyChest key="heavy" />;
      case "back":
        return <BackGear key="heavy" id="heavy" />;
      case "arm":
        return <HeavyArm key="heavy" sd={sd} />;
      case "fore":
        return <HeavyFore key="heavy" sd={sd} />;
      case "hand":
        return <HeavyHand key="heavy" />;
      case "thigh":
        return <HeavyThigh key="heavy" />;
      case "shin":
        return <HeavyShin key="heavy" />;
      case "boot":
        return <HeavyBoot key="heavy" />;
    }
  }
  switch (slot) {
    case "head":
      return <HeadGear key={id} id={id} />;
    case "chest":
      return <ChestGear key={id} id={id} />;
    case "back":
      return <BackGear key={id} id={id} />;
    case "arm":
      return <ArmGear key={id} id={id} sd={sd} />;
    case "fore":
      return (
        <>
          <ForeGear key={id} id={id} sd={sd} />
          {id === "snow" && sd === -1 ? (
            <Carry>
              {/* under his left arm, planks facing out, sticking out to his left */}
              <group position={[0.06, -0.17, -0.17]} rotation={[-(Math.PI / 2 - 0.2), 0.25, 0.55]} scale={1.3}>
                <Sled />
              </group>
            </Carry>
          ) : null}
          {id === "royal" && sd === 1 ? (
            <Carry>
              {/* the helm under his right arm, face toward the front */}
              <group position={[0.1, -0.16, -0.12]} rotation={[0.1, 0.45, 0.1]} scale={0.9}>
                <CarriedHelm />
              </group>
            </Carry>
          ) : null}
        </>
      );
    case "hand":
      return <HandGear key={id} id={id} />;
    case "thigh":
      return <ThighGear key={id} id={id} />;
    case "shin":
      return <ShinGear key={id} id={id} />;
    case "boot":
      return <BootGear key={id} id={id} />;
  }
  return null;
}

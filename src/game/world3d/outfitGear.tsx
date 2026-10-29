// Run 163 OUTFITS_V2 (Payton): the ten outfits as real gear on the real hero rig, matched to the concept pictures in
// numera-outfits-out (not just recolours). Each slot below is mounted inside one joint group of the hero
// (head, chest, torso back, upper arm, forearm, hand, thigh, shin, boot), so every piece moves with the rig.
// Shapes are lathed shells, swept tubes and extruded outlines (no balls, no boxes). One merged draw per slot where
// the piece is rigid; capes, scarf tails and wings sway on their own.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { HeroOutfitId } from "../heroOutfits";
import { useGame } from "../store";
import { live } from "./live";
import { lamb } from "./mats";
import { StaticMerge } from "./staticMerge";

export type GearSlot = "head" | "chest" | "back" | "arm" | "fore" | "hand" | "thigh" | "shin" | "boot";

/** Which outfit the hero shows gear for (none while a temple suit is worn). */
export function useOutfit(): HeroOutfitId | "" {
  const id = useGame((s) => s.heroOutfit) as HeroOutfitId | "" | undefined;
  const suit = useGame((s) => s.wearSuit);
  return suit ? "" : id || "";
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
  steel: "#b8c0c8", steelDk: "#7a828c", iron: "#4a4f58", ironLt: "#6c727c", gold: "#d4a634", brass: "#b8862e",
  leather: "#6a4326", leatherDk: "#3e2616", cream: "#efe4cc", white: "#f4f6f8", teal: "#2f8a84", tealDk: "#1f5e5a",
  royal: "#2346a0", royalDk: "#16306e", leaf: "#4a8a34", leafDk: "#2e6224", leafLt: "#7ab04a",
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

const HOOD_K = 1.16;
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
      helm: lat([[0.001, 1.24], [0.16, 1.22], [0.3, 1.14], [0.385, 1.0], [0.405, 0.84], [0.395, 0.68], [0.36, 0.56], [0.33, 0.5], [0.3, 0.49]], 32),
      slit: lat([[0.411, 0.9], [0.416, 0.88], [0.414, 0.86]], 16, Math.PI - 0.95, 1.9),
      slit2: lat([[0.405, 0.76], [0.408, 0.745]], 12, Math.PI - 0.55, 1.1),
      ridge: tube([[0, 1.23, 0.02], [0, 1.15, -0.27], [0, 1.0, -0.39], [0, 0.84, -0.41], [0, 0.66, -0.39], [0, 0.52, -0.34]], 0.016, 24, 6),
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
      <group position={[0, 0, 0.02]}>
        <StaticMerge>
          <mesh geometry={g.helm} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
          <mesh geometry={g.slit}>{lamb("#101216", { kind: "metal" })}</mesh>
          <mesh geometry={g.slit2}>{lamb("#101216", { kind: "metal" })}</mesh>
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
  if (id === "skull") {
    return (
      <group>
        <StaticMerge>
          <mesh geometry={g.skull} castShadow>{lamb(C.bone, { kind: "stone", side: DS })}</mesh>
          {[-1, 1].map((sd, i) => (
            <group key={sd}>
              <mesh geometry={g.socket} position={[sd * 0.105, 0.84, -0.305]} rotation={[0, sd * 0.35 + Math.PI, 0]} scale={[sd * 1.25, 1.15, 1]}>
                {lamb("#0c0a10", { side: DS })}
              </mesh>
              <mesh geometry={g.crack[i]}>{lamb("#4a4440", {})}</mesh>
              <mesh geometry={g.brow[i]}>{lamb(C.boneDk, {})}</mesh>
            </group>
          ))}
          <mesh geometry={g.nose} position={[0, 0.74, -0.31]} rotation={[0, Math.PI, 0]}>
            {lamb("#0c0a10", { side: DS })}
          </mesh>
          <mesh geometry={g.mouth}>{lamb("#141016", {})}</mesh>
          {Array.from({ length: 7 }, (_, i) => {
            const a = Math.PI - 0.42 + (i / 6) * 0.84;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.266, 0.62, Math.cos(a) * 0.266]} rotation={[0, a, 0]}>
                <cylinderGeometry args={[0.014, 0.011, 0.04, 5]} />
                {lamb(C.bone, {})}
              </mesh>
            );
          })}
        </StaticMerge>
        {[-1, 1].map((sd) => (
          <mesh key={`eye${sd}`} position={[sd * 0.105, 0.835, -0.312]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.022, 12]} />
            <meshBasicMaterial color="#5ff0e0" side={DS} />
          </mesh>
        ))}
      </group>
    );
  }
  if (id === "jungle") return <Hood color={C.leaf} point={0.1} leaves />;
  if (id === "snow") return <Hood color={C.white} rimColor={C.fur} />;
  if (id === "fire") return <Goggles lens="#3a2a20" rim="#8a8e96" strap="#2a2420" />;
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
  if (id === "desert") {
    return (
      <group position={[0, 0.8 * (1 - CAP_K), 0.02]} scale={CAP_K}>
        <StaticMerge>
          <mesh geometry={g.wrap} castShadow>{lamb(C.cream, { kind: "cloth", side: DS })}</mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[0, 0.96 + k * 0.06, 0.0]} rotation={[Math.PI / 2 + 0.18 - k * 0.12, 0, 0.05 * (k - 1)]}>
              <torusGeometry args={[0.335 - k * 0.04, 0.03, 6, 36]} />
              {lamb(k === 1 ? "#d8c8a4" : C.cream, { kind: "cloth" })}
            </mesh>
          ))}
          <mesh geometry={g.wrapTail} scale={[1, 1, 0.55]}>{lamb(C.cream, { kind: "cloth" })}</mesh>
        </StaticMerge>
      </group>
    );
  }
  return null;
}

// ---------------------------------------------------------------- CHEST (moves with the breathing chest)
function scaleTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#b02a14";
  x.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 9; r++)
    for (let k = 0; k < 9; k++) {
      const cx = k * 16 + (r % 2 ? 8 : 0), cy = r * 16;
      const gr = x.createLinearGradient(cx, cy - 10, cx, cy + 12);
      gr.addColorStop(0, "#ffb040");
      gr.addColorStop(0.6, "#e8581c");
      gr.addColorStop(1, "#8a1a0c");
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(cx - 9, cy - 2);
      x.quadraticCurveTo(cx - 9, cy + 12, cx, cy + 14);
      x.quadraticCurveTo(cx + 9, cy + 12, cx + 9, cy - 2);
      x.closePath();
      x.fill();
      x.strokeStyle = "rgba(90,10,4,0.7)";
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
      tabard: torsoShell(0.05, 0.42, -0.36, Math.PI - 0.42, 0.84, 0.05, 14, 8),
      vest: torsoShell(0.022, 0.52, -0.16, Math.PI + 0.42, Math.PI * 2 - 0.84, 0.01, 12, 28),
      parka: torsoShell(0.05, 0.56, -0.36, 0, Math.PI * 2, 0.06, 16, 32),
      scales: torsoShell(0.006, 0.52, -0.31, 0, Math.PI * 2, 0, 16, 32),
      darkPlate: torsoShell(0.025, 0.54, 0.04, 0, Math.PI * 2, 0, 12, 28),
      jacket: torsoShell(0.012, 0.56, -0.32, Math.PI + 0.18, Math.PI * 2 - 0.36, 0.01, 16, 28),
      leaf: plate(leafShape(0.055, 0.17), 0.006, 0.002),
      lion: plate(lionShape(), 0.012, 0.004),
      mountain: plate(mountainShape(), 0.008, 0.003),
      collarDark: lat([[0.16, 0.66], [0.17, 0.6], [0.18, 0.54]], 20, Math.PI + 0.5, Math.PI * 2 - 1.0),
      collarFleece: lat([[0.17, 0.6], [0.2, 0.55], [0.21, 0.5]], 20, Math.PI + 0.45, Math.PI * 2 - 0.9),
      collarIron: lat([[0.15, 0.66], [0.165, 0.6], [0.19, 0.54]], 20, Math.PI + 0.35, Math.PI * 2 - 0.7),
      fur: furRing(0.3, 0.045, 18),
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
          <mesh geometry={g.mountain} position={[0, 0.22, front(0.22, 0.062)]} rotation={[0.1, 0, 0]} scale={1.3}>
            {lamb(C.white, {})}
          </mesh>
        ) : (
          <>
            <mesh geometry={g.lion} position={[0, 0.33, front(0.33, 0.05)]} rotation={[0.12, 0, 0]} scale={1.2}>{lamb(C.gold, { kind: "metal" })}</mesh>
            <mesh position={[0, 0.33, front(0.33, 0.06)]} rotation={[Math.PI / 2 + 0.12, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.038, 0.012, 14]} />
              {lamb("#e8c058", { kind: "metal" })}
            </mesh>
            <HemRing y={0.075} d={0.035} r={0.014} col={C.gold} kind="metal" />
          </>
        )}
        {heavy ? <HemRing y={0.52} d={0.035} r={0.02} col={C.steelDk} kind="metal" /> : <HemRing y={0.5} d={0.03} r={0.016} col={C.gold} kind="metal" />}
      </StaticMerge>
    );
  }
  if (id === "skull") {
    return (
      <StaticMerge>
        <mesh geometry={g.darkPlate} {...TORSO_FIT} castShadow>{lamb("#24202c", { kind: "metal", side: DS })}</mesh>
        {[0.4, 0.32, 0.24].map((y, k) =>
          [-1, 1].map((sd) => (
            <mesh key={`${k}${sd}`} geometry={tube([[sd * 0.02, y + 0.02, front(y, 0.04)], [sd * 0.1, y, front(y, 0.035) + 0.02], [sd * 0.19, y - 0.04, front(y, 0.03) + 0.09]], 0.013, 8, 5)}>
              {lamb(C.boneDk, {})}
            </mesh>
          )),
        )}
        <mesh geometry={tube([[0, 0.48, front(0.48, 0.04)], [0, 0.3, front(0.3, 0.045)], [0, 0.14, front(0.14, 0.04)]], 0.016, 10, 5)}>{lamb(C.boneDk, {})}</mesh>
        <mesh geometry={g.collarDark} position={[0, 0, 0.02]}>{lamb(C.night, { kind: "cloth", side: DS })}</mesh>
      </StaticMerge>
    );
  }
  if (id === "cliff") {
    return (
      <StaticMerge>
        <mesh geometry={g.vest} {...TORSO_FIT} castShadow>{lamb("#b0602a", { kind: "leather", side: DS })}</mesh>
        <mesh geometry={g.collarFleece} position={[0, 0, 0.02]} scale={[1, 1, 0.85]}>{lamb("#e8d8b8", { kind: "cloth", side: DS })}</mesh>
        {/* the rope: coils slung across the chest, shoulder to hip */}
        {[0, 1, 2].map((k) => (
          <group key={k} position={[0, 0.27, 0.02]} rotation={[Math.PI / 2, -0.62 + k * 0.05, 0]} scale={[1.22 + k * 0.02, 0.8, 1]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.262 + k * 0.012, 0.018, 6, 40]} />
              {lamb(C.rope, { kind: "cloth" })}
            </mesh>
          </group>
        ))}
        <mesh position={[0.18, -0.02, -0.17]} rotation={[0, 0.5, 0.2]}>
          <torusGeometry args={[0.03, 0.007, 5, 14]} />
          {lamb("#c0c4c8", { kind: "metal" })}
        </mesh>
      </StaticMerge>
    );
  }
  if (id === "snow") {
    const rr = tunicR(-0.35) + 0.08;
    return (
      <StaticMerge>
        <mesh geometry={g.parka} {...TORSO_FIT} castShadow>{lamb(C.white, { kind: "cloth", side: DS })}</mesh>
        <HemRing y={-0.2} d={0.09} r={0.016} col="#3a6ab8" />
        <HemRing y={-0.25} d={0.1} r={0.012} col="#3a6ab8" />
        <mesh geometry={g.fur} position={[0, -0.35, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[(0.96 * rr) / 0.3, (0.74 * rr) / 0.3, 1]}>
          {lamb(C.fur, { kind: "cloth" })}
        </mesh>
        {[0.4, 0.26, 0.12, -0.02].map((y) => (
          <mesh key={y} position={[0, y, front(y, 0.06)]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.07, 6]} />
            {lamb("#8a5a32", { kind: "wood" })}
          </mesh>
        ))}
      </StaticMerge>
    );
  }
  if (id === "fire") {
    SCALES ??= scaleTex();
    return (
      <>
        <mesh geometry={g.scales} {...TORSO_FIT} castShadow>{lamb("#ffffff", { kind: "cloth", map: SCALES, side: DS })}</mesh>
        <StaticMerge>
          <HemRing y={0.5} d={0.02} r={0.016} col="#ffb040" />
          <HemRing y={-0.31} d={0.012} r={0.016} col="#ffb040" />
        </StaticMerge>
      </>
    );
  }
  if (id === "iron") {
    return (
      <StaticMerge>
        <mesh geometry={g.jacket} {...TORSO_FIT} castShadow>{lamb("#1f5a78", { kind: "cloth", side: DS })}</mesh>
        <HemRing y={-0.32} d={0.024} r={0.012} col={C.gold} kind="metal" />
        {[-1, 1].map((sd) => (
          <mesh key={sd} geometry={tube([[sd * 0.04, 0.56, front(0.56, 0.02) + 0.05], [sd * 0.05, 0.3, front(0.3, 0.02)], [sd * 0.05, 0.0, front(0.0, 0.02)], [sd * 0.06, -0.31, front(-0.31, 0.02)]], 0.011, 14, 4)}>
            {lamb(C.gold, { kind: "metal" })}
          </mesh>
        ))}
        <mesh geometry={g.collarIron} position={[0, 0, 0.02]}>{lamb("#1f5a78", { kind: "cloth", side: DS })}</mesh>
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
          const r = 0.21;
          return (
            <mesh key={`c${i}`} geometry={g.leaf} position={[Math.sin(a) * r * 1.05, 0.52, Math.cos(a) * r * 0.8 + 0.02]} rotation={[Math.PI - Math.cos(a) * 0.9, a, -Math.sin(a) * 0.9]} scale={1.15}>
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
        <mesh position={[0, 0.36, front(0.36, 0.04)]} rotation={[Math.PI / 2 + 0.1, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.01, 12]} />
          {lamb(C.brass, { kind: "metal" })}
        </mesh>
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
        { L: 0.62, w: 0.12, n: 7, col: "#8a5a32", y: 0, z: 0.0 },
        { L: 0.44, w: 0.11, n: 6, col: "#c89a62", y: 0.06, z: -0.012 },
        { L: 0.26, w: 0.1, n: 5, col: "#f0e8d8", y: 0.1, z: -0.024 },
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
  });
  return (
    <group position={[sd * 0.08, 0.36, 0.3]}>
      <group ref={g}>
        <StaticMerge>
          {rows.map((r, ri) =>
            Array.from({ length: r.n }, (_, i) => {
              const a = (i / (r.n - 1)) * 1.25; // fan from up-out to down-out
              return (
                <mesh key={`${ri}-${i}`} geometry={r.geo} position={[sd * (0.06 + i * 0.07), r.y + 0.12 - i * 0.03, r.z + 0.01 * i]} rotation={[0, 0, sd * (-0.5 - a)]} scale={[sd, 1, 1]}>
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
function Scarf({ color, tail = true }: { color: string; tail?: boolean }) {
  const ring = useMemo(() => furRing(0.14, 0.04, 6), []);
  const rib = useMemo(() => ribbonGeo(0.34, 0.05, true), []);
  return (
    <group>
      <mesh geometry={ring} position={[0, 0.55, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.05, 0.9, 1.1]} castShadow>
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
      skullCape: capeGeo(0.56, 1.0, 0.22, 0.42, 0.22, 3),
      mantle: lat([[0.12, 0.62], [0.2, 0.58], [0.27, 0.5], [0.3, 0.42]], 24, -Math.PI / 2 - 0.2, Math.PI + 0.4),
      coils: [0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.1 - k * 0.006, 0.016, 6, 24)),
    }),
    [],
  );
  if (id === "royal" || id === "skull") {
    const royal = id === "royal";
    return (
      <group>
        <mesh geometry={g.mantle} position={[0, 0, 0.03]} scale={[1, 1, 0.8]}>{lamb(royal ? C.royalDk : C.night, { kind: "cloth", side: DS })}</mesh>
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
        <Scarf color={C.sky} />
      </>
    );
  if (id === "snow") return <Scarf color={C.scarfRed} />;
  if (id === "desert") return <Scarf color={C.cream} tail={false} />;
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
      puff: lat([[0.095, 0.05], [0.11, -0.06], [0.105, -0.2], [0.09, -0.31], [0.085, -0.34]], 16),
      vine: tube(Array.from({ length: 14 }, (_, i) => [Math.sin(i * 1.2) * 0.075, -0.02 - i * 0.02, Math.cos(i * 1.2) * 0.075] as [number, number, number]), 0.01, 40, 5),
    }),
    [],
  );
  if (id === "heavy" || id === "royal" || id === "skull") {
    const col = id === "skull" ? "#2a2632" : C.steel;
    return (
      <StaticMerge>
        <mesh geometry={g.pauldron} position={[sd * 0.02, 0.0, 0]} rotation={[0, 0, sd * -0.25]} castShadow>{lamb(col, { kind: "metal", side: DS })}</mesh>
        <mesh geometry={g.lame} position={[sd * 0.02, 0.0, 0]} rotation={[0, 0, sd * -0.25]}>{lamb(id === "royal" ? C.gold : C.steelDk, { kind: "metal", side: DS })}</mesh>
        {id !== "skull" ? <mesh geometry={g.lame} position={[sd * 0.02, -0.05, 0]} rotation={[0, 0, sd * -0.25]} scale={0.92}>{lamb(col, { kind: "metal", side: DS })}</mesh> : null}
        {id === "heavy" ? <mesh geometry={g.sleeve} scale={[0.92, 0.9, 0.92]} position={[0, -0.04, 0]}>{lamb(C.steelDk, { kind: "metal" })}</mesh> : null}
        {id === "skull"
          ? [0, 1, 2].map((k) => (
              <mesh key={k} position={[sd * (0.09 + k * 0.01), 0.06 - k * 0.04, -0.03 + k * 0.03]} rotation={[0, 0, sd * -1.1]}>
                <coneGeometry args={[0.022, 0.08, 6]} />
                {lamb(C.boneDk, {})}
              </mesh>
            ))
          : null}
      </StaticMerge>
    );
  }
  if (id === "snow") return <mesh geometry={g.puff} castShadow>{lamb(C.white, { kind: "cloth" })}</mesh>;
  if (id === "iron") return <mesh geometry={g.sleeve} castShadow>{lamb("#1f5a78", { kind: "cloth" })}</mesh>;
  if (id === "fire" || id === "sky" || id === "cliff" || id === "desert")
    return (
      <mesh geometry={g.sleeve} scale={[0.95, 0.85, 0.95]} position={[0, -0.03, 0]} castShadow>
        {lamb(id === "fire" ? "#f0e8dc" : id === "desert" ? "#e8dcc0" : id === "cliff" ? C.cream : C.white, { kind: "cloth" })}
      </mesh>
    );
  if (id === "jungle") return <mesh geometry={g.vine}>{lamb("#3e6a1e", { kind: "leaf" })}</mesh>;
  return null;
}
function ForeGear({ id }: { id: HeroOutfitId }) {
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
    case "royal":
      return (
        <StaticMerge>
          <mesh geometry={g.elbow} position={[0, 0.01, 0.03]} rotation={[-1.2, 0, 0]} scale={[1, 1, 0.8]}>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>
          <mesh geometry={g.bracer} castShadow>{lamb(C.steel, { kind: "metal" })}</mesh>
          {id === "royal" ? <mesh geometry={g.ring} position={[0, -0.235, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.15}>{lamb(C.gold, { kind: "metal" })}</mesh> : null}
        </StaticMerge>
      );
    case "skull":
      return <mesh geometry={g.bracer} castShadow>{lamb("#2a2632", { kind: "metal" })}</mesh>;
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
          <mesh geometry={g.sleeve} scale={[1.25, 1, 1.25]} castShadow>{lamb(C.white, { kind: "cloth" })}</mesh>
          <mesh geometry={g.cuff} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.fur, { kind: "cloth" })}</mesh>
        </StaticMerge>
      );
    case "jungle":
      return <mesh geometry={g.vine}>{lamb("#3e6a1e", { kind: "leaf" })}</mesh>;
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
    id === "fire" ? "#c8301e" : id === "snow" ? "#3a6ab8" : id === "heavy" || id === "royal" ? C.steel : id === "skull" ? "#2a2632" : id === "cliff" ? C.leather : id === "iron" ? "#4a3220" : null;
  if (!col) return null;
  return (
    <mesh geometry={mitt} scale={[0.95, 1, 1.05]} castShadow>
      {lamb(col, { kind: id === "heavy" || id === "royal" ? "metal" : "leather" })}
    </mesh>
  );
}

// ---------------------------------------------------------------- LEGS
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
  return null;
}
function ShinGear({ id }: { id: HeroOutfitId }) {
  const g = useMemo(() => {
    const knee = lat([[0.001, 0.075], [0.05, 0.066], [0.075, 0.03], [0.08, -0.01]], 14);
    knee.rotateX(-Math.PI / 2);
    return {
      knee,
      baggy: lat([[0.115, 0.02], [0.11, -0.12], [0.1, -0.22], [0.075, -0.27]], 16),
      vine: tube(Array.from({ length: 12 }, (_, i) => [Math.sin(i * 1.4) * 0.09, 0.0 - i * 0.012, Math.cos(i * 1.4) * 0.1] as [number, number, number]), 0.01, 30, 5),
    };
  }, []);
  switch (id) {
    case "heavy":
    case "royal":
      return <mesh geometry={g.knee} position={[0, 0.012, -0.05]} scale={[1, 1, 0.9]} castShadow>{lamb(C.steel, { kind: "metal", side: DS })}</mesh>;
    case "cliff":
      return <mesh geometry={g.knee} position={[0, 0.0, -0.05]} scale={[0.95, 1.1, 0.8]} castShadow>{lamb("#3e2a1a", { kind: "leather", side: DS })}</mesh>;
    case "skull":
      return <mesh geometry={g.knee} position={[0, 0.012, -0.05]} scale={[0.95, 1, 0.9]} castShadow>{lamb("#2a2632", { kind: "metal", side: DS })}</mesh>;
    case "desert":
      return <mesh geometry={g.baggy} castShadow>{lamb("#d8c39a", { kind: "cloth" })}</mesh>;
    case "jungle":
      return <mesh geometry={g.vine} position={[0, -0.08, 0]}>{lamb("#3e6a1e", { kind: "leaf" })}</mesh>;
  }
  return null;
}
/** Outfits whose boots replace the hero's own boot (the boot slot draws the whole boot). */
export function outfitHidesBoot(id: string) {
  return id === "iron" || id === "heavy" || id === "royal" || id === "skull" || id === "fire" || id === "sky" || id === "snow";
}
type BootLook = { shaft: [number, number][]; col: string; foot: string; sole: string; kind: "metal" | "leather" | "cloth"; len: number; h: number; w: number };
const BOOTS: Partial<Record<HeroOutfitId, BootLook>> = {
  iron: { shaft: [[0.168, 0.3], [0.16, 0.24], [0.15, 0.12], [0.145, 0.0], [0.15, -0.08]], col: C.iron, foot: C.iron, sole: "#2a2c30", kind: "metal", len: 0.44, h: 0.14, w: 0.19 },
  heavy: { shaft: [[0.15, 0.32], [0.138, 0.27], [0.118, 0.17], [0.104, 0.06], [0.1, -0.02], [0.11, -0.08]], col: C.steel, foot: C.steelDk, sole: "#3a3e44", kind: "metal", len: 0.38, h: 0.11, w: 0.15 },
  royal: { shaft: [[0.15, 0.32], [0.138, 0.27], [0.118, 0.17], [0.104, 0.06], [0.1, -0.02], [0.11, -0.08]], col: C.steel, foot: "#5a3a22", sole: "#2a1c12", kind: "metal", len: 0.36, h: 0.1, w: 0.14 },
  skull: { shaft: [[0.15, 0.32], [0.135, 0.27], [0.115, 0.17], [0.1, 0.06], [0.098, -0.02], [0.108, -0.08]], col: "#24202c", foot: "#1a1620", sole: "#0e0c10", kind: "metal", len: 0.37, h: 0.1, w: 0.14 },
  fire: { shaft: [[0.13, 0.26], [0.122, 0.2], [0.108, 0.1], [0.1, 0.0], [0.105, -0.08]], col: "#4a4c52", foot: "#3a3c42", sole: "#1e1e22", kind: "leather", len: 0.36, h: 0.1, w: 0.14 },
  sky: { shaft: [[0.14, 0.34], [0.132, 0.26], [0.118, 0.14], [0.108, 0.02], [0.11, -0.08]], col: "#ece4d4", foot: "#e2d8c4", sole: "#8a6a4a", kind: "leather", len: 0.35, h: 0.1, w: 0.14 },
  snow: { shaft: [[0.14, 0.3], [0.136, 0.22], [0.126, 0.12], [0.12, 0.02], [0.122, -0.08]], col: "#f2f2f0", foot: "#e8e8e4", sole: "#6a6a70", kind: "cloth", len: 0.36, h: 0.11, w: 0.16 },
};
/** Whole boots (boot frame: sole at y -0.144, toe toward -z, top ~0.32). */
function BootGear({ id }: { id: HeroOutfitId }) {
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
      sideRing: new THREE.TorusGeometry(0.04, 0.01, 5, 14),
      strap: new THREE.TorusGeometry(0.135, 0.012, 5, 24),
      toe: footGeo(0.2, 0.1, 0.16, -0.13, 0.03),
    }),
    [b],
  );
  if (id === "desert") {
    return (
      <StaticMerge>
        {[0.02, 0.1, 0.18].map((y) => (
          <mesh key={y} geometry={g.strap} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.leatherDk, { kind: "leather" })}</mesh>
        ))}
      </StaticMerge>
    );
  }
  if (!b || !g.shaft || !g.foot || !g.sole || !g.top) return null;
  const metal = b.kind === "metal";
  return (
    <StaticMerge>
      <mesh geometry={g.shaft} castShadow>{lamb(b.col, { kind: b.kind })}</mesh>
      <mesh geometry={g.top} position={[0, b.shaft[0]![1], 0]} rotation={[Math.PI / 2, 0, 0]}>
        {lamb(id === "royal" ? C.gold : id === "iron" ? C.ironLt : id === "sky" ? "#c8b898" : b.col, { kind: metal ? "metal" : b.kind })}
      </mesh>
      <mesh geometry={g.foot} castShadow>{lamb(b.foot, { kind: b.kind })}</mesh>
      <mesh geometry={g.sole}>{lamb(b.sole, { kind: "leather" })}</mesh>
      {id === "iron" || id === "heavy" ? <mesh geometry={g.toe} position={[0, 0.006, -0.17]} scale={[1.06, 1.04, 1]}>{lamb(id === "iron" ? C.ironLt : C.steel, { kind: "metal" })}</mesh> : null}
      {id === "iron" ? (
        <>
          <mesh geometry={g.rimLow} position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.ironLt, { kind: "metal" })}</mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.158, 0.18, Math.cos(a) * 0.158]} rotation={[Math.PI / 2, 0, -a]}>
                <cylinderGeometry args={[0.014, 0.016, 0.014, 6]} />
                {lamb(C.ironLt, { kind: "metal" })}
              </mesh>
            );
          })}
          {[-1, 1].map((sd) => (
            <mesh key={sd} geometry={g.sideRing} position={[sd * 0.155, 0.0, 0.02]} rotation={[0, Math.PI / 2, 0]}>{lamb(C.ironLt, { kind: "metal" })}</mesh>
          ))}
        </>
      ) : null}
      {id === "snow" ? <mesh geometry={g.furTop} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>{lamb(C.fur, { kind: "cloth" })}</mesh> : null}
      {id === "sky" || id === "fire" ? (
        <mesh geometry={g.strap} position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.82}>{lamb(id === "sky" ? "#8a6a4a" : "#2a2a2e", { kind: "leather" })}</mesh>
      ) : null}
    </StaticMerge>
  );
}

/** Mount point: one per joint group in the hero rig. Renders nothing without an outfit. */
export function OutfitGear({ slot, sd = 1 }: { slot: GearSlot; sd?: number }) {
  const id = useOutfit();
  if (!id) return null;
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
      return <ForeGear key={id} id={id} />;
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

/**
 * Run 432 SECRET_GUEST (Payton): the Secret Skull Mask, a bone-white stylized mask (not a suit) for the special-guest
 * easter egg. An upper-face plate with dark eye holes, a row of skull teeth along the brow ABOVE the eyes, and two
 * horns, one on each side, curving down and inward toward the chin, curling up a little at the tips. Original
 * procedural geometry, built in the new hero's model space (head centre HEAD_C, face looking down -z) and hung on the
 * heroHead anchor with the same transform chain the new hero uses. Shown while quests secretSkull / secretSkullOn = 1.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { HEAD_C, HEAD_PIVOT_Y, HEAD_K, UPPER_DROP } from "./people/heroProposal";

const BONE = "#ece3cf";
const BONE_DK = "#d3c5a6";
const HOLE = "#14101a";
/** nhRoot scale relative to bodyLift, and the rig's own lift (see HeroProposalRig). */
const RIG_K = 1.2 / 1.1;
const RIG_Y = -0.04 - 0.165 / 1.1;
/** The live torso anchor (parent of heroHead) sits at 0.58 in bodyLift space. */
const ANCHOR_TORSO_Y = 0.58;

/** QA only: ?maskdebug shows the mask on every hero without the secret. Off by default. */
export const MASK_DEBUG = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("maskdebug");

type V3 = [number, number, number];
const CX = HEAD_C.x, CY = HEAD_C.y, CZ = HEAD_C.z;
const RX = 0.08, RY = 0.099, RZ = 0.094;

/** Point on the head ellipsoid at azimuth a (0 = front, +x side positive), latitude e (deg, + up), pushed `lift` out. */
function surf(aDeg: number, eDeg: number, lift: number): THREE.Vector3 {
  const a = (aDeg * Math.PI) / 180, e = (eDeg * Math.PI) / 180;
  const d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  const p = new THREE.Vector3(CX + d.x * RX, CY + d.y * RY, CZ + d.z * RZ);
  const n = new THREE.Vector3(d.x / RX, d.y / RY, d.z / RZ).normalize();
  return p.addScaledVector(n, lift);
}

/** Upper-face plate: latitude from eBot to eTop, azimuth ±aMax, with a small dip at the nose bridge. */
function plateGeo() {
  const NA = 36, NE = 14;
  const aMax = 70, eTop = 48, eBot = -6;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NE; j++)
    for (let i = 0; i <= NA; i++) {
      const a = -aMax + (2 * aMax * i) / NA;
      const bot = eBot + 7 * Math.exp(-((a / 14) ** 2)); // nose-bridge dip down between the eyes... keep it subtle
      const e = bot + (eTop - bot) * (j / NE);
      const p = surf(a, e, 0.013);
      pos.push(p.x, p.y, p.z);
    }
  const W = NA + 1;
  for (let j = 0; j < NE; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function hornGeo(sd: number) {
  // Run 432b: from the temple, down along the side of the face in front of the cheek, curving inward toward the
  // chin, the tip curling up a little.
  const pts = [
    surf(sd * 62, 30, 0.018),
    surf(sd * 70, 8, 0.02),
    surf(sd * 66, -18, 0.022),
    surf(sd * 52, -42, 0.026),
    surf(sd * 34, -58, 0.03),
    surf(sd * 22, -62, 0.034),
    surf(sd * 17, -52, 0.038),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const N = 30, S = 8;
  const frames = curve.computeFrenetFrames(N, false);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPointAt(t);
    const r = 0.015 * (1 - t) ** 0.8 + 0.0025;
    for (let k = 0; k <= S; k++) {
      const a = (k / S) * Math.PI * 2;
      const n = frames.normals[i]!, b = frames.binormals[i]!;
      pos.push(p.x + (Math.cos(a) * n.x + Math.sin(a) * b.x) * r, p.y + (Math.cos(a) * n.y + Math.sin(a) * b.y) * r, p.z + (Math.cos(a) * n.z + Math.sin(a) * b.z) * r);
    }
  }
  for (let i = 0; i < N; i++)
    for (let k = 0; k < S; k++) {
      const a = i * (S + 1) + k, b = a + 1, c = a + S + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function SecretSkullMask() {
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(() => ({ plate: plateGeo(), hornL: hornGeo(-1), hornR: hornGeo(1) }), []);
  // Eye holes and teeth: laid on the plate surface.
  const eyes = useMemo(() => ([-1, 1] as const).map((sd) => ({ p: surf(sd * 24, 3, 0.02).toArray() as V3, n: surf(sd * 24, 3, 1).sub(surf(sd * 24, 3, 0)).normalize() })), []);
  const teeth = useMemo(() => [-40, -24, -8, 8, 24, 40].map((a) => ({ p: surf(a, 24, 0.034).toArray() as V3, a })), []);
  useFrame(() => {
    if (!g.current) return;
    const q = useGame.getState().quests ?? {};
    g.current.visible = MASK_DEBUG || ((q.secretSkull ?? 0) > 0 && (q.secretSkullOn ?? 0) === 1);
  });
  const anchorY = RIG_Y + RIG_K * UPPER_DROP - ANCHOR_TORSO_Y;
  return (
    <group ref={g} name="secretSkullMask" visible={false} position={[0, anchorY, 0]} scale={RIG_K}>
      {/* model space -> head pivot scale (same chain as HeadPart) */}
      <group position={[0, HEAD_PIVOT_Y, 0]} scale={HEAD_K}>
        <group position={[0, -HEAD_PIVOT_Y, 0]}>
          <mesh geometry={geo.plate} castShadow>
            <meshLambertMaterial color={BONE} side={THREE.DoubleSide} />
          </mesh>
          {eyes.map(({ p, n }, i) => {
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
            return (
              <mesh key={i} position={p} quaternion={q} scale={[1.25, 0.95, 0.35]}>
                <sphereGeometry args={[0.017, 12, 8]} />
                <meshLambertMaterial color={HOLE} />
              </mesh>
            );
          })}
          {teeth.map(({ p, a }, i) => (
            <mesh key={i} position={p} rotation={[0, (-a * Math.PI) / 180, 0]}>
              <boxGeometry args={[0.012, 0.026, 0.012]} />
              <meshLambertMaterial color="#f8f2e4" />
            </mesh>
          ))}
          <mesh geometry={geo.hornL} castShadow>
            <meshLambertMaterial color={BONE_DK} />
          </mesh>
          <mesh geometry={geo.hornR} castShadow>
            <meshLambertMaterial color={BONE_DK} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

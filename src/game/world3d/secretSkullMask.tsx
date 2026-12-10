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

/**
 * Run 432c: skull redesign (review: "reads like a white hood"). A skull-shaped face plate with a sculpted nose,
 * big carved-in dark sockets, a small nose hole, a chunky row of teeth across the brow, and thick darker horns
 * that stand proud of the plate.
 */
const PLATE_LIFT = 0.04;

/** Bottom edge of the skull plate (elevation deg) by azimuth: cheek line, dipping to a nose point in the middle. */
function botEdge(a: number) {
  const side = -40 - 3 * Math.min(1, Math.abs(a) / 55);
  const nose = -3 * Math.exp(-((a / 16) ** 2));
  return side + nose;
}
const TOP_EDGE = 56;

/** Skull plate with vertex-colour shading: darker toward the edges, carved sockets, sculpted nose bridge. */
function plateGeo() {
  const NA = 56, NE = 28;
  const aMax = 60;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color("#f1e8d2");
  const shade = new THREE.Color("#b9a985");
  const sock = new THREE.Color("#8d7d61");
  for (let j = 0; j <= NE; j++)
    for (let i = 0; i <= NA; i++) {
      const a = -aMax + (2 * aMax * i) / NA;
      const bot = botEdge(a);
      const e = bot + (TOP_EDGE - bot) * (j / NE);
      // nose bridge: a raised ridge down the middle below the brow, fading toward the nose tip
      const bridge = 0.0 * Math.exp(-((a / 7) ** 2)) * Math.max(0, Math.min(1, (26 - e) / 18)) * Math.max(0, Math.min(1, (e - bot) / 6 + 0.3));
      // carved sockets: push the plate in around each eye
      let dip = 0;
      for (const sd of [-1, 1]) {
        const da = (a - sd * 23) / 17, de = (e - 1) / 14;
        dip += Math.exp(-(da * da + de * de));
      }
      dip = Math.min(1, dip);
      const p = surf(a, e, PLATE_LIFT + bridge - 0.012 * dip);
      pos.push(p.x, p.y, p.z);
      const edge = Math.max(Math.abs(a) / aMax, (TOP_EDGE - e) / (TOP_EDGE - bot) > 0.85 ? 0.6 : 0);
      const c = base.clone().lerp(shade, 0.35 * edge * edge).lerp(sock, 0.75 * dip);
      col.push(c.r, c.g, c.b);
    }
  const W = NA + 1;
  for (let j = 0; j < NE; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Run 432i: smooth horn — one TubeGeometry along a CatmullRomCurve3, each ring scaled about the centreline to taper
 * from a thick root (~3 cm) to a thin tip (~0.8 cm); vertex colours brown root -> darker ivory tip.
 */
function hornGeo(sd: number) {
  const K = 1.31; // model->world scale of the mask chain (approx)
  const off = 0.02 / K; // ~2 cm off the skin
  const P = (a: number, e: number, extra = 0, dx = 0, dz = 0) => {
    const p = surf(sd * a, e, off + extra);
    p.x += sd * dx;
    p.z += dz;
    return p;
  };
  // temple above the eyes (just outside the plate) -> forward and down along the cheek -> chin corner ->
  // curl up and inward under the jaw.
  const pts = [
    P(58, 40, 0.004, 0.004, -0.006),
    P(62, 22, 0.006, 0.006, -0.014),
    P(62, 2, 0.006, 0.004, -0.022),
    P(56, -18, 0.006, 0, -0.03),
    P(46, -34, 0.006, 0, -0.034),
    P(36, -46, 0.006, 0, -0.036),
    P(28, -50, 0.006, 0, -0.036),
    P(23, -44, 0.008, 0, -0.034),
    P(22, -36, 0.008, 0, -0.032),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const N = 64, S = 14;
  const g = new THREE.TubeGeometry(curve, N, 1, S, false);
  const pos = g.getAttribute("position");
  const col: number[] = [];
  const root = new THREE.Color("#7a5c3a");
  const tip = new THREE.Color("#d8c9a3");
  const R_ROOT = 0.03 / K, R_TIP = 0.004 / K;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const c = curve.getPointAt(u);
    const r = R_TIP + (R_ROOT - R_TIP) * (1 - u) ** 1.05;
    const cc = root.clone().lerp(tip, Math.min(1, u * 1.25));
    for (let k = 0; k <= S; k++) {
      const idx = i * (S + 1) + k;
      const v = new THREE.Vector3().fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
      col.push(cc.r, cc.g, cc.b);
    }
  }
  pos.needsUpdate = true;
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Upside-down-heart nose hole: point up, two round lobes at the bottom. Flat shape, laid on the plate. */
function noseHoleGeo() {
  // Upside-down heart, point UP: outline polygon, no self-intersections.
  const k = 0.02;
  const right: [number, number][] = [
    [0.0, 0.62], // top point
    [0.2, 0.3],
    [0.46, 0.2],
    [0.64, -0.02],
    [0.6, -0.28],
    [0.4, -0.46],
    [0.18, -0.44],
    [0.0, -0.26], // bottom notch between the lobes
  ];
  const sh = new THREE.Shape();
  sh.moveTo(right[0]![0] * k, right[0]![1] * k);
  for (let i = 1; i < right.length; i++) sh.lineTo(right[i]![0] * k, right[i]![1] * k);
  for (let i = right.length - 2; i >= 0; i--) sh.lineTo(-right[i]![0] * k, right[i]![1] * k);
  sh.closePath();
  return new THREE.ShapeGeometry(sh, 4);
}

/** One chunky brow tooth: a rounded block, slightly tapered toward the bottom. */
function toothGeo() {
  const g = new THREE.BoxGeometry(0.016, 0.028, 0.018, 1, 1, 1);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0) {
      p.setX(i, p.getX(i) * 0.72);
      p.setZ(i, p.getZ(i) * 0.8);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function SecretSkullMask() {
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(() => ({ plate: plateGeo(), hornL: hornGeo(-1), hornR: hornGeo(1), tooth: toothGeo(), nose: noseHoleGeo() }), []);
  const frame = (a: number, e: number, lift: number) => {
    const p = surf(a, e, lift);
    const n = surf(a, e, 1).sub(surf(a, e, 0)).normalize();
    // stable frame: z = outward normal, y = head-up projected, x = sideways (no random twist)
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
    const side = new THREE.Vector3().crossVectors(up, n).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, n));
    return { p: p.toArray() as V3, q, a };
  };
  const sockets = useMemo(() => ([-1, 1] as const).map((sd) => frame(sd * 23, 1, PLATE_LIFT - 0.004)), []);
  const pupils = useMemo(() => ([-1, 1] as const).map((sd) => frame(sd * 23, 0, PLATE_LIFT + 0.002)), []);
  const nose = useMemo(() => frame(0, -24, PLATE_LIFT + 0.016), []);
  const teeth = useMemo(() => [-22, -13.2, -4.4, 4.4, 13.2, 22].map((a) => frame(a, 23, PLATE_LIFT + 0.02)), []);
  const gaps = useMemo(() => [-17.6, -8.8, 0, 8.8, 17.6].map((a) => frame(a, 23, PLATE_LIFT + 0.017)), []);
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
            <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
          </mesh>
          {/* big dark sunken eye sockets (hero's eyes hidden behind the dark) */}
          {sockets.map(({ p, q }, i) => (
            <mesh key={`s${i}`} position={p} quaternion={q} scale={[1.15, 1.0, 0.45]}>
              <sphereGeometry args={[0.027, 18, 12]} />
              <meshLambertMaterial color="#2a2330" />
            </mesh>
          ))}
          {pupils.map(({ p, q }, i) => (
            <mesh key={`p${i}`} position={p} quaternion={q} scale={[1.0, 0.95, 0.4]}>
              <sphereGeometry args={[0.02, 16, 10]} />
              <meshLambertMaterial color={HOLE} />
            </mesh>
          ))}
          {/* dark upside-down-heart nose hole, centred above the plate's lower edge */}
          <mesh geometry={geo.nose} position={nose.p} quaternion={nose.q}>
            <meshLambertMaterial color={HOLE} side={THREE.DoubleSide} />
          </mesh>
          {/* chunky teeth row across the brow, above the eye sockets, separated by dark gaps */}
          {teeth.map(({ p, q, a }, i) => (
            <group key={`t${i}`} position={p} quaternion={q}>
            <mesh geometry={geo.tooth}>
              <meshLambertMaterial color="#f1e3c4" />
            </mesh>
            </group>
          ))}
          {/* thin dark gaps between the brow teeth */}
          {gaps.map(({ p, q }, i) => (
            <mesh key={`g${i}`} position={p} quaternion={q}>
              <boxGeometry args={[0.0035, 0.03, 0.02]} />
              <meshLambertMaterial color="#4a3a2a" />
            </mesh>
          ))}
          <mesh geometry={geo.hornL} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
          <mesh geometry={geo.hornR} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
        </group>
      </group>
    </group>
  );
}

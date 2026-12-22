/**
 * Run 432 SECRET_GUEST (Payton): the Secret Skull Mask, a stylized bone mask (not a suit) for the special-guest
 * easter egg. Shown while quests secretSkull / secretSkullOn = 1 (?maskdebug shows it on any hero for QA).
 *
 * Run 520 NUM-46 (Kal, Dec 10: "it must not cover his face", "scarier horns starting at the bottom of the mask, running
 * close to the chin and curling upward", "full shading on everything"): the mask is now an OPEN-FACE skull crest worn
 * high on the head like a helm. The skull's brow, eye sockets and nose hole sit on his forehead, its upper teeth hang
 * just above his eyebrows (his face looks out from the skull's open jaw), cheek guards run down beside his temples
 * (outside his eyes), and a ridge runs back over the crown. A horn grows out of the bottom of each cheek guard, runs
 * down along his jaw close to the chin, then curls up and out, ribbed and pointed. Everything is ONE vertex-coloured,
 * lit (Lambert) mesh: carved socket shading, edge wear, darker horn roots, no flat white blocks, one draw call.
 * Built in the new hero's head space (head centre HEAD_C, face looking down -z) and mounted inside his own head
 * group (heroProposal HeadPart), so it fits his head exactly and turns with it. Original design.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { useHeroLookCtx } from "./heroLookCtx";
// heroProposal mounts this mask inside his own head group, so these imports are only read inside functions (no
// module-load access: the two files import each other).
import { HEAD_C, EYE_Y, BROW_Y } from "./people/heroProposal";

/** QA only: ?maskdebug shows the mask on every hero without the secret. Off by default. */
export const MASK_DEBUG = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("maskdebug");

const RX = 0.08, RY = 0.099, RZ = 0.094;
const D2R = Math.PI / 180;

/** Point on the head ellipsoid at azimuth a (deg, 0 = front, +x side positive), latitude e (deg, + up), pushed lift out. */
export function surf(aDeg: number, eDeg: number, lift: number): THREE.Vector3 {
  const a = aDeg * D2R, e = eDeg * D2R;
  const d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  const p = new THREE.Vector3(HEAD_C.x + d.x * RX, HEAD_C.y + d.y * RY, HEAD_C.z + d.z * RZ);
  const n = new THREE.Vector3(d.x / RX, d.y / RY, d.z / RZ).normalize();
  return p.addScaledVector(n, lift);
}
/** Latitude (deg) of a model-space height on the head ellipsoid. */
const latOf = (y: number) => Math.asin(Math.max(-1, Math.min(1, (y - HEAD_C.y) / RY))) / D2R;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Small stable hash noise for bone grain. */
const grain = (x: number, y: number) => 0.5 + 0.5 * Math.sin(x * 0.31 + y * 0.17) * Math.sin(x * 0.13 - y * 0.29 + 1.7);

/** Face zone the mask must leave open: brows (top), eyes, nose, mouth, chin; azimuth limit of the open face. */
export function faceOpen() {
  return { topLat: latOf(BROW_Y + 0.006), eyeLat: latOf(EYE_Y), maxAz: 40 };
}
/** Lowest latitude of the bone (teeth tips) in the middle of the face: just above the eyebrows; plate bottom above it. */
let DIMS: { tip: number; bot: number; sockE: number } | null = null;
function dims() {
  if (!DIMS) {
    const tip = faceOpen().topLat + 2.5, bot = tip + 6.5;
    DIMS = { tip, bot, sockE: bot + 13 };
  }
  return DIMS;
}
const TOP = 78;
const A_MAX = 84;
/** Plate lift off the skull: clears his hair (hair spikes stand ~6 cm out near the crown). */
const lift = (e: number, a = 0) => 0.047 + 0.021 * smooth(28, 62, e) + 0.012 * smooth(38, 72, Math.abs(a));
/** Bottom edge of the bone (deg) by azimuth: high over the face, dropping into cheek guards beside the temples. */
export function botEdge(a: number) {
  const s = smooth(44, 66, Math.abs(a));
  return dims().bot * (1 - s) + -10 * s;
}

const BONE = new THREE.Color("#ece2c8");
const BONE_SH = new THREE.Color("#b3a17c");
const BONE_DK = new THREE.Color("#7d6a4c");
const HOLE = new THREE.Color("#1d1622");
const SOCKET_A = 19, SOCKET_RA = 11, SOCKET_RE = 8.5;

type Geo = { pos: number[]; col: number[]; idx: number[] };
const newGeo = (): Geo => ({ pos: [], col: [], idx: [] });
function toBuffer(G: Geo) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(G.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(G.col, 3));
  g.setIndex(G.idx);
  g.computeVertexNormals();
  return g;
}
function addGrid(G: Geo, cols: number, rows: number, at: (i: number, j: number) => { p: THREE.Vector3; c: THREE.Color }, closeLoop = false) {
  const base = G.pos.length / 3;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const { p, c } = at(i, j);
      G.pos.push(p.x, p.y, p.z);
      G.col.push(c.r, c.g, c.b);
    }
  const W = cols + 1;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (closeLoop && i === cols) continue;
      const a = base + j * W + i, b = a + 1, c = a + W, d = c + 1;
      G.idx.push(a, b, c, b, d, c);
    }
}

/** Socket depth (0..1) at (a, e): two big rounded sockets on the forehead. */
function socket(a: number, e: number) {
  let s = 0;
  for (const sd of [-1, 1]) {
    const da = (a - sd * SOCKET_A) / SOCKET_RA, de = (e - dims().sockE) / (e < dims().sockE ? SOCKET_RE * 0.85 : SOCKET_RE);
    s = Math.max(s, 1 - smooth(0.55, 1.0, Math.sqrt(da * da + de * de)));
  }
  return s;
}
/** Upside-down-heart nose hole (point up) between the sockets, above the teeth. */
function noseHole(a: number, e: number) {
  const e0 = dims().bot + 3.2;
  const lobe = Math.min(Math.hypot((a - 3) / 3.4, (e - e0) / 3.0), Math.hypot((a + 3) / 3.4, (e - e0) / 3.0));
  const tri = e >= e0 && e <= e0 + 8 && Math.abs(a) <= 6.3 * (1 - (e - e0) / 8);
  return lobe < 1 || tri ? 1 : 0;
}

/** The skull crest: a shell over forehead, temples and crown with carved sockets, a brow ridge and a crown ridge. */
function plate(G: Geo) {
  const NA = 72, NE = 40;
  addGrid(G, NA, NE, (i, j) => {
    const a = -A_MAX + (2 * A_MAX * i) / NA;
    const bot = botEdge(a);
    // the top edge rounds off toward the back of the temples
    const top = TOP - 22 * smooth(40, A_MAX, Math.abs(a));
    const e = bot + (top - bot) * (j / NE);
    const sk = socket(a, e);
    const nh = noseHole(a, e);
    // brow ridge: a thick lip over each socket; crown ridge: a raised keel down the middle
    let brow = 0;
    for (const sd of [-1, 1]) {
      const da = (a - sd * SOCKET_A) / (SOCKET_RA * 1.15), de = (e - (dims().sockE + SOCKET_RE * 0.95)) / 3.2;
      brow = Math.max(brow, Math.exp(-(da * da + de * de)));
    }
    const keel = Math.exp(-((a / 5) ** 2)) * smooth(dims().sockE + 8, TOP - 8, e) * (1 - smooth(TOP - 8, TOP, e));
    const cheek = smooth(50, 70, Math.abs(a)) * Math.exp(-(((e - 2) / 10) ** 2)); // cheekbone bulge
    const rim = Math.min(1, Math.min(j, NE - j, Math.min(i, NA - i) * 0.6) / 2); // thinned rolled edges
    const l = lift(e, a) - 0.016 * sk - 0.006 * nh + 0.006 * brow + 0.007 * keel + 0.005 * cheek - 0.004 * (1 - rim);
    const p = surf(a, e, l);
    const edge = Math.max(Math.abs(a) / A_MAX, 1 - Math.min(1, (e - bot) / 4), 1 - Math.min(1, (top - e) / 5));
    const c = BONE.clone()
      .lerp(BONE_SH, Math.min(0.85, 0.6 * Math.pow(edge, 1.5) + 0.25 * (1 - brow) * smooth(0.2, 0.9, sk) + 0.3 * smooth(30, 70, Math.abs(a)) * (1 - smooth(10, 40, e))))
      .lerp(BONE_DK, 0.55 * smooth(0.15, 0.6, sk))
      .lerp(HOLE, 0.92 * smooth(0.55, 0.85, sk))
      .lerp(HOLE, 0.95 * nh);
    const gr = 0.94 + 0.08 * grain(a, e);
    c.multiplyScalar(gr);
    return { p, c };
  });
  // underside lip: fold the bottom edge back to the head so the shell has thickness (no paper edge from below)
  const NB = 72;
  addGrid(G, NB, 1, (i, j) => {
    const a = -A_MAX + (2 * A_MAX * i) / NB;
    const e = botEdge(a);
    return { p: surf(a, e - j * 1.5, j === 0 ? lift(e, a) - 0.004 : lift(e, a) - 0.013), c: (j === 0 ? BONE_SH : BONE_DK).clone() };
  });
}

/** Rounded, slightly pointed upper teeth hanging from the bottom edge over the face (above his eyebrows). */
function teeth(G: Geo) {
  const N = 8, SPAN = 40;
  for (let k = 0; k < N; k++) {
    const a = -SPAN / 2 + (SPAN * (k + 0.5)) / N;
    const big = 1 - 0.25 * Math.abs(a) / (SPAN / 2);
    const w = 2.2 * big; // half-width in degrees
    const top = dims().bot + 1.5, tip = dims().tip + (1 - big) * 3.5;
    const S = 10, R = 6;
    addGrid(G, S, R, (i, j) => {
      const th = (i / S) * Math.PI * 2;
      const v = j / R; // 0 top -> 1 tip
      const e = top + (tip - top) * v;
      const round = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, v - 0.55) / 0.45, 2)));
      const wa = w * (0.25 + 0.75 * round);
      const p = surf(a + Math.sin(th) * wa, e, lift(e) + 0.0035 + 0.0045 * Math.cos(th) * (0.3 + 0.7 * round));
      const c = new THREE.Color("#f4ead2").lerp(BONE_SH, 0.35 * (1 - Math.cos(th)) * 0.5 + 0.35 * (1 - v)).lerp(BONE_DK, j === 0 ? 0.6 : 0);
      return { p, c };
    }, true);
  }
  // dark gum line between and behind the teeth (reads as gaps, shaded, not flat blocks)
  addGrid(G, 40, 1, (i, j) => {
    const a = -SPAN / 2 + 0.6 + ((SPAN - 1.2) * i) / 40;
    const e = dims().bot + 1.0 - j * 2.6;
    return { p: surf(a, e, lift(e) - 0.003 + j * 0.0015), c: new THREE.Color("#3a2c2a") };
  });
}

/** Centre-line points of one horn (sd = side): root at the bottom of the cheek guard, down along the jaw close to the chin, curling up and out. */
export function hornPath(sd: number) {
  const P = (a: number, e: number, l: number) => surf(sd * a, e, l);
  return [
    P(68, -7, lift(-7, 68) - 0.008),
    P(65, -19, 0.04),
    P(58, -32, 0.032),
    P(49, -42, 0.026),
    P(41, -49, 0.024),
    P(35, -51, 0.03),
    P(33, -45, 0.04),
    P(34, -37, 0.05),
    P(37, -30, 0.057),
    P(41, -24, 0.062),
  ];
}
/** A ribbed, tapering horn: dark weathered root to pale sharp tip. */
function horn(G: Geo, sd: number) {
  const curve = new THREE.CatmullRomCurve3(hornPath(sd), false, "centripetal");
  const N = 72, S = 14;
  const frames = curve.computeFrenetFrames(N, false);
  const R_ROOT = 0.0165, R_TIP = 0.0012;
  const root = new THREE.Color("#4e3a28"), mid = new THREE.Color("#a08662"), tip = new THREE.Color("#efe4c8");
  addGrid(G, S, N, (i, j) => {
    const u = j / N;
    const c0 = curve.getPointAt(u);
    const th = (i / S) * Math.PI * 2;
    const rib = 1 + 0.14 * Math.pow(Math.max(0, Math.sin(u * Math.PI * 16)), 3) * (1 - u * 0.8);
    const r = (R_TIP + (R_ROOT - R_TIP) * Math.pow(1 - u, 1.15)) * rib;
    const n = frames.normals[j]!, b = frames.binormals[j]!;
    const p = c0.clone().addScaledVector(n, Math.cos(th) * r).addScaledVector(b, Math.sin(th) * r);
    const c = u < 0.45 ? root.clone().lerp(mid, u / 0.45) : mid.clone().lerp(tip, (u - 0.45) / 0.55);
    c.multiplyScalar((0.82 + 0.18 * (0.5 + 0.5 * Math.cos(th))) * (rib > 1.02 ? 1.06 : 0.96));
    return { p, c };
  });
  // cap the root inside the cheek guard
  const base = G.pos.length / 3;
  const r0 = curve.getPointAt(0);
  G.pos.push(r0.x, r0.y, r0.z);
  G.col.push(root.r, root.g, root.b);
  for (let i = 0; i < S; i++) G.idx.push(base, base - (N + 1) * (S + 1) + i + 1, base - (N + 1) * (S + 1) + i);
}

/** Inner tip ring of the nose hole and sockets is part of the plate; this is the whole mask as one geometry. */
export function skullMaskGeo() {
  const G = newGeo();
  plate(G);
  teeth(G);
  horn(G, -1);
  horn(G, 1);
  return toBuffer(G);
}

let GEO: THREE.BufferGeometry | null = null;
let MAT: THREE.Material | null = null;
/** Mounted by heroProposal's HeadPart in his own head space (face −z), so it fits his head exactly and turns with it. */
export function SecretSkullMask() {
  const g = useRef<THREE.Mesh>(null);
  // NUM-93: never on the plain look (customizer preview, title screen, Player 2).
  const ctx = useHeroLookCtx();
  const plainLook = Boolean(ctx?.plainLook);
  const questsRef = useRef(ctx?.questsOverride);
  questsRef.current = ctx?.questsOverride;
  const geo = useMemo(() => (GEO ??= skullMaskGeo()), []);
  const mat = useMemo(() => (MAT ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), []);
  useFrame(() => {
    if (!g.current) return;
    const q = (questsRef.current !== undefined ? questsRef.current : useGame.getState().quests) ?? {};
    g.current.visible = !plainLook && (MASK_DEBUG || ((q.secretSkull ?? 0) > 0 && (q.secretSkullOn ?? 0) === 1));
  });
  return <mesh ref={g} name="secretSkullMask" visible={false} geometry={geo} material={mat} castShadow renderOrder={2} />;
}

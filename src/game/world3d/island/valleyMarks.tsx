/**
 * NUM-8 VALLEY_MARKS (Run 535): art + the tiny bit of play for the four valley landmarks (valleyMarkRules.ts places
 * them). iPad-safe: per mark one merged, vertex-coloured, flat-shaded mesh (stones, moss, wood, canvas, the dirt
 * trail), plus the camp's flame/lantern glow and the Mossring purse: 6 draw calls at most, all hidden past
 * VALLEY_DRAW_R, no shadows, no textures, no lights, no new sounds (0 ElevenLabs credits). Original painterly shapes.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../../audio";
import { useGame } from "../../store";
import { revealItem } from "../../items";
import { payOnce } from "../discovery";
import { live } from "../live";
import { sparkAt } from "../fx";
import { fieldHeight } from "../field";
import { addBareDisc } from "../lush/grid";
import { NIGHT_DESAT, NIGHT_DESAT_GLSL } from "../lush/palette";
import { bakeParts } from "./windWorkshop";
import { ARCH_HALF, RING_STASH, RING_STONES, VALLEY_DRAW_R, VALLEY_MARKS, markById, ringStoneLocal, stashSpot, toWorld, type ValleyMark } from "./valleyMarkRules";

type Part = Parameters<typeof bakeParts>[0][number];

// Keep grass blades out of the camp, the cairn's foot, the altar and the arch legs.
{
  const camp = markById("camp");
  addBareDisc(camp.x, camp.z, 3.6);
  const cairn = markById("cairn");
  addBareDisc(cairn.x, cairn.z, 2.0);
  const ring = markById("ring");
  addBareDisc(ring.x, ring.z, 1.6);
  const arch = markById("arch");
  for (const s of [-1, 1]) {
    const p = toWorld(arch, s * ARCH_HALF, 0);
    addBareDisc(p.x, p.z, 1.3);
  }
}

const STONE = "#9d978a";
const STONE_DK = "#7a7468";
const STONE_LT = "#b9b2a2";
const MOSS = "#6f8f3e";
const MOSS_DK = "#55722f";
const DIRT = "#8a6a46";
const WOOD = "#7b5636";
const WOOD_DK = "#5a3e27";
const CANVAS = "#d8c69a";
const CANVAS_DK = "#b9a477";
const ROLL = "#9c4b3a";
const IRON = "#3f3d3b";

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** A weathered rock: an icosahedron with every corner nudged (shared corners move together). */
function rock(seed: number, detail = 0) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.82 + 0.3 * hash(Math.round(x * 97) * 3.1 + Math.round(y * 89) * 7.7 + Math.round(z * 83) * 1.3 + seed * 13.7);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
}

/** Ground offset of a local point under mark m (the group sits at the mark centre's ground). */
function gy(m: ValleyMark, lx: number, lz: number, y0: number) {
  const w = toWorld(m, lx, lz);
  return fieldHeight(w.x, w.z) - y0;
}

function dirtTrail(m: ValleyMark, y0: number, from: number, to: number, P: Part[]) {
  for (let lz = from, i = 0; lz <= to; lz += 1.6, i++) {
    const lx = Math.sin(i * 1.7) * 0.25;
    P.push({ geo: new THREE.CircleGeometry(1.05 + hash(i + 4) * 0.25, 9), color: i % 2 ? DIRT : "#7f6141", at: [lx, gy(m, lx, lz, y0) + 0.05, lz], rot: [-Math.PI / 2, 0, hash(i) * 3], sc: [1, 1.35, 1] });
  }
}

function archGeo(m: ValleyMark, y0: number) {
  const P: Part[] = [];
  dirtTrail(m, y0, -9, 9, P);
  const legH = 2.9;
  for (const s of [-1, 1]) {
    const base = gy(m, s * ARCH_HALF, 0, y0) - 0.3;
    // three stacked, slightly offset blocks per leg
    for (let k = 0; k < 3; k++) {
      const h = legH / 3;
      P.push({ geo: new THREE.BoxGeometry(1.25 - k * 0.06, h * 0.98, 1.05 - k * 0.05), color: k === 1 ? STONE_DK : STONE, at: [s * ARCH_HALF + (hash(k + s) - 0.5) * 0.12, base + h * (k + 0.5), (hash(k * 3 + s) - 0.5) * 0.1], rot: [0, (hash(k * 7 + s) - 0.5) * 0.12, 0] });
    }
    P.push({ geo: rock(s + 9), color: STONE_DK, at: [s * (ARCH_HALF + 0.75), base + 0.3, 0.5], sc: [0.55, 0.4, 0.5] });
    // moss creeping up the outer face
    P.push({ geo: new THREE.BoxGeometry(0.08, 1.4, 0.8), color: MOSS_DK, at: [s * (ARCH_HALF + 0.63), base + 1.0, 0], rot: [0, 0, s * 0.03] });
  }
  // the curve: 7 wedge stones on a half circle over the legs (the middle one is the keystone)
  const top = Math.max(gy(m, -ARCH_HALF, 0, y0), gy(m, ARCH_HALF, 0, y0)) - 0.3 + legH;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI - (i / 6) * Math.PI;
    const r = ARCH_HALF;
    const x = Math.cos(a) * r;
    const y = top + Math.sin(a) * r * 0.85;
    const key = i === 3;
    P.push({ geo: new THREE.BoxGeometry(0.95, key ? 1.0 : 0.78, key ? 1.12 : 1.0), color: key ? STONE_LT : i % 2 ? STONE : STONE_DK, at: [x, y, 0], rot: [0, 0, a - Math.PI / 2] });
    // moss on the top of each stone
    P.push({ geo: new THREE.BoxGeometry(0.86, 0.1, 0.92), color: i % 2 ? MOSS : MOSS_DK, at: [Math.cos(a) * (r + 0.42), top + Math.sin(a) * (r + 0.42) * 0.85, 0], rot: [0, 0, a - Math.PI / 2] });
  }
  // a fallen block at the foot, half in the grass
  P.push({ geo: new THREE.BoxGeometry(0.9, 0.6, 0.8), color: STONE, at: [ARCH_HALF + 1.6, gy(m, ARCH_HALF + 1.6, 1.8, y0) + 0.1, 1.8], rot: [0.25, 0.6, 0.18] });
  P.push({ geo: new THREE.BoxGeometry(0.8, 0.08, 0.7), color: MOSS, at: [ARCH_HALF + 1.62, gy(m, ARCH_HALF + 1.6, 1.8, y0) + 0.42, 1.8], rot: [0.25, 0.6, 0.18] });
  return bakeParts(P);
}

function ringGeo(m: ValleyMark, y0: number) {
  const P: Part[] = [];
  for (let i = 0; i < RING_STONES; i++) {
    const p = ringStoneLocal(i);
    const h = 1.5 + hash(i * 5 + 1) * 0.8;
    const base = gy(m, p.lx, p.lz, y0) - 0.35;
    const yaw = Math.atan2(p.lx, p.lz) + (hash(i) - 0.5) * 0.3;
    const lean = (hash(i * 3) - 0.5) * 0.14;
    P.push({ geo: rock(i + 20), color: i % 3 === 0 ? STONE_DK : STONE, at: [p.lx, base + h / 2, p.lz], rot: [lean, yaw, lean * 0.5], sc: [0.55, h / 2, 0.38] });
    // a moss cap and a mossy skirt
    P.push({ geo: rock(i + 40), color: MOSS, at: [p.lx, base + h - 0.1, p.lz], rot: [lean, yaw, 0], sc: [0.42, 0.16, 0.3] });
    P.push({ geo: new THREE.CircleGeometry(0.85, 8), color: MOSS_DK, at: [p.lx, gy(m, p.lx, p.lz, y0) + 0.04, p.lz], rot: [-Math.PI / 2, 0, i] });
  }
  // the low flat altar stone in the middle
  const ab = gy(m, 0, 0, y0);
  P.push({ geo: rock(77), color: STONE_LT, at: [0, ab + 0.22, 0], sc: [0.95, 0.32, 0.7] });
  P.push({ geo: new THREE.CircleGeometry(0.6, 8), color: MOSS, at: [0.15, ab + 0.5, 0.05], rot: [-Math.PI / 2, 0, 0.4] });
  // a few fallen pebbles
  for (let k = 0; k < 5; k++) {
    const a = k * 1.9 + 0.4;
    const r = 2.2 + hash(k + 60) * 1.6;
    const lx = Math.sin(a) * r, lz = Math.cos(a) * r;
    P.push({ geo: rock(k + 90), color: STONE_DK, at: [lx, gy(m, lx, lz, y0) + 0.05, lz], sc: [0.22, 0.14, 0.2] });
  }
  return bakeParts(P);
}

function cairnGeo(m: ValleyMark, y0: number) {
  const P: Part[] = [];
  const b = gy(m, 0, 0, y0) - 0.1;
  let y = b;
  const sizes = [0.85, 0.7, 0.58, 0.46, 0.36, 0.26];
  sizes.forEach((s, i) => {
    const h = s * 0.55;
    P.push({ geo: rock(i + 120), color: i % 2 ? STONE : STONE_LT, at: [(hash(i) - 0.5) * 0.12, y + h / 2, (hash(i + 7) - 0.5) * 0.12], rot: [0, hash(i + 3) * 3, 0], sc: [s, h / 2 + 0.04, s * 0.9] });
    y += h * 0.92;
  });
  P.push({ geo: new THREE.CircleGeometry(0.95, 9), color: MOSS_DK, at: [0, gy(m, 0, 0, y0) + 0.04, 0], rot: [-Math.PI / 2, 0, 0] });
  // a flat sitting stone facing the view (local -z), and some loose stones
  P.push({ geo: rock(140), color: STONE, at: [0.2, gy(m, 0.2, 1.7, y0) + 0.18, 1.7], sc: [0.75, 0.24, 0.5] });
  for (let k = 0; k < 4; k++) {
    const lx = -1.1 + k * 0.7, lz = -0.9 - hash(k) * 0.8;
    P.push({ geo: rock(k + 150), color: STONE_DK, at: [lx, gy(m, lx, lz, y0) + 0.06, lz], sc: [0.2, 0.13, 0.18] });
  }
  return bakeParts(P);
}

function campGeo(m: ValleyMark, y0: number) {
  const P: Part[] = [];
  const g0 = gy(m, 0, 0, y0);
  // fire ring stones and the charred logs
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    P.push({ geo: rock(k + 200), color: k % 2 ? STONE_DK : STONE, at: [Math.sin(a) * 0.82, g0 + 0.1, Math.cos(a) * 0.82], rot: [0, a, 0], sc: [0.24, 0.18, 0.2] });
  }
  P.push({ geo: new THREE.CircleGeometry(0.75, 10), color: "#3b2f27", at: [0, g0 + 0.03, 0], rot: [-Math.PI / 2, 0, 0] });
  for (let k = 0; k < 3; k++) P.push({ geo: new THREE.CylinderGeometry(0.07, 0.08, 0.95, 6), color: k ? WOOD_DK : "#2e2620", at: [0, g0 + 0.16, 0], rot: [Math.PI / 2 - 0.25, (k / 3) * Math.PI * 2, 0] });
  // log bench on two stumps (local +x side), a lantern on its end
  const bx = 2.2, bz = 0.4;
  const bg = gy(m, bx, bz, y0);
  for (const s of [-0.7, 0.7]) P.push({ geo: new THREE.CylinderGeometry(0.2, 0.23, 0.36, 7), color: WOOD_DK, at: [bx, gy(m, bx, bz + s, y0) + 0.16, bz + s] });
  P.push({ geo: new THREE.CylinderGeometry(0.22, 0.22, 2.1, 8), color: WOOD, at: [bx, bg + 0.52, bz], rot: [Math.PI / 2, 0, 0] });
  P.push({ geo: new THREE.CircleGeometry(0.2, 8), color: "#c9a272", at: [bx, bg + 0.52, bz + 1.06], rot: [0, 0, 0] });
  P.push({ geo: new THREE.BoxGeometry(0.22, 0.05, 0.22), color: IRON, at: [bx, bg + 0.76, bz - 0.8] });
  P.push({ geo: new THREE.BoxGeometry(0.2, 0.05, 0.2), color: IRON, at: [bx, bg + 1.06, bz - 0.8] });
  for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) P.push({ geo: new THREE.BoxGeometry(0.025, 0.3, 0.025), color: IRON, at: [bx + dx!, bg + 0.91, bz - 0.8 + dz!] });
  P.push({ geo: new THREE.TorusGeometry(0.07, 0.012, 4, 8, Math.PI), color: IRON, at: [bx, bg + 1.09, bz - 0.8] });
  // canvas lean-to (two sloped sheets on a ridge pole), opening toward the fire
  const tx = -2.6, tz = -1.8;
  const tg = gy(m, tx, tz, y0);
  for (const s of [-1, 1]) P.push({ geo: new THREE.BoxGeometry(1.45, 0.04, 2.4), color: s < 0 ? CANVAS : CANVAS_DK, at: [tx + s * 0.55, tg + 0.62, tz], rot: [0, 0, s * -0.92] });
  P.push({ geo: new THREE.CylinderGeometry(0.045, 0.045, 2.7, 5), color: WOOD_DK, at: [tx, tg + 1.18, tz], rot: [Math.PI / 2, 0, 0] });
  P.push({ geo: new THREE.CylinderGeometry(0.17, 0.17, 1.5, 8), color: ROLL, at: [tx, tg + 0.14, tz + 0.1], rot: [Math.PI / 2, 0, 0], sc: [1, 1, 0.6] });
  // a small pack and a stack of firewood
  P.push({ geo: new THREE.BoxGeometry(0.45, 0.5, 0.3), color: "#6d5a3a", at: [-1.2, gy(m, -1.2, 1.9, y0) + 0.25, 1.9], rot: [0, 0.5, 0.05] });
  for (let k = 0; k < 5; k++) P.push({ geo: new THREE.CylinderGeometry(0.09, 0.09, 0.9, 6), color: k % 2 ? WOOD : WOOD_DK, at: [1.3 + (k % 3) * 0.19, gy(m, 1.3, -2.0, y0) + 0.09 + Math.floor(k / 3) * 0.16, -2.0], rot: [Math.PI / 2, 0, 0] });
  return bakeParts(P);
}

function glowGeo(m: ValleyMark, y0: number) {
  const P: Part[] = [];
  const g0 = gy(m, 0, 0, y0);
  P.push({ geo: new THREE.ConeGeometry(0.34, 0.95, 6), color: "#ff8a2a", at: [0, g0 + 0.6, 0] });
  P.push({ geo: new THREE.ConeGeometry(0.2, 0.7, 6), color: "#ffd04a", at: [0.05, g0 + 0.52, 0.04] });
  const bg = gy(m, 2.2, 0.4, y0);
  P.push({ geo: new THREE.BoxGeometry(0.15, 0.24, 0.15), color: "#ffd77a", at: [2.2, bg + 0.91, -0.4] });
  return bakeParts(P);
}

function makeMat(key: string, basic = false) {
  const m = basic ? new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, toneMapped: false }) : new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, flatShading: true });
  m.customProgramCacheKey = () => "valley-535-" + key;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNightDesat = NIGHT_DESAT;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNightDesat;").replace("#include <color_fragment>", "#include <color_fragment>\n" + NIGHT_DESAT_GLSL);
  };
  return m;
}

// NUM-129: the hidden stash gem is a four-point amber sparkle star (a glimmer), not a green stretched gem.
function rupeeGeo() {
  return (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 - (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 0.23 : 0.076;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 1 });
  g.center();
  return g;
})();
}

const told = new Set<string>();
const LINES: Record<string, string> = {
  arch: "The Weathered Arch. Older than the trail that runs through it.",
  ring: "The Mossring. Seven stones, all leaning in like they are telling a secret.",
  cairn: "A trail cairn. Every traveller adds a stone. You can see the sea from here!",
  camp: "A wayfarer's camp. The fire is still warm. Someone sits here to watch the sea.",
};

export function ValleyMarks() {
  const y0s = useMemo(() => VALLEY_MARKS.map((m) => fieldHeight(m.x, m.z)), []);
  const geos = useMemo(() => {
    const by = (id: string) => VALLEY_MARKS.findIndex((m) => m.id === id);
    const a = by("arch"), r = by("ring"), c = by("cairn"), k = by("camp");
    return {
      arch: archGeo(VALLEY_MARKS[a]!, y0s[a]!),
      ring: ringGeo(VALLEY_MARKS[r]!, y0s[r]!),
      cairn: cairnGeo(VALLEY_MARKS[c]!, y0s[c]!),
      camp: campGeo(VALLEY_MARKS[k]!, y0s[k]!),
      glow: glowGeo(VALLEY_MARKS[k]!, y0s[k]!),
      rupee: rupeeGeo(),
    };
  }, [y0s]);
  const mats = useMemo(() => ({ solid: makeMat("solid"), glow: makeMat("glow", true), rupee: new THREE.MeshLambertMaterial({ color: "#f2a33c", emissive: "#7a4a10", flatShading: true }) }), []);
  // Run 540 IPAD_PERF: free the baked landmark geometries and materials when the island art unmounts.
  useEffect(
    () => () => {
      for (const g of Object.values(geos)) g.dispose();
      for (const m of Object.values(mats)) m.dispose();
    },
    [geos, mats],
  );
  const groups = useRef<(THREE.Group | null)[]>([]);
  const glow = useRef<THREE.Mesh>(null);
  const rupee = useRef<THREE.Mesh>(null);
  const stash = useMemo(() => stashSpot(), []);
  const got = useRef<boolean>((useGame.getState().openedChests ?? []).includes("pay:" + RING_STASH.key));

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const show = live.realm === "surface" && !live.house && !live.dungeon;
    for (let i = 0; i < VALLEY_MARKS.length; i++) {
      const m = VALLEY_MARKS[i]!;
      const g = groups.current[i];
      const d = Math.hypot(live.x - m.x, live.z - m.z);
      if (g) g.visible = show && d < VALLEY_DRAW_R;
      if (show && d < m.r + 5 && !told.has(m.id) && !live.hint) {
        told.add(m.id);
        live.hint = LINES[m.id]!;
      }
    }
    if (glow.current) {
      const f = 1 + Math.sin(t * 11) * 0.06 + Math.sin(t * 17.3) * 0.05;
      glow.current.scale.set(1, f, 1);
    }
    if (rupee.current) {
      rupee.current.visible = !got.current;
      rupee.current.rotation.y = t * 1.4;
    }
    if (got.current || !show) return;
    if (Math.hypot(live.x - stash.x, live.z - stash.z) > RING_STASH.reach) return;
    got.current = true;
    const n = payOnce(RING_STASH.key, RING_STASH.coins);
    if (n > 0) revealItem("coin");
    sfx.ok();
    sparkAt(stash.x, fieldHeight(stash.x, stash.z) + 0.4, stash.z);
    live.hint = "Tucked behind the altar stone: a little purse of " + RING_STASH.coins + " glimmers!";
  });

  return (
    <>
      {VALLEY_MARKS.map((m, i) => (
        <group key={m.id} ref={(g) => void (groups.current[i] = g)} position={[m.x, y0s[i]!, m.z]} rotation={[0, m.yaw, 0]} visible={false}>
          <mesh geometry={geos[m.id]} material={mats.solid} />
          {m.id === "camp" ? <mesh ref={glow} geometry={geos.glow} material={mats.glow} /> : null}
          {m.id === "ring" ? <mesh ref={rupee} geometry={geos.rupee} material={mats.rupee} position={[RING_STASH.lx, fieldHeight(stash.x, stash.z) - y0s[i]! + 0.22, RING_STASH.lz]} /> : null}
        </group>
      ))}
    </>
  );
}

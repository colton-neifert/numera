import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BIG_LAKES, lakeWob, type BigLake } from "./bigLakeData";
import { bigLakeY, fieldHeight } from "./field";
import { live } from "./live";

/**
 * Run 426 BIG_LAKES (Payton): the art for the three big meadow lakes. Per lake: one turquoise water disc (deep
 * middle to bright shallows, vertex colours), one InstancedMesh of chunky rounded grey-blue cobbles in three rows
 * stepping down to the water, and one InstancedMesh of bright grass lips draping over the top row. Each lake only
 * draws while the hero is within SEE m (3 draw calls), so the iPad pays for at most one or two lakes at a time.
 */
const SEE = 280;
function hash(a: number, b: number) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
function shore(L: BigLake, a: number, q: number) {
  const r = L.r * lakeWob(L, a) * q;
  return { x: L.x + Math.cos(a) * r, z: L.z + Math.sin(a) * r };
}

function waterGeo(L: BigLake) {
  const N = 72;
  const deep = new THREE.Color("#1593a6");
  const mid = new THREE.Color("#2cc3c4");
  const shallow = new THREE.Color("#7fe6d6");
  const pos: number[] = [0, 0, 0];
  const col: number[] = [deep.r, deep.g, deep.b];
  const rings: [number, THREE.Color][] = [[0.55, deep], [0.86, mid], [1.03, shallow]];
  for (const [q, c] of rings)
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = L.r * lakeWob(L, a) * q;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      col.push(c.r, c.g, c.b);
    }
  const idx: number[] = [];
  for (let i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
  for (let k = 0; k < rings.length - 1; k++) {
    const a0 = 1 + k * N;
    const b0 = 1 + (k + 1) * N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      idx.push(a0 + i, a0 + j, b0 + i, a0 + j, b0 + j, b0 + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A lumpy rounded cobble (shared by every lake). */
function cobbleGeo() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.12 * Math.sin(v.x * 3.1 + v.y * 2.3) + 0.08 * Math.cos(v.z * 3.7 - v.x * 1.3);
    v.multiplyScalar(k);
    if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.4; // flatter underside so it sits on the bank
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // merge seams so normals stay smooth (round, not faceted)
  const m = (g.index ? g : g).clone();
  m.deleteAttribute("normal");
  m.deleteAttribute("uv");
  const merged = mergeVerts(m);
  merged.computeVertexNormals();
  return merged;
}
function mergeVerts(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const map = new Map<string, number>();
  const pos: number[] = [];
  const idx: number[] = [];
  const src = g.index ? Array.from(g.index.array) : [...Array(p.count).keys()];
  for (const i of src) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let n = map.get(key);
    if (n === undefined) {
      n = pos.length / 3;
      map.set(key, n);
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    idx.push(n);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}

/**
 * Run 428 LAKE_TUFTS: the grass lips were one wide ribbon that read as flat bright-green slabs on the cobbles.
 * Now each "lip" is a small tuft of short, curved grass blades (each blade narrows to a point), in the meadow grass
 * colour, rooted just behind the top cobbles and leaning over them toward the water (local -Z = lakeward).
 */
function drapeGeo() {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const root = new THREE.Color(0.26, 0.44, 0.15);
  const tip = new THREE.Color(0.46, 0.66, 0.22);
  const N = 11, SEG = 5;
  for (let k = 0; k < N; k++) {
    const h = hash(k + 3, 11);
    const bx = (hash(k, 5) - 0.5) * 1.1;
    const bz = 0.25 + (hash(k, 7) - 0.5) * 0.35;
    const yaw = -0.6 + hash(k, 9) * 1.2; // mostly lakeward (-Z), fanning out a little
    const lean = 0.55 + h * 0.45; // how far it bends over
    const len = 0.55 + hash(k, 13) * 0.4;
    const w = 0.075 + hash(k, 17) * 0.045;
    const fx = Math.sin(yaw) * 0.3, fz = -Math.cos(yaw); // forward (lakeward is -Z at yaw 0)
    const sx = Math.cos(yaw), sz = Math.sin(yaw);
    const base = pos.length / 3;
    for (let j = 0; j <= SEG; j++) {
      const t = j / SEG;
      // rise a little from the root, then bend over and down
      const up = 0.26 * Math.sin(t * Math.PI * 0.8) * (1 - lean * 0.3) + 0.08 * t - 0.46 * t * t * t;
      const fwd = t * len * (0.6 + lean);
      const ww = w * (1 - t * 0.92);
      const c = root.clone().lerp(tip, t);
      for (const side of [-1, 1]) {
        pos.push(bx + fx * fwd + sx * ww * side, up, bz + fz * fwd + sz * ww * side);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < SEG; j++) {
      const q = base + j * 2;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const STONE_TINTS = ["#93a6bb", "#8499b0", "#a4b4c4", "#7a8ea6", "#b0bccb", "#8b9db0"].map((c) => new THREE.Color(c));
const ROWS = [
  { q: 0.985, dy: -0.14, s: 0.78 },
  { q: 1.04, dy: 0.12, s: 0.95 },
  { q: 1.1, dy: 0.38, s: 1.1 },
];

function lakeLayout(L: BigLake, S: number) {
  const stones: THREE.Matrix4[] = [];
  const tints: THREE.Color[] = [];
  const drapes: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const e = new THREE.Euler();
  ROWS.forEach((row, ri) => {
    const circ = Math.PI * 2 * L.r * row.q * 1.04;
    const n = Math.floor(circ / (1.45 * row.s));
    for (let i = 0; i < n; i++) {
      const h = hash(i + ri * 997, L.x);
      const a = ((i + h * 0.7 + ri * 0.33) / n) * Math.PI * 2;
      const p = shore(L, a, row.q + (hash(i, ri + L.z) - 0.5) * 0.02);
      const g = fieldHeight(p.x, p.z);
      // Run 428: stone sizes vary more (about 0.6x to 1.55x), and about a third sit a bit sunk into the ground.
      const hk = hash(i * 3 + ri, L.r);
      const s = row.s * (0.62 + hk * hk * 0.95 + hash(i, ri + 53) * 0.12);
      const sink = hash(i + ri * 7, L.x + 3) < 0.34 ? 0.12 + hash(i, ri + 61) * 0.16 : 0;
      let y = Math.max(S + row.dy, Math.min(g - 0.05, S + row.dy + 0.25)) - sink;
      e.set((hash(i, 5 + ri) - 0.5) * 0.4, hash(i, 9 + ri) * Math.PI * 2, (hash(i, 13 + ri) - 0.5) * 0.4);
      qt.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, y, p.z), qt, new THREE.Vector3(s * (0.9 + hash(i, 17) * 0.35), s * (0.5 + hash(i, 19) * 0.18), s * (0.85 + hash(i, 23) * 0.3)));
      stones.push(m.clone());
      tints.push(STONE_TINTS[Math.floor(hash(i + ri * 31, L.z) * STONE_TINTS.length)]!);
    }
  });
  // grass lips over the top row (about two in three spots, so some cobbles still show)
  const circ = Math.PI * 2 * L.r * 1.13;
  const n = Math.floor(circ / 0.72);
  for (let i = 0; i < n; i++) {
    if (hash(i, L.r + 77) > 0.7) continue;
    const a = ((i + hash(i, 41) * 0.8) / n) * Math.PI * 2;
    const p = shore(L, a, 1.1 + (hash(i, 45) - 0.5) * 0.04);
    const inward = Math.atan2(L.x - p.x, L.z - p.z); // yaw that turns local +Z toward the centre
    e.set(0, inward + Math.PI, 0); // local -Z faces the lake
    qt.setFromEuler(e);
    const s = 1.35 + hash(i, 43) * 0.55;
    // rooted on the meadow right behind the top cobbles
    const y = fieldHeight(p.x, p.z) + 0.01;
    m.compose(new THREE.Vector3(p.x, y, p.z), qt, new THREE.Vector3(s, s * (0.9 + hash(i, 47) * 0.35), s));
    drapes.push(m.clone());
  }
  return { stones, tints, drapes };
}

function BigLakeOne({ L, cobble, drape, stoneMat, drapeMat }: { L: BigLake; cobble: THREE.BufferGeometry; drape: THREE.BufferGeometry; stoneMat: THREE.Material; drapeMat: THREE.Material }) {
  const grp = useRef<THREE.Group>(null);
  const water = useRef<THREE.Mesh>(null);
  const S = bigLakeY(L);
  const geo = useMemo(() => waterGeo(L), [L]);
  const lay = useMemo(() => lakeLayout(L, S), [L, S]);
  const stones = useMemo(() => {
    const im = new THREE.InstancedMesh(cobble, stoneMat, lay.stones.length);
    lay.stones.forEach((mm, i) => {
      im.setMatrixAt(i, mm);
      im.setColorAt(i, lay.tints[i]!);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.receiveShadow = true;
    return im;
  }, [lay, cobble, stoneMat]);
  const drapes = useMemo(() => {
    const im = new THREE.InstancedMesh(drape, drapeMat, lay.drapes.length);
    lay.drapes.forEach((mm, i) => im.setMatrixAt(i, mm));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    return im;
  }, [lay, drape, drapeMat]);
  useFrame(({ clock }) => {
    const g = grp.current;
    if (!g) return;
    g.visible = Math.hypot(live.x - L.x, live.z - L.z) < SEE + L.r;
    if (g.visible && water.current) water.current.position.y = S + Math.sin(clock.elapsedTime * 0.5 + L.ph) * 0.025;
  });
  return (
    <group ref={grp}>
      <mesh ref={water} geometry={geo} position={[L.x, S, L.z]} renderOrder={2}>
        <meshLambertMaterial vertexColors transparent opacity={0.86} emissive="#0d4a52" emissiveIntensity={0.35} depthWrite={false} />
      </mesh>
      <primitive object={stones} />
      <primitive object={drapes} />
    </group>
  );
}

export function BigLakes() {
  const cobble = useMemo(cobbleGeo, []);
  const drape = useMemo(drapeGeo, []);
  const stoneMat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#ffffff" }), []);
  const drapeMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  return (
    <group>
      {BIG_LAKES.map((L) => (
        <BigLakeOne key={L.id} L={L} cobble={cobble} drape={drape} stoneMat={stoneMat} drapeMat={drapeMat} />
      ))}
    </group>
  );
}

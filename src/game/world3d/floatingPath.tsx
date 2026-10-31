// Brief 20 phase 9b (Payton, approved brief 20 section 7.2, room "Floating Path"): a deep blue-green stone pool west
// of the walkway in the Reed Crypt's room 1, with the small key on a mossy islet in it. The islet is too high to climb
// from the water. Hit the room's switch and six log rafts rise from the bottom and drift into a line from the deck
// to the islet. iPad: the basin, islet and kerb are one merged mesh each; rafts share one geometry; no lights.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sfx } from "../audio";
import { addTrapSpot } from "./dungeonTraps";
import { splashAt } from "./fx";
import { live } from "./live";
import { waterMaterial } from "./lush/water";
import { lamb } from "./mats";
import { POOL_BED, POOL_SURF, RAFTS, RAFT_ISLE, RAFT_POOL, RAFT_R, RAFT_TOP, SWIRL_POOL_ON } from "./swirlPool";

/** A rectangle of water with the aEdge attribute the painted water shader uses for its bright rim. */
function rectWater(hx: number, hz: number) {
  const nx = 22;
  const nz = 16;
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = -hx + (2 * hx * i) / nx;
      const z = -hz + (2 * hz * j) / nz;
      pos.push(x, 0, z);
      const d = Math.min(hx - Math.abs(x), hz - Math.abs(z));
      edge.push(Math.max(0, 1 - d / 1.4));
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function paint(g: THREE.BufferGeometry, c: THREE.Color, jitter = 0.06, seed = 1) {
  const n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + (Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453 % 1) * jitter;
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** The mossy islet: a jittered, slightly domed stone drum from the pool bed to just over the water, moss on top. */
function isleGeo() {
  const seg = 28;
  const rings = 6;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const stone = new THREE.Color("#4f7a70");
  const wet = new THREE.Color("#2c4a46");
  const moss = new THREE.Color("#4e8a3c");
  const R = RAFT_ISLE.r;
  const bot = POOL_BED - 0.05;
  const top = RAFT_ISLE.top;
  // side: rows from the bed up to the lip; then the top cap in rings to the middle
  const prof: [number, number][] = [
    [R * 1.08, bot],
    [R * 1.04, POOL_SURF - 0.2],
    [R * 1.0, POOL_SURF + 0.1],
    [R * 0.98, top - 0.04],
    [R * 0.9, top + 0.02],
    [R * 0.55, top + 0.07],
    [0.01, top + 0.09],
  ];
  for (let r = 0; r < prof.length; r++)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const wob = 1 + 0.07 * Math.sin(a * 3 + 1.3) + 0.04 * Math.sin(a * 7 + r);
      const [rad, y] = prof[r]!;
      pos.push(Math.cos(a) * rad * wob, y, Math.sin(a) * rad * wob);
      const c = r >= 4 ? moss.clone().multiplyScalar(0.9 + 0.2 * Math.abs(Math.sin(a * 5 + r))) : r <= 1 ? wet : stone.clone().multiplyScalar(0.92 + 0.12 * Math.abs(Math.sin(a * 4)));
      col.push(c.r, c.g, c.b);
    }
  for (let r = 0; r < prof.length - 1; r++)
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i;
      const b = r * seg + ((i + 1) % seg);
      const c = (r + 1) * seg + i;
      const d = (r + 1) * seg + ((i + 1) % seg);
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  void rings;
  return g;
}

/** A log raft: five round logs side by side (bark ends lighter), two cross battens and rope lashings. Top at y 0. */
function raftGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const bark = new THREE.Color("#7a5634");
  const end = new THREE.Color("#b89060");
  const batten = new THREE.Color("#5e4024");
  const rope = new THREE.Color("#c8b080");
  const r = 0.21;
  for (let k = 0; k < 5; k++) {
    const len = 2.5 - (k % 2) * 0.16 + (k === 2 ? 0.1 : 0);
    const log = new THREE.CylinderGeometry(r * (0.96 + (k % 3) * 0.03), r, len, 10, 1, false);
    // lighter cut ends: colour the cap vertices
    log.rotateZ(Math.PI / 2);
    paint(log, bark, 0.12, k);
    const p = log.getAttribute("position");
    const c = log.getAttribute("color");
    for (let i = 0; i < p.count; i++) if (Math.abs(Math.abs(p.getX(i)) - len / 2) < 0.001 && Math.hypot(p.getY(i), p.getZ(i)) < r * 0.8) c.setXYZ(i, end.r, end.g, end.b);
    log.translate(0, -r, (k - 2) * (2 * r + 0.03));
    parts.push(log);
  }
  for (const s of [-1, 1]) {
    const b = new THREE.BoxGeometry(0.22, 0.08, 2.3);
    paint(b, batten, 0.08, 7 + s);
    b.translate(s * 0.78, 0.02, 0);
    parts.push(b);
    const band = new THREE.TorusGeometry(0.62, 0.025, 4, 18);
    band.scale(0.02 / 0.025, 1, 1.85);
    band.rotateY(Math.PI / 2);
    band.rotateX(Math.PI / 2);
    paint(band, rope, 0.05, 9);
    band.scale(1, 0.35, 1);
    band.translate(s * 0.62, -r, 0);
    parts.push(band);
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  g.computeVertexNormals();
  return g;
}

/** The basin: an open box seen from inside (back faces) for its bed and walls, and a kerb of stone slabs round it. */
function basinGeo() {
  const { hx, hz } = RAFT_POOL;
  const depth = -POOL_BED + 0.04;
  const box = new THREE.BoxGeometry(hx * 2, depth, hz * 2, 8, 2, 6);
  box.translate(0, -depth / 2, 0);
  paint(box, new THREE.Color("#2b5650"), 0.1, 3);
  return box;
}
function kerbGeo() {
  const { hx, hz } = RAFT_POOL;
  const parts: THREE.BufferGeometry[] = [];
  const stone = new THREE.Color("#5f8a80");
  const w = 0.55;
  const slab = (x: number, z: number, lx: number, lz: number, seed: number) => {
    const g = new THREE.BoxGeometry(lx, 0.12, lz);
    // soften: pull the top corners in a little so the slabs read as worn stone, not crates
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.97, p.getY(i), p.getZ(i) * 0.94);
    paint(g, stone.clone().multiplyScalar(0.9 + ((seed * 37) % 10) * 0.02), 0.06, seed);
    g.translate(x, 0.06, z);
    parts.push(g);
  };
  let s = 0;
  for (let x = -hx; x < hx - 0.01; x += 1.8) {
    const l = Math.min(1.8, hx - x) - 0.05;
    slab(x + l / 2, hz + w / 2, l, w, s++);
    slab(x + l / 2, -hz - w / 2, l, w, s++);
  }
  for (let z = -hz - w; z < hz + w - 0.01; z += 1.8) {
    const l = Math.min(1.8, hz + w - z) - 0.05;
    slab(hx + w / 2, z + l / 2, w, l, s++);
    slab(-hx - w / 2, z + l / 2, w, l, s++);
  }
  return mergeGeometries(parts.map((p) => p.toNonIndexed()));
}

const RISE_S = 3.2;

export function FloatingPath() {
  const geo = useMemo(() => ({ isle: isleGeo(), raft: raftGeo(), basin: basinGeo(), kerb: kerbGeo(), water: rectWater(RAFT_POOL.hx, RAFT_POOL.hz) }), []);
  const rafts = useRef<(THREE.Group | null)[]>([]);
  // -1 = not started (sunk); 0..1 = rising and drifting into line
  const t = useRef(live.dungFlags.switch ? 1 : -1);
  const frames = useRef(0);
  useFrame(({ clock }, dt) => {
    if (!SWIRL_POOL_ON) return;
    const on = live.dungFlags.switch;
    // a save that already hit the switch (resume, or back in the temple): the rafts are simply there
    if (frames.current++ < 4 && on && t.current < 0) t.current = 1;
    if (on && t.current < 0) {
      t.current = 0;
      sfx.splash();
      live.hint = "The rafts float up into a line!";
    }
    if (t.current >= 0 && t.current < 1) t.current = Math.min(1, t.current + dt / RISE_S);
    const k = Math.max(0, t.current);
    const time = clock.elapsedTime;
    for (let i = 0; i < RAFTS.length; i++) {
      const r = RAFTS[i]!;
      // each raft starts a moment after the one before: up first, then it drifts into its place
      const ki = THREE.MathUtils.clamp((k * 1.5 - i * 0.08) / 1, 0, 1);
      const up = THREE.MathUtils.smoothstep(ki, 0, 0.45);
      const slide = THREE.MathUtils.smoothstep(ki, 0.35, 1);
      const x = THREE.MathUtils.lerp(r.sx, r.x, slide);
      const z = THREE.MathUtils.lerp(r.sz, r.z, slide);
      const y = THREE.MathUtils.lerp(POOL_BED + 0.12, RAFT_TOP, up);
      if (up > 0.98 && t.current >= 0 && ki < 0.5 && Math.random() < dt * 2) splashAt(x, z, POOL_SURF, false);
      const g = rafts.current[i];
      if (g) {
        const bob = up > 0.95 ? Math.sin(time * 1.6 + i) * 0.025 : 0;
        g.position.set(x, y + bob, z);
        g.rotation.set(Math.sin(time * 1.1 + i * 2) * 0.012 * up, (1 - slide) * (0.5 - (i % 3) * 0.35), Math.cos(time * 1.3 + i) * 0.012 * up);
      }
      // a raft you can stand on once it is up at the water (its top in floor terms: the pool bed is -0.78)
      if (up > 0.9 && slide > 0.98) addTrapSpot(r.x, r.z, RAFT_R, RAFT_TOP - POOL_BED);
    }
  }, -1);
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      <group position={[RAFT_POOL.x, 0, RAFT_POOL.z]}>
        <mesh geometry={geo.basin} receiveShadow>
          <meshLambertMaterial vertexColors side={THREE.BackSide} />
        </mesh>
        <mesh geometry={geo.kerb} receiveShadow castShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
        <mesh geometry={geo.water} position={[0, POOL_SURF, 0]}>
          <primitive object={waterMaterial("calm")} attach="material" />
        </mesh>
        {/* a few lily pads by the far wall */}
        {[[-8.6, 5.4, 0.5], [-9.4, 4.2, 0.38], [7.8, -6.1, 0.44]].map(([x, z, r], i) => (
          <mesh key={i} position={[x!, POOL_SURF + 0.02, z!]} rotation={[-Math.PI / 2, 0, i * 2]}>
            <circleGeometry args={[r!, 12, 0.4, Math.PI * 1.8]} />
            {lamb("#3e8a3a", { side: THREE.DoubleSide })}
          </mesh>
        ))}
      </group>
      <mesh geometry={geo.isle} position={[RAFT_ISLE.x, 0, RAFT_ISLE.z]} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      {RAFTS.map((r, i) => (
        <group key={i} ref={(el) => { rafts.current[i] = el; }} position={[r.sx, POOL_BED + 0.12, r.sz]}>
          <mesh geometry={geo.raft} castShadow receiveShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
        </group>
      ))}
    </group>
  );
}

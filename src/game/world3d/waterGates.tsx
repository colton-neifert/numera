// Brief 20 phase 9f (Payton, approved brief 20 section 7.2, room "Water Gates (number puzzle)"): the Reed Crypt's
// room 10. A flooded lock channel runs wall to wall; its far curb is too high to climb from the water. Three sluice
// gates stand on the near bank with numbers on their stone tablets (3, 5, 6); hit a gate's wheel with the sword to
// open or shut it. The wall says "Open the gates that add up to 9." Get it right and the water drains away through
// the open gates, showing a stone causeway across. Wrong sums just say what they make; no penalty.
// iPad: one merged vertex-coloured mesh for the stone (bed, banks, curb, frames, tablets, causeway); each gate is a
// board + a wheel (2 meshes); one water sheet; no lights. Numbers are drawn as dot-free block digits in the merge.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sfx } from "../audio";
import { splashAt } from "./fx";
import { live } from "./live";
import { waterMaterial } from "./lush/water";
import { CAUSEWAY, POOL_BED, POOL_SURF, SLUICE, SLUICE_CURB, SLUICE_GATES, SLUICE_TARGET, SWIRL_POOL_ON, sluice, sluiceSolved, sluiceSum } from "./swirlPool";

function paint(g: THREE.BufferGeometry, c: string, jitter = 0.08, seed = 1) {
  const col = new THREE.Color(c);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + ((Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1) - 0.5) * jitter;
    a[i * 3] = col.r * k;
    a[i * 3 + 1] = col.g * k;
    a[i * 3 + 2] = col.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, seed: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paint(g, c, 0.1, seed);
};

/** Seven-segment block digit (0-9), facing +z, centred at (x, y, z), cell height h. */
const SEG: Record<number, string> = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" };
function digit(parts: THREE.BufferGeometry[], n: number, x: number, y: number, z: number, h: number, c: string) {
  const w = h * 0.55;
  const t = h * 0.13;
  const segs: Record<string, [number, number, number, number]> = {
    a: [0, h / 2, w, t],
    g: [0, 0, w, t],
    d: [0, -h / 2, w, t],
    f: [-w / 2, h / 4, t, h / 2],
    b: [w / 2, h / 4, t, h / 2],
    e: [-w / 2, -h / 4, t, h / 2],
    c: [w / 2, -h / 4, t, h / 2],
  };
  for (const s of SEG[n] ?? "") {
    const [sx, sy, sw, sh] = segs[s]!;
    parts.push(box(sw, sh, 0.05, x + sx, y + sy, z, c, 7));
  }
}

function roomGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const W = SLUICE.hx * 2;
  const depth = -POOL_BED + 0.05;
  const bed = new THREE.PlaneGeometry(W, SLUICE.hz * 2, 12, 4);
  bed.rotateX(-Math.PI / 2);
  bed.translate(0, POOL_BED - 0.02, SLUICE.z);
  parts.push(paint(bed, "#3a5a4c", 0.16, 2));
  // weed tufts on the bed (seen once it drains)
  for (let k = 0; k < 18; k++) {
    const x = -SLUICE.hx + 2 + ((k * 7.3) % (W - 4));
    const z = SLUICE.z - SLUICE.hz + 1 + ((k * 3.7) % (SLUICE.hz * 2 - 2));
    if (Math.abs(x - CAUSEWAY.x) < CAUSEWAY.hw + 0.5) continue;
    const c = new THREE.ConeGeometry(0.18, 0.4, 5);
    c.translate(x, POOL_BED + 0.18, z);
    parts.push(paint(c, "#4e7a3c", 0.2, 20 + k));
  }
  const nWall = new THREE.PlaneGeometry(W, depth);
  nWall.rotateY(Math.PI);
  nWall.translate(0, POOL_BED + depth / 2 - 0.02, SLUICE.z + SLUICE.hz);
  parts.push(paint(nWall, "#2f5c56", 0.1, 3));
  const sWall = new THREE.PlaneGeometry(W, depth + SLUICE_CURB.top);
  sWall.translate(0, POOL_BED + (depth + SLUICE_CURB.top) / 2 - 0.02, SLUICE.z - SLUICE.hz);
  parts.push(paint(sWall, "#2c544f", 0.1, 4));
  // the far curb
  const n = 14;
  for (let k = 0; k < n; k++) {
    const w = W / n;
    const x = -SLUICE.hx + w * (k + 0.5);
    const h = SLUICE_CURB.top + (k % 3) * 0.03;
    parts.push(box(w - 0.06, h, SLUICE_CURB.z0 - SLUICE_CURB.z1, x, h / 2, (SLUICE_CURB.z0 + SLUICE_CURB.z1) / 2, k % 2 ? "#5d8279" : "#557a71", 6 + k));
  }
  // the causeway (hidden under the murky water until it drains)
  {
    const len = SLUICE.hz * 2;
    parts.push(box(CAUSEWAY.hw * 2, CAUSEWAY.top - POOL_BED, len, CAUSEWAY.x, (CAUSEWAY.top + POOL_BED) / 2, SLUICE.z, "#5f8278", 40));
    for (let k = 0; k < 8; k++) parts.push(box(CAUSEWAY.hw * 2 - 0.15, 0.04, len / 8 - 0.12, CAUSEWAY.x, CAUSEWAY.top + 0.02, SLUICE.z - SLUICE.hz + (k + 0.5) * (len / 8), k % 2 ? "#6c8f84" : "#66897e", 41 + k));
  }
  // the three sluice frames: two stone posts, a lintel, a number tablet; a drain mouth in the bank wall below
  for (const [i, g] of SLUICE_GATES.entries()) {
    const fz = g.z;
    for (const s of [-1, 1]) parts.push(box(0.5, 2.6, 0.6, g.x + s * 1.25, 1.3, fz, "#4f746b", 50 + i * 3 + s));
    parts.push(box(3.1, 0.45, 0.7, g.x, 2.75, fz, "#46685f", 60 + i));
    // tablet with the gate's number, on the lintel, facing the hero (north, +z)
    parts.push(box(1.3, 1.1, 0.12, g.x, 3.55, fz + 0.1, "#d8cfb0", 70 + i));
    digit(parts, g.n, g.x, 3.55, fz + 0.19, 0.75, "#2a4a86");
    // the drain mouth: a dark arch in the channel's bank wall under the frame
    parts.push(box(2.0, depth - 0.1, 0.1, g.x, POOL_BED + (depth - 0.1) / 2, SLUICE.z + SLUICE.hz - 0.04, "#14262a", 80 + i));
    // the wheel's stand
    parts.push(box(0.25, 1.0, 0.25, g.wx, 0.5, g.wz, "#5a4632", 90 + i));
  }
  return merge(parts);
}

function waterSheet() {
  const nx = 24;
  const nz = 8;
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / nz;
      pos.push(-SLUICE.hx + (i / nx) * SLUICE.hx * 2, 0, -SLUICE.hz + t * SLUICE.hz * 2);
      edge.push(Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.8);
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

function wheelGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const rim = new THREE.TorusGeometry(0.5, 0.07, 6, 18);
  parts.push(paint(rim, "#7a5a36", 0.1, 1));
  for (let k = 0; k < 4; k++) {
    const sp = new THREE.BoxGeometry(0.08, 1.0, 0.06);
    sp.rotateZ((k * Math.PI) / 4);
    parts.push(paint(sp, "#6a4c2c", 0.1, 2 + k));
  }
  const hub = new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8);
  hub.rotateX(Math.PI / 2);
  parts.push(paint(hub, "#8a8e98", 0.05, 9));
  return merge(parts);
}

export const gateStats = { hits: 0, solved: 0 };

export function WaterGates() {
  const geo = useMemo(() => ({ room: roomGeo(), water: waterSheet(), wheel: wheelGeo() }), []);
  const open = useRef<boolean[]>(SLUICE_GATES.map(() => false));
  const lift = useRef<number[]>(SLUICE_GATES.map(() => 0));
  const level = useRef(1);
  const cd = useRef<number[]>(SLUICE_GATES.map(() => 0));
  const boards = useRef<(THREE.Mesh | null)[]>([]);
  const wheels = useRef<(THREE.Group | null)[]>([]);
  const water = useRef<THREE.Mesh>(null);
  const told = useRef(false);
  const was = useRef(false);
  useEffect(() => () => void (sluice.drained = false), []);
  useFrame((_, raw) => {
    if (!SWIRL_POOL_ON) return;
    const dt = Math.min(0.05, raw);
    const done = live.dungFlags.sluiceDone || live.dungFlags.sluice;
    // a cleared or solved visit: the right gates stand open and the channel is dry
    if (done && !was.current) {
      SLUICE_GATES.forEach((g, i) => (open.current[i] = g.n === 3 || g.n === 6));
      if (!live.dungFlags.sluice) level.current = 0;
    }
    was.current = done;
    sluice.drained = done && level.current < 0.5;
    const inRoom = Math.abs(live.z - SLUICE.z) < 34;
    if (inRoom && !told.current && !done && live.z < SLUICE.z + SLUICE.hz + 12) {
      told.current = true;
      live.hint = "Hit a gate's wheel with your sword to open or shut it.";
    }
    for (const [i, g] of SLUICE_GATES.entries()) {
      cd.current[i] = Math.max(0, cd.current[i]! - dt);
      if (!done && inRoom && live.swinging && live.swingU > 0.3 && live.swingU < 0.72 && cd.current[i]! <= 0 && Math.hypot(live.x - g.wx, live.z - g.wz) < 2.3) {
        cd.current[i] = 0.8;
        open.current[i] = !open.current[i];
        gateStats.hits++;
        sfx.material("wood", true);
        const sum = sluiceSum(open.current);
        const nums = SLUICE_GATES.filter((_, k) => open.current[k]).map((q) => q.n);
        if (sluiceSolved(open.current)) {
          gateStats.solved++;
          live.dungFlags.sluice = true;
          sfx.secretFound();
          live.hint = `${nums.join(" + ")} = ${SLUICE_TARGET}! The water drains away.`;
        } else if (nums.length === 0) live.hint = "All the gates are shut.";
        else live.hint = `Open gates: ${nums.join(" + ")} = ${sum}. The wall says ${SLUICE_TARGET}.`;
      }
      lift.current[i] = THREE.MathUtils.damp(lift.current[i]!, open.current[i] ? 1 : 0, 4, dt);
      const b = boards.current[i];
      if (b) b.position.y = 1.05 + lift.current[i]! * 1.45;
      const w = wheels.current[i];
      if (w) w.rotation.z = lift.current[i]! * Math.PI * 3;
    }
    // draining: the water falls away over ~3 s, splashing at the open gates' mouths
    if (live.dungFlags.sluice && level.current > 0) {
      level.current = Math.max(0, level.current - dt / 3);
      if (Math.random() < dt * 6) {
        const g = SLUICE_GATES[Math.random() < 0.5 ? 0 : 2]!;
        splashAt(g.x + (Math.random() - 0.5) * 1.6, SLUICE.z + SLUICE.hz - 0.4, POOL_SURF - (1 - level.current) * 0.6, true);
      }
      if (level.current === 0) live.hint = "The channel is dry. A stone path leads across!";
    }
    if (water.current) {
      water.current.position.y = POOL_BED - 0.05 + (POOL_SURF - POOL_BED + 0.05) * level.current;
      water.current.visible = level.current > 0.02;
    }
  }, -1);
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      <mesh geometry={geo.room} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh ref={water} geometry={geo.water} position={[0, POOL_SURF, SLUICE.z]}>
        <primitive object={waterMaterial("calm")} attach="material" />
      </mesh>
      {SLUICE_GATES.map((g, i) => (
        <group key={g.n}>
          <mesh ref={(el) => { boards.current[i] = el; }} position={[g.x, 1.05, g.z]}>
            <boxGeometry args={[2.0, 2.1, 0.16]} />
            <meshLambertMaterial color="#6e5234" />
          </mesh>
          <group ref={(el) => { wheels.current[i] = el; }} position={[g.wx, 1.05, g.wz]}>
            <mesh geometry={geo.wheel}>
              <meshLambertMaterial vertexColors />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

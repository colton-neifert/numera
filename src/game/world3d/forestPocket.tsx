import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, TREE_HOME, TREE_LADDER } from "./field";
import { live } from "./live";
import { useDisposable } from "./useDisposable";

/**
 * Run 148 FOREST_POCKET (Payton: "start in a small dense forest like OoT"): the great oak home now stands in an
 * enclosed wood. A ring of tall trees and boulders walls it in (taller than the camera ever rises, which is also
 * clamped inside), the canopy darkens it (WorldCanvas reads live.inForest: dark green fog that hides the outside),
 * and sun flecks dapple the floor. The only way in or out is a hollow log through the wall: walking in fades to
 * black and brings you out on the other side (live.tunnel), with a re-arm guard so it never bounces.
 */
export const FOREST = { x: TREE_HOME.x - 2, z: TREE_HOME.z + 5, r: 19 };
/** The log runs through the wall toward Oakstead (north-east, +z). */
const LOG_A = Math.atan2(0 - FOREST.x, -108 - FOREST.z);
const dir = { x: Math.sin(LOG_A), z: Math.cos(LOG_A) };
const at = (rr: number) => ({ x: FOREST.x + dir.x * rr, z: FOREST.z + dir.z * rr });
export const LOG_IN = at(FOREST.r - 1.2); // inner mouth (trigger from inside)
export const LOG_OUT = at(FOREST.r + 4.4); // outer mouth (trigger from outside)
const LOG_MID = at(FOREST.r + 1.6);
/** New games start here: on the path below the tree-house ladder. */
export const FOREST_SPAWN = { x: TREE_LADDER.x, z: TREE_LADDER.z + 2.2 };

function hash(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
const angOff = (a: number) => {
  let d = a - LOG_A;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  return Math.abs(d);
};

type Tree = { x: number; z: number; h: number; r: number; tone: number };
function wallTrees(): Tree[] {
  const out: Tree[] = [];
  const n = 46;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < n; i++) {
      const a = ((i + row * 0.5) / n) * Math.PI * 2;
      if (angOff(a) < 0.11) continue; // the log goes through here
      const rr = FOREST.r + 1.4 + row * 2.3 + (hash(i + row * 91) - 0.5) * 1.2;
      out.push({ x: FOREST.x + Math.sin(a) * rr, z: FOREST.z + Math.cos(a) * rr, h: 15 + hash(i * 3 + row) * 7, r: 1.5 + hash(i * 7 + row) * 0.7, tone: hash(i * 11 + row) });
    }
  }
  return out;
}
/** A few trees inside (kept clear of the oak, the ladder path and the log path). */
function innerTrees(): Tree[] {
  const out: Tree[] = [];
  for (let i = 0; out.length < 14 && i < 200; i++) {
    const a = hash(i * 5.3) * Math.PI * 2;
    const rr = 6 + hash(i * 9.1) * (FOREST.r - 8.5);
    const x = FOREST.x + Math.sin(a) * rr;
    const z = FOREST.z + Math.cos(a) * rr;
    if (Math.hypot(x - (TREE_HOME.x - 12.2), z - TREE_HOME.z) < 9.5) continue; // the great oak
    if (Math.hypot(x - TREE_LADDER.x, z - TREE_LADDER.z) < 5) continue;
    if (Math.hypot(x - FOREST_SPAWN.x, z - FOREST_SPAWN.z) < 3.5) continue;
    if (angOff(a) < 0.35) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
    out.push({ x, z, h: 9 + hash(i) * 5, r: 1.1 + hash(i * 2) * 0.5, tone: hash(i * 3) });
  }
  return out;
}
export const WALL_TREES = wallTrees();
export const INNER_TREES = innerTrees();

function Trees({ list }: { list: Tree[] }) {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const crown2 = useRef<THREE.InstancedMesh>(null);
  const trunkG = useDisposable(() => new THREE.CylinderGeometry(0.32, 0.55, 1, 7), []);
  const coneG = useDisposable(() => new THREE.ConeGeometry(1, 1, 8), []);
  useMemo(() => null, []);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const setup = () => {
    if (!trunk.current || !crown.current || !crown2.current || trunk.current.userData.done) return;
    list.forEach((t, i) => {
      const y = heightAt(t.x, t.z);
      m.compose(new THREE.Vector3(t.x, y + t.h * 0.25, t.z), new THREE.Quaternion(), new THREE.Vector3(t.r * 0.9, t.h * 0.5, t.r * 0.9));
      trunk.current!.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(t.x, y + t.h * 0.58, t.z), new THREE.Quaternion(), new THREE.Vector3(t.r * 2.4, t.h * 0.62, t.r * 2.4));
      crown.current!.setMatrixAt(i, m);
      crown.current!.setColorAt(i, c.set(t.tone > 0.5 ? "#2f5a2a" : "#27502e").offsetHSL(0, 0, (t.tone - 0.5) * 0.06));
      m.compose(new THREE.Vector3(t.x, y + t.h * 0.86, t.z), new THREE.Quaternion(), new THREE.Vector3(t.r * 1.7, t.h * 0.4, t.r * 1.7));
      crown2.current!.setMatrixAt(i, m);
      crown2.current!.setColorAt(i, c.set("#3a6a30").offsetHSL(0, 0, (t.tone - 0.5) * 0.08));
    });
    for (const im of [trunk.current, crown.current, crown2.current]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    }
    trunk.current.userData.done = true;
  };
  useFrame(setup);
  return (
    <group>
      <instancedMesh ref={trunk} args={[trunkG, undefined, list.length]} castShadow>
        <meshLambertMaterial color="#4a3222" />
      </instancedMesh>
      <instancedMesh ref={crown} args={[coneG, undefined, list.length]} castShadow>
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={crown2} args={[coneG, undefined, list.length]}>
        <meshLambertMaterial flatShading />
      </instancedMesh>
    </group>
  );
}

/** Boulders between the wall trunks so nothing shows through at eye height. */
function Rocks() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const g = useDisposable(() => new THREE.DodecahedronGeometry(1, 0), []);
  const n = 40;
  useFrame(() => {
    if (!ref.current || ref.current.userData.done) return;
    const m = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.25) / n) * Math.PI * 2;
      if (angOff(a) < 0.13) continue;
      const rr = FOREST.r + 1.9;
      const x = FOREST.x + Math.sin(a) * rr;
      const z = FOREST.z + Math.cos(a) * rr;
      const s = 1.5 + hash(i * 13) * 0.9;
      m.compose(new THREE.Vector3(x, heightAt(x, z) + s * 0.45, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(hash(i) * 3, hash(i * 2) * 3, 0)), new THREE.Vector3(s * 1.4, s, s * 1.2));
      ref.current.setMatrixAt(k++, m);
    }
    ref.current.count = k;
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
    ref.current.userData.done = true;
  });
  return (
    <instancedMesh ref={ref} args={[g, undefined, n]}>
      <meshLambertMaterial color="#6a6458" flatShading />
    </instancedMesh>
  );
}

/** The hollow log through the wall. */
function Log() {
  const y = heightAt(LOG_MID.x, LOG_MID.z);
  return (
    <group position={[LOG_MID.x, y + 1.15, LOG_MID.z]} rotation={[0, LOG_A, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.45, 1.55, 7.4, 12, 1, true]} />
        <meshLambertMaterial color="#5a3e26" side={THREE.DoubleSide} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0, s * 3.7]}>
          <ringGeometry args={[1.12, 1.56, 14]} />
          <meshLambertMaterial color="#c49a64" side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh position={[0, -1.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 7.3]} />
        <meshLambertMaterial color="#120c08" />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.12, 1.12, 7.2, 12, 1, true]} />
        <meshBasicMaterial color="#0a0705" side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

/** Dappled light: soft sun flecks on the forest floor and two faint light shafts. */
function Dapple() {
  const flecks = useMemo(() => {
    const out: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const a = hash(i * 3.7) * Math.PI * 2;
      const rr = hash(i * 1.9) * (FOREST.r - 2);
      out.push({ x: FOREST.x + Math.sin(a) * rr, z: FOREST.z + Math.cos(a) * rr, s: 0.6 + hash(i * 5.1) * 1.3 });
    }
    return out;
  }, []);
  // Run 149 DECLUTTER: hard-edged flat 10-gons read as random circles on the floor; a soft radial fleck instead.
  const soft = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = live.inForest && !live.night;
  });
  return (
    <group ref={g}>
      {flecks.map((f, i) => (
        <mesh key={i} position={[f.x, heightAt(f.x, f.z) + 0.05, f.z]} rotation={[-Math.PI / 2, 0, hash(i) * 3]} scale={[f.s, f.s * 0.7, 1]}>
          <planeGeometry args={[2, 2]} />
          <meshBasicMaterial color="#fff2b0" map={soft} transparent opacity={0.2} depthWrite={false} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => {
        const f = flecks[i * 5]!;
        return (
          <mesh key={`s${i}`} position={[f.x, heightAt(f.x, f.z) + 6, f.z]} rotation={[0, hash(i) * 3, 0.25]}>
            <planeGeometry args={[1.4, 13]} />
            <meshBasicMaterial color="#fff4c0" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
          </mesh>
        );
      })}
    </group>
  );
}

const armed = { in: true, out: true };
/** Keeps the hero inside (or outside) the wall, pushes him off inner trunks, and runs the log transitions. */
export function stepForest() {
  if (live.house || live.tunnel || live.mounted) {
    live.inForest = !live.house && Math.hypot(live.x - FOREST.x, live.z - FOREST.z) < FOREST.r + 0.5 ? live.inForest : live.inForest;
    return;
  }
  const d = Math.hypot(live.x - FOREST.x, live.z - FOREST.z);
  const inside = d < FOREST.r + 0.6;
  live.inForest = inside;
  const ux = (live.x - FOREST.x) / (d || 1);
  const uz = (live.z - FOREST.z) / (d || 1);
  // The log mouths.
  const dIn = Math.hypot(live.x - LOG_IN.x, live.z - LOG_IN.z);
  const dOut = Math.hypot(live.x - LOG_OUT.x, live.z - LOG_OUT.z);
  if (dIn > 2.4) armed.in = true;
  if (dOut > 2.4) armed.out = true;
  if (inside && armed.in && dIn < 1.15) {
    armed.out = false;
    live.tunnel = { t: 0, phase: "walk", tx: LOG_MID.x, tz: LOG_MID.z, ex: LOG_OUT.x + dir.x * 2.8, ez: LOG_OUT.z + dir.z * 2.8 };
    return;
  }
  if (!inside && armed.out && dOut < 1.15) {
    armed.in = false;
    live.tunnel = { t: 0, phase: "walk", tx: LOG_MID.x, tz: LOG_MID.z, ex: LOG_IN.x - dir.x * 2.8, ez: LOG_IN.z - dir.z * 2.8 };
    return;
  }
  // The wall.
  if (inside && d > FOREST.r - 0.7) {
    live.x = FOREST.x + ux * (FOREST.r - 0.7);
    live.z = FOREST.z + uz * (FOREST.r - 0.7);
  } else if (!inside && d < FOREST.r + 6.2 && Math.hypot(live.x - LOG_OUT.x, live.z - LOG_OUT.z) > 1.4) {
    live.x = FOREST.x + ux * (FOREST.r + 6.2);
    live.z = FOREST.z + uz * (FOREST.r + 6.2);
  }
  if (inside) {
    for (const t of INNER_TREES) {
      const tx = live.x - t.x;
      const tz = live.z - t.z;
      const td = Math.hypot(tx, tz);
      const min = t.r * 0.55 + 0.35;
      if (td < min && td > 0.001) {
        live.x = t.x + (tx / td) * min;
        live.z = t.z + (tz / td) * min;
      }
    }
  }
}

/** Keeps the camera inside the wood (so it can never look out over the wall). */
export function clampForestCam(cam: THREE.Camera) {
  if (!live.inForest) return;
  const dx = cam.position.x - FOREST.x;
  const dz = cam.position.z - FOREST.z;
  const d = Math.hypot(dx, dz);
  const max = FOREST.r - 1.2;
  if (d > max) {
    cam.position.x = FOREST.x + (dx / d) * max;
    cam.position.z = FOREST.z + (dz / d) * max;
  }
}

export function ForestPocket() {
  useFrame(() => stepForest());
  return (
    <group>
      <Trees list={WALL_TREES} />
      <Trees list={INNER_TREES} />
      <Rocks />
      <Log />
      <Dapple />
    </group>
  );
}

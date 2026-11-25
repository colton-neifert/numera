import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, VX, VZ, vPull } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { HOUSES, houseSize } from "./house";

/**
 * A place wall: upright dirt-brown boards, house-fence tall, not a mountain.
 * Oakstead is the small ring. Stairs drop out of it into the bigger ring.
 */

type Ring = {
  id: string;
  x: number;
  z: number;
  r: number;
  gapAt: number[];
  gap: number;
};

const OAK = { ...vPull(VX + 2, VZ - 18) };
const FIELD = { ...vPull(0, -72) };

const RINGS: Ring[] = [
  { id: "oak", x: OAK.x, z: OAK.z, r: 12, gapAt: [Math.PI / 2], gap: 0.46 },
  // Run 157 VILLAGE_SHRINK: the field ring was r 34 (town pulled in).
  { id: "field", x: FIELD.x, z: FIELD.z, r: 27.5, gapAt: [0, Math.PI / 2, Math.PI, -Math.PI / 2], gap: 0.34 },
];

function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * The rings were drawn as circles and ran straight through houses, with their collision band (±1.05 m) across
 * front doors (oak4, Ash's hall). Wherever the ring passes inside a house (plus a 1.4 m margin) or its door apron
 * (3.5 m out from the door side), the palisade simply stops: no boards, no collision.
 */
const CUT_STEPS = 720;
const cuts = new Map<string, Uint8Array>();
function houseCuts(ring: Ring) {
  let c = cuts.get(ring.id);
  if (c) return c;
  c = new Uint8Array(CUT_STEPS);
  const list = (HOUSES as { id: string; world?: string; kind?: string; x: number; z: number }[]).filter(
    (h) => (h.world ?? "meadow") === "meadow" && h.kind !== "keep" && h.kind !== "tree" && h.kind !== "shrine",
  );
  for (let i = 0; i < CUT_STEPS; i++) {
    const a = (i / CUT_STEPS) * Math.PI * 2 - Math.PI;
    const x = ring.x + Math.cos(a) * ring.r;
    const z = ring.z + Math.sin(a) * ring.r;
    for (const h of list) {
      const { w, d } = houseSize(h) as { w: number; d: number };
      const inHouse = Math.abs(x - h.x) < w / 2 + 1.4 && Math.abs(z - h.z) < d / 2 + 1.4;
      const inApron = Math.abs(x - h.x) < 2.2 && z > h.z && z < h.z + d / 2 + 3.5;
      if (inHouse || inApron) {
        c[i] = 1;
        break;
      }
    }
  }
  // Run 43: a stub of only a few boards left between two cuts read as a stray floating plank by the houses.
  // Any open run shorter than 7 m (gates included) is cut too, so the fence is whole runs or nothing.
  // Run 45: 4.5 m still left a short run by the gate that read edge-on as a dark hovering slab.
  const open = (i: number) => {
    const a = (i / CUT_STEPS) * Math.PI * 2 - Math.PI;
    return c![i] === 0 && !ring.gapAt.some((g) => Math.abs(angDiff(a, g)) < ring.gap);
  };
  const minSteps = Math.ceil((7 / (Math.PI * 2 * ring.r)) * CUT_STEPS);
  let start = -1;
  for (let k = 0; k < CUT_STEPS; k++) if (!open(k)) { start = k; break; }
  if (start >= 0) {
    let run: number[] = [];
    for (let j = 1; j <= CUT_STEPS; j++) {
      const i = (start + j) % CUT_STEPS;
      if (open(i)) run.push(i);
      else {
        if (run.length && run.length < minSteps) for (const r of run) c[r] = 1;
        run = [];
      }
    }
  }
  cuts.set(ring.id, c);
  return c;
}

function inGap(ring: Ring, ang: number) {
  for (const g of ring.gapAt) if (Math.abs(angDiff(ang, g)) < ring.gap) return true;
  const a = angDiff(ang, 0);
  const i = Math.min(CUT_STEPS - 1, Math.max(0, Math.round(((a + Math.PI) / (Math.PI * 2)) * CUT_STEPS) % CUT_STEPS));
  return houseCuts(ring)[i] === 1;
}

export function collidePalisade(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || live.roomWarp) return null;
  for (const ring of RINGS) {
    const dx = nx - ring.x;
    const dz = nz - ring.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    if (Math.abs(dist - ring.r) > 1.05) continue;
    if (inGap(ring, Math.atan2(dz, dx))) continue;
    const target = dist < ring.r ? ring.r - 0.8 : ring.r + 0.8;
    const s = target / dist;
    return { x: ring.x + dx * s, z: ring.z + dz * s };
  }
  return null;
}

let _stake: THREE.BufferGeometry | null = null;
/** A peeled, sharpened stake, 1 m tall (scaled by height), ~0.2 m thick. */
function stakeGeo() {
  if (_stake) return _stake;
  const prof = [[0.001, 0], [0.105, 0], [0.11, 0.3], [0.1, 0.62], [0.104, 0.86], [0.06, 0.95], [0.001, 1.0]];
  _stake = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 7);
  return _stake;
}

function BoardRing({ ring, shade }: { ring: Ring; shade: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const tint = new THREE.Color();
    const step = 0.82;
    const n = Math.floor((Math.PI * 2 * ring.r) / step);
    let w = 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (inGap(ring, a)) continue;
      if ((i % 2 === 0) !== (shade === "#6b4e32")) continue;
      // Run 151 (Payton: "things hiding me"): 2.15-2.6 m boards were a wall at the follow camera's own height
      // (2.35 m) all round a 24 m ring, so near it the hero vanished behind them. Waist-to-chest high now: the
      // camera looks over, the ring still reads as the village edge. Collision band unchanged.
      const h = 1.2 + (i % 5) * 0.07 + ((i * 7) % 3) * 0.04;
      const x = ring.x + Math.cos(a) * ring.r;
      const z = ring.z + Math.sin(a) * ring.r;
      const y = heightAt(x, z) + h * 0.5;
      // Pass 5: two round, sharpened stakes per old board slot (flat 0.74 m boards read as cardboard), each its own
      // height, lean and bark tone. Same ring, same gaps, same collision.
      const tx = -Math.sin(a);
      const tz = Math.cos(a);
      for (const k of [-1, 1]) {
        const j = i * 2 + (k > 0 ? 1 : 0);
        const hh = h * (0.92 + ((j * 37) % 7) * 0.025);
        const sx = x + tx * k * 0.19;
        const sz = z + tz * k * 0.19;
        p.set(sx, heightAt(sx, sz) - 0.05, sz);
        q.setFromEuler(new THREE.Euler((((j * 13) % 5) - 2) * 0.018, -a + j * 0.9, (((j * 7) % 5) - 2) * 0.02));
        s.set(1, hh, 1);
        m.compose(p, q, s);
        mesh.setMatrixAt(w, m);
        tint.setRGB(1, 1, 1).multiplyScalar(0.84 + ((j * 29) % 9) * 0.035);
        mesh.setColorAt(w, tint);
        w++;
      }
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.count = w;
    mesh.instanceMatrix.needsUpdate = true;
  }, [ring, shade]);
  const cap = Math.ceil((Math.PI * 2 * ring.r) / 0.82) * 2;
  return (
    <instancedMesh ref={ref} args={[stakeGeo(), undefined, cap]} castShadow receiveShadow>
      {lamb(shade)}
    </instancedMesh>
  );
}

// Run 100 (Payton): the Run 93 plank walk read as a wooden slab floating on the grass, running beside the real
// road. It is gone; the way out through the gate is a packed-dirt path painted into the ground (field.ts PATH_RUNS).

// Run 177 EARLY_SOFTLOCK: the north dirt path used to roomWarp meadow→meadow (black fade to z=-100)
// when walking out of the village toward the castle road — same class of friction Run 158 removed from
// Oakstead Field gates. Path is open ground now; keep a quiet hint only, no fade.
function watchStairs() {
  if (live.house || live.roomWarp || live.warp || live.dungeon) return;
  if (Math.abs(live.x - OAK.x) > 2.1) return;
  if (Math.abs(live.speed) < 0.3 && live.z > OAK.z + 8 && live.z < OAK.z + 16) {
    live.hint = "This path goes out to the field.";
  }
}

export function Palisade() {
  useFrame(() => watchStairs());
  return (
    <group>
      {RINGS.map((ring) => (
        <group key={ring.id}>
          <BoardRing ring={ring} shade="#6b4e32" />
          <BoardRing ring={ring} shade="#8a6844" />
        </group>
      ))}
    </group>
  );
}

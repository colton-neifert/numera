import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LushForest, trunkRadius, type TreeSpec } from "./lush/trees";
import { KEEP_Z, TREES, VR, VX, VZ, fieldHeight, groundReliefMask, inCastleField, moatRing, pathU, pondU, standingInWater, treeSolids } from "./field";
import { live } from "./live";

/**
 * Run 425 LAND_VARIETY (Payton): a few pink-blossom round trees, pines and round oaks mixed through the open ground
 * round the start and Oakstead, plus tall-grass clumps. Everything is instanced (LushForest buckets by species; the
 * clumps are one InstancedMesh). Spots come from a jittered grid and are kept off paths, house pads, water, points
 * of interest (the feature mask), existing trees, the castle sightlines and the spawn.
 */
function hash(i: number, j: number, k = 0) {
  const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
}
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
const SIGHT: [number, number][] = [[14, -58], [60, -30], [-60, -20], [2, -40]];
const AREA = { x: 0, z: -40, r: 190 };

function openGround(x: number, z: number, clear: number) {
  if (Math.hypot(x - AREA.x, z - AREA.z) > AREA.r) return false;
  if (Math.hypot(x - VX, z - VZ) < VR + 14) return false; // not inside Oakstead (its own planting)
  if (inCastleField(x, z, 10)) return false;
  if (Math.hypot(x - 14, z + 58) < 9) return false; // the spawn
  if (Math.abs(x) < 20 && Math.abs(z - KEEP_Z) < 30) return false;
  if (pathU(x, z) > 0.04 || pondU(x, z) > 0.02 || moatRing(x, z) > 0) return false;
  for (const [ox, oz] of [[0, 0], [clear, 0], [-clear, 0], [0, clear], [0, -clear]] as const) if (standingInWater(x + ox, z + oz)) return false;
  const m = groundReliefMask(x, z);
  if (m.feat < 0.97 || m.roll < 0.97) return false; // paths, pads, points of interest, water edges
  for (const [vx, vz] of SIGHT) if (segDist(x, z, vx, vz, 0, KEEP_Z) < 8) return false;
  return true;
}

export function treeSpotsVariety(): TreeSpec[] {
  const out: TreeSpec[] = [];
  const CELL = 24;
  const near = (x: number, z: number, d: number) => TREES.some((t) => Math.hypot(t.x - x, t.z - z) < d);
  for (let i = -9; i <= 9; i++) {
    for (let j = -12; j <= 6; j++) {
      if (hash(i, j, 1) > 0.62) continue;
      const x = (i + 0.15 + hash(i, j, 2) * 0.7) * CELL;
      const z = (j + 0.15 + hash(i, j, 3) * 0.7) * CELL;
      if (!openGround(x, z, 1.2) || near(x, z, 7)) continue;
      const k = hash(i, j, 4);
      const kind: TreeSpec["kind"] = k < 0.4 ? "blossom" : k < 0.7 ? "pine" : k < 0.88 ? "oak" : "birch";
      const s = kind === "blossom" ? 1.25 + hash(i, j, 5) * 0.45 : kind === "pine" ? 1.5 + hash(i, j, 5) * 0.8 : 1.3 + hash(i, j, 5) * 0.4;
      out.push({ x, z, s, kind, y: fieldHeight(x, z) - 0.05, seed: i * 31 + j * 17 + 5 });
      // a second blossom tree tucked beside some blossoms, so they read as a little grove
      if (kind === "blossom" && hash(i, j, 6) < 0.5) {
        const a = hash(i, j, 7) * Math.PI * 2;
        const x2 = x + Math.cos(a) * 5.5, z2 = z + Math.sin(a) * 5.5;
        if (openGround(x2, z2, 1.2) && !near(x2, z2, 5)) out.push({ x: x2, z: z2, s: 1.05 + hash(i, j, 8) * 0.35, kind: "blossom", y: fieldHeight(x2, z2) - 0.05, seed: i * 13 + j * 7 + 2 });
      }
    }
  }
  return out;
}

export function VarietyTrees() {
  const spots = useMemo(treeSpotsVariety, []);
  useEffect(() => {
    treeSolids.set("varietyTrees", spots.map((t) => ({ x: t.x, z: t.z, r: trunkRadius(t.kind) * t.s * 1.05 })));
    return () => void treeSolids.delete("varietyTrees");
  }, [spots]);
  return <LushForest spots={spots} castShadow={live.quality === "high"} />;
}

type Clump = { x: number; z: number; y: number; s: number; ry: number };
export function grassClumps(): Clump[] {
  const out: Clump[] = [];
  for (let c = 0; c < 46; c++) {
    const cx = (hash(c, 1, 11) - 0.5) * 2 * AREA.r + AREA.x;
    const cz = (hash(c, 2, 11) - 0.5) * 2 * AREA.r + AREA.z;
    const rad = 4 + hash(c, 3, 11) * 6;
    for (let k = 0; k < 16; k++) {
      const a = hash(c, k, 12) * Math.PI * 2;
      const d = Math.sqrt(hash(c, k, 13)) * rad;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!openGround(x, z, 0.4)) continue;
      out.push({ x, z, y: fieldHeight(x, z), s: 0.9 + hash(c, k, 14) * 0.9, ry: hash(c, k, 15) * Math.PI });
    }
  }
  return out;
}

function clumpGeo() {
  const pos: number[] = [], col: number[] = [];
  const N = 7, SEG = 3;
  for (let b = 0; b < N; b++) {
    const a = (b / N) * Math.PI * 2 + Math.sin(b * 12.9) * 0.4;
    const lean = 0.2 + ((b * 37) % 10) / 10 * 0.35;
    const h = 0.9 + ((b * 53) % 10) / 10 * 0.5;
    const w = 0.05 + ((b * 17) % 10) / 10 * 0.025;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
    const ring = (t: number) => [dx * lean * t * t * h + dx * 0.05, h * t * (1 - lean * 0.3 * t), dz * lean * t * t * h + dz * 0.05, w * (1 - t * 0.9)] as const;
    for (let k = 0; k < SEG; k++) {
      const [x0, y0, z0, w0] = ring(k / SEG), [x1, y1, z1, w1] = ring((k + 1) / SEG);
      const q = [[x0 - sx * w0, y0, z0 - sz * w0, k / SEG], [x0 + sx * w0, y0, z0 + sz * w0, k / SEG], [x1 + sx * w1, y1, z1 + sz * w1, (k + 1) / SEG], [x1 - sx * w1, y1, z1 - sz * w1, (k + 1) / SEG]];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const v = q[i]!;
        pos.push(v[0]!, v[1]!, v[2]!);
        const c = 0.5 + 0.6 * v[3]!;
        col.push(0.62 * c, 0.86 * c, 0.34 * c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function TallGrassClumps() {
  const list = useMemo(grassClumps, []);
  const geo = useMemo(clumpGeo, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();
    list.forEach((c, i) => {
      q.setFromEuler(e.set(0, c.ry, 0));
      m.compose(p.set(c.x, c.y, c.z), q, sc.set(c.s, c.s * 1.1, c.s));
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [list]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  if (!list.length) return null;
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} frustumCulled receiveShadow />;
}


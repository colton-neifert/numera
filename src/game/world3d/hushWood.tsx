import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, treeSolids } from "./field";
import { live } from "./live";
import { HUSH, HUSH_POOL, HUSH_FALLS, STREAM } from "./hidden";
import { LushPines, treeTop, PINE_VARIANTS, type PineSpot } from "./lush/trees";
import { shadeFillPatch } from "./mats";
import { makeWetPlantMaterial } from "./wetPlants";

/**
 * Run 116: the hush wood as a real wood. It was an empty grass bowl (meadow trees skip "quiet ground" here).
 * Tall dark trunks under drooping blue-green tiers, ferns, pale glowing caps at the roots, and a flagstone path with
 * lanterns from the Deer Trail mouth past the pool to the falls. Everything instanced: 7 draw calls, ~9k triangles,
 * shown only within 150 m. Trunks are solid (treeSolids "hush").
 */
export const HUSH_PATH: [number, number][] = [
  [-146, -229],
  [-158, -234],
  [-172, -238.5],
  [-186, -239],
  [-197, -237.5],
  [-208, -238],
  [-214, -233.5],
];

export function seeded(n: number) {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
function segD(x: number, z: number, pts: [number, number][]) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}
/** Free ground for a trunk or fern: not the pool, stream, path, falls cliff, south log gap or the mouth rocks. */
function free(x: number, z: number, pad: number) {
  if (Math.hypot(x - HUSH_POOL.x, z - HUSH_POOL.z) < HUSH_POOL.r + 2 + pad) return false;
  if (segD(x, z, STREAM) < 2.2 + pad) return false;
  if (segD(x, z, HUSH_PATH) < 2.4 + pad) return false;
  if (x < HUSH_FALLS.x + 3.5 && Math.abs(z - HUSH_FALLS.z) < 9) return false;
  if (Math.abs(x - HUSH.x) < 6 && z < HUSH.z - 30) return false;
  if (x > -156 && Math.abs(z + 228) < 8) return false;
  return true;
}

/** Look pass 3f: a real fern (was an open cone): seven arching fronds, each a rachis with saw-tooth leaflets
 *  that shrink to the tip. Both faces are built, so the instanced Lambert needs no DoubleSide. */
const FERN = fernGeo();
function fernGeo() {
  const pos: number[] = [];
  const nrm: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => {
    const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
    const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    // lean the normals up, so fronds light like foliage instead of flickering facets
    const n = [nx / l * 0.5, ny / l * 0.5 + 0.5, nz / l * 0.5];
    for (const v of [a, b, c, a, c, b]) { pos.push(v[0]!, v[1]!, v[2]!); nrm.push(n[0]!, n[1]!, n[2]!); }
  };
  const FR = 9, SEG = 15;
  for (let f = 0; f < FR; f++) {
    const yaw = (f / FR) * Math.PI * 2 + Math.sin(f * 2.7) * 0.3;
    const L = 0.62 + 0.14 * Math.sin(f * 1.9);
    const rise = 0.5 + 0.12 * Math.cos(f * 2.3);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const at = (u: number, side: number, w: number, fwd: number) => {
      const r = u * L + fwd;
      const y = rise * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.72) - u * u * 0.18;
      return [cy * r - sy * side * w, y + w * 0.12, sy * r + cy * side * w];
    };
    for (let k = 0; k < SEG; k++) {
      const u0 = k / SEG, u1 = (k + 1) / SEG;
      const w = 0.12 * Math.sin(Math.PI * Math.min(1, u0 * 0.9 + 0.12)) * (1 - u0 * 0.35);
      // separate leaflets (a small gap between each), angled toward the tip
      for (const side of [-1, 1]) tri(at(u0, 0, 0, 0), at(u0 + (u1 - u0) * 0.8, 0, 0, 0), at(u1, side, w, 0.03));
      tri(at(u0, -1, 0.008, 0), at(u1, 1, 0.008, 0), at(u1, -1, 0.008, 0));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.computeBoundingSphere();
  return g;
}
const CAP = new THREE.SphereGeometry(0.22, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
const SLAB = new THREE.CylinderGeometry(0.55, 0.6, 0.08, 7);
// Look pass 3g: a turned wooden post with a crook at the top, and a round glass lantern hung from it (were a square
// stick under a glowing cube).
const POST = (() => {
  const pr: [number, number][] = [[0.0, 0], [0.085, 0], [0.075, 0.08], [0.06, 0.25], [0.055, 1.1], [0.065, 1.2], [0.05, 1.3], [0.0, 1.32]];
  return new THREE.LatheGeometry(pr.map(([r, h]) => new THREE.Vector2(r, h)), 9);
})();
const LAMP = (() => {
  const pr: [number, number][] = [[0.0, -0.17], [0.07, -0.16], [0.12, -0.08], [0.135, 0.02], [0.11, 0.1], [0.06, 0.14], [0.075, 0.16], [0.03, 0.2], [0.0, 0.21]];
  return new THREE.LatheGeometry(pr.map(([r, h]) => new THREE.Vector2(r, h)), 12);
})();

export type Inst = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; rx?: number; rz?: number; c?: string };

function useLayout() {
  return useMemo(() => {
    const rnd = seeded(116);
    const trunks: Inst[] = [];
    const tiers: Inst[] = [];
    const ferns: Inst[] = [];
    const caps: Inst[] = [];
    const solids: { x: number; z: number; r: number }[] = [];
    for (let tries = 0; tries < 900 && trunks.length < 64; tries++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 54;
      const x = HUSH.x + Math.cos(a) * d;
      const z = HUSH.z + Math.sin(a) * d;
      if (!free(x, z, 0.6)) continue;
      if (trunks.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
      const y = heightAt(x, z);
      const s = 0.85 + rnd() * 0.5;
      const h = (7 + rnd() * 4.5) * s;
      trunks.push({ x, y: y - 0.2, z, sx: s, sy: h, sz: s, ry: rnd() * 6 });
      solids.push({ x, z, r: 0.44 * s + 0.1 });
      const tone = rnd();
      // Three drooping tiers, widest lowest, hung from the top third of the trunk.
      for (let k = 0; k < 3; k++) {
        const w = (2.6 - k * 0.65) * s * (0.9 + rnd() * 0.2);
        tiers.push({ x, y: y + h * (0.52 + k * 0.17), z, sx: w, sy: (2.4 - k * 0.3) * s, sz: w, ry: rnd() * 6, c: tone > 0.6 ? (k === 2 ? "#3c6e60" : "#2c5a50") : tone > 0.25 ? (k === 2 ? "#36665e" : "#24493f") : "#2a4f55" });
      }
      // Glowing caps and ferns gather at the roots.
      const nc = rnd() < 0.55 ? 2 + Math.floor(rnd() * 3) : 0;
      for (let k = 0; k < nc; k++) {
        const ca = rnd() * 6.28;
        const cr = 0.6 + rnd() * 0.7;
        const cx = x + Math.cos(ca) * cr;
        const cz = z + Math.sin(ca) * cr;
        const cs = 0.8 + rnd() * 0.7;
        caps.push({ x: cx, y: heightAt(cx, cz) + 0.02, z: cz, sx: cs, sy: cs * 0.8, sz: cs, ry: 0 });
      }
    }
    for (let tries = 0; tries < 1400 && ferns.length < 240; tries++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 56;
      const x = HUSH.x + Math.cos(a) * d;
      const z = HUSH.z + Math.sin(a) * d;
      if (!free(x, z, -0.8)) continue;
      const s = 0.7 + rnd() * 0.9;
      ferns.push({ x, y: heightAt(x, z) - 0.05, z, sx: s, sy: s * (0.8 + rnd() * 0.6), sz: s, ry: rnd() * 6, c: rnd() > 0.5 ? "#3d6a4a" : "#4a7a52" });
    }
    const slabs: Inst[] = [];
    const posts: Inst[] = [];
    let run = 0;
    for (let i = 0; i < HUSH_PATH.length - 1; i++) {
      const a = HUSH_PATH[i]!;
      const b = HUSH_PATH[i + 1]!;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s += 1.35) {
        const t = s / L;
        const side = (rnd() - 0.5) * 0.7;
        const nx = -(b[1] - a[1]) / L;
        const nz = (b[0] - a[0]) / L;
        const x = a[0] + (b[0] - a[0]) * t + nx * side;
        const z = a[1] + (b[1] - a[1]) * t + nz * side;
        const sc = 0.8 + rnd() * 0.45;
        slabs.push({ x, y: heightAt(x, z) + 0.03, z, sx: sc, sy: 1, sz: sc * (0.8 + rnd() * 0.3), ry: rnd() * 6 });
        run += 1.35;
        if (run >= 9) {
          run = 0;
          const px = x + nx * 1.5;
          const pz = z + nz * 1.5;
          posts.push({ x: px, y: heightAt(px, pz), z: pz, sx: 1, sy: 1, sz: 1, ry: 0 });
        }
      }
    }
    return { trunks, tiers, ferns, caps, slabs, posts, solids };
  }, []);
}

export function Instanced({ geo, list, color, basic, cast, receive, lift = 0, vertexColors, doubleSide, name, fill, rainPlants }: { geo: THREE.BufferGeometry; list: Inst[]; color: string; basic?: boolean; cast?: boolean; receive?: boolean; lift?: number; vertexColors?: boolean; doubleSide?: boolean; name?: string; fill?: number; rainPlants?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => {
    const opts: THREE.MeshLambertMaterialParameters = { color, vertexColors: !!vertexColors, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide };
    const m = basic ? new THREE.MeshBasicMaterial(opts) : new THREE.MeshLambertMaterial(opts);
    if (!basic && fill && fill > 0) {
      const patch = shadeFillPatch(fill);
      (m as THREE.MeshLambertMaterial).onBeforeCompile = (sh) => patch(sh);
    }
    if (rainPlants && !basic) makeWetPlantMaterial(m, "flower");
    return m;
  }, [basic, color, vertexColors, doubleSide, fill, rainPlants]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    if (name) m.name = name;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y + lift, p.z);
      o.rotation.set(p.rx ?? 0, p.ry, p.rz ?? 0);
      o.scale.set(p.sx, p.sy, p.sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (p.c) m.setColorAt(i, c.set(p.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) {
      m.instanceColor.needsUpdate = true;
      mat.needsUpdate = true;
    }
    m.computeBoundingSphere();
  }, [list, lift, mat]);
  if (!list.length) return null;
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} castShadow={cast} receiveShadow={receive ?? !basic} />;
}

/** Look pass 3c: the hush wood's trees are lush pines (were a cylinder trunk under three cones), tinted blue-green.
 *  The shared tree material dithers trunks and boughs on the camera-to-hero sight line, so nothing hides him. */
const HUSH_TINT: Record<string, string> = { "#2c5a50": "#c4eadc", "#24493f": "#b0d6c8", "#2a4f55": "#b4d6e0" };
function hushPines(trunks: Inst[], tiers: Inst[]): PineSpot[] {
  return trunks.map((t, i) => {
    const top = tiers[i * 3 + 2]!;
    const h = top.y + top.sy - t.y;
    return { x: t.x, y: t.y + 0.1, z: t.z, s: 1.25 * t.sx, sy: h / 7.6, ry: t.ry, tint: HUSH_TINT[tiers[i * 3]!.c ?? ""] ?? "#bce0d4" };
  });
}

export function HushWood() {
  const lay = useLayout();
  const pines = useMemo(() => hushPines(lay.trunks, lay.tiers), [lay]);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    // NUM-135: the hush pines are pines: climb to the top and hold on there.
    treeSolids.set(
      "hush",
      lay.solids.map((s, i) => {
        const p = pines[i];
        return p ? { ...s, pine: true, h: treeTop("pine", (i * 7 + 3) % PINE_VARIANTS) * (p.sy ?? p.s) + (p.y - heightAt(p.x, p.z)) } : s;
      }),
    );
    return () => void treeSolids.delete("hush");
  }, [lay]);
  useFrame(() => {
    if (group.current) group.current.visible = !live.house && Math.hypot(live.x - HUSH.x, live.z - HUSH.z) < 150;
  });
  return (
    <group ref={group}>
      <LushPines spots={pines} name="hush" />
      <Instanced geo={FERN} list={lay.ferns} color="#ffffff" />
      <Instanced geo={CAP} list={lay.caps} color="#9ff0dc" basic />
      <Instanced geo={SLAB} list={lay.slabs} color="#9c937e" />
      <Instanced geo={POST} list={lay.posts} color="#4a3a2c" />
      <Instanced geo={LAMP} list={lay.posts} color="#ffd890" basic lift={1.42} />
    </group>
  );
}

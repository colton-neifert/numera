// Run 177 MOSS_POLISH: soft-edge bumpy moss — yellowy/dark greens, taller grassy fuzz, fades into rock.
// Tops & shady north of boulders, cliff bases, tree roots, wet banks. Not on signs, houses, fences or new wood.
import { useMemo } from "react";
import * as THREE from "three";
import { heightAt, ROCKS, rockGone, rockRadius, treeSolids, pondU } from "./field";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, ellipseR } from "./ridgeData";
import { useDisposable } from "./useDisposable";

type Patch = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; ci: number; fuzz: boolean };

const GREENS = [0x3a5a28, 0x4a6a30, 0x5a7a32, 0x2a6a4a, 0x6a8a38, 0x3a7a55, 0x4a5a28, 0x5a8a40, 0x7a9a30, 0x8aaa28, 0x2a4a20, 0x1a3a18, 0x6a7a28];

function bumpyDisk() {
  // Soft-edged bumpy dome: rim flattens toward 0 so moss fades into rock (Payton soft edges)
  const g = new THREE.SphereGeometry(0.5, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z) / 0.5; // 0 center → 1 rim
    const edge = Math.max(0, 1 - r * r); // soft falloff
    const n = 1 + 0.16 * Math.sin(x * 17.1 + z * 13.7) + 0.10 * Math.sin(x * 31 + y * 19) + 0.06 * Math.sin(z * 41);
    const h = (0.38 + 0.28 * n) * edge * edge; // thinner + flatter at rim
    p.setXYZ(i, x * (0.92 + 0.08 * n), y < 0.02 ? 0.01 : h, z * (0.92 + 0.08 * n));
  }
  g.computeVertexNormals();
  return g;
}

/** Tiny short blades (3 crossed triangles) for moss fuzz — very cheap. */
function fuzzGeo() {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  for (let b = 0; b < 3; b++) {
    const yaw = (b / 3) * Math.PI;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const base = pos.length / 3;
    const h = 0.20, w = 0.016; // slightly taller grassy blades (Payton fuzzy)
    pos.push(-w * c, 0, -w * s, w * c, 0, w * s, 0.02 * s, h, -0.02 * c);
    nrm.push(s, 0.4, -c, s, 0.4, -c, s, 0.6, -c);
    idx.push(base, base + 1, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function buildPatches(): Patch[] {
  const out: Patch[] = [];
  let seed = 91;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const push = (p: Omit<Patch, "fuzz" | "ci"> & { ci?: number; fuzz?: boolean }) => {
    const thick = p.sx * p.sz > 0.14;
    out.push({
      ...p,
      ci: p.ci ?? Math.floor(rnd() * GREENS.length),
      fuzz: p.fuzz ?? (thick && rnd() > 0.28),
    });
  };
  // Cap boulder moss — densest visual win, iPad-safe
  let nRock = 0;
  for (const r of ROCKS) {
    if (nRock > 280) break;
    if (rockGone(r.x, r.z)) continue;
    const rad = rockRadius(r.s);
    if (rad < 0.85) continue;
    const topY = heightAt(r.x, r.z) + rad * 0.55;
    const nt = 1 + Math.floor(rnd() * 2);
    for (let i = 0; i < nt; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * rad * 0.35;
      push({
        x: r.x + Math.cos(a) * d, y: topY + 0.02, z: r.z + Math.sin(a) * d,
        sx: 0.28 + rnd() * 0.35, sy: 0.1 + rnd() * 0.08, sz: 0.24 + rnd() * 0.32, ry: rnd() * 6,
      });
      nRock++;
    }
    if (rnd() > 0.45) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 0.9;
      push({
        x: r.x + Math.cos(a) * rad * 0.7,
        y: heightAt(r.x, r.z) + rad * (0.15 + rnd() * 0.3),
        z: r.z + Math.sin(a) * rad * 0.7,
        sx: 0.22 + rnd() * 0.28, sy: 0.09 + rnd() * 0.07, sz: 0.2 + rnd() * 0.25,
        ry: a + Math.PI / 2,
      });
      nRock++;
    }
  }
  let nTree = 0;
  for (const list of treeSolids.values()) {
    for (const tr of list) {
      if (nTree > 160) break;
      if (rnd() > 0.5) continue;
      const a = rnd() * Math.PI * 2;
      push({
        x: tr.x + Math.cos(a) * (tr.r + 0.15 + rnd() * 0.3),
        y: heightAt(tr.x, tr.z) + 0.04,
        z: tr.z + Math.sin(a) * (tr.r + 0.15 + rnd() * 0.3),
        sx: 0.22 + rnd() * 0.25, sy: 0.07 + rnd() * 0.05, sz: 0.2 + rnd() * 0.22, ry: rnd() * 6,
      });
      nTree++;
    }
  }
  // Cliff feet — sparse samples
  for (let i = 0; i < 55; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
    const d = rad - (1.5 + rnd() * 4.5);
    const x = RIDGE_C.x + Math.cos(a) * d;
    const z = RIDGE_C.z + Math.sin(a) * d;
    push({
      x, y: heightAt(x, z) + 0.04 + rnd() * 0.25, z,
      sx: 0.32 + rnd() * 0.45, sy: 0.09 + rnd() * 0.08, sz: 0.28 + rnd() * 0.4,
      ry: a + Math.PI / 2,
    });
  }
  for (let i = 0; i < 28; i++) {
    const a = rnd() * Math.PI * 2;
    const x = -104 + Math.cos(a) * (8 + rnd() * 6);
    const z = -176 + Math.sin(a) * (8 + rnd() * 6);
    if (pondU(x, z) <= 0) continue;
    push({
      x, y: heightAt(x, z) + 0.03, z,
      sx: 0.26 + rnd() * 0.3, sy: 0.07 + rnd() * 0.05, sz: 0.24 + rnd() * 0.28, ry: rnd() * 6,
    });
  }
  return out;
}

export function MossPatches() {
  const geo = useDisposable(bumpyDisk, []);
  const fuzz = useDisposable(fuzzGeo, []);
  const patches = useMemo(buildPatches, []);
  const byColor = useMemo(() => {
    const m = new Map<number, Patch[]>();
    for (const p of patches) {
      const list = m.get(p.ci) ?? [];
      list.push(p);
      m.set(p.ci, list);
    }
    return [...m.entries()];
  }, [patches]);
  const fuzzList = useMemo(() => patches.filter((p) => p.fuzz), [patches]);
  return (
    <group name="moss-patches">
      {byColor.map(([ci, list]) => (
        <MossInst key={ci} color={GREENS[ci]!} list={list} geo={geo} />
      ))}
      <FuzzInst list={fuzzList} geo={fuzz} />
    </group>
  );
}

function MossInst({ color, list, geo }: { color: number; list: Patch[]; geo: THREE.BufferGeometry }) {
  const { mesh, mat } = useMemo(() => {
    const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(0.12 + (i % 5) * 0.04, p.ry, (i % 3) * 0.07 - 0.07);
      o.scale.set(p.sx, p.sy, p.sz);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = true;
    im.castShadow = false;
    im.receiveShadow = true;
    return { mesh: im, mat };
  }, [list, geo, color]);
  // dispose mat with mesh via R3F — attach nothing; material already on mesh
  useMemo(() => () => mat.dispose(), [mat]);
  return <primitive object={mesh} />;
}

function FuzzInst({ list, geo }: { list: Patch[]; geo: THREE.BufferGeometry }) {
  const mesh = useMemo(() => {
    if (!list.length) return null;
    const n = Math.min(list.length * 3, 1200);
    const mat = new THREE.MeshLambertMaterial({ color: 0x4a7a32, flatShading: true, side: THREE.DoubleSide });
    const im = new THREE.InstancedMesh(geo, mat, n);
    const o = new THREE.Object3D();
    let k = 0;
    for (const p of list) {
      for (let j = 0; j < 3 && k < n; j++, k++) {
        const a = p.ry + j * 1.7 + k * 0.3;
        o.position.set(
          p.x + Math.cos(a) * p.sx * 0.22,
          p.y + p.sy * 0.6,
          p.z + Math.sin(a) * p.sz * 0.22,
        );
        o.rotation.set(0.08, a, j ? 0.18 : -0.14);
        const s = 0.75 + (k % 3) * 0.12;
        o.scale.set(s, s * (0.95 + (k % 2) * 0.2), s);
        o.updateMatrix();
        im.setMatrixAt(k, o.matrix);
      }
    }
    im.count = k;
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = true;
    im.castShadow = false;
    return im;
  }, [list, geo]);
  if (!mesh) return null;
  return <primitive object={mesh} />;
}

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, pondU, pathU } from "./field";
import { live } from "./live";
import { useDisposable } from "./useDisposable";
import { softDot } from "./softDot";

/**
 * Butterflies over flower patches by day, fireflies by night, around the hero only.
 * Patches are 12 m grid cells picked by a hash (so they stay put as you walk); only cells within ~30 m
 * are filled, and one instanced draw (butterflies) + one Points draw (fireflies) covers everything.
 */
const CELL = 12;
const BF = 24;
const FF = 40;
const R = 2; // cells each side -> 5x5 window, ~30 m

function hash(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function patchOk(x: number, z: number) {
  return pondU(x, z) < 0.05 && pathU(x, z) < 0.5;
}

/** Small field butterfly: thin body, two pairs of rounded scalloped wings. Vertex colours hold the
 *  dark rim / spots / cream dots; instance colour washes the wing (orange, pale yellow, blue). */
function butterflyGeo() {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const push = (x: number, y: number, z: number, r: number, g: number, b: number) => {
    pos.push(x, y, z);
    col.push(r, g, b);
    return pos.length / 3 - 1;
  };
  // Body along +z (head forward): thorax, tapered abdomen, tiny head nub. No spheres.
  const body = (z0: number, z1: number, w0: number, w1: number, y: number, r: number, g: number, b: number) => {
    const a = push(-w0, y, z0, r, g, b);
    const c = push(w0, y, z0, r, g, b);
    const d = push(w1, y, z1, r, g, b);
    const e = push(-w1, y, z1, r, g, b);
    const up = push(0, y + Math.max(w0, w1) * 1.1, (z0 + z1) * 0.5, r, g, b);
    idx.push(a, c, d, a, d, e, a, c, up, c, d, up, d, e, up, e, a, up);
  };
  body(-0.055, 0.01, 0.007, 0.01, 0.004, 0.14, 0.1, 0.07);
  body(0.01, 0.045, 0.01, 0.006, 0.005, 0.16, 0.12, 0.08);
  body(0.045, 0.062, 0.006, 0.004, 0.006, 0.12, 0.09, 0.06);
  // Antennae
  for (const s of [-1, 1]) {
    const b0 = push(s * 0.004, 0.01, 0.06, 0.12, 0.1, 0.08);
    const b1 = push(s * 0.018, 0.028, 0.08, 0.12, 0.1, 0.08);
    const b2 = push(s * 0.026, 0.034, 0.09, 0.12, 0.1, 0.08);
    idx.push(b0, b1, b2);
  }
  const wing = (side: number, kind: 0 | 1) => {
    const rings = 4;
    const segs = 8;
    const span = kind === 0 ? 0.125 : 0.09;
    const chord = kind === 0 ? 0.1 : 0.085;
    const z0 = kind === 0 ? 0.012 : -0.012;
    const zBias = kind === 0 ? 0.028 : -0.032;
    const rows: number[][] = [];
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const row: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const u = j / segs;
        const plan = 0.7 + 0.3 * Math.sin(u * Math.PI);
        let rad = span * t * plan;
        if (t > 0.82) {
          const waves = kind === 0 ? 5 : 4;
          const scallop = 1 - 0.1 * (0.5 - 0.5 * Math.cos(u * waves * Math.PI * 2 + 0.4)) * ((t - 0.82) / 0.18);
          rad *= scallop;
        }
        const x = side * (0.008 + rad);
        const z = z0 + zBias + (u - 0.45) * chord * (0.65 + 0.35 * t);
        const y = 0.006 + t * 0.014 + t * t * 0.006 - Math.abs(u - 0.5) * t * 0.012;
        let r = 1, g = 1, b = 1;
        if (t > 0.78 || u < 0.07 || u > 0.93) {
          r = 0.12;
          g = 0.09;
          b = 0.07;
        }
        if (t < 0.22) {
          r *= 0.55;
          g *= 0.48;
          b *= 0.4;
        }
        if (kind === 0 && t > 0.42 && t < 0.68 && Math.abs(u - 0.34) < 0.08) {
          r = g = b = 0.13;
        }
        if (kind === 1 && t > 0.4 && t < 0.66 && Math.abs(u - 0.58) < 0.08) {
          r = g = b = 0.13;
        }
        if (t > 0.88 && (Math.abs(u - 0.22) < 0.055 || Math.abs(u - 0.5) < 0.055 || Math.abs(u - 0.78) < 0.055)) {
          r = 1.2;
          g = 1.15;
          b = 1.05;
        }
        row.push(push(x, y, z, r, g, b));
      }
      rows.push(row);
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segs; j++) {
        const a = rows[i]![j]!, b = rows[i]![j + 1]!, c = rows[i + 1]![j]!, d = rows[i + 1]![j + 1]!;
        if (side > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
  };
  wing(1, 0);
  wing(1, 1);
  wing(-1, 0);
  wing(-1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function AmbientBugs() {
  const bf = useRef<THREE.InstancedMesh>(null);
  const ff = useRef<THREE.Points>(null);
  const uTime = useMemo(() => ({ value: 0 }), []);
  const wing = useDisposable(butterflyGeo, []);
  const ffGeo = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FF * 3), 3));
    return g;
  }, []);
  const bfMat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => "ambient-bf-wings";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
          float bfWingN = step(0.014, abs(position.x));
          float bfAN = sign(position.x) * sin(uTime * 10.0 + instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7) * 0.55 * bfWingN;
          float bfCN = cos(bfAN), bfSN = sin(bfAN);
          objectNormal = vec3(objectNormal.x * bfCN - objectNormal.y * bfSN, objectNormal.x * bfSN + objectNormal.y * bfCN, objectNormal.z);`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float bfWing = step(0.014, abs(position.x));
          float bfA = sign(position.x) * sin(uTime * 10.0 + instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7) * 0.55 * bfWing;
          float bfC = cos(bfA), bfS = sin(bfA);
          transformed = vec3(transformed.x * bfC - transformed.y * bfS, transformed.x * bfS + transformed.y * bfC, transformed.z);`,
        );
    };
    return m;
  }, [uTime]);
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color(), cols: ["#e07a28", "#e8c84a", "#5a7ec8", "#e8a030", "#c9d46a"] }), []);
  const anchors = useRef<{ x: number; z: number; s: number }[]>([]);
  const cellKey = useRef("");
  useFrame(({ clock }) => {
    const out = !!live.house || live.cave || live.dungeon;
    const night = live.dusk > 0.5;
    const t = clock.elapsedTime;
    uTime.value = t;
    // Rebuild the patch list only when the hero crosses a cell.
    const cx = Math.floor(live.x / CELL);
    const cz = Math.floor(live.z / CELL);
    const key = `${cx},${cz}`;
    if (key !== cellKey.current) {
      cellKey.current = key;
      const a: { x: number; z: number; s: number }[] = [];
      for (let ix = cx - R; ix <= cx + R; ix++)
        for (let iz = cz - R; iz <= cz + R; iz++) {
          const h = hash(ix, iz);
          if (h > 0.42) continue;
          const x = (ix + 0.2 + hash(iz, ix) * 0.6) * CELL;
          const z = (iz + 0.2 + hash(ix + 7, iz - 3) * 0.6) * CELL;
          if (patchOk(x, z)) a.push({ x, z, s: h * 100 });
        }
      anchors.current = a;
    }
    const A = anchors.current;
    if (bf.current) {
      const m = bf.current;
      const show = !out && !night && live.dusk < 0.35 && A.length > 0;
      m.visible = show;
      if (show) {
        let k = 0;
        for (let i = 0; i < BF && A.length; i++) {
          const an = A[i % A.length]!;
          const d = Math.hypot(an.x - live.x, an.z - live.z);
          if (d > 30) continue;
          const p = an.s + i * 2.37;
          const a = t * (0.38 + (i % 3) * 0.1) + p;
          const x = an.x + Math.sin(a) * 2.0 + Math.sin(a * 2.3) * 0.5;
          const z = an.z + Math.cos(a * 0.8) * 1.7;
          const y = heightAt(x, z) + 0.5 + Math.sin(t * 1.8 + p) * 0.22 + (i % 4) * 0.1;
          const o = tmp.o;
          o.position.set(x, y, z);
          o.rotation.set(0.12 + Math.sin(t * 1.4 + p) * 0.08, Math.atan2(Math.cos(a), -Math.sin(a) * 0.8), Math.sin(t * 1.1 + p) * 0.12);
          const sz = 0.92 + (i % 5) * 0.05;
          o.scale.set(sz, sz, sz);
          o.updateMatrix();
          m.setMatrixAt(k, o.matrix);
          tmp.c.set(tmp.cols[i % tmp.cols.length]!);
          m.setColorAt(k, tmp.c);
          k++;
        }
        m.count = k;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    if (ff.current) {
      const show = !out && night && A.length > 0;
      ff.current.visible = show;
      if (show) {
        const arr = ffGeo.attributes.position.array as Float32Array;
        let k = 0;
        for (let i = 0; i < FF; i++) {
          const an = A[i % A.length]!;
          if (Math.hypot(an.x - live.x, an.z - live.z) > 30) continue;
          const p = an.s + i * 1.91;
          const a = t * 0.3 + p;
          const x = an.x + Math.sin(a) * 3.5 + Math.cos(a * 1.7) * 1.2;
          const z = an.z + Math.cos(a * 0.9) * 3.2;
          arr[k * 3] = x;
          arr[k * 3 + 1] = heightAt(x, z) + 0.6 + Math.sin(a * 1.6 + i) * 0.45;
          arr[k * 3 + 2] = z;
          k++;
        }
        ffGeo.setDrawRange(0, k);
        ffGeo.attributes.position.needsUpdate = true;
        // Slow shared pulse so the swarm blinks rather than sits.
        (ff.current.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(t * 2.1) * 0.3;
      }
    }
  });
  return (
    <group>
      <instancedMesh name="ambientButterflies" ref={bf} args={[wing, bfMat, BF]} frustumCulled={false} visible={false} />
      <points ref={ff} geometry={ffGeo} frustumCulled={false} visible={false}>
        <pointsMaterial map={softDot()} color="#e4f890" size={0.32} sizeAttenuation transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

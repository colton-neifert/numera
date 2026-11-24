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

export function AmbientBugs() {
  const bf = useRef<THREE.InstancedMesh>(null);
  const ff = useRef<THREE.Points>(null);
  const wing = useDisposable(() => {
    // Two wings sharing the body line (x=0), each a little triangle fan.
    const g = new THREE.BufferGeometry();
    const p = [0, 0, -0.045, 0.17, 0, -0.09, 0.14, 0, 0.075, 0, 0, -0.045, -0.17, 0, -0.09, -0.14, 0, 0.075];
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const ffGeo = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FF * 3), 3));
    return g;
  }, []);
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color(), cols: ["#f4e8a0", "#e8d0f0", "#f0a040", "#ffffff", "#a8c8f0"] }), []);
  const anchors = useRef<{ x: number; z: number; s: number }[]>([]);
  const cellKey = useRef("");
  useFrame(({ clock }) => {
    const out = !!live.house || live.cave || live.dungeon;
    const night = live.dusk > 0.5;
    const t = clock.elapsedTime;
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
          const a = t * (0.45 + (i % 3) * 0.12) + p;
          const x = an.x + Math.sin(a) * 2.2 + Math.sin(a * 2.7) * 0.6;
          const z = an.z + Math.cos(a * 0.8) * 1.9;
          const y = heightAt(x, z) + 0.55 + Math.sin(t * 2.2 + p) * 0.25 + (i % 4) * 0.12;
          const o = tmp.o;
          o.position.set(x, y, z);
          o.rotation.set(0, Math.atan2(Math.cos(a), -Math.sin(a) * 0.8), 0);
          const flap = Math.abs(Math.sin(t * 14 + p));
          o.scale.set(0.25 + flap * 0.85, 1, 1);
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
      <instancedMesh ref={bf} args={[wing, undefined, BF]} frustumCulled={false} visible={false}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>
      <points ref={ff} geometry={ffGeo} frustumCulled={false} visible={false}>
        <pointsMaterial map={softDot()} color="#e4f890" size={0.32} sizeAttenuation transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

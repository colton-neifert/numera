import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "../field";
import { live } from "../live";
import { FOOT_N, footU } from "../rockMat";

/**
 * Look pass 3g: keeps the rock shader's ground-height patch (footU) centred on the camera, High only. A new patch is
 * filled a few rows a frame into a staging array and swapped in whole, so there is never a half-built frame.
 */
const SIZE = 256;
export function RockFootClock() {
  const st = useRef({ cx: Infinity, cz: Infinity, row: -1, x0: 0, z0: 0, buf: new Float32Array(FOOT_N * FOOT_N) });
  useEffect(() => {
    const data = new Uint16Array(FOOT_N * FOOT_N);
    const t = new THREE.DataTexture(data, FOOT_N, FOOT_N, THREE.RedFormat, THREE.HalfFloatType);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    footU.uFootTex.value = t;
    return () => {
      footU.uFootOn.value = 0;
      footU.uFootTex.value = null;
      t.dispose();
    };
  }, []);
  useFrame(({ camera }) => {
    const t = footU.uFootTex.value;
    if (!t || live.quality !== "high" || live.house || live.dungeon) return;
    const s = st.current;
    const cx = camera.position.x, cz = camera.position.z;
    if (s.row < 0) {
      if (Math.hypot(cx - s.cx, cz - s.cz) < 56) return;
      s.cx = cx;
      s.cz = cz;
      s.x0 = Math.round(cx / 8) * 8 - SIZE / 2;
      s.z0 = Math.round(cz / 8) * 8 - SIZE / 2;
      s.row = 0;
    }
    const step = SIZE / FOOT_N;
    const t0 = performance.now();
    while (s.row < FOOT_N && (performance.now() - t0 < 1.5 || live.shotCam)) {
      // texel centres: uv (i + 0.5) / N maps to x0 + (i + 0.5) * step
      const z = s.z0 + (s.row + 0.5) * step;
      for (let i = 0; i < FOOT_N; i++) s.buf[s.row * FOOT_N + i] = heightAt(s.x0 + (i + 0.5) * step, z);
      s.row++;
    }
    if (s.row < FOOT_N) return;
    const data = t.image.data as Uint16Array;
    for (let i = 0; i < data.length; i++) data[i] = THREE.DataUtils.toHalfFloat(s.buf[i]!);
    t.needsUpdate = true;
    footU.uFootO.value.set(s.x0, s.z0, SIZE);
    footU.uFootOn.value = 1;
    s.row = -1;
  });
  return null;
}

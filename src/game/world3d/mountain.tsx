import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 158 BUG19 (Payton): the far mountains were single smooth cones (a pink pyramid in the dusk sky). This is a
 * faceted range: a broken main peak with jagged ridgelines, two shoulder peaks, darker rock faces and a snow cap.
 * Unit size (radius 1, height 1, base at y 0); scale it. Cached per seed; vertex colours, flat shaded.
 */
const cache = new Map<string, THREE.BufferGeometry>();
function rnd(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function peak(seed: number, r: number, h: number, ox: number, oz: number, rock: THREE.Color, snow: THREE.Color, snowLine: number) {
  const g = new THREE.ConeGeometry(r, h, 9, 5).toNonIndexed();
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y + h / 2) / h; // 0 base .. 1 tip
    const a = Math.atan2(z, x);
    const k = Math.round(a * 4) + Math.round(t * 10) * 17;
    const j = 1 + (rnd(seed + k) - 0.5) * 0.34 * (1 - t * 0.5);
    p.setXYZ(i, x * j + ox, y + h / 2 + (t > 0.05 && t < 0.98 ? (rnd(seed * 3 + k) - 0.5) * h * 0.07 : 0), z * j + oz);
  }
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3);
  for (let f = 0; f < p.count; f += 3) {
    const yMid = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3;
    const c = yMid > snowLine * (0.92 + rnd(seed + f) * 0.14) ? snow : rock.clone().multiplyScalar(0.8 + rnd(seed + f * 1.7) * 0.32);
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (f + v) * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}
export function mountainGeo(seed: number, rockHex = "#8a94a4", snowHex = "#f2f2ee") {
  const key = `${seed}:${rockHex}:${snowHex}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rock = new THREE.Color(rockHex);
  const snow = new THREE.Color(snowHex);
  const parts = [
    peak(seed, 1, 1, 0, 0, rock, snow, 0.76),
    peak(seed + 9, 0.62, 0.68, -0.62 - rnd(seed) * 0.2, 0.12, rock, snow, 0.56),
    peak(seed + 17, 0.55, 0.56 + rnd(seed + 2) * 0.12, 0.66, -0.1, rock, snow, 0.5),
  ];
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  cache.set(key, g);
  return g;
}

export function Mountain({ seed, r, h, position, rotation = 0, rock, snow, fog = true }: { seed: number; snow?: string; r: number; h: number; position: [number, number, number]; rotation?: number; rock?: string; fog?: boolean }) {
  const geo = useMemo(() => mountainGeo(seed, rock, snow), [seed, rock, snow]);
  return (
    <mesh geometry={geo} position={position} rotation={[0, rotation, 0]} scale={[r, h, r]}>
      <meshLambertMaterial vertexColors flatShading fog={fog} />
    </mesh>
  );
}

// Run 158 b25 SLED_IGLOO: a snowy rock cliff closes off the back of the Sled Hill top pad, and an igloo is built half
// into its face (block-cut snow dome, a short entrance tunnel, warm light inside the doorway). One merged cliff mesh.
import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rockGeo } from "./rockMat";
import { ISLAND_ON } from "./island/islandShape";
import { SLED, SLED_TOP, sledHeight } from "./sledShape";

/** The cliff face line (z) behind the top pad; everything north of it is rock. */
export const CLIFF_Z = SLED_TOP - 13;
// Run 158 b33 (Payton: entrances BIG and set halfway into the cliff): a 6.4 m dome whose centre sits on the face line,
// so its back half is buried in the rock.
export const IGLOO = { x: SLED.x - 15, z: CLIFF_Z + 0.4, r: 6.4 };

const h = (k: number) => {
  const s = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Keeps him out of the igloo dome and tunnel (circle push-out). */
export function collideIgloo(x: number, z: number) {
  const dx = x - IGLOO.x;
  const dz = z - IGLOO.z;
  const R = IGLOO.r + 1.2 + (dz > 0 ? Math.max(0, 1 - Math.abs(dx) / 3) * 2.6 : 0);
  const d = Math.hypot(dx, dz);
  if (d >= R || d < 1e-4) return null;
  return { x: IGLOO.x + (dx / d) * R, z: IGLOO.z + (dz / d) * R };
}

function blockTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c9d6e6";
  g.fillRect(0, 0, 256, 128);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const n = 16;
    const off = (r % 2) * 0.5;
    for (let i = -1; i < n; i++) {
      const x0 = ((i + off) / n) * 256;
      const y0 = (r / rows) * 128;
      const v = 236 + Math.floor(h(r * 31 + i) * 16);
      g.fillStyle = `rgb(${v - 6},${v - 1},${Math.min(255, v + 6)})`;
      g.fillRect(x0 + 1.5, y0 + 1.5, 256 / n - 3, 128 / rows - 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function SledIgloo() {
  const cliff = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const rock = new THREE.Color("#7c8898");
    const dark = new THREE.Color("#5f6a7a");
    const snow = new THREE.Color("#f2f6fc");
    const c = new THREE.Color();
    const add = (x: number, z: number, y: number, sx: number, sy: number, sz: number, ry: number, k: number) => {
      const g = rockGeo(1, k % 6).clone();
      g.deleteAttribute("uv");
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)));
      g.computeVertexNormals();
      const nrm = g.attributes.normal as THREE.BufferAttribute;
      const pos = g.attributes.position as THREE.BufferAttribute;
      const col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const ny = nrm.getY(i);
        const n = Math.sin(pos.getX(i) * 0.9 + pos.getZ(i) * 0.7) * 0.5 + 0.5;
        c.copy(dark).lerp(rock, n);
        if (ny > 0.55 - n * 0.15) c.copy(snow).lerp(rock, Math.max(0, 0.75 - ny) * 0.6);
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      parts.push(g);
    };
    let k = 0;
    // Front row: the face. Rocks near the igloo sit back so its dome stays half out of the face.
    for (let x = -54; x <= 54; x += 6.5) {
      const wx = SLED.x + x + (h(k) - 0.5) * 2;
      // Rocks beside the dome come forward and hug it so it reads as set into the face.
      const nearIg = Math.abs(wx - IGLOO.x) < IGLOO.r + 4;
      const zc = CLIFF_Z - 5.4 + (nearIg ? 0.9 : -h(k + 1) * 1.5);
      const y0 = sledHeight(wx, CLIFF_Z) - 1.5;
      add(wx, zc, y0 + 3, 5.6 + h(k + 2) * 1.5, 9 + h(k + 3) * 5, 5.8, h(k + 4) * 6.28, k);
      k += 5;
    }
    // Two shoulder rocks wrap the dome's sides so it sits in a notch of the face.
    for (const sd of [-1, 1]) {
      const wx = IGLOO.x + sd * (IGLOO.r + 1.4);
      add(wx, CLIFF_Z - 0.4, sledHeight(wx, CLIFF_Z + 2) + 1.2, 3.2, 4.6, 3.8, sd * 0.7, k);
      k += 3;
    }
    // Back rows: taller, stepping up so the skyline is rock, not sky over a flat edge.
    for (let x = -60; x <= 60; x += 8) {
      const wx = SLED.x + x + (h(k) - 0.5) * 3;
      add(wx, CLIFF_Z - 13 - h(k + 1) * 3, sledHeight(wx, CLIFF_Z) + 6, 7.5, 16 + h(k + 3) * 7, 7, h(k + 4) * 6.28, k);
      add(wx + 3, CLIFF_Z - 24, sledHeight(wx, CLIFF_Z) + 12, 9, 18 + h(k + 2) * 6, 8, h(k + 5) * 6.28, k + 1);
      k += 7;
    }
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    g.computeBoundingSphere();
    return g;
  }, []);
  const tex = useMemo(() => blockTexture(), []);
  const y0 = sledHeight(IGLOO.x, IGLOO.z + 3) - 0.15;
  const R = IGLOO.r;
  return (
    <group>
      {/* Island Plan Phase 3: the old back cliff boxed in a loading zone. On the surface the path walks up from the south, so the cliff is hidden (the igloo stays). */}
      {!ISLAND_ON && (
        <mesh geometry={cliff} receiveShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
      )}
      <group position={[IGLOO.x, y0, IGLOO.z]}>
        {/* The dome (a little taller than a half-sphere), its back half buried in the rock. */}
        <mesh scale={[1, 0.82, 1]}>
          <sphereGeometry args={[R, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshLambertMaterial map={tex} />
        </mesh>
        {/* A ridge of drifted snow where the dome meets the cliff. */}
        <mesh position={[0, R * 0.55, -R * 0.55]} rotation={[0.5, 0, 0]} scale={[1.25, 0.5, 0.7]}>
          <sphereGeometry args={[R * 0.75, 16, 8]} />
          <meshLambertMaterial color="#f4f8fd" />
        </mesh>
        {/* Entrance tunnel: a half-barrel of blocks facing the slope. */}
        <group position={[0, 0, R - 0.9]} scale={1.75}>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.8]}>
            <cylinderGeometry args={[1.25, 1.25, 1.8, 18, 1, true, Math.PI / 2, Math.PI]} />
            <meshLambertMaterial map={tex} side={THREE.DoubleSide} />
          </mesh>
          {/* The rim of blocks round the doorway. */}
          <mesh position={[0, 0, 1.72]}>
            <torusGeometry args={[1.25, 0.16, 6, 18, Math.PI]} />
            <meshLambertMaterial color="#e6eef8" />
          </mesh>
          {/* Doorway: warm lamplight deep inside. */}
          <mesh position={[0, 0, 0.75]}>
            <circleGeometry args={[1.22, 18, 0, Math.PI]} />
            <meshBasicMaterial color="#2c1b10" />
          </mesh>
          <mesh position={[0, 0.45, 0.77]}>
            <circleGeometry args={[0.55, 14]} />
            <meshBasicMaterial color="#ffb45a" transparent opacity={0.6} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.02, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.3, 1.8]} />
            <meshLambertMaterial color="#d9e3f0" />
          </mesh>
        </group>
        {/* A small vent block on top. */}
        <mesh position={[1.2, R * 0.82 - 0.1, 0.9]}>
          <cylinderGeometry args={[0.34, 0.42, 0.5, 10]} />
          <meshLambertMaterial color="#e9f0f9" />
        </mesh>
      </group>
    </group>
  );
}

import { useMemo } from "react";
import { rockGeo } from "./rockMat";
import * as THREE from "three";
import { sampleH } from "./lush/grid";
import { lamb } from "./mats";
import { seeded } from "./hushWood";

/**
 * Run 122: the secret cave west of the field arch (secretCave.tsx: a 20 m walled corridor, lid at +2.55, open east
 * end behind the cracked rock at (-113.2,-56)) stood in the open grass as a bare grey shoebox. This wraps it in a
 * grassy barrow hill with a rock face and a dark cave mouth at the east end, so it reads as "a hill with a cave".
 * Purely visual: the corridor walls/lid and their colliders are untouched. Front-side only, so from inside the
 * corridor the hill is culled away. Three draws (hill, face, boulders).
 */
const FACE_X = -113.9; // just east of the corridor walls' open ends (-114)
const CZ = -56;
const MOUTH_IN = 2.15; // corridor inner half-width (walls at z -58.6 / -53.4, 0.45 thick)
const LID = 2.55 + 0.2; // lid underside to above its top: the lintel starts here
const WEST = 27; // hill runs 27 m west of the face
const sm = (e0: number, e1: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
/** Height of the hill above ground: a flat-ish crown over the corridor, round shoulders, zero at the rim. */
function hillH(x: number, z: number) {
  const d = FACE_X - x; // 0 at the face, grows west
  const dz = Math.abs(z - CZ);
  const ax = 1 - sm(21.5, WEST, d);
  const az = 1 - sm(3.4, 7.8, dz);
  const crown = 3.5 + 1.1 * (1 - Math.min(1, dz / 3.4) ** 2) * (1 - sm(4, 20, d) * 0.35);
  return crown * ax * az;
}

function hillGeo() {
  const xs: number[] = [];
  for (let i = 0; i <= 18; i++) xs.push(FACE_X - (WEST * i) / 18);
  const zs = new Set<number>([CZ - MOUTH_IN, CZ + MOUTH_IN]);
  for (let i = 0; i <= 14; i++) zs.add(+(CZ - 7.8 + (15.6 * i) / 14).toFixed(3));
  const zl = [...zs].sort((a, b) => a - b);
  const rnd = seeded(122);
  const jit = new Map<string, number>();
  const J = (i: number, j: number) => {
    const k = `${i},${j}`;
    if (!jit.has(k)) jit.set(k, (rnd() - 0.5) * 0.5);
    return jit.get(k)!;
  };
  const top = (i: number, j: number) => {
    const x = xs[i]!;
    const z = zl[j]!;
    const h = hillH(x, z);
    return [x, sampleH(x, z) + (h > 0.05 ? h + J(i, j) * Math.min(1, h) : -0.12), z] as const;
  };
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const grass = ["#456e30", "#4c7634", "#40692c", "#507b37"]; // a touch over the field grass in the same light
  const tri = (a: readonly number[], b: readonly number[], d: readonly number[], hex: string) => {
    pos.push(...a, ...b, ...d);
    c.set(hex);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zl.length - 1; j++) {
      const a = top(i, j), b = top(i + 1, j), d = top(i, j + 1), e = top(i + 1, j + 1);
      const g1 = grass[Math.floor((Math.sin(i * 0.55 + j * 0.2) + Math.cos(j * 0.45 - i * 0.15) + 2) * 0.999)]!, g2 = g1; // soft patches, not stripes or checks
      // xs run west (decreasing x): this winding points the faces up.
      tri(a, b, d, g1);
      tri(b, e, d, g2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return { g, zl };
}

/** The east rock face: a vertical skirt from the ground to the hill's edge, with the cave mouth left open under the lintel. */
function faceGeo(zl: number[]) {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const rock = ["#7a6e5e", "#6e6252", "#857868"];
  const rnd = seeded(1220);
  const quad = (z0: number, z1: number, y00: number, y01: number, y10: number, y11: number, hex: string) => {
    // bottom (y00 at z0, y01 at z1), top (y10 at z0, y11 at z1); faces +x
    const a = [FACE_X, y00, z0], b = [FACE_X, y01, z1], t0 = [FACE_X, y10, z0], t1 = [FACE_X, y11, z1];
    pos.push(...a, ...t1, ...b, ...a, ...t0, ...t1);
    c.set(hex);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
  };
  const topY = (z: number) => sampleH(FACE_X, z) + Math.max(-0.12, hillH(FACE_X, z));
  for (let j = 0; j < zl.length - 1; j++) {
    const z0 = zl[j]!, z1 = zl[j + 1]!;
    const mid = (z0 + z1) / 2;
    const inMouth = Math.abs(mid - CZ) < MOUTH_IN;
    const g0 = sampleH(FACE_X, z0) - 0.3, g1 = sampleH(FACE_X, z1) - 0.3;
    const b0 = inMouth ? sampleH(FACE_X, CZ) + LID : g0;
    const b1 = inMouth ? sampleH(FACE_X, CZ) + LID : g1;
    const hex = rock[Math.floor(rnd() * 3)]!;
    if (topY(z0) > b0 + 0.05 || topY(z1) > b1 + 0.05) quad(z0, z1, b0, b1, Math.max(b0, topY(z0)), Math.max(b1, topY(z1)), hex);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Boulders: two jamb stones flanking the mouth, a lintel stone, and a scatter along the hill's foot. */
function boulders() {
  const rnd = seeded(2122);
  const gy = (x: number, z: number) => sampleH(x, z);
  const out: { x: number; y: number; z: number; s: number; sy: number; ry: number; c: string }[] = [];
  const put = (x: number, z: number, s: number, sy = 0.8, c = "#6e6658") => out.push({ x, y: gy(x, z) + s * 0.25, z, s, sy, ry: rnd() * 6.28, c });
  put(FACE_X + 0.5, CZ - MOUTH_IN - 0.9, 1.15, 1.5, "#6a6052");
  put(FACE_X + 0.5, CZ + MOUTH_IN + 0.9, 1.1, 1.4, "#746a5a");
  put(FACE_X + 1.1, CZ - MOUTH_IN - 2.4, 0.8);
  put(FACE_X + 1.0, CZ + MOUTH_IN + 2.6, 0.7, 0.7, "#7a7060");
  out.push({ x: FACE_X + 0.25, y: sampleH(FACE_X, CZ) + LID + 0.45, z: CZ, s: 1.0, sy: 0.5, ry: 0.3, c: "#665c4e" });
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const side = i % 2 ? 1 : -1;
    const x = FACE_X - 3 - t * 20 - rnd() * 2;
    const z = CZ + side * (7.0 + rnd() * 0.8);
    put(x, z, 0.45 + rnd() * 0.45, 0.7, i % 3 ? "#7a7262" : "#6a6456");
  }
  return out;
}

export function Barrow() {
  const { hill, face, stones, stoneGeo } = useMemo(() => {
    const { g, zl } = hillGeo();
    return { hill: g, face: faceGeo(zl), stones: boulders(), stoneGeo: rockGeo(1, 3) };
  }, []);
  const ref = useMemo(() => ({ current: null as THREE.InstancedMesh | null }), []);
  const setRef = (m: THREE.InstancedMesh | null) => {
    ref.current = m;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    stones.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(0.2, s.ry, 0.1);
      o.scale.set(s.s, s.s * s.sy, s.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(s.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  };
  return (
    <group>
      <mesh geometry={hill} castShadow receiveShadow>
        {lamb("#ffffff", { vertexColors: true, flat: true })}
      </mesh>
      <mesh geometry={face} castShadow receiveShadow>
        {lamb("#ffffff", { kind: "stone", vertexColors: true, flat: true })}
      </mesh>
      <instancedMesh ref={setRef} args={[stoneGeo, undefined, stones.length]} castShadow receiveShadow>
        {lamb("#ffffff", { kind: "stone", flat: true })}
      </instancedMesh>
    </group>
  );
}

// Run 155 MAGIC: the Fire Ring burst. Run 398 FIRE_FIELD: it is now a full force field of flame — one unbroken glowing wall
// all the way around the hero, brightest and thickest at the bottom, with flickering tongues on top. It keeps burning until
// it burns itself out (rain puts it out faster) and sets the grass inside it alight.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { live } from "./live";
import { FIRE_RING, fireRingR } from "../skills";
import { sampleH } from "./lush/grid";
import { fireArrowLanded } from "./grassFire";
import { useDisposable } from "./useDisposable";

const SEG = 56;
/** Strip profile, ground outward then up the wall: [radius factor, height factor, r, g, b, alpha]. */
const PROFILE: [number, number, number, number, number, number][] = [
  [0.8, 0, 0.9, 0.35, 0.05, 0],
  [0.93, 0, 0.95, 0.25, 0.03, 0.25],
  [1.0, 0.05, 1, 0.4, 0.05, 0.55],
  [1.0, 0.45, 0.95, 0.2, 0.02, 0.3],
  [1.0, 0.8, 0.85, 0.1, 0.01, 0.2],
  [1.0, 1.0, 0.7, 0.12, 0.02, 0],
];
const WALL_H = 2.0;

function wallGeo() {
  const rows = PROFILE.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rows * SEG * 3), 3));
  const col = new Float32Array(rows * SEG * 4);
  for (let r = 0; r < rows; r++) for (let k = 0; k < SEG; k++) col.set([PROFILE[r]![2], PROFILE[r]![3], PROFILE[r]![4], PROFILE[r]![5]], (r * SEG + k) * 4);
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const idx: number[] = [];
  for (let r = 0; r < rows - 1; r++)
    for (let k = 0; k < SEG; k++) {
      const a = r * SEG + k;
      const b = r * SEG + ((k + 1) % SEG);
      const c = (r + 1) * SEG + k;
      const d = (r + 1) * SEG + ((k + 1) % SEG);
      idx.push(a, b, d, a, d, c);
    }
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}

/** A teardrop flame: fat round foot, pinched waist, licking tip; bright yellow-white at the bottom to red at the tip. */
function tongueGeo() {
  const prof = [0.0, 0.3, 0.38, 0.32, 0.22, 0.12, 0.05, 0.0];
  const pts = prof.map((r, i) => new THREE.Vector2(Math.max(0.001, r), (i / (prof.length - 1)) * 1));
  const g = new THREE.LatheGeometry(pts, 6);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    c[i * 3] = 1;
    c[i * 3 + 1] = 0.4 - y * 0.32;
    c[i * 3 + 2] = 0.03;
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

/** How alive the wall is (0..1): flares up, burns, then dies down at the end. */
export function wallHeat(t: number, burn = FIRE_RING.burn) {
  if (t < 0.3) return t / 0.3;
  if (t < burn - 3) return 1;
  return Math.max(0, (burn - t) / 3);
}

const ROWS = 2;
export function FireRing() {
  const wall = useRef<THREE.Mesh>(null);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => wallGeo(), []);
  const tg = useDisposable(() => tongueGeo(), []);
  const wallMat = useDisposable(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), []);
  const tongueMat = useDisposable(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, depthWrite: false }), []);
  const col = useMemo(() => new THREE.Color(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lit = useRef<object | null>(null);
  useFrame(({ clock }) => {
    const w = live.fireWall;
    const m = wall.current;
    const im = mesh.current;
    if (!m || !im) return;
    m.visible = Boolean(w);
    if (!w) {
      im.count = 0;
      lit.current = null;
      return;
    }
    // Light the grass once per cast: the middle and three spots on the way out (never in towns; the grass fire rules decide).
    if (lit.current !== w) {
      lit.current = w;
      fireArrowLanded(w.x, w.z);
      const a0 = (w.x * 0.37 + w.z * 0.11) % 6.28;
      for (let k = 0; k < 3; k++) fireArrowLanded(w.x + Math.cos(a0 + k * 2.094) * 4.2, w.z + Math.sin(a0 + k * 2.094) * 4.2);
    }
    const t = clock.elapsedTime;
    const heat = wallHeat(w.t);
    const R = fireRingR() || FIRE_RING.r + 0.8;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let r = 0; r < PROFILE.length; r++) {
      const [rf, hf] = PROFILE[r]!;
      for (let k = 0; k < SEG; k++) {
        const a = (k / SEG) * Math.PI * 2;
        const x = w.x + Math.cos(a) * R * rf;
        const z = w.z + Math.sin(a) * R * rf;
        const flick = 0.78 + 0.22 * Math.sin(a * 9 + t * 11) + 0.12 * Math.sin(a * 17 - t * 7);
        pos.setXYZ(r * SEG + k, x, sampleH(x, z) + 0.05 + hf * WALL_H * heat * flick, z);
      }
    }
    pos.needsUpdate = true;
    wallMat.opacity = 0.95;
    // Tongues: two rows, fat at the foot, flickering up.
    const per = live.quality === "low" ? 24 : 44;
    let n = 0;
    if (heat > 0.02) {
      for (let row = 0; row < ROWS; row++) {
        for (let k = 0; k < per; k++) {
          const a = (k / per) * Math.PI * 2 + row * 0.07;
          const rr = R * (row ? 0.93 : 1.0);
          const x = w.x + Math.cos(a) * rr;
          const z = w.z + Math.sin(a) * rr;
          const fl = 0.7 + 0.3 * Math.sin(t * 13 + k * 1.9 + row) + 0.12 * Math.sin(t * 27 + k);
          const h = (0.7 + 0.5 * ((k * 7 + row) % 3) / 2) * heat * fl * (row ? 0.75 : 1);
          dummy.position.set(x, sampleH(x, z) - 0.05, z);
          dummy.rotation.set(Math.sin(t * 5 + k) * 0.12, a, Math.cos(t * 6 + k) * 0.12);
          dummy.scale.set(0.95 * heat + 0.1, Math.max(0.01, h * 1.25), 0.95 * heat + 0.1);
          dummy.updateMatrix();
          im.setMatrixAt(n, dummy.matrix);
          col.setHSL(0.06 + 0.035 * Math.sin(t * 7 + k), 1, row ? 0.5 : 0.46);
          im.setColorAt(n++, col);
        }
      }
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });
  return (
    <group userData={{ noCull: true }}>
      <mesh ref={wall} geometry={geo} material={wallMat} frustumCulled={false} renderOrder={4} visible={false} />
      <instancedMesh ref={mesh} args={[tg, tongueMat, 44 * ROWS]} count={0} frustumCulled={false} renderOrder={4} />
    </group>
  );
}

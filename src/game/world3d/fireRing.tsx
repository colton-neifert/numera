// Run 155 MAGIC: the Fire Ring burst. Run 398 FIRE_FIELD: a full force field of flame all the way round the hero that burns
// until it burns itself out (rain douses it) and lights the grass. Run 399 FIRE_LOOK: it now reads as real fire — soft flame
// cards (white-yellow core, orange body, red tips fading to nothing) that flicker and lick upward, a dense bright base with a
// continuous glowing band on the ground, rising embers, thin smoke (white steam when it rains), a charred ring in the grass,
// and a warm flicker on the hero and ground. Instanced draws only, capped counts, no post-processing.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { live } from "./live";
import { FIRE_RING, fireRingR } from "../skills";
import { sampleH } from "./lush/grid";
import { fireArrowLanded } from "./grassFire";
import { useDisposable } from "./useDisposable";
import { flameCardGeo, makeEmberMaterial, makeFlameMaterial, makeSmokeMaterial, softDiscGeo } from "./flameCards";

const SEG = 56;
type Row = [number, number, number, number, number, number];
/** Glowing band: [radius factor, height factor, r, g, b, alpha] from the warm floor glow out to the low hot band and up. */
const GLOW: Row[] = [
  [0.02, 0, 1, 0.42, 0.06, 0.1],
  [0.55, 0, 1, 0.45, 0.07, 0.13],
  [0.8, 0, 1, 0.5, 0.09, 0.22],
  [0.94, 0, 1, 0.6, 0.12, 0.5],
  [1.0, 0.03, 1, 0.9, 0.5, 0.95],
  [1.0, 0.22, 1, 0.55, 0.1, 0.5],
  [1.0, 0.55, 0.9, 0.3, 0.04, 0.2],
  [1.0, 1.0, 0.7, 0.14, 0.02, 0],
];
/** Charred ring on the ground (normal blending). */
const CHAR: Row[] = [
  [0.66, 0, 0.07, 0.05, 0.04, 0],
  [0.86, 0, 0.07, 0.05, 0.04, 0.5],
  [1.04, 0, 0.06, 0.045, 0.035, 0.62],
  [1.2, 0, 0.07, 0.05, 0.04, 0],
];
const GLOW_H = 1.0;

function stripGeo(rows: Row[]) {
  const n = rows.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * SEG * 3), 3));
  const col = new Float32Array(n * SEG * 4);
  for (let r = 0; r < n; r++) for (let k = 0; k < SEG; k++) col.set([rows[r]![2], rows[r]![3], rows[r]![4], rows[r]![5]], (r * SEG + k) * 4);
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const idx: number[] = [];
  for (let r = 0; r < n - 1; r++)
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

/** How alive the wall is (0..1): flares up, burns, then dies down at the end. */
export function wallHeat(t: number, burn = FIRE_RING.burn) {
  if (t < 0.3) return t / 0.3;
  if (t < burn - 3) return 1;
  return Math.max(0, (burn - t) / 3);
}

const ROW_N = { low: 40, high: 64 };
const EMBER_N = { low: 20, high: 44 };
const SMOKE_N = { low: 10, high: 22 };
const hash = (i: number, s = 0) => {
  const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export function FireRing() {
  const high = live.quality !== "low";
  const nRow = high ? ROW_N.high : ROW_N.low;
  const nEmber = high ? EMBER_N.high : EMBER_N.low;
  const nSmoke = high ? SMOKE_N.high : SMOKE_N.low;
  const glow = useRef<THREE.Mesh>(null);
  const char = useRef<THREE.Mesh>(null);
  const flames = useRef<THREE.InstancedMesh>(null);
  const smoke = useRef<THREE.InstancedMesh>(null);
  const embers = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);
  const glowGeo = useDisposable(() => stripGeo(GLOW), []);
  const charGeo = useDisposable(() => stripGeo(CHAR), []);
  const card = useDisposable(() => flameCardGeo(), []);
  const disc = useDisposable(() => softDiscGeo(), []);
  const flameMat = useDisposable(() => makeFlameMaterial(), []);
  const smokeMat = useDisposable(() => makeSmokeMaterial(), []);
  const emberMat = useDisposable(() => makeEmberMaterial(), []);
  const glowMat = useDisposable(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), []);
  const charMat = useDisposable(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), []);
  const emberGeo = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nEmber * 3), 3));
    g.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(nEmber), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    return g;
  }, [nEmber]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const lit = useRef<object | null>(null);

  useFrame(({ clock }) => {
    const w = live.fireWall;
    const gm = glow.current;
    const cm = char.current;
    const fm = flames.current;
    const sm = smoke.current;
    const em = embers.current;
    if (!gm || !cm || !fm || !sm || !em) return;
    const on = Boolean(w);
    gm.visible = on;
    cm.visible = on;
    em.visible = on;
    if (light.current) light.current.intensity = 0;
    if (!w) {
      fm.count = 0;
      sm.count = 0;
      lit.current = null;
      return;
    }
    const t = clock.elapsedTime;
    // Light the grass once per cast: the middle and three spots on the way out (never in towns; the grass fire rules decide).
    if (lit.current !== w) {
      lit.current = w;
      fireArrowLanded(w.x, w.z);
      const a0 = (w.x * 0.37 + w.z * 0.11) % 6.28;
      for (let k = 0; k < 3; k++) fireArrowLanded(w.x + Math.cos(a0 + k * 2.094) * 4.2, w.z + Math.sin(a0 + k * 2.094) * 4.2);
    }
    const heat = wallHeat(w.t);
    const R = fireRingR() || FIRE_RING.r + 0.8;
    const rain = live.raining;
    flameMat.uniforms.uTime!.value = t;

    // Glowing band + charred ring (strips that follow the ground).
    const setStrip = (geo: THREE.BufferGeometry, rows: Row[], h: number, lift: number) => {
      const pos = geo.getAttribute("position") as THREE.BufferAttribute;
      for (let r = 0; r < rows.length; r++) {
        const [rf, hf] = rows[r]!;
        for (let k = 0; k < SEG; k++) {
          const a = (k / SEG) * Math.PI * 2;
          const x = w.x + Math.cos(a) * R * rf;
          const z = w.z + Math.sin(a) * R * rf;
          const flick = 0.8 + 0.2 * Math.sin(a * 9 + t * 11) + 0.1 * Math.sin(a * 17 - t * 7);
          pos.setXYZ(r * SEG + k, x, sampleH(x, z) + lift + hf * h * heat * flick, z);
        }
      }
      pos.needsUpdate = true;
    };
    setStrip(glowGeo, GLOW, GLOW_H, 0.05);
    setStrip(charGeo, CHAR, 0, 0.065);
    const warm = 0.8 + 0.2 * Math.sin(t * 13) + 0.1 * Math.sin(t * 31);
    glowMat.opacity = Math.min(1, heat * 1.1) * warm;
    charMat.opacity = Math.min(1, w.t / 1.2) * (0.55 + 0.45 * Math.min(1, heat * 2));

    // Flame cards: two rows round the ring, dense, tall and wide at the base (cards taper themselves).
    let n = 0;
    if (heat > 0.02) {
      for (let row = 0; row < 2; row++) {
        const cnt = row ? Math.round(nRow * 0.75) : nRow;
        for (let k = 0; k < cnt; k++) {
          const a = (k / cnt) * Math.PI * 2 + row * 0.11 + hash(k, row) * 0.05;
          const rr = R * (row ? 0.9 : 1.0) + (hash(k, 3 + row) - 0.5) * 0.5;
          const x = w.x + Math.cos(a) * rr;
          const z = w.z + Math.sin(a) * rr;
          const tall = (1.2 + hash(k, 5 + row) * 1.1) * (row ? 0.72 : 1) * (0.88 + 0.12 * Math.sin(t * 5 + k));
          dummy.position.set(x, sampleH(x, z) - 0.02, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set((1.15 + hash(k, 9) * 0.5) * (0.5 + 0.5 * heat), Math.max(0.01, tall * heat * (rain && w.t > FIRE_RING.dur ? 0.75 : 1)), 1);
          dummy.updateMatrix();
          fm.setMatrixAt(n++, dummy.matrix);
        }
      }
    }
    fm.count = n;
    fm.instanceMatrix.needsUpdate = true;

    // Embers rising off the ring.
    const ep = emberGeo.getAttribute("position") as THREE.BufferAttribute;
    const el = emberGeo.getAttribute("aLife") as THREE.BufferAttribute;
    for (let i = 0; i < nEmber; i++) {
      const sp = 0.22 + hash(i, 1) * 0.3;
      const p = (t * sp + hash(i, 2) * 7) % 1;
      const a = hash(i, 3) * Math.PI * 2 + t * 0.15 * (i % 2 ? 1 : -1);
      const rr = R * (0.8 + hash(i, 4) * 0.25) + Math.sin(t * 1.3 + i) * 0.3;
      const x = w.x + Math.cos(a) * rr + Math.sin(p * 9 + i) * 0.35;
      const z = w.z + Math.sin(a) * rr + Math.cos(p * 8 + i) * 0.35;
      ep.setXYZ(i, x, sampleH(x, z) + 0.4 + p * (3.2 + hash(i, 5) * 2.4), z);
      el.setX(i, heat > 0.02 ? p : 1);
    }
    ep.needsUpdate = true;
    el.needsUpdate = true;

    // Thin soft smoke above the flames (pale steam when the rain is putting it out).
    let s = 0;
    if (heat > 0.02 || rain) {
      for (let i = 0; i < nSmoke; i++) {
        const sp = 0.1 + hash(i, 11) * 0.08;
        const p = (t * sp + hash(i, 12) * 5) % 1;
        const a = (i / nSmoke) * Math.PI * 2 + hash(i, 13);
        const rr = R * (0.85 + hash(i, 14) * 0.2);
        const x = w.x + Math.cos(a) * rr + p * 1.2;
        const z = w.z + Math.sin(a) * rr + p * 0.6;
        dummy.position.set(x, sampleH(x, z) + 1.9 + p * 3.6, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar((1.3 + p * 1.8) * (rain ? 1.3 : 1));
        dummy.updateMatrix();
        sm.setMatrixAt(s, dummy.matrix);
        const fade = Math.sin(p * Math.PI) * (rain ? 0.34 : 0.18) * Math.min(1, heat * 2 + (rain ? 0.6 : 0));
        col.setRGB(fade, rain ? 1 : 0, 0);
        sm.setColorAt(s, col);
        s++;
      }
    }
    sm.count = s;
    sm.instanceMatrix.needsUpdate = true;
    if (sm.instanceColor) sm.instanceColor.needsUpdate = true;

    // Warm flicker on the hero and the ground (high tier only: one always-mounted light, so nothing recompiles).
    if (light.current) {
      light.current.position.set(w.x, sampleH(w.x, w.z) + 1.6, w.z);
      light.current.intensity = 4.2 * heat * warm;
    }
  });

  return (
    <group userData={{ noCull: true }}>
      <mesh ref={char} geometry={charGeo} material={charMat} frustumCulled={false} renderOrder={1} visible={false} />
      <mesh ref={glow} geometry={glowGeo} material={glowMat} frustumCulled={false} renderOrder={4} visible={false} />
      <instancedMesh ref={flames} args={[card, flameMat, ROW_N.high * 2]} count={0} frustumCulled={false} renderOrder={5} />
      <points ref={embers} geometry={emberGeo} material={emberMat} frustumCulled={false} renderOrder={6} visible={false} />
      <instancedMesh
        ref={(m) => {
          smoke.current = m;
          if (m && !m.instanceColor) m.setColorAt(0, new THREE.Color(0, 0, 0));
        }}
        args={[disc, smokeMat, SMOKE_N.high]}
        count={0}
        frustumCulled={false}
        renderOrder={7}
      />
      {high ? <pointLight ref={light} color="#ff8a30" intensity={0} distance={16} decay={2} /> : null}
    </group>
  );
}

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { VX, VZ, VR, housePads } from "./field";
import { live } from "./live";
import { puffAt } from "./fx";
import { inMarketZone } from "./marketShape";
import { grassBlock, sampleGrass, sampleH } from "./lush/grid";
import { waterU } from "./lush/waterRuns";
import { useDisposable } from "./useDisposable";
import { grassBurns } from "./grassBurnUniform";
import { ISLAND_ON, VOLCANO } from "./island/islandShape";
import { SPREAD_S, MAX_BURNS, addBurn, burnHeat, burnRing, charAmt, charR, igniteRadius, fireState } from "./grassFireRules";

/**
 * Run 330 GRASS_FIRE: fire arrows. A shot arrow is a fire arrow when the Fire Sword is your blade, near the volcano's
 * lava, or after the wand phrase "fire arrows". When one lands in grass it catches: a ring of flames spreads out to
 * 3.5-7 m and leaves black charred stubble that grows back over ~2.5 min. Never in Oakstead, the city or by houses.
 *
 * The charred grass is drawn by the lush grass shader (`grassBurns` uniforms, read in lush/grass.tsx); the flames
 * are one instanced mesh (<= 8 burns x 12 flames, half on the low tier) and the arrow flames one more.
 */

function townSafe(x: number, z: number) {
  if (Math.hypot(x - VX, z - VZ) < VR + 18) return true;
  if (inMarketZone(x, z)) return true;
  for (const p of housePads()) if (Math.hypot(p.x - x, p.z - z) < 22) return true;
  return false;
}

export function arrowsAreFire() {
  if (fireState.wand) return true;
  if (live.blade === "fire") return true;
  return ISLAND_ON && Math.hypot(live.x - VOLCANO.x, live.z - VOLCANO.z) < VOLCANO.r * 1.1;
}

/** Try to start a grass fire where a fire arrow landed. */
export function fireArrowLanded(x: number, z: number) {
  if (live.house || live.dungeon || live.realm !== "surface" || useGame.getState().currentWorld !== "meadow") return false;
  const r = igniteRadius(sampleGrass(x, z) * grassBlock(x, z), townSafe(x, z), waterU(x, z) > 0.15);
  if (r <= 0) return false;
  if (!addBurn(fireState.burns, x, z, r)) return false;
  fireState.lit++;
  sfx.sizzle();
  if (fireState.lit === 1) live.hint = "The grass caught fire! It burns black, then grows back.";
  return true;
}

function flameGeo() {
  // A teardrop flame: wide round foot, pinched waist, licking tip (not a cone or a ball).
  const prof = [0.0, 0.22, 0.3, 0.28, 0.22, 0.14, 0.07, 0.0];
  const pts = prof.map((r, i) => new THREE.Vector2(Math.max(0.001, r), (i / (prof.length - 1)) * 1));
  const g = new THREE.LatheGeometry(pts, 7);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 3) * 0.06 * p.getY(i));
  return g;
}

const MAX_FLAMES = MAX_BURNS * 12;

function Flames() {
  const geo = useDisposable(() => flameGeo(), []);
  // The group is tagged noCull: fogCull measures instanced bounds and took the flames off layer 0 while their count was 0.
  const flameMat = useDisposable(() => new THREE.MeshBasicMaterial({ color: "#ffb040", transparent: true, opacity: 0.88, depthWrite: false }), []);
  const arrowMat = useDisposable(() => new THREE.MeshBasicMaterial({ color: "#ffa030", transparent: true, opacity: 0.9, depthWrite: false }), []);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const arrowRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const seen = useRef(new Map<object, { x: number; y: number; z: number; fire: boolean }>());
  const smokeT = useRef(0);
  useFrame(({ clock }, raw) => {
    const mesh = meshRef.current;
    const arrowFx = arrowRef.current;
    if (!mesh || !arrowFx) return;
    const dt = Math.min(0.05, raw);
    const t = clock.elapsedTime;
    const lite = live.quality === "low";
    // Arrows: mark fresh ones as fire arrows, and catch where a fire arrow vanished (it hit something).
    const now = new Set<object>();
    let an = 0;
    for (const a of live.arrows) {
      if (a.kind && a.kind !== "arrow") continue;
      now.add(a);
      let s = seen.current.get(a);
      if (!s) {
        s = { x: a.x, y: a.y, z: a.z, fire: a.age < 0.2 && arrowsAreFire() };
        seen.current.set(a, s);
        (a as { fire?: boolean }).fire = s.fire;
      }
      s.x = a.x;
      s.y = a.y;
      s.z = a.z;
      if (s.fire && an < 16) {
        dummy.position.set(a.x, a.y - 0.05, a.z);
        dummy.rotation.set(0, 0, 0);
        const f = 0.85 + Math.sin(t * 40 + an) * 0.15;
        dummy.scale.set(0.35 * f, 0.6 * f, 0.35 * f);
        dummy.updateMatrix();
        arrowFx.setMatrixAt(an++, dummy.matrix);
      }
    }
    for (const [a, s] of seen.current) {
      if (now.has(a)) continue;
      seen.current.delete(a);
      if (s.fire && s.y < sampleH(s.x, s.z) + 1.2) fireArrowLanded(s.x, s.z);
    }
    arrowFx.count = an;
    arrowFx.instanceMatrix.needsUpdate = true;

    // Burns: age them, update the grass shader payload, place the flame ring.
    const burns = fireState.burns;
    // Run 398: rain puts a fire out about 3x faster.
    for (const b of burns) b.t += dt * (live.raining && b.t < SPREAD_S + 1.2 ? 3 : 1);
    for (let i = burns.length - 1; i >= 0; i--) if (charAmt(burns[i]!) <= 0) burns.splice(i, 1);
    for (let i = 0; i < MAX_BURNS; i++) {
      const b = burns[i];
      if (b) grassBurns[i]!.set(b.x, b.z, charR(b), charAmt(b));
      else grassBurns[i]!.set(0, 0, 1, 0);
    }
    let n = 0;
    const per = lite ? 6 : 12;
    smokeT.current -= dt;
    for (const b of burns) {
      const heat = burnHeat(b);
      if (heat <= 0) continue;
      const r = burnRing(b);
      if (Math.hypot(b.x - live.x, b.z - live.z) > 160) continue;
      for (let k = 0; k < per && n < MAX_FLAMES; k++) {
        const a = (k / per) * Math.PI * 2 + b.x * 0.1 + Math.sin(t * 0.3 + k) * 0.15;
        const rr = r * (0.85 + 0.15 * Math.sin(k * 2.7 + b.z));
        const x = b.x + Math.cos(a) * rr;
        const z = b.z + Math.sin(a) * rr;
        const fl = 0.75 + 0.25 * Math.sin(t * 13 + k * 1.7) + 0.12 * Math.sin(t * 29 + k);
        const h = (0.7 + 0.5 * ((k * 7) % 3) / 2) * heat * fl;
        dummy.position.set(x, sampleH(x, z) - 0.05, z);
        dummy.rotation.set(Math.sin(t * 5 + k) * 0.12, a, Math.cos(t * 6 + k) * 0.12);
        dummy.scale.set(0.9 * heat, Math.max(0.01, h * 1.4), 0.9 * heat);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        col.setHSL(0.07 + 0.04 * Math.sin(t * 7 + k), 1, 0.55 + 0.1 * fl);
        mesh.setColorAt(n, col);
        n++;
      }
      if (smokeT.current <= 0) {
        const a = Math.random() * Math.PI * 2;
        puffAt(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, undefined, false);
      }
    }
    if (smokeT.current <= 0) smokeT.current = lite ? 0.35 : 0.18;
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <group userData={{ noCull: true }}>
      <instancedMesh ref={meshRef} args={[geo, flameMat, MAX_FLAMES]} count={0} frustumCulled={false} renderOrder={3} />
      <instancedMesh ref={arrowRef} args={[geo, arrowMat, 16]} count={0} frustumCulled={false} renderOrder={3} />
    </group>
  );
}


/** Black scorched ground under each burn (the grass shader blackens the blades; this darkens the soil between them). */
const SEG = 20;
const RINGS = 4;
function scorchGeo() {
  const n = 1 + RINGS * SEG;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const idx: number[] = [];
  for (let k = 0; k < SEG; k++) idx.push(0, 1 + ((k + 1) % SEG), 1 + k);
  for (let r = 1; r < RINGS; r++)
    for (let k = 0; k < SEG; k++) {
      const a = 1 + (r - 1) * SEG + k;
      const b = 1 + (r - 1) * SEG + ((k + 1) % SEG);
      const c = 1 + r * SEG + k;
      const d = 1 + r * SEG + ((k + 1) % SEG);
      idx.push(a, b, d, a, d, c);
    }
  g.setIndex(idx);
  // Soft edge: the outer ring fades out (4-channel vertex colour = alpha).
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const ring = i === 0 ? 0 : Math.floor((i - 1) / SEG) + 1;
    const a = ring >= RINGS ? 0 : ring === RINGS - 1 ? 0.75 : 1;
    col.set([1, 1, 1, a], i * 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}
function Scorch({ slot }: { slot: number }) {
  const geo = useDisposable(() => scorchGeo(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#1a1410", vertexColors: true, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const b = fireState.burns[slot];
    const m = ref.current;
    if (!m) return;
    if (!b || Math.hypot(b.x - live.x, b.z - live.z) > 200) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const R = charR(b) * 1.05;
    const p = geo.getAttribute("position") as THREE.BufferAttribute;
    p.setXYZ(0, b.x, sampleH(b.x, b.z) + 0.07, b.z);
    for (let r = 1; r <= RINGS; r++)
      for (let k = 0; k < SEG; k++) {
        const a = (k / SEG) * Math.PI * 2;
        const wob = 1 + 0.12 * Math.sin(a * 3 + b.x) + 0.07 * Math.sin(a * 7 + b.z);
        const rr = (r / RINGS) * R * 1.15 * (r >= RINGS - 1 ? wob : 1);
        const x = b.x + Math.cos(a) * rr;
        const z = b.z + Math.sin(a) * rr;
        p.setXYZ(1 + (r - 1) * SEG + k, x, sampleH(x, z) + 0.07, z);
      }
    p.needsUpdate = true;
    mat.opacity = 0.72 * charAmt(b);
  });
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />;
}

export { fireState };

export function GrassFire() {
  return (
    <>
      <Flames />
      {Array.from({ length: MAX_BURNS }, (_, i) => (
        <Scorch key={i} slot={i} />
      ))}
    </>
  );
}
if (typeof window !== "undefined") (window as unknown as { __grassFire?: unknown }).__grassFire = { fireState, fireArrowLanded, arrowsAreFire };

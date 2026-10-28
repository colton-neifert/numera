import { payOnce } from "./discovery";
import { rockGeo } from "./rockMat";
import { flowerHeadGeo } from "./pathProps";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { grassClumpGeo } from "./grassClump";
import { FAIRY_RING, KEEP_Z, heightAt, inCastleField, pathU, treeSolids } from "./field";
import { waterU } from "./lush/waterRuns";
import { duskAmt, live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import { Instanced, seeded, type Inst } from "./hushWood";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 117: the east fields (x 40..230, z -30..170) were the biggest bare stretch inside the ring: flat green, one
 * fairy ring. Now scattered field boulders, wildflower drifts, and a landmark that rewards a second visit:
 * the Sun Ring, nine standing stones (one fallen) on a low rise. By day the stones say nothing but a hint; stand on
 * the centre stone at dusk or night and they light one by one, and the last gives up what the ring kept.
 * Everything instanced: 5 draw calls (+1 centre stone), dressing shown within 260 m, the ring within 140 m.
 */
export const SUN_RING = { x: 150, z: 85, r: 9 };

const ROCK = rockGeo(1, 2); // Run 158 BRIEF19_ROCKS
// Run 161 GRASS_CLUMP: curved blade clump (was a 5-sided cone that read as a green pyramid).
const TUFT = grassClumpGeo();
// Run 158 sweep: a real flower head (cupped petals), not a faceted gem-like ball.
const BUD = flowerHeadGeo();
const N = 9;
const FALLEN = 6;

/**
 * Run 118: a weathered standing stone (unit height, base at 0): six-sided, tapering, every vertex nudged so the faces
 * catch light differently, and a chunky slanted top. Three variants so neighbours don't match.
 */
function stoneGeo(seed: number) {
  const g = new THREE.CylinderGeometry(0.4, 0.56, 1, 6, 3).translate(0, 0.5, 0).toNonIndexed();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const rnd = seeded(seed);
  const key = new Map<string, [number, number, number]>();
  const tilt = 0.1 + rnd() * 0.12;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let d = key.get(k);
    if (!d) {
      d = [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.12];
      key.set(k, d);
    }
    let ny = y + (y > 0.01 && y < 0.99 ? d[1] : 0);
    if (y > 0.99) ny = 1 - tilt * (x / 0.4 + 1) * 0.5 - (Math.abs(x) < 0.01 && Math.abs(z) < 0.01 ? 0 : 0.06); // slanted, knobbly top
    pos.setXYZ(i, x + d[0], ny, z + d[2]);
  }
  g.computeVertexNormals();
  return g;
}
const STONES = [stoneGeo(3), stoneGeo(8), stoneGeo(21)];
const MOSS = new THREE.DodecahedronGeometry(1, 0);
/** A carved sun: disc and eight rays, facing +z, 0.08 deep so it sits half into the stone. */
const SUN_MARK = (() => {
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10).rotateX(Math.PI / 2)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(new THREE.BoxGeometry(0.045, 0.1, 0.08).translate(0, 0.22, 0).rotateZ(a));
  }
  const m = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return m;
})();

function freeField(x: number, z: number) {
  if (Math.hypot(x, z + 8) > 205) return false; // keep off the ring cliffs
  if (Math.hypot(x, z - KEEP_Z) < 58) return false; // castle and moat
  if (Math.hypot(x, z + 108) < 112) return false; // Oakstead
  if (Math.hypot(x - FAIRY_RING.x, z - FAIRY_RING.z) < 10) return false;
  if (Math.hypot(x - SUN_RING.x, z - SUN_RING.z) < SUN_RING.r + 4) return false;
  if (pathU(x, z) > 0.01 || waterU(x, z, 3) > 0) return false;
  return true;
}

function useDressing() {
  return useMemo(() => {
    const rnd = seeded(117);
    const near: { x: number; z: number }[] = [];
    for (const arr of treeSolids.values()) for (const t of arr) if (t.x > 30 && t.z > -40) near.push(t);
    const clear = (x: number, z: number, r: number) => near.every((t) => Math.hypot(t.x - x, t.z - z) > r);
    const rocks: Inst[] = [];
    const solids: { x: number; z: number; r: number }[] = [];
    // Run 158 b32 DECLUTTER (Payton: "a nice, clean game"): a handful of boulders, none in Oakstead Field.
    for (let k = 0; k < 600 && rocks.length < 9; k++) {
      const x = 40 + rnd() * 190;
      const z = -30 + rnd() * 200;
      if (!freeField(x, z) || !clear(x, z, 4) || inCastleField(x, z, 14)) continue;
      const s = 0.5 + rnd() * rnd() * 1.7;
      rocks.push({ x, y: heightAt(x, z) + s * 0.25, z, sx: s * 1.2, sy: s * 0.75, sz: s, ry: rnd() * 6, c: rnd() > 0.5 ? "#a88a6b" : "#9d7d55" });
      if (s > 0.8) solids.push({ x, z, r: s * 0.95 });
    }
    // Wildflower drifts: a few dozen centres, tufts and buds clustered round each.
    const tufts: Inst[] = [];
    const buds: Inst[] = [];
    const hues = ["#f3eedc", "#f2cf4a", "#b48ad6", "#e98a7a"];
    for (let k = 0; k < 300 && tufts.length < 340; k++) {
      const cx = 40 + rnd() * 190;
      const cz = -30 + rnd() * 200;
      if (!freeField(cx, cz)) continue;
      const hue = hues[Math.floor(rnd() * hues.length)]!;
      const n = 6 + Math.floor(rnd() * 8);
      for (let j = 0; j < n; j++) {
        const x = cx + (rnd() - 0.5) * 7;
        const z = cz + (rnd() - 0.5) * 7;
        if (!freeField(x, z)) continue;
        const y = heightAt(x, z);
        const s = 0.7 + rnd() * 0.7;
        tufts.push({ x, y: y - 0.04, z, sx: s, sy: s, sz: s, ry: rnd() * 6, c: rnd() > 0.5 ? "#4f8a3c" : "#5d9a44" });
        buds.push({ x: x + (rnd() - 0.5) * 0.2, y: y + 0.4 * s, z: z + (rnd() - 0.5) * 0.2, sx: 1, sy: 1, sz: 1, ry: 0, c: hue });
      }
    }
    return { rocks, tufts, buds, solids };
  }, []);
}

type Stone = { x: number; y: number; z: number; h: number; ry: number; lean: number; fallen: boolean; v: number };

function ringStones(): Stone[] {
  const out: Stone[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.2;
    const x = SUN_RING.x + Math.cos(a) * SUN_RING.r;
    const z = SUN_RING.z + Math.sin(a) * SUN_RING.r;
    const h = 3.0 + ((i * 7) % 5) * 0.32;
    const fallen = i === FALLEN;
    // ry turns local +z outward, so the carved face (local -z) looks at the centre. Lean is outward, a few degrees.
    out.push({ x, y: heightAt(x, z) - (fallen ? -0.05 : 0.25), z, h, ry: -a + Math.PI / 2, lean: fallen ? Math.PI / 2 - 0.04 : -0.035 - ((i * 5) % 3) * 0.02, fallen, v: i % 3 });
  }
  return out;
}
function stoneMat(s: Stone, extra?: THREE.Matrix4) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(s.lean, s.ry, 0, "YXZ")), new THREE.Vector3(1, 1, 1));
  if (extra) m.multiply(extra);
  return m;
}

function SunRing() {
  const stones = useMemo(ringStones, []);
  const markRef = useRef<THREE.InstancedMesh>(null);
  const centreMark = useRef<THREE.MeshLambertMaterial>(null);
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const mossRef = useRef<THREE.InstancedMesh>(null);
  const mats = useMemo(
    () => ({
      stone: new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true }),
      moss: new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true }),
      mark: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    }),
    [],
  );
  const st = useRef({ t: 0, lit: -1, hinted: false, inside: false, dusk: -1 });
  const solved = () => (useGame.getState().quests?.sunRing ?? 0) > 0;
  const cy = heightAt(SUN_RING.x, SUN_RING.z);
  const centreGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1.55, 1.85, 0.4, 8).toNonIndexed();
    g.computeVertexNormals();
    return g;
  }, []);
  const counts = useMemo(() => [0, 1, 2].map((v) => stones.filter((s) => s.v === v).length), [stones]);
  useEffect(() => {
    treeSolids.set("sunRing", stones.map((s) => ({ x: s.x, z: s.z, r: 0.9 })));
    return () => void treeSolids.delete("sunRing");
  }, [stones]);
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      centreGeo.dispose();
    },
    [mats, centreGeo],
  );
  useEffect(() => {
    const c = new THREE.Color();
    const greys = ["#8e8a7e", "#9a958a", "#837f74"];
    const idx = [0, 0, 0];
    stones.forEach((s, i) => {
      const m = refs[s.v]!.current;
      if (!m) return;
      const S = new THREE.Matrix4().makeScale(s.fallen ? 1.5 : 1.45, s.h, s.fallen ? 0.95 : 0.9);
      m.setMatrixAt(idx[s.v]!, stoneMat(s, S));
      m.setColorAt(idx[s.v]!, c.set(greys[i % 3]!));
      idx[s.v]! += 1;
    });
    refs.forEach((r) => {
      const m = r.current;
      if (!m) return;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    });
    // Moss: three clumps hugging each standing stone's foot (on the fallen one, along its length).
    const mm = mossRef.current;
    if (mm) {
      const o = new THREE.Object3D();
      let k = 0;
      const rnd = seeded(118);
      stones.forEach((s) => {
        for (let j = 0; j < 3; j++) {
          const a = s.ry + j * 2.1 + rnd() * 0.6;
          const r = s.fallen ? 0.7 : 0.66 + rnd() * 0.15;
          const along = s.fallen ? (j / 2) * s.h * 0.8 : 0;
          const ox = Math.sin(s.ry) * along + Math.cos(a) * r;
          const oz = Math.cos(s.ry) * along - Math.sin(a) * r;
          o.position.set(s.x + ox, heightAt(s.x + ox, s.z + oz) + 0.04, s.z + oz);
          o.rotation.set(0, a, 0);
          o.scale.set(0.42 + rnd() * 0.2, 0.16 + rnd() * 0.12, 0.34 + rnd() * 0.16);
          o.updateMatrix();
          mm.setMatrixAt(k, o.matrix);
          mm.setColorAt(k, c.set(rnd() > 0.5 ? "#4f7a36" : "#5f8c3e"));
          k++;
        }
      });
      mm.instanceMatrix.needsUpdate = true;
      mm.instanceColor!.needsUpdate = true;
      mm.computeBoundingSphere();
    }
    // A carved sun on each stone's inner face near the top (on the fallen one, on its upper side).
    const mk = markRef.current;
    if (mk) {
      stones.forEach((s, i) => {
        const T = new THREE.Matrix4().makeTranslation(0, s.h * 0.72, -0.36);
        mk.setMatrixAt(i, stoneMat(s, T.multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeScale(1.7, 1.7, 1))));
        mk.setColorAt(i, c.set("#6a6558"));
      });
      mk.instanceMatrix.needsUpdate = true;
      mk.instanceColor!.needsUpdate = true;
      mk.computeBoundingSphere();
    }
    Object.values(mats).forEach((m) => (m.needsUpdate = true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stones, mats]);
  useFrame((_, dt) => {
    const s = st.current;
    const d = Math.hypot(live.x - SUN_RING.x, live.z - SUN_RING.z);
    const dusk = duskAmt();
    const night = dusk > 0.45;
    const done = solved();
    // The centre sun glows faintly as the light goes, so it's clear where to stand.
    if (centreMark.current) centreMark.current.emissive.setRGB(0.55 * dusk + (done ? 0.15 : 0), 0.4 * dusk + (done ? 0.1 : 0), 0.12 * dusk);
    let lit = done && night ? N : 0;
    if (!done && d < 2.4 && !live.house) {
      if (night) {
        s.t += dt;
        lit = Math.min(N, Math.floor(s.t / 0.4));
        if (lit >= N) {
          useGame.getState().setQuest("sunRing", 1);
          payOnce("eastFields#1", 30);
          sfx.secret();
          live.listen = "The ninth stone lights. Under the centre stone, thirty coins someone left for the dark.";
        }
      } else if (!s.hinted) {
        s.hinted = true;
        live.listen = "A sun is cut into the centre stone, and into each of the nine. Cold now. They wait for night.";
      }
    } else if (d > 3) {
      s.t = 0;
      if (d > 30) s.hinted = false;
    }
    if (d < SUN_RING.r + 1 && !s.inside) {
      s.inside = true;
      live.banner = "The Sun Ring";
      live.bannerMs = 1400;
    } else if (d > SUN_RING.r + 4) s.inside = false;
    // The marks are unlit (basic) so a lit one glows; an unlit one is dimmed with the daylight so it reads as carved.
    if (lit !== s.lit || Math.abs(dusk - s.dusk) > 0.04) {
      if (lit > s.lit && lit > 0 && lit < N && !done) sfx.chime();
      s.lit = lit;
      s.dusk = dusk;
      const m = markRef.current;
      if (m) {
        const off = new THREE.Color("#6a6558").multiplyScalar(1 - 0.78 * dusk);
        const on = new THREE.Color("#ffd970");
        // Light in order round the ring, starting from the fallen stone's neighbour.
        for (let i = 0; i < N; i++) m.setColorAt((FALLEN + 1 + i) % N, i < lit ? on : off);
        m.instanceColor!.needsUpdate = true;
      }
    }
  });
  return (
    <group>
      {STONES.map((g, v) => (
        <instancedMesh key={v} ref={refs[v]} args={[g, mats.stone, counts[v]!]} castShadow receiveShadow />
      ))}
      <instancedMesh ref={mossRef} args={[MOSS, mats.moss, N * 3]} receiveShadow />
      <instancedMesh ref={markRef} args={[SUN_MARK, mats.mark, N]} />
      <mesh geometry={centreGeo} position={[SUN_RING.x, cy + 0.1, SUN_RING.z]} receiveShadow>
        <meshLambertMaterial color="#9d968a" flatShading />
      </mesh>
      {/* The big sun carved into the centre stone's top: stand here. */}
      <mesh geometry={SUN_MARK} position={[SUN_RING.x, cy + 0.3, SUN_RING.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[5, 5, 1]}>
        <meshLambertMaterial ref={centreMark} color="#c9b06a" />
      </mesh>
    </group>
  );
}

export function EastFields() {
  const lay = useDressing();
  const fields = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  useEffect(() => {
    treeSolids.set("eastRocks", lay.solids);
    return () => void treeSolids.delete("eastRocks");
  }, [lay]);
  useFrame(() => {
    const away = !!live.house;
    if (fields.current) fields.current.visible = !away && Math.hypot(live.x - 135, live.z - 70) < 260;
    if (ring.current) ring.current.visible = !away && Math.hypot(live.x - SUN_RING.x, live.z - SUN_RING.z) < 140;
  });
  return (
    <>
      <group ref={fields}>
        <Instanced geo={ROCK} list={lay.rocks} color="#ffffff" cast />
        <Instanced geo={TUFT} list={lay.tufts} color="#ffffff" />
        <Instanced geo={BUD} list={lay.buds} color="#ffffff" basic />
      </group>
      <group ref={ring}>
        <SunRing />
      </group>
    </>
  );
}

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FAIRY_RING, KEEP_Z, heightAt, pathU, treeSolids } from "./field";
import { waterU } from "./lush/waterRuns";
import { duskAmt, live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import { Instanced, seeded, type Inst } from "./hushWood";

/**
 * Run 117: the east fields (x 40..230, z -30..170) were the biggest bare stretch inside the ring: flat green, one
 * fairy ring. Now scattered field boulders, wildflower drifts, and a landmark that rewards a second visit:
 * the Sun Ring, nine standing stones (one fallen) on a low rise. By day the stones say nothing but a hint; stand on
 * the centre stone at dusk or night and they light one by one, and the last gives up what the ring kept.
 * Everything instanced: 5 draw calls (+1 centre stone), dressing shown within 260 m, the ring within 140 m.
 */
export const SUN_RING = { x: 150, z: 85, r: 9 };

const STONE = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const ROCK = new THREE.DodecahedronGeometry(1, 0);
const TUFT = new THREE.ConeGeometry(0.32, 0.42, 5).translate(0, 0.21, 0);
const BUD = new THREE.IcosahedronGeometry(0.11, 0);
const N = 9;
const FALLEN = 6;

function ringStones(): Inst[] {
  const out: Inst[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.2;
    const x = SUN_RING.x + Math.cos(a) * SUN_RING.r;
    const z = SUN_RING.z + Math.sin(a) * SUN_RING.r;
    const h = 3.0 + ((i * 7) % 5) * 0.32;
    const y = heightAt(x, z) - 0.3;
    if (i === FALLEN) out.push({ x, y: y + 0.55, z, sx: 1.1, sy: 0.7, sz: h, ry: -a + 0.5 });
    else out.push({ x, y, z, sx: 1.15, sy: h, sz: 0.7, ry: -a + Math.PI / 2 });
  }
  return out;
}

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
    for (let k = 0; k < 600 && rocks.length < 38; k++) {
      const x = 40 + rnd() * 190;
      const z = -30 + rnd() * 200;
      if (!freeField(x, z) || !clear(x, z, 4)) continue;
      const s = 0.5 + rnd() * rnd() * 1.7;
      rocks.push({ x, y: heightAt(x, z) + s * 0.25, z, sx: s * 1.2, sy: s * 0.75, sz: s, ry: rnd() * 6, c: rnd() > 0.5 ? "#8c8778" : "#7a766a" });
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

function SunRing() {
  const stones = useMemo(ringStones, []);
  const glowRef = useRef<THREE.InstancedMesh>(null);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff" }), []);
  const st = useRef({ t: 0, lit: -1, hinted: false, inside: false });
  const solved = () => (useGame.getState().quests?.sunRing ?? 0) > 0;
  const cy = heightAt(SUN_RING.x, SUN_RING.z);
  useEffect(() => {
    treeSolids.set("sunRing", stones.map((s) => ({ x: s.x, z: s.z, r: 0.75 })));
    return () => void treeSolids.delete("sunRing");
  }, [stones]);
  useEffect(() => () => glowMat.dispose(), [glowMat]);
  // Glow caps sit on the standing stones' tops; colour per stone = lit or not.
  const caps = useMemo(() => stones.map((s, i) => (i === FALLEN ? { ...s, y: s.y + 0.4, sx: 0.5, sy: 0.12, sz: 0.5 } : { ...s, y: s.y + s.sy - 0.1, sx: 0.8, sy: 0.3, sz: 0.5 })), [stones]);
  useEffect(() => {
    const m = glowRef.current;
    if (!m) return;
    const o = new THREE.Object3D();
    caps.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(0, p.ry, 0);
      o.scale.set(p.sx, p.sy, p.sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, new THREE.Color("#5e5a50"));
    });
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor!.needsUpdate = true;
    glowMat.needsUpdate = true;
    m.computeBoundingSphere();
  }, [caps, glowMat]);
  useFrame((_, dt) => {
    const s = st.current;
    const d = Math.hypot(live.x - SUN_RING.x, live.z - SUN_RING.z);
    const night = duskAmt() > 0.45;
    const done = solved();
    let lit = done && night ? N : 0;
    if (!done && d < 2.4 && !live.house) {
      if (night) {
        s.t += dt;
        lit = Math.min(N, Math.floor(s.t / 0.4));
        if (lit >= N) {
          useGame.getState().setQuest("sunRing", 1);
          useGame.getState().addCoins(30);
          sfx.secret();
          live.listen = "The ninth stone lights. Under the centre stone, thirty coins someone left for the dark.";
        }
      } else if (!s.hinted) {
        s.hinted = true;
        live.listen = "Nine stones, cold in the sun. Their tops are worn smooth, as if they wait for night.";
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
    if (lit !== s.lit) {
      if (lit > s.lit && lit > 0 && lit < N && !done) sfx.chime();
      s.lit = lit;
      const m = glowRef.current;
      if (m) {
        const off = new THREE.Color("#5e5a50");
        const on = new THREE.Color("#ffe6a0");
        // Light in order round the ring, starting from the fallen stone's neighbour.
        for (let i = 0; i < N; i++) m.setColorAt((FALLEN + 1 + i) % N, i < lit ? on : off);
        m.instanceColor!.needsUpdate = true;
      }
    }
  });
  return (
    <group>
      <Instanced geo={STONE} list={stones} color="#8f8a7c" cast />
      <instancedMesh ref={glowRef} args={[STONE, glowMat, N]} />
      <mesh position={[SUN_RING.x, cy + 0.12, SUN_RING.z]} receiveShadow>
        <cylinderGeometry args={[1.6, 1.8, 0.3, 9]} />
        <meshLambertMaterial color="#9d968a" />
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

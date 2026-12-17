import { useEffect, useMemo, useRef, useState } from "react";
import { rockGeo } from "./rockMat";
import { flowerHeadGeo } from "./pathProps";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { grassClumpGeo } from "./grassClump";
import { KEEP_Z, heightAt, inCastleField, pathU, treeSolids } from "./field";
import { waterU } from "./lush/waterRuns";
import { ellipseR, RIDGE_C, RIDGE_RX, RIDGE_RZ, RIDGE_THICK } from "./ridgeData";
import { LushTree, treeGeo, treeMaterial } from "./lush/trees";
import { live } from "./live";
import { HUB_EXITS, hubSignSpot } from "./fieldHub";
import { useGame } from "../store";
import { secretFound, payOnce } from "./discovery";
import { Instanced, seeded, type Inst } from "./hushWood";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 118: the north-west hill (round (-70,130)) and the north field (round (60,130)) were bare green slopes up to the
 * ring cliffs. Same restrained, instanced dressing as the east fields (boulders, bushes, wildflower drifts), and one
 * clear reason to climb to each:
 * - The Lookout (-70,132): a stone cairn, a bench and an old oak, looking down the valley. The cairn keeps 12 coins.
 * - The Hollow Oak (48,138): a huge old oak with a dark hollow in its trunk and a coin glinting inside: 20 coins.
 * 4 instanced dressing draws + 8 small meshes; shown within 220 m of each.
 */
export const LOOKOUT = { x: -70, z: 132 };
export const HOLLOW_OAK = { x: 48, z: 138 };
const BENCH = { x: -67.2, z: 129.6 };
const LOOK_OAK = { x: -77, z: 137 };
// The hollow faces the north road (the path near (60,126)), so you see it walking past.
const HOLLOW_DIR = (() => {
  const dx = 60 - HOLLOW_OAK.x;
  const dz = 124 - HOLLOW_OAK.z;
  const L = Math.hypot(dx, dz);
  return { x: dx / L, z: dz / L };
})();

const ROCK = rockGeo(1, 1); // Run 158 BRIEF19_ROCKS
// Run 161 GRASS_CLUMP: curved blade clump (was a 5-sided cone that read as a green pyramid).
const TUFT = grassClumpGeo();
// Run 158 sweep: a real flower head (cupped petals), not a faceted gem-like ball.
const BUD = flowerHeadGeo();

function innerMargin(x: number, z: number) {
  const a = Math.atan2(z - RIDGE_C.z, x - RIDGE_C.x);
  return ellipseR(a, RIDGE_RX, RIDGE_RZ) - RIDGE_THICK - Math.hypot(x - RIDGE_C.x, z - RIDGE_C.z);
}
const SPOTS = [LOOKOUT, HOLLOW_OAK, BENCH, LOOK_OAK];
// Run 196: keep boulders/bushes off the Field exit signposts (lake exit had a big bush blob in front of its sign).
let signSpots: { x: number; z: number }[] | null = null;
function nearHubSign(x: number, z: number) {
  signSpots ??= HUB_EXITS.map((e) => hubSignSpot(e.id));
  return signSpots.some((p) => Math.hypot(p.x - x, p.z - z) < 16);
}
function free(x: number, z: number, near: { x: number; z: number }[], clear: number) {
  if (innerMargin(x, z) < 8) return false;
  if (nearHubSign(x, z)) return false;
  if (Math.hypot(x, z - KEEP_Z) < 58) return false;
  if (SPOTS.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) return false;
  if (pathU(x, z) > 0.01 || waterU(x, z, 3) > 0) return false;
  return near.every((t) => Math.hypot(t.x - x, t.z - z) > clear);
}

const AREAS = [
  { x0: -135, x1: -20, z0: 95, z1: 175 },
  { x0: 20, x1: 115, z0: 95, z1: 170 },
];

function useDressing() {
  return useMemo(() => {
    const rnd = seeded(118);
    const near: { x: number; z: number }[] = [];
    for (const arr of treeSolids.values()) for (const t of arr) if (t.z > 80) near.push(t);
    const rocks: Inst[] = [];
    const bushes: Inst[] = [];
    const tufts: Inst[] = [];
    const buds: Inst[] = [];
    const solids: { x: number; z: number; r: number }[] = [];
    const hues = ["#f3eedc", "#f2cf4a", "#b48ad6", "#7fa8e0"];
    for (const A of AREAS) {
      const pick = () => [A.x0 + rnd() * (A.x1 - A.x0), A.z0 + rnd() * (A.z1 - A.z0)] as const;
      // Run 158 b32 DECLUTTER: a few boulders, a few big bushes by the cliffs, nothing inside Oakstead Field.
      for (let k = 0, n = 0; k < 400 && n < 5; k++) {
        const [x, z] = pick();
        if (!free(x, z, near, 4) || inCastleField(x, z, 14)) continue;
        const s = 0.5 + rnd() * rnd() * 1.6;
        rocks.push({ x, y: heightAt(x, z) + s * 0.22, z, sx: s * 1.2, sy: s * 0.75, sz: s, ry: rnd() * 6, c: rnd() > 0.5 ? "#a88a6b" : "#9d7d55" });
        if (s > 0.8) solids.push({ x, z, r: s * 0.95 });
        n++;
      }
      // Bushes gather toward the cliffs (higher margin = further from the wall = rarer).
      for (let k = 0, n = 0; k < 500 && n < 7; k++) {
        const [x, z] = pick();
        if (!free(x, z, near, 3) || innerMargin(x, z) > 30 + rnd() * 20 || inCastleField(x, z, 14)) continue;
        const s = 1.5 + rnd() * 0.6;
        bushes.push({ x, y: heightAt(x, z) - 0.1, z, sx: s, sy: s, sz: s, ry: rnd() * 6, c: n % 2 ? "1" : "0" });
        if (s > 1) solids.push({ x, z, r: s * 0.8 });
        n++;
      }
      // Run 177 GRASS_BASE: tufts hug bush/rock feet only, varied greens (no open scatter).
      const greens = ["#3a5a28", "#4a8a34", "#6aaa3a", "#2a6a4a", "#5a7a32"];
      for (const b of bushes) {
        const m = 2 + Math.floor(rnd() * 2);
        for (let j = 0; j < m; j++) {
          const a = rnd() * Math.PI * 2;
          const rad = b.sx * 0.55 + 0.3 + rnd() * 0.35;
          const x = b.x + Math.cos(a) * rad;
          const z = b.z + Math.sin(a) * rad;
          if (!free(x, z, near, 1.2)) continue;
          const y = heightAt(x, z);
          const s = 0.5 + rnd() * 0.45;
          tufts.push({ x, y: y - 0.04, z, sx: s, sy: s * (0.85 + rnd() * 0.3), sz: s, ry: rnd() * 6, c: greens[Math.floor(rnd() * greens.length)]! });
        }
      }
      for (const rk of rocks) {
        const m = 1 + Math.floor(rnd() * 2);
        for (let j = 0; j < m; j++) {
          const a = rnd() * Math.PI * 2;
          const rad = rk.sx * 0.4 + 0.35;
          const x = rk.x + Math.cos(a) * rad;
          const z = rk.z + Math.sin(a) * rad;
          if (!free(x, z, near, 1.2)) continue;
          const y = heightAt(x, z);
          const s = 0.5 + rnd() * 0.4;
          tufts.push({ x, y: y - 0.04, z, sx: s, sy: s, sz: s, ry: rnd() * 6, c: greens[Math.floor(rnd() * greens.length)]! });
        }
      }
    }
    return { rocks, bushes, tufts, buds, solids };
  }, []);
}

/** Real lush bushes (the shared vertex-coloured bush mesh and material), instanced: one draw per variant. */
function Bushes({ list }: { list: Inst[] }) {
  const groups = useMemo(() => [0, 1].map((v) => list.filter((b) => b.c === String(v))), [list]);
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  useEffect(() => {
    const o = new THREE.Object3D();
    groups.forEach((g, v) => {
      const m = refs[v]!.current;
      if (!m) return;
      g.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, p.ry, 0);
        o.scale.set(p.sx, p.sy, p.sz);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);
  return (
    <>
      {groups.map((g, v) => (g.length ? <instancedMesh key={v} ref={refs[v]} args={[treeGeo("bush", v), treeMaterial(), g.length]} castShadow receiveShadow /> : null))}
    </>
  );
}

/** Stone cairn: five stacked rocks, biggest at the bottom, a flat cap stone on top. */
const CAIRN: Inst[] = [
  { x: 0, y: 0.45, z: 0, sx: 1.05, sy: 0.6, sz: 0.95, ry: 0.3, c: "#a88b6b" },
  { x: 0.08, y: 1.12, z: -0.05, sx: 0.8, sy: 0.5, sz: 0.75, ry: 1.2, c: "#b49b7f" },
  { x: -0.05, y: 1.68, z: 0.04, sx: 0.6, sy: 0.4, sz: 0.58, ry: 2.1, c: "#a0835e" },
  { x: 0.03, y: 2.12, z: 0, sx: 0.44, sy: 0.3, sz: 0.42, ry: 0.7, c: "#b09478" },
  { x: 0, y: 2.44, z: 0.02, sx: 0.4, sy: 0.12, sz: 0.36, ry: 1.6, c: "#b79f85" },
];
function benchGeo() {
  const p = [
    new THREE.BoxGeometry(2.2, 0.1, 0.5).translate(0, 0.48, 0),
    new THREE.BoxGeometry(2.2, 0.36, 0.08).translate(0, 0.78, 0.24),
    new THREE.BoxGeometry(0.1, 0.48, 0.42).translate(-0.95, 0.24, 0),
    new THREE.BoxGeometry(0.1, 0.48, 0.42).translate(0.95, 0.24, 0),
  ];
  const g = mergeGeometries(p)!;
  p.forEach((x) => x.dispose());
  return g;
}

function Lookout() {
  const [taken, setTaken] = useState(() => (useGame.getState().quests?.lookoutCairn ?? 0) > 0);
  const st = useRef({ inside: false });
  const y = heightAt(LOOKOUT.x, LOOKOUT.z);
  const K = 1.3;
  const cairn = useMemo(() => CAIRN.map((c) => ({ ...c, x: c.x * K + LOOKOUT.x, y: c.y * K + y - 0.1, z: c.z * K + LOOKOUT.z, sx: c.sx * K, sy: c.sy * K, sz: c.sz * K })), [y]);
  const bench = useMemo(benchGeo, []);
  useEffect(() => () => bench.dispose(), [bench]);
  // Bench faces down the valley toward Oakstead.
  const benchYaw = Math.atan2(0 - BENCH.x, -108 - BENCH.z) + Math.PI;
  useFrame(() => {
    const d = Math.hypot(live.x - LOOKOUT.x, live.z - LOOKOUT.z);
    if (d < 9 && !st.current.inside) {
      st.current.inside = true;
      live.banner = "The Lookout";
      live.bannerMs = 1400;
    } else if (d > 14) st.current.inside = false;
    if (!taken && d < 2.3 && !live.house) {
      setTaken(true);
      useGame.getState().setQuest("lookoutCairn", 1);
      secretFound("lookout-cairn");
      payOnce("northFields#1", 12);
      live.listen = "You lift the cap stone of the cairn. Twelve coins under it, and the whole valley below.";
    }
  });
  return (
    <group>
      <Instanced geo={ROCK} list={taken ? cairn.slice(0, 4) : cairn} color="#ffffff" cast />
      {taken ? (
        <mesh geometry={rockGeo(1)} position={[LOOKOUT.x + 0.9, heightAt(LOOKOUT.x + 0.9, LOOKOUT.z + 0.4) + 0.08, LOOKOUT.z + 0.4]} rotation={[0.2, 1.6, 0.1]} scale={[0.4, 0.12, 0.36]}>
          <meshLambertMaterial color="#b7a085" />
        </mesh>
      ) : null}
      <mesh geometry={bench} position={[BENCH.x, heightAt(BENCH.x, BENCH.z), BENCH.z]} rotation={[0, benchYaw, 0]} castShadow receiveShadow>
        <meshLambertMaterial color="#7a5a3a" />
      </mesh>
      <LushTree solid={false} kind="oak" variant={5} scale={1.6} position={[LOOK_OAK.x, heightAt(LOOK_OAK.x, LOOK_OAK.z) - 0.2, LOOK_OAK.z]} />
    </group>
  );
}

function HollowOak() {
  const [taken, setTaken] = useState(() => (useGame.getState().quests?.hollowOak ?? 0) > 0);
  const coin = useRef<THREE.Mesh>(null);
  const st = useRef({ inside: false });
  const y = heightAt(HOLLOW_OAK.x, HOLLOW_OAK.z);
  const face = Math.atan2(HOLLOW_DIR.x, HOLLOW_DIR.z);
  const trunk = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.78, 1.15, 3.4, 8, 2).translate(0, 1.7, 0).toNonIndexed();
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => trunk.dispose(), [trunk]);
  const front = { x: HOLLOW_OAK.x + HOLLOW_DIR.x * 1.7, z: HOLLOW_OAK.z + HOLLOW_DIR.z * 1.7 };
  useFrame((_, dt) => {
    if (coin.current) coin.current.rotation.y += dt * 2.4;
    const d = Math.hypot(live.x - HOLLOW_OAK.x, live.z - HOLLOW_OAK.z);
    if (d < 10 && !st.current.inside) {
      st.current.inside = true;
      live.banner = "The Hollow Oak";
      live.bannerMs = 1400;
    } else if (d > 15) st.current.inside = false;
    if (!taken && Math.hypot(live.x - front.x, live.z - front.z) < 1.5 && !live.house) {
      setTaken(true);
      useGame.getState().setQuest("hollowOak", 1);
      secretFound("hollow-oak");
      payOnce("northFields#2", 20);
      live.listen = "You reach into the hollow. Twenty coins, dry as the day someone hid them.";
    }
  });
  return (
    <group position={[HOLLOW_OAK.x, y - 0.25, HOLLOW_OAK.z]}>
      <mesh geometry={trunk} castShadow receiveShadow>
        <meshLambertMaterial color="#5e4630" flatShading />
      </mesh>
      {/* Its crown: an oak grown on the old trunk, so the big trunk hides the small one. */}
      <LushTree solid={false} kind="oak" variant={2} scale={1.75} position={[0, 2.5, 0]} />
      <group rotation={[0, face, 0]}>
        {/* The hollow: a dark oval set into the trunk face, with a lip of lighter bark round it. */}
        <mesh position={[0, 1.15, 0.98]} scale={[0.5, 0.78, 0.2]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial color="#160e08" />
        </mesh>
        <mesh position={[0, 1.15, 0.95]} scale={[0.62, 0.92, 0.18]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshLambertMaterial color="#7a5c40" />
        </mesh>
        {taken ? null : (
          <mesh ref={coin} position={[0, 0.98, 1.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.035, 12]} />
            <meshBasicMaterial color="#ffd23a" />
          </mesh>
        )}
      </group>
    </group>
  );
}

export function NorthFields() {
  const lay = useDressing();
  const nw = useRef<THREE.Group>(null);
  useEffect(() => {
    treeSolids.set("northFields", [
      ...lay.solids,
      { x: LOOKOUT.x, z: LOOKOUT.z, r: 1.0 },
      { x: LOOK_OAK.x, z: LOOK_OAK.z, r: 0.6 },
      { x: HOLLOW_OAK.x, z: HOLLOW_OAK.z, r: 1.2 },
    ]);
    return () => void treeSolids.delete("northFields");
  }, [lay]);
  useFrame(() => {
    if (nw.current) nw.current.visible = !live.house && Math.min(Math.hypot(live.x - LOOKOUT.x, live.z - LOOKOUT.z), Math.hypot(live.x - HOLLOW_OAK.x, live.z - HOLLOW_OAK.z)) < 220;
  });
  return (
    <group ref={nw}>
      <Instanced geo={ROCK} list={lay.rocks} color="#ffffff" cast />
      <Bushes list={lay.bushes} />
      <Instanced geo={TUFT} list={lay.tufts} color="#ffffff" />
      <Instanced geo={BUD} list={lay.buds} color="#ffffff" basic />
      <Lookout />
      <HollowOak />
    </group>
  );
}

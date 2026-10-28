// Run 148 CASTLE_WAY (Payton: "an inviting castle hill"): the road over the hill down to the keep was bare dirt
// through plain grass. Now it is lined: warm lantern posts every 12 m on alternating sides, low rounded hedges,
// and flower beds in the castle colours along both verges. All instanced (5 draws for the whole avenue), no lights.
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { heightAt, pathU, KEEP_Z } from "./field";
import { lamb } from "./mats";
import { LushForest, type TreeSpec } from "./lush/trees";
import { live } from "./live";
import { inPathBlock } from "./wallPath";
import { flowerHeadGeo, flowerStemGeo, lanternFrameGeo, lanternGlassGeo } from "./pathProps";

const Z0 = -28;
const Z1 = KEEP_Z - 36; // stop short of the moat and the gate
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

function useInst(ref: React.RefObject<THREE.InstancedMesh | null>, list: { x: number; y: number; z: number; s: [number, number, number]; c?: string; ry?: number }[]) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    list.forEach((it, i) => {
      _q.setFromEuler(new THREE.Euler(0, it.ry ?? 0, 0));
      _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(...it.s));
      m.setMatrixAt(i, _m);
      if (it.c) m.setColorAt(i, _c.set(it.c));
    });
    m.count = list.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, list]);
}

export function CastleWay() {
  const { posts, lamps, hedges, blooms } = useMemo(() => {
    const posts: { x: number; y: number; z: number; s: [number, number, number] }[] = [];
    const lamps: typeof posts = [];
    const hedges: { x: number; y: number; z: number; s: [number, number, number]; ry?: number }[] = [];
    const blooms: { x: number; y: number; z: number; s: [number, number, number]; c: string }[] = [];
    // Road edge: walk out from the centre line until off the path, so the verge follows any bend.
    const edge = (z: number, side: number) => {
      let x = 0;
      for (let k = 0; k < 40 && pathU(x, z) > 0.3; k++) x += side * 0.25;
      return x + side * 0.6;
    };
    const COLS = ["#c8303a", "#f2d24a", "#f6f0e6", "#7a5ac8", "#e86a9a"];
    let n = 0;
    for (let z = Z0; z <= Z1; z += 1.5) {
      for (const side of [-1, 1]) {
        const ex = edge(z, side);
        // Hedge segment just outside the flowers, with gaps every 12 m for the lanterns.
        const lantern = Math.abs(((z - Z0) % 12) - (side > 0 ? 0 : 6)) < 0.76;
        // Run 158 BRIEF19_BUSHES: no solid row of hedge balls; a cluster of two or three leafy shrubs every ~9 m,
        // staggered side to side (about a third of the old count).
        const step = Math.round((z - Z0) / 1.5);
        if (!lantern && (step + (side > 0 ? 3 : 0)) % 6 === 0) {
          const k = 2 + ((step >> 1) % 2);
          for (let j = 0; j < k; j++) {
            const bx = ex + side * (1.2 + (j % 2) * 0.7);
            const bz = z + (j - (k - 1) / 2) * 1.05;
            hedges.push({ x: bx, y: heightAt(bx, bz) - 0.05, z: bz, s: [0.62 + ((step + j) % 3) * 0.12, 1, 1], ry: step * 1.3 + j });
          }
        } else if (lantern) {
          const px = ex + side * 0.9;
          const y = heightAt(px, z);
          posts.push({ x: px, y: y + 1.1, z, s: [1, 1, 1] });
          lamps.push({ x: px, y: y + 2.28, z, s: [1, 1, 1] });
        }
        // Two or three blooms per step in the verge.
        for (let b = 0; b < 3; b++) {
          const bx = ex + side * (0.1 + ((n * 37 + b * 13) % 10) / 14);
          const bz = z + ((n * 17 + b * 29) % 10) / 7 - 0.7;
          blooms.push({ x: bx, y: heightAt(bx, bz) + 0.14, z: bz, s: [1, 0.8 + (b % 2) * 0.3, 1], c: COLS[(n + b * 2) % COLS.length]! });
        }
        n++;
      }
    }
    // Run 158 b29 WALL_PATHS: nothing on the road where it runs through a gate's rock block.
    const keep = (o: { x: number; z: number }) => !inPathBlock(o.x, o.z, 0.8);
    return { posts: posts.filter(keep), lamps: lamps.filter(keep), hedges: hedges.filter(keep), blooms: blooms.filter(keep) };
  }, []);
  const postR = useRef<THREE.InstancedMesh>(null);
  const capR = useRef<THREE.InstancedMesh>(null);
  const lampR = useRef<THREE.InstancedMesh>(null);
  const bushSpots = useMemo<TreeSpec[]>(() => hedges.map((h, i) => ({ x: h.x, z: h.z, y: h.y, s: h.s[0], kind: "bush", seed: i * 7 + 1 })), [hedges]);
  const bloomR = useRef<THREE.InstancedMesh>(null);
  useInst(postR, posts);
  useInst(capR, lamps);
  useInst(lampR, lamps);
  const stemR = useRef<THREE.InstancedMesh>(null);
  useInst(bloomR, blooms);
  useInst(stemR, useMemo(() => blooms.map(({ c: _c2, ...b }) => b), [blooms]));
  return (
    <group>
      <instancedMesh ref={postR} args={[undefined, undefined, posts.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 2.2, 6]} />
        {lamb("#3a2a1c", { kind: "wood" })}
      </instancedMesh>
      {/* Run 158 sweep: an iron lantern (posts, hipped cap, finial) round a glowing pane, not a box under a cone. */}
      <instancedMesh ref={capR} args={[lanternFrameGeo(), undefined, lamps.length]} castShadow>
        {lamb("#2a2622", { kind: "metal" })}
      </instancedMesh>
      <instancedMesh ref={lampR} args={[lanternGlassGeo(), undefined, lamps.length]}>
        {lamb("#ffd27a", { emissive: "#ffb040", emit: 1.4 })}
      </instancedMesh>
      <LushForest spots={bushSpots} castShadow={live.quality === "high"} />
      {/* Run 158 sweep: real flowers (cupped petals on a stem with leaves), not faceted gem-like balls. */}
      <instancedMesh ref={bloomR} args={[flowerHeadGeo(), undefined, blooms.length]}>
        {lamb("#ffffff", { kind: "flower", side: THREE.DoubleSide })}
      </instancedMesh>
      <instancedMesh ref={stemR} args={[flowerStemGeo(), undefined, blooms.length]}>
        {lamb("#ffffff", { vertexColors: true, side: THREE.DoubleSide })}
      </instancedMesh>
    </group>
  );
}

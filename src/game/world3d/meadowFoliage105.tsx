import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { treeSolids } from "./field";
import { gfxLevel } from "./lush/atmo";
import { NIGHT_DESAT, NIGHT_DESAT_GLSL } from "./lush/palette";
import { roundedLeafWidth } from "./roundedLeaf";
import { wetPlantShader, updateWetPlants } from "./wetPlants";
import { wildflowerPlantGeo, FLOWER_KINDS } from "./wildflowers";
import { FLOWER_KINDS_105, flowerSpots, stemClusters, treePatch, type FoliageSpot } from "./grassFoliage105";

/**
 * NUM-105 foliage variety (Kal t1774u): little clusters of a stem-with-a-side-leaf plant, and scattered wildflower
 * drifts in sunny grass. Camera-centred, rebuilt only after the camera moves ~7 m; one InstancedMesh for the stem
 * plants and one per flower kind (at most 5 draw calls), no shadows. Hidden indoors like the grass.
 */

const HI = { r: 46, stemCap: 900, flowerCap: 420 };
const LO = { r: 26, stemCap: 320, flowerCap: 160 };

/** A slender curved stem with one large rounded leaf and a pointed tip. */
export function stemLeafGeo() {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  // xy: amount of leaf motion (0 = rooted stem, 1 = leaf tip), z unused.
  const flex: number[] = [];
  const SEG = 8;
  const SIDES = 5;
  const H = 0.42;
  const stemX = (t: number) => 0.075 * t * t - 0.025 * Math.sin(t * Math.PI);
  for (let k = 0; k <= SEG; k++) {
    const t = k / SEG;
    const cx = stemX(t);
    const cz = 0.018 * Math.sin(t * Math.PI);
    const r = 0.0075 * (1 - t) + 0.0022 * t;
    const g = 0.72 + 0.28 * t;
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2;
      pos.push(cx + Math.cos(a) * r, H * t, cz + Math.sin(a) * r);
      col.push(0.3 * g, 0.62 * g, 0.2 * g);
      flex.push(0);
    }
    if (k < SEG) {
      for (let j = 0; j < SIDES; j++) {
        const a = k * SIDES + j;
        const b = k * SIDES + ((j + 1) % SIDES);
        idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    }
  }
  // Cap the top of the tapered stem.
  const cap = pos.length / 3;
  pos.push(stemX(1), H + 0.002, 0);
  col.push(0.3, 0.62, 0.2);
  flex.push(0);
  for (let j = 0; j < SIDES; j++) idx.push(cap, SEG * SIDES + ((j + 1) % SIDES), SEG * SIDES + j);

  const leaf = (y: number, dir: number, len: number, wid: number, rise: number) => {
    const t0 = y / H;
    const sx = stemX(t0), sz = 0.018 * Math.sin(t0 * Math.PI);
    const b = pos.length / 3;
    const L = 20;
    const C = 4;
    for (let k = 0; k <= L; k++) {
      // Cosine spacing keeps both rounded ends smooth.
      const t = (1 - Math.cos((k / L) * Math.PI)) * 0.5;
      const w = wid * roundedLeafWidth(t);
      for (let j = 0; j <= C; j++) {
        const u = (j / C) * 2 - 1;
        const side = u * w;
        // Tilted leaf, gently arched and cupped so it reads from above and from the side.
        const arc = rise * Math.sin(t * Math.PI * 0.65) - 0.065 * t * t;
        const cup = 0.018 * (1 - u * u) * Math.sin(t * Math.PI);
        pos.push(
          sx + dir * len * t,
          y + arc + side * 0.52 - cup * 0.85,
          sz + side * 0.85 + cup * 0.52,
        );
        const g = 0.76 + 0.24 * t;
        const vein = j === C / 2 ? 0.09 * (1 - t * 0.5) : 0;
        col.push(0.30 * g + vein * 0.5, 0.63 * g + vein, 0.20 * g + vein * 0.3);
        flex.push(t);
      }
      if (k < L) {
        for (let j = 0; j < C; j++) {
          const a = b + k * (C + 1) + j;
          const c = a + C + 1;
          idx.push(a, c, a + 1, a + 1, c, c + 1);
        }
      }
    }
  };
  leaf(H * 0.42, 1, 0.36, 0.145, 0.115);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("rainFlex", new THREE.Float32BufferAttribute(flex, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 0.1;
  return g;
}

const STEM_TINT = ["#5fae3c", "#4f9c34", "#6fbc46", "#57a538"];

export function MeadowFoliage105() {
  const { gl } = useThree();
  const low = gfxLevel(gl) !== "high";
  const cfg = low ? LO : HI;
  const group = useRef<THREE.Group>(null);
  const stemRef = useRef<THREE.InstancedMesh>(null);
  const flowerRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef({ x: 1e9, z: 1e9, trees: -1 });
  const stemGeo = useMemo(stemLeafGeo, []);
  const flowerGeos = useMemo(() => FLOWER_KINDS.slice(0, FLOWER_KINDS_105).map((k) => wildflowerPlantGeo(k, 0)), []);
  const mats = useMemo(() => {
    const mk = (kind: "meadow" | "flower") => {
      const m = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uNightDesat = NIGHT_DESAT;
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNightDesat;").replace("#include <color_fragment>", "#include <color_fragment>\n" + NIGHT_DESAT_GLSL);
        wetPlantShader(sh, kind);
      };
      return m;
    };
    const stem = mk("meadow"), flower = mk("flower");
    stem.customProgramCacheKey = () => "wet-plant-180-meadow";
    flower.customProgramCacheKey = () => "wet-plant-180-meadow-flower";
    return { stem, flower };
  }, []);
  useEffect(
    () => () => {
      stemGeo.dispose();
      mats.stem.dispose();
      mats.flower.dispose();
    },
    [stemGeo, mats],
  );

  const rebuild = (cx: number, cz: number) => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const sc = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const put = (mesh: THREE.InstancedMesh | null | undefined, list: FoliageSpot[], cap: number, tint?: (s: FoliageSpot, i: number) => string) => {
      if (!mesh) return;
      const n = Math.min(cap, list.length);
      for (let i = 0; i < n; i++) {
        const s = list[i]!;
        q.setFromEuler(e.set(0, s.yaw, 0));
        m.compose(p.set(s.x, s.y, s.z), q, sc.set(s.s, s.s, s.s));
        mesh.setMatrixAt(i, m);
        if (tint) {
          c.set(tint(s, i));
          mesh.setColorAt(i, c);
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    put(stemRef.current, stemClusters(cx, cz, cfg.r, low), cfg.stemCap, (s) => STEM_TINT[Math.floor(Math.abs(s.x * 7.3 + s.z * 3.1)) % STEM_TINT.length]!);
    const flowers = flowerSpots(cx, cz, cfg.r, low);
    for (let k = 0; k < FLOWER_KINDS_105; k++) put(flowerRefs.current[k], flowers.filter((f) => f.kind === k), cfg.flowerCap);
  };

  useFrame(({ camera, clock }) => {
    updateWetPlants(clock.elapsedTime);
    const g = group.current;
    if (!g) return;
    g.visible = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
    if (!g.visible) return;
    const cx = camera.position.x;
    const cz = camera.position.z;
    const trees = treeSolids.size;
    if (Math.hypot(cx - last.current.x, cz - last.current.z) > 7 || trees !== last.current.trees) {
      last.current = { x: cx, z: cz, trees };
      // warm the tree grid used by placement
      treePatch(cx, cz, treeSolids);
      rebuild(cx, cz);
    }
  });

  return (
    <group ref={group}>
      <instancedMesh ref={stemRef} args={[stemGeo, mats.stem, cfg.stemCap]} frustumCulled receiveShadow={false} />
      {flowerGeos.map((geo, k) => (
        <instancedMesh
          key={k}
          ref={(el) => {
            flowerRefs.current[k] = el;
          }}
          args={[geo, mats.flower, cfg.flowerCap]}
          frustumCulled
        />
      ))}
    </group>
  );
}

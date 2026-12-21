import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { treeSolids } from "./field";
import { gfxLevel } from "./lush/atmo";
import { NIGHT_DESAT, NIGHT_DESAT_GLSL } from "./lush/palette";
import { wildflowerPlantGeo, FLOWER_KINDS } from "./wildflowers";
import { FLOWER_KINDS_105, flowerSpots, stemClusters, treePatch, type FoliageSpot } from "./grassFoliage105";

/**
 * NUM-105 foliage variety (Kal t1774u): little clusters of a stem-with-a-side-leaf plant, and scattered wildflower
 * drifts in sunny grass. Camera-centred, rebuilt only after the camera moves ~7 m; one InstancedMesh for the stem
 * plants and one per flower kind (at most 5 draw calls), no shadows. Hidden indoors like the grass.
 */

const HI = { r: 46, stemCap: 900, flowerCap: 420 };
const LO = { r: 26, stemCap: 320, flowerCap: 160 };

/** An upright slightly curved stem with one leaf branching off to the side (and a small leaf near the top). ~14 tris. */
export function stemLeafGeo() {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const SEG = 3;
  const H = 0.42;
  const base = 0;
  for (let k = 0; k <= SEG; k++) {
    const t = k / SEG;
    const cx = 0.05 * t * t;
    const w = 0.014 * (1 - t * 0.5);
    pos.push(cx - w, H * t, 0, cx + w, H * t, 0);
    const g = 0.62 + 0.38 * t;
    col.push(0.3 * g, 0.62 * g, 0.2 * g, 0.3 * g, 0.62 * g, 0.2 * g);
    if (k < SEG) {
      const i = k * 2;
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  const leaf = (y: number, dir: number, len: number, wid: number, rise: number) => {
    const b = pos.length / 3;
    const sx = 0.05 * (y / H) * (y / H);
    const L = 4;
    for (let k = 0; k <= L; k++) {
      const t = k / L;
      const x = sx + dir * len * t;
      const yy = y + rise * Math.sin(t * Math.PI * 0.6) - 0.05 * t * t;
      const w = wid * Math.sin(Math.min(1, t * 1.1 + 0.08) * Math.PI) * (1 - t * 0.35) + 0.003;
      // leaf lies mostly flat-ish, tilted, spread along z
      pos.push(x, yy, -w, x, yy + w * 0.35, w);
      const g = 0.7 + 0.3 * t;
      col.push(0.26 * g, 0.58 * g, 0.18 * g, 0.34 * g, 0.68 * g, 0.22 * g);
      if (k < L) {
        const i = b + k * 2;
        idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
  };
  leaf(H * 0.42, 1, 0.24, 0.05, 0.07);
  leaf(H * 0.78, -1, 0.13, 0.032, 0.05);
  void base;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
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
    const mk = () => {
      const m = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uNightDesat = NIGHT_DESAT;
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNightDesat;").replace("#include <color_fragment>", "#include <color_fragment>\n" + NIGHT_DESAT_GLSL);
      };
      return m;
    };
    return { stem: mk(), flower: mk() };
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

  useFrame(({ camera }) => {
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

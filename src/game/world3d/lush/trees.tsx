import { useEffect, useId, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight, treeSolids, type SolidTree } from "../field";
import { oakScatterClearsTree } from "../oakScatterPaths";
import { live } from "../live";
import { atmo, NIGHT_COOL } from "./atmo";
import { seeded } from "./grid";
import { registerTree } from "../ambientLife";

import { birchGeo, broadGeo, leafAtlas, pineGeo, shrubGeo } from "./treeKit";

/**
 * Look pass 3: painterly trees. Smooth tapered trunks with root flares and bark, limbs into the canopy, and canopies
 * of many alpha leaf-card clusters (darker inside, sunlit on top, swaying). Builders live in treeKit.ts; every tree is
 * still one geometry + one shared material, so forests stay instanced. High tier gets more clusters and sides.
 */

export type TreeKind = "oak" | "pine" | "bush" | "tall" | "short" | "wide" | "crooked" | "young" | "birch" | "blossom";
const geoCache = new Map<string, THREE.BufferGeometry>();
export function treeGeo(kind: TreeKind, variant: number, forceLite = false) {
  const lite = forceLite || live.quality !== "high";
  const k = `${lite ? "L" : ""}${kind}${variant}`;
  let g = geoCache.get(k);
  if (!g) {
    const seed = variant + 1;
    if (kind === "birch") g = birchGeo(seed, lite);
    else if (kind === "pine") g = pineGeo(seed, lite);
    else if (kind === "bush") g = shrubGeo(seed, lite);
    else g = broadGeo(kind, seed, lite);
    geoCache.set(k, g);
  }
  return g;
}
export const OAK_VARIANTS = 5;
/** Base trunk radius per silhouette at scale 1 (matches the trunkInto calls above). */
export function trunkRadius(kind: TreeKind) {
  return kind === "bush" ? 0 : kind === "birch" ? 0.24 : kind === "oak" ? 0.4 : kind === "pine" ? 0.26 : kind === "tall" ? 0.44 : kind === "young" ? 0.22 : kind === "blossom" ? 0.3 : 0.38;
}
export const PINE_VARIANTS = 4;
export const BUSH_VARIANTS = 3;
export const SHAPE_VARIANTS = 3;

const uniforms = {
  uTime: { value: 0 },
  uSunDir: { value: atmo.sunDir },
  uSunColor: { value: atmo.sunColor },
  uBack: { value: 1 },
  // Run 67: leaves near the camera or on its sight line to the hero dither away (see LushTreeClock's fade prop).
  uFadeOn: { value: 0 },
  uFadeHero: { value: new THREE.Vector3() },
  uNightCool: NIGHT_COOL,
};

let sharedMat: THREE.MeshStandardMaterial | null = null;
/** One material for every lush tree. Leaves sway; canopy edges glow toward a low sun. */
export function treeMaterial() {
  if (sharedMat) return sharedMat;
  // Look pass 3: leaf cards are cut out of the atlas (alphaTest; the shadow pass cuts them out too); wood samples
  // the atlas' opaque strip. Double-sided so cards read from both faces.
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.1,
    map: leafAtlas(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  m.customProgramCacheKey = () => "lush-tree-cards-331";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float aSway; attribute vec3 aBark; uniform float uTime; varying float vLushLeaf; varying vec3 vLushW; varying vec3 vBark; varying float vAboveBase;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          vec3 wp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #ifdef USE_INSTANCING
            wp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #endif
          float ph = wp.x * 0.13 + wp.z * 0.17;
          float gust = sin(uTime * 0.55 + wp.x * 0.045 + wp.z * 0.06) * 0.5 + 0.5;
          float s = aSway * (0.03 + gust * 0.07);
          transformed.x += sin(uTime * 1.3 + ph + position.y * 0.6) * s;
          transformed.z += cos(uTime * 1.1 + ph * 1.3 + position.x * 0.5) * s * 0.7;
          transformed.y += sin(uTime * 1.7 + ph + position.x * 0.9) * s * 0.25;
          vLushLeaf = step(0.5, 1.0 - aBark.z) * step(0.05, aSway);
          // Look pass 3: leaf cards flutter a little on their own, out of step with the gust.
          float fl = (1.0 - step(0.5, aBark.z)) * aSway;
          transformed += objectNormal * sin(uTime * 3.3 + position.x * 2.1 + position.z * 1.7 + position.y * 2.9) * fl * 0.035;
          vBark = aBark;
        }`,
      )
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        {
          vec3 origin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vLushW = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #ifdef USE_INSTANCING
            origin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vLushW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #endif
          vAboveBase = vLushW.y - origin.y;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uBack; uniform float uNightCool; uniform float uFadeOn; uniform vec3 uFadeHero; varying float vLushLeaf; varying vec3 vLushW; varying vec3 vBark; varying float vAboveBase;
float lushH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lushN(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lushH(i), lushH(i + vec2(1.0, 0.0)), f.x), mix(lushH(i + vec2(0.0, 1.0)), lushH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (vBark.z > 0.5) {
          // Look pass 3: procedural bark. 1 = furrowed broadleaf, 2 = birch (chalk with dark lenticels), 3 = pine plates.
          vec2 b = vBark.xy;
          float n1 = lushN(vec2(b.x * 1.3, b.y * 0.35));
          float n2 = lushN(b * vec2(4.0, 1.3) + 7.0);
          if (vBark.z < 1.5) {
            float f = abs(fract(b.x * 1.7 + n1 * 0.9) - 0.5) * 2.0;
            diffuseColor.rgb *= mix(0.36, 1.2, smoothstep(0.08, 0.55, f)) * (0.84 + 0.3 * n2);
          } else if (vBark.z < 2.5) {
            float len = smoothstep(0.74, 0.84, lushN(vec2(b.x * 2.6, b.y * 10.0)));
            float pch = smoothstep(0.7, 0.8, lushN(vec2(b.x * 0.9, b.y * 1.7) + 3.0));
            diffuseColor.rgb = mix(diffuseColor.rgb * (0.93 + 0.1 * n2), vec3(0.17, 0.15, 0.14), max(len * 0.9, pch * 0.7));
          } else {
            vec2 q = vec2(b.x * 1.3 + n1 * 0.5, b.y * 0.75 + n2 * 0.45);
            float plate = abs(fract(q.x) - 0.5) + abs(fract(q.y) - 0.5);
            diffuseColor.rgb *= mix(0.5, 1.12, smoothstep(0.12, 0.5, plate)) * (0.88 + 0.22 * n2);
          }
        }`,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        // leaf cards keep their soft crown normal on both faces (no dark backs)
        if (vBark.z < 0.5) normal = normalize(vNormal);`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (uFadeOn > 0.5) {
          vec3 seg = uFadeHero - cameraPosition;
          float t = clamp(dot(vLushW - cameraPosition, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
          float off = length(vLushW - (cameraPosition + seg * t));
          float ends = 1.0 - smoothstep(0.8, 0.95, t);
          // Run 151: trunks too, in a narrower band (only the bit right on the sight line, or one the camera is
          // nearly touching), so a trunk between the camera and the hero no longer hides him.
          float line = vLushLeaf > 0.5 ? (1.0 - smoothstep(1.3, 2.4, off)) * ends : (1.0 - smoothstep(0.45, 0.9, off)) * ends;
          float near = vLushLeaf > 0.5 ? 1.0 - smoothstep(1.8, 3.0, length(vLushW - cameraPosition)) : 1.0 - smoothstep(0.9, 1.6, length(vLushW - cameraPosition));
          // Run 331: the near/line dither is for tree canopies (so a low camera does not hit a green wall).
          // On a shrub underfoot it read as a dark see-through mesh; leaves close to the trunk stay solid.
          float fade = max(line, near) * smoothstep(1.2, 2.0, vAboveBase);
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (noise < fade * 0.82) discard;
        }`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        // Look pass 3c: leaves are matte. Facing the moon (or a low sun), rough GGX sheen on the crown normals washed
        // whole canopies out to pale grey-white at night.
        if (vBark.z < 0.5) { reflectedLight.directSpecular *= 0.12; reflectedLight.indirectSpecular *= 0.25; }
        // Look pass 3f: bark is matte too; grazing Fresnel drew pale lines along every arch rib in the giant tree's tunnel.
        else { reflectedLight.directSpecular *= 0.3; reflectedLight.indirectSpecular *= 0.15; }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vLushW - cameraPosition);
          float toward = pow(max(dot(V, uSunDir), 0.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * uSunColor * toward * 0.55 * vLushLeaf * uBack;
        }
        if (uNightCool > 0.001) {
          // Run 310: moonlit crowns. Leaves desaturate toward a cool blue-green and pick up a soft silver sky light on
          // their upper sides, so canopies keep their shape at night instead of going flat black. Bark gets less.
          vec3 nW = normalize(inverseTransformDirection(normal, viewMatrix));
          float lumT = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          vec3 moonT = mix(diffuseColor.rgb, vec3(lumT) * vec3(0.62, 0.8, 1.0), 0.55);
          float top = clamp(nW.y * 0.5 + 0.5, 0.0, 1.0);
          float leafK = vBark.z < 0.5 ? 1.0 : 0.5;
          // NUM-88 (Kal t1473u: pine needles stay bright daytime green at night): the moon glow grew with the leaf's own
          // colour, so the bright yellow-green pine needles glowed. It now follows a capped brightness and pines are
          // pulled down toward the dark night-blue of the ground and the other trees.
          float pineN = vLushLeaf * smoothstep(0.2, 0.42, diffuseColor.g - diffuseColor.b) * smoothstep(0.02, 0.12, diffuseColor.g - diffuseColor.r);
          moonT *= min(1.0, 0.2 / max(lumT, 0.001)) * (1.0 - 0.35 * pineN);
          totalEmissiveRadiance += moonT * (0.08 + 0.22 * top * top) * uNightCool * leafK;
        }`,
      );
  };
  sharedMat = m;
  return m;
}

/** fade: Run 67, in the world only (not the character lab): leaves the camera sits in, or that stand on its sight
 *  line to the hero, dither to ~20% so a low wide canopy reads as see-through instead of a green wall. Trunks dither only
 *  where they sit right on that line (Run 151). */
export function LushTreeClock({ fade = false }: { fade?: boolean }) {
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uFadeOn.value = fade && !live.house && !live.dungeon ? 1 : 0;
    uniforms.uFadeHero.value.set(live.x, live.y + (live.mounted ? 2.2 : 1.3), live.z);
    uniforms.uBack.value = Math.max(0, 1 - atmo.dusk * 1.3) * Math.min(1.4, atmo.sunI);
  });
  return null;
}

export type TreeSpec = { x: number; z: number; s: number; kind: TreeKind; y?: number; seed?: number };

/**
 * Run 451 TREE_CHOP: every LushForest tree is findable by its spot, so the chopping code (treeChop.ts) can hide one
 * instance (zero-scale matrix: far cells share the same buffer), shake it, or swap it for a single falling mesh.
 */
export type TreeInst = { im: THREE.InstancedMesh; i: number; kind: TreeKind; variant: number; x: number; z: number; s: number; m0: THREE.Matrix4; tint: THREE.Color };
export const treeInstances = new Map<string, TreeInst>();
export const treeInstKey = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
export function setTreeInstanceMatrix(t: TreeInst, m: THREE.Matrix4 | null) {
  t.im.setMatrixAt(t.i, m ?? ZERO_M);
  t.im.instanceMatrix.needsUpdate = true;
}

const CELL = 320;
const WHITE = new THREE.Color(1, 1, 1);

/** A whole forest in a handful of draw calls: instanced per variant, bucketed so far cells cull. */
/**
 * NUM-89 Run 552 SOLID_TRUNKS (Kal): every LushForest registers its own drawn trunks in treeSolids (base radius x the
 * instance's real width, the drawn height for the climb / branch perch). solidKey names the list (the chop rules look
 * for "broad" and "varietyTrees"); false switches it off for a caller that registers its own. Bushes and trunks under
 * solidMin stay walk-through.
 */
export function LushForest({
  spots: allSpots,
  castShadow = true,
  solidKey,
  solidMin = 0.3,
  solidK = 1.15,
}: {
  spots: TreeSpec[];
  castShadow?: boolean;
  solidKey?: string | false;
  solidMin?: number;
  solidK?: number;
}) {
  const spots = useMemo(() => {
    const remove = (t: TreeSpec) => oakScatterClearsTree(t.x, t.z, Math.max(0.3, trunkRadius(t.kind) * t.s * 1.2));
    return allSpots.some(remove) ? allSpots.flatMap((t, i) => remove(t) ? [] : [t.seed === undefined ? { ...t, seed: i } : t]) : allSpots;
  }, [allSpots]);
  const group = useRef<THREE.Group>(null);
  const autoKey = "lush:" + useId();
  const key = solidKey === false ? null : solidKey ?? autoKey;
  // Leafy trees shed the odd leaf near the hero (ambientLife); pines and bushes don't.
  useEffect(() => {
    const offs: (() => void)[] = [];
    for (const t of spots) {
      if (t.kind === "pine" || t.kind === "bush") continue;
      const off = registerTree(t.x, t.y ?? Number.NaN, t.z, t.s);
      if (off) offs.push(off);
    }
    return () => offs.forEach((f) => f());
  }, [spots]);
  const meshes = useMemo(() => {
    const buckets = new Map<string, { kind: TreeSpec["kind"]; variant: number; items: TreeSpec[]; cx: number; cz: number }>();
    spots.forEach((t, i) => {
      const nVar = t.kind === "pine" ? PINE_VARIANTS : t.kind === "bush" ? BUSH_VARIANTS : t.kind === "oak" ? OAK_VARIANTS : SHAPE_VARIANTS;
      const variant = Math.abs(Math.floor((t.seed ?? i) * 2654435761)) % nVar;
      const cx = Math.floor(t.x / CELL);
      const cz = Math.floor(t.z / CELL);
      const k = `${cx},${cz},${t.kind}${variant}`;
      let b = buckets.get(k);
      if (!b) {
        b = { kind: t.kind, variant, items: [], cx, cz };
        buckets.set(k, b);
      }
      b.items.push(t);
    });
    const mat = treeMaterial();
    const dummy = new THREE.Object3D();
    const out: THREE.InstancedMesh[] = [];
    const tint = new THREE.Color();
    for (const b of buckets.values()) {
      const geo = treeGeo(b.kind, b.variant);
      const im = new THREE.InstancedMesh(geo, mat, b.items.length);
      im.name = `tree:${b.kind}`; // probes find a species by name
      im.userData.treeItems = b.items;
      im.userData.treeVariant = b.variant;
      const box = new THREE.Box3();
      b.items.forEach((t, i) => {
        const rnd = seeded(Math.round(t.x * 13 + t.z * 7) + 3);
        const y0 = t.y ?? fieldHeight(t.x, t.z);
        // Pass 2: on a slope, sink to (most of) the lowest ground under the root spread, so the downhill roots
        // are in the earth instead of over it.
        const rr = 0.9 * t.s;
        const lo = Math.min(fieldHeight(t.x + rr, t.z), fieldHeight(t.x - rr, t.z), fieldHeight(t.x, t.z + rr), fieldHeight(t.x, t.z - rr));
        const y = y0 - Math.max(0, Math.min(0.8 * t.s, (fieldHeight(t.x, t.z) - lo) * 0.85));
        dummy.position.set(t.x, y - 0.12 * t.s, t.z);
        // Pass 2: a visible lean per tree (up to ~4 degrees) and more height/squash spread.
        dummy.rotation.set((rnd() - 0.5) * 0.14, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
        const sy = t.s * (0.86 + rnd() * 0.3);
        // Run 148: copies of one variant differ: a little wider or narrower, and a slight per-tree tint
        // (greener / more olive, lighter / darker) so a grove is not one stamp repeated.
        const sw = t.s * (0.9 + rnd() * 0.2);
        dummy.scale.set(sw, sy, sw * (0.94 + rnd() * 0.12));
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.25 + (rnd() - 0.5) * 0.08, 0.35 + rnd() * 0.3, 0.5);
        tint.lerp(WHITE, 0.72).multiplyScalar(0.9 + rnd() * 0.2);
        // Run 425: blossom trees keep their pink (the green tint would turn it grey).
        if (t.kind === "blossom") tint.setRGB(1, 1, 1).multiplyScalar(0.92 + rnd() * 0.12);
        im.setColorAt(i, tint);
        box.expandByPoint(new THREE.Vector3(t.x, y, t.z));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      box.expandByScalar(16);
      im.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      im.castShadow = castShadow;
      im.receiveShadow = true;
      im.matrixAutoUpdate = false;
      out.push(im);
      if (live.quality === "high") {
        // Look pass 3: High tier draws the full leaf-card trees near the camera and the lighter build (same
        // instances, shared buffers) for far cells, so a 1.7 km view doesn't pay full detail for every tree.
        const far = new THREE.InstancedMesh(treeGeo(b.kind, b.variant, true), mat, b.items.length);
        far.instanceMatrix = im.instanceMatrix;
        far.instanceColor = im.instanceColor;
        far.name = `tree:${b.kind}:far`;
        far.boundingSphere = im.boundingSphere;
        far.castShadow = false;
        far.receiveShadow = true;
        far.matrixAutoUpdate = false;
        far.userData.farOf = im;
        im.userData.hasFar = true;
        out.push(far);
      }
    }
    return out;
  }, [spots, castShadow]);

  useEffect(() => {
    const g = group.current;
    if (!g) return;
    const keys: string[] = [];
    const solidList: SolidTree[] | null = key ? [] : null;
    for (const m of meshes) {
      g.add(m);
      const items = m.userData.treeItems as TreeSpec[] | undefined;
      if (!items || m.userData.farOf) continue;
      items.forEach((t, i) => {
        const key = treeInstKey(t.x, t.z);
        const m0 = new THREE.Matrix4();
        m.getMatrixAt(i, m0);
        const tint = new THREE.Color();
        if (m.instanceColor) m.getColorAt(i, tint);
        treeInstances.set(key, { im: m, i, kind: t.kind, variant: m.userData.treeVariant as number, x: t.x, z: t.z, s: t.s, m0, tint });
        keys.push(key);
        if (solidList) {
          const tr = trunkRadius(t.kind);
          if (tr > 0) {
            m0.decompose(_sp, _sq, _ss);
            const r = tr * _ss.x * solidK;
            if (r >= solidMin) solidList.push({ x: t.x, z: t.z, r, h: treeTop(t.kind, m.userData.treeVariant as number) * _ss.y + (_sp.y - fieldHeight(t.x, t.z)), pine: t.kind === "pine" }); // NUM-135
          }
        }
      });
    }
    if (solidList && key) treeSolids.set(key, solidList);
    return () => {
      if (key) treeSolids.delete(key);
      for (const k of keys) treeInstances.delete(k);
      for (const m of meshes) {
        g.remove(m);
        m.dispose();
      }
    };
  }, [meshes, key, solidMin, solidK]);

  useFrame(({ camera }) => {
    const high = live.quality === "high";
    const lim = high ? 1700 : 480;
    for (const m of meshes) {
      const s = m.boundingSphere!;
      const d = s.center.distanceTo(camera.position) - s.radius;
      m.visible = d < lim && (m.userData.farOf ? d >= 170 : !m.userData.hasFar || d < 170);
    }
  });

  return <group ref={group} />;
}

const _sp = new THREE.Vector3();
const _sq = new THREE.Quaternion();
const _ss = new THREE.Vector3();
const topCache = new Map<string, number>();
/** NUM-89: the drawn tree's top (geometry space, m above its foot) for the climb height / branch perch. */
export function treeTop(kind: TreeKind, variant: number) {
  const k = kind + variant;
  let v = topCache.get(k);
  if (v == null) {
    const g = treeGeo(kind, variant);
    if (!g.boundingBox) g.computeBoundingBox();
    v = Math.max(0.5, g.boundingBox!.max.y);
    topCache.set(k, v);
  }
  return v;
}

/**
 * A single lush tree, for the places that still want one tree as a component. NUM-89 Run 552 SOLID_TRUNKS: its trunk is
 * solid too (registered in treeSolids from its world matrix on the first frame); solid={false} for callers that already
 * register it (or draw it somewhere that is not the walkable world).
 */
export function LushTree({
  kind = "oak",
  variant = 0,
  scale = 1,
  solid = true,
  ...rest
}: { kind?: TreeKind; variant?: number; scale?: number | [number, number, number]; solid?: boolean } & Omit<
  React.ComponentProps<"mesh">,
  "scale"
>) {
  const nVar = kind === "pine" ? PINE_VARIANTS : kind === "bush" ? BUSH_VARIANTS : kind === "oak" ? OAK_VARIANTS : SHAPE_VARIANTS;
  const v = Math.abs(variant) % nVar;
  const ref = useRef<THREE.Mesh>(null);
  const key = "lushTree:" + useId();
  const done = useRef(false);
  useEffect(() => {
    done.current = false;
    return () => void treeSolids.delete(key);
  }, [key, kind, v, solid]);
  useFrame(() => {
    if (done.current || !solid || !ref.current) return;
    done.current = true;
    const tr = trunkRadius(kind);
    if (tr <= 0) return;
    ref.current.updateWorldMatrix(true, false);
    ref.current.matrixWorld.decompose(_sp, _sq, _ss);
    const r = tr * _ss.x * 1.1;
    if (r < 0.3) return;
    treeSolids.set(key, [{ x: _sp.x, z: _sp.z, r, h: treeTop(kind, v) * _ss.y + (_sp.y - fieldHeight(_sp.x, _sp.z)), pine: kind === "pine" }]); // NUM-135
  });
  return <mesh ref={ref} geometry={treeGeo(kind, v)} material={treeMaterial()} scale={scale} castShadow receiveShadow {...rest} />;
}

export type PineSpot = { x: number; y: number; z: number; s: number; sy?: number; ry: number; tint?: string };
/**
 * Look pass 3c: lush pines from plain placements (hush wood, dark woods), replacing their old cone-tier pines. One
 * instanced draw per pine variant with the shared tree material (leaf cards, bark, sway, sight-line dither); each
 * tree's tint multiplies the needle colours (blue-green for the hush wood, dusky for the dark woods).
 */
export function LushPines({ spots, name, castShadow = true }: { spots: PineSpot[]; name: string; castShadow?: boolean }) {
  const meshes = useMemo(() => {
    const mat = treeMaterial();
    const bins: PineSpot[][] = Array.from({ length: PINE_VARIANTS }, () => []);
    spots.forEach((p, i) => { if (!oakScatterClearsTree(p.x, p.z, Math.max(0.3, trunkRadius("pine") * p.s * 1.2))) bins[(i * 7 + 3) % PINE_VARIANTS]!.push(p); });
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const out: THREE.InstancedMesh[] = [];
    bins.forEach((b, v) => {
      if (!b.length) return;
      const im = new THREE.InstancedMesh(treeGeo("pine", v), mat, b.length);
      im.name = `tree:pine:${name}`;
      b.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, p.ry, 0);
        o.scale.set(p.s, p.sy ?? p.s, p.s);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
        im.setColorAt(i, c.set(p.tint ?? "#ffffff"));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = castShadow;
      im.receiveShadow = true;
      out.push(im);
    });
    return out;
  }, [spots, name, castShadow]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return (
    <>
      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}
